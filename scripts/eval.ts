/**
 * Runs the real screening code on the sample files with the live model and
 * compares it with the answer key. Also saves the result, which
 * the app uses for its "open the sample role" button.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const scratch = join(tmpdir(), `pehla-call-eval-${process.pid}`);
const project = process.cwd();
process.env.TURSO_DATABASE_URL = `file:${scratch}.db`;
delete process.env.TURSO_AUTH_TOKEN;

const { readDocument } = await import("../lib/parse");
const { rankCandidates } = await import("../lib/ranking");
const { screenNextBatch } = await import("../lib/screen");
const { addCandidate, createRole, listCandidates, ownedRole } = await import("../lib/store");
const { SAMPLE_RESUMES } = await import("../samples/resumes");
const { SAMPLE_REQUIREMENTS, SAMPLE_ROLE } = await import("../samples/role");

const LETTER = { met: "m", partial: "p", not_stated: "n", unverified: "u", contradicted: "c" };

const id = await createRole("eval", { ...SAMPLE_ROLE, requirements: SAMPLE_REQUIREMENTS });
for (const { file } of SAMPLE_RESUMES) {
  const text = await readDocument(file, new Uint8Array(readFileSync(join(project, "public/samples", file))));
  await addCandidate({ roleId: id, fileName: file, text, source: "upload" });
}
const role = await ownedRole("eval", id);
const started = Date.now();
let calls = 0;
while (await screenNextBatch(role)) calls += 1;
const seconds = ((Date.now() - started) / 1000).toFixed(1);

const candidates = await listCandidates(id);
const ranked = rankCandidates(candidates, role.requirements, SAMPLE_RESUMES.length);
let right = 0, total = 0, unverified = 0, lanesRight = 0;
for (const sample of SAMPLE_RESUMES) {
  const candidate = candidates.find((entry) => entry.fileName === sample.file)!;
  const lane = ranked.find((entry) => entry.candidate.id === candidate.id)?.lane ?? candidate.state;
  const got = candidate.findings.map((finding) => LETTER[finding.verdict]);
  const wrong: string[] = [];
  for (const [index, allowed] of sample.key.split(" ").entries()) {
    total += 1;
    if (got[index] === "u") unverified += 1;
    if (got[index] && allowed.includes(got[index]!)) right += 1;
    else wrong.push(`${role.requirements[index]!.id} said ${got[index]}, key ${allowed} "${candidate.findings[index]?.quote ?? ""}"`);
  }
  if (lane === sample.lane) lanesRight += 1;
  const nameOk = candidate.name === sample.name ? "" : `  NAME read as "${candidate.name}"`;
  console.log(`${lane === sample.lane ? "ok  " : "MISS"} ${sample.name.padEnd(17)} ${lane.padEnd(5)} want ${sample.lane.padEnd(5)} ${got.join(" ")}${nameOk}`);
  for (const line of wrong) console.log(`       ${line}`);
}
console.log(`\nVerdicts ${right}/${total}. Lists ${lanesRight}/${SAMPLE_RESUMES.length}. Dropped quotes ${unverified}. ${calls} batches, ${seconds}s.`);

if (process.argv.includes("--save")) {
  const recorded = candidates.map(({ fileName, text, name, headline, findings }) => ({ fileName, text, name, headline, findings }));
  writeFileSync(join(project, "samples/recorded.json"), JSON.stringify({ recordedAt: new Date().toISOString(), candidates: recorded }, null, 1));
  console.log("Saved samples/recorded.json");
}
for (const suffix of ["", "-shm", "-wal"]) rmSync(`${scratch}.db${suffix}`, { force: true });
