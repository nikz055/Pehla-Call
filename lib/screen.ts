import { runTask } from "./ai/tasks";
import { realPart } from "./quotes";
import { redactForScreening } from "./redact";
import { claimUnread, failReading, returnToQueue, saveScreening } from "./store";
import type { Candidate, Finding, Requirement, Role, Verdict } from "./types";

/**
 * Reading several resumes per request keeps a batch inside the free tier.
 * The risk is the model mixing people up, and checkQuote catches exactly that:
 * a quote taken from someone else's resume is not in this one.
 */
const RESUMES_PER_CALL = 4;

export async function screenNextBatch(role: Role): Promise<number> {
  const { version, batch } = await claimUnread(role.id, RESUMES_PER_CALL);
  if (batch.length === 0) return 0;
  const leftOver = await screenTogether(role, version, batch);
  // Anything the model skipped gets a request of its own before we give up on it.
  await Promise.all(leftOver.map(async (candidate) => {
    const [stillMissing] = batch.length > 1 ? await screenTogether(role, version, [candidate]) : [candidate];
    if (stillMissing) await failReading(candidate.id, "The AI could not finish reading this resume.");
  }));
  return batch.length;
}

/** Saves what came back complete and returns the candidates that did not. */
async function screenTogether(role: Role, version: number, batch: Candidate[]): Promise<Candidate[]> {
  const seen = batch.map((candidate) => redactForScreening(candidate.text, candidate.name));
  let reply;
  try {
    reply = await runTask("screen", {
      title: role.title,
      requirements: role.requirements.map(({ label, detail, kind }) => ({ label, detail, kind })),
      resumes: seen,
      today: new Date().toISOString().slice(0, 10),
    });
  } catch (error) {
    await Promise.all(batch.map((candidate) => returnToQueue(candidate.id)));
    throw error;
  }
  const missing: Candidate[] = [];
  for (const [index, candidate] of batch.entries()) {
    const result = reply.resumes.find((entry) => entry.resume === index + 1);
    const findings = result && completeFindings(result.findings, role.requirements, seen[index]!);
    if (!result || !findings) {
      missing.push(candidate);
      continue;
    }
    await saveScreening(candidate.id, version, checkHeadline(result.headline, seen[index]!), findings);
  }
  return missing;
}

type RawFinding = { requirement: number; verdict: Verdict; quote: string; note: string };

export function completeFindings(raw: RawFinding[], requirements: Requirement[], seen: string): Finding[] | null {
  const findings: Finding[] = [];
  for (const [index, requirement] of requirements.entries()) {
    const match = raw.find((finding) => finding.requirement === index + 1);
    if (!match) return null;
    findings.push(checkQuote({ requirementId: requirement.id, verdict: match.verdict, quote: match.quote, note: match.note }, seen));
  }
  return findings;
}

/** A claim without a real quote behind it earns nothing. */
export function checkQuote(finding: Finding, seen: string): Finding {
  if (finding.verdict === "not_stated") return { ...finding, quote: "" };
  const quote = realPart(seen, finding.quote);
  return quote ? { ...finding, quote } : { ...finding, verdict: "unverified" };
}

/** Drops a summary containing a number that the resume doesn't. */
export function checkHeadline(headline: string, seen: string): string {
  const numbers = headline.match(/\d+(?:[.,]\d+)*/g) ?? [];
  return numbers.every((number) => seen.includes(number)) ? headline : "";
}
