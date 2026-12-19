import { z } from "zod";
import { UserError } from "./parse";
import { workspaceFrom } from "./workspace";

type Context<P> = { params: Promise<P> };
type Call<P> = { request: Request; params: P; workspace: string };

/** Wraps a route: finds the workspace, and turns errors into readable replies. */
export function route<P = Record<string, never>>(handler: (call: Call<P>) => Promise<unknown>) {
  return async (request: Request, context: Context<P>): Promise<Response> => {
    try {
      const result = await handler({ request, params: await context.params, workspace: workspaceFrom(request.headers) });
      return Response.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof UserError) return Response.json({ error: error.message }, { status: error.status });
      console.error(error);
      return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
    }
  };
}

export async function readBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new UserError(z.prettifyError(parsed.error));
  return parsed.data;
}

export function clientAddress(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}
