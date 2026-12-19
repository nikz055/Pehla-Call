export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Calls our own API. Throws an Error whose message can be shown as it is. */
export async function api<T>(path: string, options: { method?: string; json?: unknown; form?: FormData } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? (options.json || options.form ? "POST" : "GET"),
      ...(options.json !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(options.json) }),
      ...(options.form && { body: options.form }),
    });
  } catch {
    throw new ApiError("No connection. Check your internet and try again.", 0);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(body?.error ?? "Something went wrong. Try again.", response.status);
  return body as T;
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
