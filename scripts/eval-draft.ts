/**
 * Tests the first checklist the AI drafts, before anyone corrects it. Drafts
 * one from the sample job description, screens the sample resumes with it, and
 * compares who lands in which list with the answer key.
 */
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const scratch = join(tmpdir(), `pehla-call-draft-${process.pid}`);
process.env.TURSO_DATABASE_URL = `file:${scratch}.db`;
delete process.env.TURSO_AUTH_TOKEN;

const { draftBrief } = await import("../lib/brief");
const { readDocument } = await import("../lib/parse");
const { rankCandidates } = await import("../lib/ranking");
const { screenNextBatch } = await import("../lib/screen");
const { addCandidate, createRole, listCandidates, ownedRole } = await import("../lib/store");
const { SAMPLE_RESUMES } = await import("../samples/resumes");
const { SAMPLE_JD } = await import("../samples/role");

const runs = Number(process.argv[2] ?? 1);
for (let run = 1; run <= runs; run += 1) {
  const id = await createRole("eval", { jd: SAMPLE_JD, ...(await draftBrief(SAMPLE_JD)) });
  for (const { file } of SAMPLE_RESUMES) {
    const text = await readDocument(file, new Uint8Array(readFileSync(join("public/samples", file))));
    await addCandidate({ roleId: id, fileName: file, text, source: "upload" });
  }
  const role = await ownedRole("eval", id);
  while (await screenNextBatch(role));

  console.log(`\nDraft ${run}`);
  for (const item of role.requirements) console.log(`  ${item.kind} ${item.weight}  ${item.label}`);
  const ranked = rankCandidates(await listCandidates(id), role.requirements, SAMPLE_RESUMES.length);
  const laneOf = (file: string) => ranked.find((entry) => entry.candidate.fileName === file);
  const misses = SAMPLE_RESUMES.filter((sample) => laneOf(sample.file)?.lane !== sample.lane);
  for (const sample of misses) {
    const entry = laneOf(sample.file);
    console.log(`  MISS ${sample.name}: ${entry?.lane}, want ${sample.lane}. ${entry?.reason}`);
  }
  console.log(`  Lists ${SAMPLE_RESUMES.length - misses.length}/${SAMPLE_RESUMES.length}`);
}
for (const suffix of ["", "-shm", "-wal"]) rmSync(`${scratch}.db${suffix}`, { force: true });
