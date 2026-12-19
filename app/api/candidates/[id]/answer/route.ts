import { z } from "zod";
import { readBody, route } from "@/lib/http";
import { UserError } from "@/lib/parse";
import { addAnswer, ownedCandidate } from "@/lib/store";

const body = z.object({ requirementId: z.string(), answer: z.string().trim().min(2, "Type what they told you.").max(600) });

export const POST = route<{ id: string }>(async ({ request, params, workspace }) => {
  const { requirementId, answer } = await readBody(request, body);
  const { candidate, role } = await ownedCandidate(workspace, params.id);
  const requirement = role.requirements.find((item) => item.id === requirementId);
  if (!requirement) throw new UserError("This requirement is no longer in the brief.");
  await addAnswer(candidate.id, requirement.question || requirement.label, answer);
});
