import { route } from "@/lib/http";
import { readDocument, UserError } from "@/lib/parse";
import { addCandidate, ownedRole } from "@/lib/store";

/** One file per request, so one bad file never blocks the rest of a batch. */
export const POST = route<{ id: string }>(async ({ request, params, workspace }) => {
  const role = await ownedRole(workspace, params.id);
  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) throw new UserError("No file was received.");
  const text = await readDocument(file.name, new Uint8Array(await file.arrayBuffer()));
  return addCandidate({ roleId: role.id, fileName: file.name.slice(0, 200), text, source: "upload" });
});
