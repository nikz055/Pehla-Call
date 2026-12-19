import recorded from "../samples/recorded.json";
import { SAMPLE_REQUIREMENTS, SAMPLE_ROLE } from "../samples/role";
import { addScreened, createRole } from "./store";
import type { Finding } from "./types";

/**
 * Opens the sample with results saved from a real run (npm run eval -- --save),
 * so it works at once and costs nothing. To watch a live read instead, start a
 * role and choose "Use 14 fictional resumes".
 */
export async function createSampleRole(workspace: string): Promise<string> {
  const id = await createRole(workspace, { ...SAMPLE_ROLE, requirements: SAMPLE_REQUIREMENTS, isSample: true });
  // JSON files lose the exact verdict type.
  await addScreened(id, recorded.candidates.map((person) => ({ ...person, findings: person.findings as Finding[] })));
  return id;
}
