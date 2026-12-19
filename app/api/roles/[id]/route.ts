import { z } from "zod";
import { readBody, route } from "@/lib/http";
import { deleteRole, listCandidates, ownedRole, saveBrief } from "@/lib/store";
import { requirementSchema } from "@/lib/types";

type Params = { id: string };

export const GET = route<Params>(async ({ params, workspace }) => {
  const role = await ownedRole(workspace, params.id);
  return { role, candidates: await listCandidates(role.id) };
});

const change = z.object({
  title: z.string().trim().min(2, "Give the role a title.").max(120),
  company: z.string().trim().max(120),
  slots: z.int().min(1).max(50),
  requirements: z.array(requirementSchema).min(1, "Keep at least one requirement.").max(15)
    .refine((list) => list.some((item) => item.kind === "must"), "Mark at least one requirement as a must-have.")
    .refine((list) => new Set(list.map((item) => item.id)).size === list.length, "Two requirements share an id."),
}).partial();

export const PATCH = route<Params>(async ({ request, params, workspace }) => {
  const role = await ownedRole(workspace, params.id);
  await saveBrief(role, await readBody(request, change));
  return { role: await ownedRole(workspace, role.id), candidates: await listCandidates(role.id) };
});

export const DELETE = route<Params>(async ({ params, workspace }) => {
  await deleteRole((await ownedRole(workspace, params.id)).id);
});
