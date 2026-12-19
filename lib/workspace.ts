/** Keeps the app's first working name, so roles made before the rename stay visible. */
export const WORKSPACE_COOKIE = "firstcall_workspace";
export const WORKSPACE_HEADER = "x-pehla-call-workspace";

/** proxy.ts always sets this header, replacing anything the browser sent. */
export function workspaceFrom(headers: Headers): string {
  const workspace = headers.get(WORKSPACE_HEADER);
  if (!workspace) throw new Error("proxy.ts did not run for this request.");
  return workspace;
}
