# Local development

## Prerequisites

- Node.js 20+ (or use `bun`)
- A Lovable Cloud project with Supabase enabled

## Getting started

1. Clone the repository.
2. Copy the environment template for non-secret values:

   ```sh
   cp .env.example .env
   ```

3. Fill in the Supabase values from your Lovable Cloud project settings.
   The `LOVABLE_API_KEY` is **not** added here — it is a managed secret.
4. Install dependencies:

   ```sh
   bun install
   ```

5. Run the dev server:

   ```sh
   bun run dev
   ```

   The app opens at `http://localhost:8080`.

## Environment variables

| Variable | Used in | How to get it |
|----------|---------|---------------|
| `VITE_SUPABASE_URL` | Browser + SSR | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser + SSR | Supabase publishable/anon key |
| `VITE_SUPABASE_PROJECT_ID` | Browser | Supabase project reference ID |
| `SUPABASE_URL` | Server functions | Same as `VITE_SUPABASE_URL` |
| `SUPABASE_PUBLISHABLE_KEY` | Server functions | Same as `VITE_SUPABASE_PUBLISHABLE_KEY` |
| `SUPABASE_SERVICE_ROLE_KEY` | Server functions | Service role key (server-only) |
| `LOVABLE_API_KEY` | Server functions | Managed secret by Lovable AI Gateway. Not added to `.env`. |

## Using your own AI key locally

`LOVABLE_API_KEY` is a managed secret that only exists inside the Lovable
environment — it cannot be copied out and used on your machine. For local
development, point the app at your own provider instead. The AI layer
(`src/lib/ai.server.ts`) resolves a provider in this order:

1. `OPENAI_API_KEY` (+ optional `OPENAI_BASE_URL`) — OpenAI directly
2. `AI_API_KEY` + `AI_BASE_URL` — any OpenAI-compatible provider
   (OpenRouter, Groq, Together, a local Ollama at `http://localhost:11434/v1`, …)
3. `LOVABLE_API_KEY` — Lovable AI Gateway (used automatically in the hosted app)

Minimal local `.env` addition:

```sh
OPENAI_API_KEY=sk-...
```

Model ids differ between providers, so they are overridable:

| Variable | Default (OpenAI) | Default (Lovable) |
|----------|------------------|-------------------|
| `AI_UNDERSTAND_MODEL` | `gpt-4o-mini` | `google/gemini-3.6-flash` |
| `AI_ANSWER_MODEL` | `gpt-4o-mini` | `google/gemini-3.6-flash` |
| `AI_EMBED_MODEL` | `text-embedding-3-small` | `openai/text-embedding-3-small` |

Note: embeddings must stay 1536-dimensional to match the `memories.embedding`
column. `text-embedding-3-small` satisfies this.

**Never** put `SUPABASE_SERVICE_ROLE_KEY` or `LOVABLE_API_KEY` in `.env` values that are exposed to the browser. `VITE_*` variables are the only ones meant for the client. `LOVABLE_API_KEY` is handled as a managed secret and is read from `process.env['LOVABLE_API_KEY']` at runtime.

## Common commands

```sh
bun run dev          # Start the dev server
bun run build        # Production build
bun run build:dev    # Development build (also runs SSR checks)
bun run lint         # Run ESLint
bun run format       # Run Prettier
```

## Backend access

This project uses Lovable Cloud for the backend. You manage the database through Lovable Cloud tooling rather than the Supabase dashboard directly. Use the Lovable Cloud backend tools to run migrations, inspect tables, or query data.

## Troubleshooting

- **Build fails with a missing `@/integrations/supabase/*` file**: Lovable Cloud must be enabled.
- **AI calls fail**: confirm `LOVABLE_API_KEY` is set. Lovable provisions it automatically; if it is missing, ask the AI Gateway tool to create one.
- **Database permission errors**: every new table needs GRANT statements and RLS policies. See `supabase--migration` tooling.
- **Upload fails**: check that the `captures` storage bucket exists and that the user is authenticated.
