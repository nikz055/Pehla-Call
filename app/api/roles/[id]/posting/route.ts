import { z } from "zod";
import { runTask } from "@/lib/ai/tasks";
import { readBody, route } from "@/lib/http";
import { allowAiCall } from "@/lib/limits";
import { UserError } from "@/lib/parse";
import { chooseQuestions, endWithLink } from "@/lib/posting";
import { listCandidates, ownedRole, savePosting, setPublished } from "@/lib/store";

export const maxDuration = 60;
type Params = { id: string };

export const POST = route<Params>(async ({ request, params, workspace }) => {
  const role = await ownedRole(workspace, params.id);
  await allowAiCall(request);
  const draft = await runTask("writePosting", {
    title: role.title, company: role.company, jd: role.jd,
    requirements: role.requirements.map(({ label, detail, kind }) => ({ label, detail, kind })),
  });
  await savePosting(role.id, {
    ...draft,
    linkedin: endWithLink(draft.linkedin),
    message: endWithLink(draft.message),
    facets: { ...draft.facets, city: draft.facets.city || null },
    askIds: chooseQuestions(role.requirements, await listCandidates(role.id)),
  });
  return { role: await ownedRole(workspace, role.id) };
});

const lines = z.array(z.string().trim().min(1).max(400)).max(20);
const edit = z.object({
  published: z.boolean().optional(),
  posting: z.object({
    headline: z.string().trim().min(3, "Give the post a headline.").max(160),
    intro: z.string().trim().max(1500),
    responsibilities: lines, mustHave: lines, niceToHave: lines, offer: lines,
    linkedin: z.string().max(3000), message: z.string().max(1000),
    askIds: z.array(z.string()).max(5),
  }).partial().optional(),
});

export const PATCH = route<Params>(async ({ request, params, workspace }) => {
  const role = await ownedRole(workspace, params.id);
  const { published, posting } = await readBody(request, edit);
  if (!role.posting) throw new UserError("Write the job post first.");
  if (posting) await savePosting(role.id, { ...role.posting, ...posting });
  if (published !== undefined) await setPublished(role.id, published);
  return { role: await ownedRole(workspace, role.id) };
});
