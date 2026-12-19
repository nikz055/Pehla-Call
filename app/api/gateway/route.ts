import { z } from "zod";
import { hasModelKey } from "@/lib/ai/model";
import { runWithKey, TASKS, type TaskName } from "@/lib/ai/tasks";
import { readBody, route } from "@/lib/http";
import { allowAiCall } from "@/lib/limits";
import { UserError } from "@/lib/parse";

export const maxDuration = 60;

const body = z.object({ task: z.enum(Object.keys(TASKS) as [TaskName, ...TaskName[]]), input: z.unknown() });

/** Lets a clone without a key run Pehla Call's own tasks. It accepts no free-form prompts. */
export const POST = route(async ({ request }) => {
  if (!hasModelKey()) throw new UserError("This server has no AI key either.", 503);
  const { task, input } = await readBody(request, body);
  await allowAiCall(request);
  return runWithKey(task, input);
});
