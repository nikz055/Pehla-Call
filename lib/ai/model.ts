import { UserError } from "../parse";

/**
 * Calls the first model that answers. Each free tier has its own daily limit,
 * so a later model in the list picks up when an earlier one runs out.
 */
type JsonSchema = Record<string, unknown>;
export type Prompt = { system: string; user: string; schema: JsonSchema };
type Provider = { name: string; available: () => boolean; ask: (prompt: Prompt) => Promise<string> };

const CALL_TIMEOUT_MS = 25_000;

const PROVIDERS: Provider[] = [
  gemini("gemini-3.5-flash-lite"),
  gemini("gemini-3.1-flash-lite"),
  groq("openai/gpt-oss-120b"),
];

export function hasModelKey(): boolean {
  return PROVIDERS.some((provider) => provider.available());
}

export async function askModel<T>(prompt: Prompt, read: (json: unknown) => T): Promise<T> {
  const failures: string[] = [];
  for (const provider of PROVIDERS) {
    if (!provider.available()) continue;
    try {
      return read(JSON.parse(await provider.ask(prompt)));
    } catch (error) {
      failures.push(`${provider.name}: ${error instanceof Error ? error.message.slice(0, 200) : "unknown"}`);
    }
  }
  console.error("Every model failed.", failures);
  throw new UserError("The AI service is busy or over its daily limit. Wait a minute, then try again.", 503);
}

function gemini(model: string): Provider {
  return {
    name: model,
    available: () => Boolean(process.env.GEMINI_API_KEY),
    async ask({ system, user, schema }) {
      const reply = await post(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        { "x-goog-api-key": process.env.GEMINI_API_KEY! },
        {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { temperature: 0, responseMimeType: "application/json", responseJsonSchema: schema },
        },
      );
      const parts: { text?: string; thought?: boolean }[] = reply.candidates?.[0]?.content?.parts ?? [];
      return parts.filter((part) => !part.thought).map((part) => part.text ?? "").join("");
    },
  };
}

function groq(model: string): Provider {
  return {
    name: model,
    available: () => Boolean(process.env.GROQ_API_KEY),
    async ask({ system, user, schema }) {
      const reply = await post(
        "https://api.groq.com/openai/v1/chat/completions",
        { authorization: `Bearer ${process.env.GROQ_API_KEY!}` },
        {
          model,
          temperature: 0,
          reasoning_effort: "low",
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          response_format: { type: "json_schema", json_schema: { name: "reply", strict: true, schema } },
        },
      );
      return reply.choices?.[0]?.message?.content ?? "";
    },
  };
}

// `any` because the two vendors reply in different shapes. Callers read them defensively.
async function post(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} ${await response.text()}`);
  return response.json();
}
