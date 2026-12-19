import { z } from "zod";
import { draftBrief } from "@/lib/brief";
import { readBody, route } from "@/lib/http";
import { allowAiCall } from "@/lib/limits";
import { createRole } from "@/lib/store";

export const maxDuration = 60;

const body = z.object({
  jd: z.string().trim()
    .min(80, "Paste the full job description. This is too short to work from.")
    .max(15_000, "This job description is over 15,000 characters. Trim it and try again."),
});

export const POST = route(async ({ request, workspace }) => {
  const { jd } = await readBody(request, body);
  await allowAiCall(request);
  return { id: await createRole(workspace, { jd, ...(await draftBrief(jd)) }) };
});
