import { z } from "zod";
import { readBody, route } from "@/lib/http";
import { allowAiCall } from "@/lib/limits";
import { screenNextBatch } from "@/lib/screen";
import { listCandidates, ownedRole, retryFailed } from "@/lib/store";

export const maxDuration = 60;

/**
 * Reads one small batch and returns. The page keeps calling until nothing is
 * waiting, so a batch of any size fits inside a serverless time limit and
 * carries on after a refresh.
 */
export const POST = route<{ id: string }>(async ({ request, params, workspace }) => {
  const role = await ownedRole(workspace, params.id);
  const { retry } = await readBody(request, z.object({ retry: z.boolean() }));
  if (retry) await retryFailed(role.id);
  const before = await listCandidates(role.id);
  if (before.some((candidate) => candidate.state === "waiting")) {
    await allowAiCall(request);
    await screenNextBatch(role);
  }
  return { candidates: await listCandidates(role.id) };
});
