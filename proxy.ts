import { NextResponse, type NextRequest } from "next/server";
import { WORKSPACE_COOKIE, WORKSPACE_HEADER } from "./lib/workspace";

/**
 * Gives each browser its own private workspace, so people trying the demo
 * never see each other's resumes and nobody has to sign up.
 */
export function proxy(request: NextRequest) {
  const existing = request.cookies.get(WORKSPACE_COOKIE)?.value;
  const workspace = existing ?? crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set(WORKSPACE_HEADER, workspace);
  const response = NextResponse.next({ request: { headers } });
  if (!existing) {
    response.cookies.set(WORKSPACE_COOKIE, workspace, {
      httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 60 * 60 * 24 * 90, path: "/",
    });
  }
  return response;
}

export const config = { matcher: ["/((?!_next/|samples/|favicon|icon).*)"] };
