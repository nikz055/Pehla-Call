import { randomUUID } from "node:crypto";
import { runTask } from "./ai/tasks";
import type { Requirement } from "./types";

const MAX_REQUIREMENTS = 12;

/** Turns a job description into a first checklist for the recruiter to correct. */
export async function draftBrief(jd: string): Promise<{ title: string; company: string; requirements: Requirement[] }> {
  const draft = await runTask("draftBrief", { jd });
  return {
    title: draft.title.slice(0, 120) || "Untitled role",
    company: draft.company.slice(0, 120),
    requirements: draft.requirements.slice(0, MAX_REQUIREMENTS).map((item) => ({
      id: randomUUID().slice(0, 8),
      label: item.label.slice(0, 80),
      detail: item.detail.slice(0, 300),
      kind: item.kind,
      weight: Number(item.weight) as Requirement["weight"],
      question: item.question.slice(0, 240),
    })),
  };
}
