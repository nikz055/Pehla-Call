import { createHash, randomUUID } from "node:crypto";
import type { InValue, Row } from "@libsql/client";
import { db } from "./db";
import { UserError } from "./parse";
import { readContact, readName, splitAiInstructions } from "./redact";
import type { CallBrief, Candidate, CandidateState, Decision, Finding, Posting, Requirement, Role } from "./types";

/**
 * Results belong to a version of the brief. When the recruiter changes what a
 * requirement means, the version goes up and older results stop counting, so
 * those resumes are read again without any separate "reset" step.
 */
const CLAIM_MS = 90_000;
export const MAX_ATTEMPTS = 3;
export const MAX_CANDIDATES = 200;

async function run(sql: string, args: InValue[] = []) {
  return (await db()).execute({ sql, args });
}

// ---- Roles

export async function createRole(
  workspace: string,
  role: Pick<Role, "title" | "company" | "jd" | "requirements"> & { isSample?: boolean },
): Promise<string> {
  const id = randomUUID();
  await run(
    `INSERT INTO roles (id, workspace, title, company, jd, requirements, is_sample, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, workspace, role.title, role.company, role.jd, JSON.stringify(role.requirements), role.isSample ? 1 : 0, Date.now()],
  );
  return id;
}

export async function listRoles(workspace: string): Promise<{ role: Role; candidates: number }[]> {
  const { rows } = await run(
    `SELECT roles.*, (SELECT count(*) FROM candidates WHERE role_id = roles.id) AS candidate_count
     FROM roles WHERE workspace = ? ORDER BY created_at DESC`,
    [workspace],
  );
  return rows.map((row) => ({ role: toRole(row), candidates: Number(row.candidate_count) }));
}

/** Throws the same error for "missing" and "not yours", so ids can't be probed. */
export async function ownedRole(workspace: string, id: string): Promise<Role> {
  const { rows } = await run("SELECT * FROM roles WHERE id = ? AND workspace = ?", [id, workspace]);
  if (!rows[0]) throw new UserError("This role was not found.", 404);
  return toRole(rows[0]);
}

export async function publishedRole(id: string): Promise<Role | null> {
  const { rows } = await run("SELECT * FROM roles WHERE id = ? AND published_at IS NOT NULL", [id]);
  return rows[0] ? toRole(rows[0]) : null;
}

export async function saveBrief(
  role: Role,
  change: { title?: string; company?: string; slots?: number; requirements?: Requirement[] },
): Promise<void> {
  const requirements = change.requirements ?? role.requirements;
  const known = new Set(role.requirements.map(meaningOf));
  const needsRereading = requirements.some((requirement) => !known.has(meaningOf(requirement)));
  await run(
    `UPDATE roles SET title = ?, company = ?, slots = ?, requirements = ?, brief_version = brief_version + ? WHERE id = ?`,
    [
      change.title ?? role.title,
      change.company ?? role.company,
      change.slots ?? role.slots,
      JSON.stringify(requirements),
      needsRereading ? 1 : 0,
      role.id,
    ],
  );
  if (needsRereading) await run("UPDATE candidates SET attempts = 0, error = NULL WHERE role_id = ?", [role.id]);
}

/**
 * Only new or reworded requirements need the model. Weights, must-have or
 * nice-to-have, and removals change the arithmetic, not the evidence.
 */
function meaningOf({ id, label, detail }: Requirement): string {
  return JSON.stringify([id, label, detail]);
}

export async function savePosting(roleId: string, posting: Posting): Promise<void> {
  await run("UPDATE roles SET posting = ? WHERE id = ?", [JSON.stringify(posting), roleId]);
}

export async function setPublished(roleId: string, published: boolean): Promise<void> {
  await run("UPDATE roles SET published_at = ? WHERE id = ?", [published ? Date.now() : null, roleId]);
}

export async function deleteRole(roleId: string): Promise<void> {
  const client = await db();
  await client.batch(
    [
      { sql: "DELETE FROM candidates WHERE role_id = ?", args: [roleId] },
      { sql: "DELETE FROM roles WHERE id = ?", args: [roleId] },
    ],
    "write",
  );
}

// ---- Candidates

export async function addCandidate(input: {
  roleId: string;
  fileName: string;
  text: string;
  source: Candidate["source"];
  name?: string;
  email?: string;
}): Promise<{ id: string; duplicateOf: string | null }> {
  const textHash = hashOf(input.text);
  const contact = readContact(input.text);
  const id = randomUUID();
  const { rows } = await run(
    `INSERT INTO candidates (id, role_id, name, email, phone, file_name, source, text, text_hash, created_at)
     SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
     WHERE (SELECT count(*) FROM candidates WHERE role_id = ?) < ?
     ON CONFLICT (role_id, text_hash) DO NOTHING
     RETURNING id`,
    [
      id, input.roleId, input.name ?? readName(input.text, input.fileName), input.email ?? contact.email, contact.phone,
      input.fileName, input.source, input.text, textHash, Date.now(), input.roleId, MAX_CANDIDATES,
    ],
  );
  if (rows[0]) return { id, duplicateOf: null };
  const existing = await run("SELECT id, name FROM candidates WHERE role_id = ? AND text_hash = ?", [input.roleId, textHash]);
  const twin = existing.rows[0];
  if (!twin) throw new UserError(`A role can hold ${MAX_CANDIDATES} resumes. Delete some before adding more.`);
  return { id: String(twin.id), duplicateOf: String(twin.name) };
}

/** Adds resumes that already have results, in one round trip. */
export async function addScreened(
  roleId: string,
  people: { fileName: string; text: string; name: string; headline: string; findings: Finding[] }[],
): Promise<void> {
  const now = Date.now();
  await (await db()).batch(
    people.map(({ fileName, text, name, headline, findings }, index) => {
      const contact = readContact(text);
      return {
        sql: `INSERT INTO candidates
                (id, role_id, name, email, phone, file_name, source, text, text_hash, screened_version, headline, findings, created_at)
              SELECT ?, id, ?, ?, ?, ?, 'upload', ?, ?, brief_version, ?, ?, ? FROM roles WHERE id = ?`,
        args: [
          randomUUID(), name, contact.email, contact.phone, fileName, text, hashOf(text), headline,
          JSON.stringify(findings), now + index, roleId,
        ],
      };
    }),
    "write",
  );
}

/** Ignores case and spacing, so a re-saved copy counts as the same resume. */
function hashOf(text: string): string {
  return createHash("sha256").update(text.toLowerCase().replace(/\s+/g, " ")).digest("hex");
}

const CANDIDATE_COLUMNS = `candidates.*, roles.brief_version AS brief_version`;

export async function listCandidates(roleId: string): Promise<Candidate[]> {
  const { rows } = await run(
    `SELECT ${CANDIDATE_COLUMNS} FROM candidates JOIN roles ON roles.id = role_id
     WHERE role_id = ? ORDER BY candidates.created_at, candidates.id`,
    [roleId],
  );
  return rows.map(toCandidate);
}

export async function ownedCandidate(workspace: string, id: string): Promise<{ candidate: Candidate; role: Role }> {
  const { rows } = await run(
    `SELECT ${CANDIDATE_COLUMNS} FROM candidates JOIN roles ON roles.id = role_id
     WHERE candidates.id = ? AND roles.workspace = ?`,
    [id, workspace],
  );
  if (!rows[0]) throw new UserError("This candidate was not found.", 404);
  const candidate = toCandidate(rows[0]);
  return { candidate, role: await ownedRole(workspace, candidate.roleId) };
}

/**
 * Takes the next few unread resumes. The single UPDATE means two browser tabs
 * can never take the same one, and an abandoned claim expires on its own.
 */
export async function claimUnread(roleId: string, limit: number): Promise<{ version: number; batch: Candidate[] }> {
  const now = Date.now();
  const { rows } = await run(
    `UPDATE candidates SET claimed_at = ?, attempts = attempts + 1
     WHERE id IN (
       SELECT candidates.id FROM candidates JOIN roles ON roles.id = role_id
       WHERE role_id = ? AND claimed_at < ? AND attempts < ?
         AND (screened_version IS NULL OR screened_version <> roles.brief_version)
       ORDER BY candidates.created_at, candidates.id LIMIT ?
     )
     RETURNING id`,
    [now, roleId, now - CLAIM_MS, MAX_ATTEMPTS, limit],
  );
  const claimed = new Set(rows.map((row) => String(row.id)));
  const role = await run("SELECT brief_version FROM roles WHERE id = ?", [roleId]);
  const batch = (await listCandidates(roleId)).filter((candidate) => claimed.has(candidate.id));
  return { version: Number(role.rows[0]?.brief_version ?? 0), batch };
}

export async function saveScreening(id: string, version: number, headline: string, findings: Finding[]): Promise<void> {
  await run(
    `UPDATE candidates SET screened_version = ?, headline = ?, findings = ?, call_brief = NULL,
       error = NULL, claimed_at = 0, attempts = 0 WHERE id = ?`,
    [version, headline, JSON.stringify(findings), id],
  );
}

/** This resume in particular couldn't be read. After a few of these it stops being retried. */
export async function failReading(id: string, error: string): Promise<void> {
  await run("UPDATE candidates SET claimed_at = 0, error = ? WHERE id = ?", [error, id]);
}

/** The AI service was down or busy. Not the resume's fault, so it isn't counted. */
export async function returnToQueue(id: string): Promise<void> {
  await run("UPDATE candidates SET claimed_at = 0, attempts = attempts - 1 WHERE id = ?", [id]);
}

export async function retryFailed(roleId: string): Promise<void> {
  await run("UPDATE candidates SET attempts = 0, error = NULL WHERE role_id = ? AND attempts >= ?", [roleId, MAX_ATTEMPTS]);
}

/** An answer becomes part of what the resume says, so the next reading can quote it. */
export async function addAnswer(id: string, question: string, answer: string): Promise<void> {
  await run(
    `UPDATE candidates SET text = text || ?, screened_version = NULL, attempts = 0, claimed_at = 0 WHERE id = ?`,
    [answerBlock([{ question, answer }]), id],
  );
}

export function answerBlock(answers: { question: string; answer: string }[]): string {
  return answers.map(({ question, answer }) => `\n\nAsked: ${question}\nAnswered: ${answer}`).join("");
}

export async function saveDecision(id: string, decision: Decision | null): Promise<void> {
  await run("UPDATE candidates SET decision = ? WHERE id = ?", [decision && JSON.stringify(decision), id]);
}

export async function saveCallBrief(id: string, brief: CallBrief): Promise<void> {
  await run("UPDATE candidates SET call_brief = ? WHERE id = ?", [JSON.stringify(brief), id]);
}

export async function deleteCandidate(id: string): Promise<void> {
  await run("DELETE FROM candidates WHERE id = ?", [id]);
}

// ---- Daily AI allowance, so one visitor can't use up the free tier for everyone

export async function spendAllowance(who: string, dailyLimit: number): Promise<void> {
  const { rows } = await run(
    `INSERT INTO usage (who, day, calls) VALUES (?, ?, 1)
     ON CONFLICT (who, day) DO UPDATE SET calls = calls + 1 RETURNING calls`,
    [who, new Date().toISOString().slice(0, 10)],
  );
  if (Number(rows[0]?.calls) > dailyLimit) {
    throw new UserError("You've reached today's AI limit for this demo. It resets at midnight UTC.", 429);
  }
}

// ---- Rows to types

function toRole(row: Row): Role {
  return {
    id: String(row.id),
    title: String(row.title),
    company: String(row.company),
    jd: String(row.jd),
    requirements: JSON.parse(String(row.requirements)),
    slots: Number(row.slots),
    posting: row.posting ? JSON.parse(String(row.posting)) : null,
    publishedAt: row.published_at === null ? null : Number(row.published_at),
    isSample: Number(row.is_sample) === 1,
    createdAt: Number(row.created_at),
  };
}

function toCandidate(row: Row): Candidate {
  const text = String(row.text);
  const state = stateOf(row);
  return {
    id: String(row.id),
    roleId: String(row.role_id),
    name: String(row.name),
    contact: { email: row.email ? String(row.email) : null, phone: row.phone ? String(row.phone) : null },
    fileName: String(row.file_name),
    source: row.source === "applied" ? "applied" : "upload",
    text,
    aiInstructions: splitAiInstructions(text).instructions,
    state,
    error: row.error ? String(row.error) : null,
    headline: String(row.headline),
    findings: state === "screened" ? JSON.parse(String(row.findings)) : [],
    callBrief: row.call_brief ? JSON.parse(String(row.call_brief)) : null,
    decision: row.decision ? JSON.parse(String(row.decision)) : null,
    createdAt: Number(row.created_at),
  };
}

function stateOf(row: Row): CandidateState {
  if (row.screened_version !== null && row.screened_version === row.brief_version) return "screened";
  if (Number(row.claimed_at) > Date.now() - CLAIM_MS) return "reading";
  return Number(row.attempts) >= MAX_ATTEMPTS ? "failed" : "waiting";
}
