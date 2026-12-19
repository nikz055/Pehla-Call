import { route } from "@/lib/http";
import { readDocument, UserError } from "@/lib/parse";

/** Turns an uploaded job description into text. Nothing is saved. */
export const POST = route(async ({ request }) => {
  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) throw new UserError("No file was received.");
  return { text: await readDocument(file.name, new Uint8Array(await file.arrayBuffer())) };
});
