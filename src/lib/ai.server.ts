/**
 * Obru AI layer.
 *
 * Two responsibilities, both isolated from UI code:
 *   1. understand(capture) -> structured memory
 *   2. answer(query, memories) -> direct answer + confidence
 *
 * The provider is a single gateway call, so it can be swapped without
 * touching any other part of the app.
 */

export class AiUnavailableError extends Error {}

/**
 * Provider resolution.
 *
 * Order of preference:
 *   1. OPENAI_API_KEY        -> OpenAI directly (best for local development)
 *   2. AI_API_KEY + AI_BASE_URL -> any OpenAI-compatible provider (Groq, OpenRouter, Ollama…)
 *   3. LOVABLE_API_KEY       -> Lovable AI Gateway (default in the hosted app)
 *
 * Every model id can be overridden with env vars, because model names differ
 * between providers.
 */
type Provider = {
  baseUrl: string;
  headers: Record<string, string>;
  understandModel: string;
  answerModel: string;
  embedModel: string;
};

function env(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

function resolveProvider(): Provider {
  const openaiKey = env("OPENAI_API_KEY");
  if (openaiKey) {
    return {
      baseUrl: env("OPENAI_BASE_URL") ?? "https://api.openai.com/v1",
      headers: { Authorization: `Bearer ${openaiKey}` },
      understandModel: env("AI_UNDERSTAND_MODEL") ?? "gpt-4o-mini",
      answerModel: env("AI_ANSWER_MODEL") ?? "gpt-4o-mini",
      embedModel: env("AI_EMBED_MODEL") ?? "text-embedding-3-small",
    };
  }

  const customKey = env("AI_API_KEY");
  const customBase = env("AI_BASE_URL");
  if (customKey && customBase) {
    return {
      baseUrl: customBase.replace(/\/$/, ""),
      headers: { Authorization: `Bearer ${customKey}` },
      understandModel: env("AI_UNDERSTAND_MODEL") ?? "gpt-4o-mini",
      answerModel: env("AI_ANSWER_MODEL") ?? "gpt-4o-mini",
      embedModel: env("AI_EMBED_MODEL") ?? "text-embedding-3-small",
    };
  }

  const lovableKey = env("LOVABLE_API_KEY");
  if (lovableKey) {
    return {
      baseUrl: "https://ai.gateway.lovable.dev/v1",
      headers: { "Lovable-API-Key": lovableKey },
      understandModel: env("AI_UNDERSTAND_MODEL") ?? "google/gemini-3.6-flash",
      answerModel: env("AI_ANSWER_MODEL") ?? "google/gemini-3.6-flash",
      embedModel: env("AI_EMBED_MODEL") ?? "openai/text-embedding-3-small",
    };
  }

  throw new AiUnavailableError(
    "AI is not configured. Set OPENAI_API_KEY (or AI_API_KEY + AI_BASE_URL) in .env for local development.",
  );
}

async function gateway(path: string, body: Record<string, unknown>): Promise<unknown> {
  const provider = resolveProvider();
  const res = await fetch(`${provider.baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...provider.headers },
    body: JSON.stringify(body),
  });
  if (res.status === 429)
    throw new AiUnavailableError("Obru is busy right now. Try again in a moment.");
  if (res.status === 402) throw new AiUnavailableError("Obru has run out of AI credits.");
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error("[obru-ai]", res.status, text);
    throw new AiUnavailableError("Obru couldn't understand that right now.");
  }
  return res.json();
}


export type Entity = { kind: string; label: string | undefined; value: string };

export type Understanding = {
  title: string;
  summary: string;
  keywords: string[];
  categories: string[];
  entities: Entity[];
  structured: Record<string, unknown>;
};

const SYSTEM = `You extract useful information from things a person saved to remember later.
The capture may be anything: a shop board, a poster, a receipt, a screenshot, a business card,
a handwritten note, a plain note to self. Do NOT assume it is a contact.

If OCR text is provided, treat it as a hint but still use the image directly when one is present.
Return STRICT JSON only, shaped exactly:
{
  "title": "short human title, max 6 words",
  "summary": "1-2 calm sentences describing what this is and why it is useful",
  "keywords": ["lowercase search words, 5-15 items, include synonyms a person might later search"],
  "categories": ["1-3 broad categories e.g. contact, service, food, travel, health, finance, event, note"],
  "entities": [{"kind":"phone|email|url|person|business|address|location|date|time|price|product|instruction|note|other","label":"optional short label","value":"the exact value"}]
}
Only include information actually present. Never invent phone numbers, names, prices or dates.
If the capture is unreadable, still return valid JSON with an honest title and empty entities.`;

function extractText(data: unknown): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const choices = record["choices"];
    if (Array.isArray(choices)) {
      const first = choices[0] as Record<string, unknown> | undefined;
      const message = first?.["message"];
      const content =
        message && typeof message === "object"
          ? (message as Record<string, unknown>)["content"]
          : undefined;
      if (typeof content === "string") return content;
    }
  }
  return "{}";
}

function isEntityLike(value: unknown): value is { kind: unknown; label: unknown; value: unknown } {
  return (
    value !== null && typeof value === "object" && "value" in (value as Record<string, unknown>)
  );
}

export async function understandCapture(input: {
  text?: string | undefined;
  imageUrl?: string | undefined;
  ocrText?: string | undefined;
}): Promise<Understanding> {
  const content: unknown[] = [];
  const prefix = [] as string[];
  if (input.text) prefix.push(`Extract from this saved note:\n\n${input.text}`);
  else prefix.push("Extract everything useful from this saved image.");
  if (input.ocrText?.trim()) {
    prefix.push(`OCR text found in the image (use as a hint):\n${input.ocrText.trim()}`);
  }
  content.push({ type: "text", text: prefix.join("\n\n") });
  if (input.imageUrl) {
    content.push({ type: "image_url", image_url: { url: input.imageUrl } });
  }

  const data = await gateway("/chat/completions", {
    model: resolveProvider().understandModel,
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content },
    ],
    response_format: { type: "json_object" },
  });

  const raw = extractText(data);
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]);
      } catch {
        parsed = {};
      }
    }
  }

  const entities: Entity[] = Array.isArray(parsed["entities"])
    ? parsed["entities"]
        .filter(isEntityLike)
        .filter((e) => typeof e.value === "string" && e.value.trim())
        .map((e) => ({
          kind: String(e.kind ?? "other").toLowerCase(),
          label: typeof e.label === "string" ? e.label : undefined,
          value: String(e.value).trim(),
        }))
    : [];

  const structured: Record<string, unknown> = {};
  for (const e of entities) {
    const key = e.kind;
    const existing = structured[key];
    if (Array.isArray(existing)) existing.push(e.value);
    else if (existing) structured[key] = [existing, e.value];
    else structured[key] = e.value;
  }

  return {
    title: String(parsed["title"] ?? "").trim() || "Saved capture",
    summary: String(parsed["summary"] ?? "").trim(),
    keywords: (Array.isArray(parsed["keywords"]) ? parsed["keywords"] : [])
      .map((k: unknown) => String(k).toLowerCase().trim())
      .filter(Boolean)
      .slice(0, 20),
    categories: (Array.isArray(parsed["categories"]) ? parsed["categories"] : [])
      .map((k: unknown) => String(k).toLowerCase().trim())
      .filter(Boolean)
      .slice(0, 4),
    entities,
    structured,
  };
}

export async function embed(text: string): Promise<number[]> {
  const data = await gateway("/embeddings", {
    model: resolveProvider().embedModel,
    input: text.slice(0, 8000),
  });
  const dataRecord =
    data && typeof data === "object" ? (data as Record<string, unknown>) : undefined;
  const vector = dataRecord?.["data"];
  const first = Array.isArray(vector)
    ? (vector[0] as Record<string, unknown> | undefined)
    : undefined;
  const embedding = first?.["embedding"];
  if (!Array.isArray(embedding)) throw new AiUnavailableError("Search is unavailable right now.");
  return embedding as number[];
}

export type MemoryContext = {
  id: string;
  title: string;
  summary: string;
  created_at: string;
  structured: unknown;
  source_text?: string | null;
};

export async function answerFromMemories(
  question: string,
  memories: MemoryContext[],
): Promise<{ answer: string; confident: boolean; memoryIds: string[] }> {
  if (memories.length === 0) return { answer: "", confident: false, memoryIds: [] };

  const context = memories
    .map(
      (m, i) =>
        `[${i + 1}] id=${m.id} saved=${m.created_at}\ntitle: ${m.title}\nsummary: ${m.summary}\ndetails: ${JSON.stringify(m.structured)}\n${m.source_text ? `note: ${m.source_text.slice(0, 600)}` : ""}`,
    )
    .join("\n\n");

  const data = await gateway("/chat/completions", {
    model: resolveProvider().answerModel,
    messages: [
      {
        role: "system",
        content: `You are the person's own memory. Answer their question using ONLY the saved memories provided.
Never invent details. Reply in strict JSON:
{"answer":"one or two warm, direct sentences","confident":true|false,"memory_ids":["ids you used"]}
If several memories could match, set confident=false, say you found more than one possible match, and list their ids.
If nothing in the memories answers it, set confident=false and answer with an empty string.`,
      },
      { role: "user", content: `Question: ${question}\n\nSaved memories:\n${context}` },
    ],
    response_format: { type: "json_object" },
  });

  const raw = extractText(data);
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }
  return {
    answer: String(parsed["answer"] ?? "").trim(),
    confident: Boolean(parsed["confident"]),
    memoryIds: Array.isArray(parsed["memory_ids"]) ? parsed["memory_ids"].map(String) : [],
  };
}
