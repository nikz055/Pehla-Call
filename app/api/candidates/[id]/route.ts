import { z } from "zod";
import { readBody, route } from "@/lib/http";
import { deleteCandidate, ownedCandidate, saveDecision } from "@/lib/store";

type Params = { id: string };

const body = z.object({
  decision: z.object({ action: z.enum(["call", "pass"]), reason: z.string().trim().max(200) }).nullable(),
});

export const PATCH = route<Params>(async ({ request, params, workspace }) => {
  const { decision } = await readBody(request, body);
  const { candidate } = await ownedCandidate(workspace, params.id);
  await saveDecision(candidate.id, decision && { ...decision, at: Date.now() });
  return ownedCandidate(workspace, candidate.id);
});

export const DELETE = route<Params>(async ({ params, workspace }) => {
  await deleteCandidate((await ownedCandidate(workspace, params.id)).candidate.id);
});
