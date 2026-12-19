import { z } from "zod";
import { route } from "@/lib/http";
import { allowApplication } from "@/lib/limits";
import { readDocument, UserError } from "@/lib/parse";
import { addCandidate, answerBlock, publishedRole } from "@/lib/store";

const person = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.email("Enter a valid email address."),
});

/** A public application. It lands in the same queue as uploaded resumes. */
export const POST = route<{ id: string }>(async ({ request, params }) => {
  const role = await publishedRole(params.id);
  if (!role?.posting) throw new UserError("This job is no longer open.", 404);
  const form = await request.formData();
  const parsed = person.safeParse({ name: form.get("name"), email: form.get("email") });
  if (!parsed.success) throw new UserError(parsed.error.issues[0]!.message);
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) throw new UserError("Add your resume.");
  await allowApplication(request);

  const resume = await readDocument(file.name, new Uint8Array(await file.arrayBuffer()));
  const answers = role.requirements
    .filter((requirement) => role.posting!.askIds.includes(requirement.id))
    .map((requirement) => ({
      question: requirement.question,
      answer: String(form.get(`answer-${requirement.id}`) ?? "").trim().slice(0, 600),
    }))
    .filter(({ answer }) => answer.length > 0);
  // Not told about duplicates: that would reveal who else has applied.
  await addCandidate({
    roleId: role.id, fileName: file.name.slice(0, 200), source: "applied",
    text: resume + answerBlock(answers), ...parsed.data,
  });
});
