import { route } from "@/lib/http";
import { createSampleRole } from "@/lib/sample";

export const POST = route(async ({ workspace }) => ({ id: await createSampleRole(workspace) }));
