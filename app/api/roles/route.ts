import { randomUUID } from "node:crypto";
import { z } from "zod";
import { runTask } from "@/lib/ai/tasks";
import { readBody, route } from "@/lib/http";
import { allowAiCall } from "@/lib/limits";
import { createRole } from "@/lib/store";
import type { Requirement } from "@/lib/types";

export const maxDuration = 60;

const MAX_REQUIREMENTS = 12;

const body = z.object({
  jd: z.string().trim()
    .min(80, "Paste the full job description. This is too short to work from.")
    .max(15_000, "This job description is over 15,000 characters. Trim it and try again."),
});

export const POST = route(async ({ request, workspace }) => {
  const { jd } = await readBody(request, body);
  await allowAiCall(request);
  const draft = await runTask("draftBrief", { jd });
  const requirements = draft.requirements.slice(0, MAX_REQUIREMENTS).map((item): Requirement => ({
    id: randomUUID().slice(0, 8),
    label: item.label.slice(0, 80),
    detail: item.detail.slice(0, 300),
    kind: item.kind,
    weight: Number(item.weight) as Requirement["weight"],
    question: item.question.slice(0, 240),
  }));
  const id = await createRole(workspace, {
    title: draft.title.slice(0, 120) || "Untitled role", company: draft.company.slice(0, 120), jd, requirements,
  });
  return { id };
});
