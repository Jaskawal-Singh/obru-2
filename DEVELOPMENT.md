# OBRU — Local Development Guide

> **Environment Notice**
> - **CURRENT**: TanStack Start single-app prototype running on Node.js 20+ or Bun.
> - **WAITLIST DATABASE WARNING**: The connected Supabase project `obru-waitlist` (`habfgnlwedxklsworefl`) is **waitlist infrastructure only**. Do not point local development write operations or schema migrations to this database. A dedicated OBRU development Supabase project will be provisioned for product data.
> - **NOT YET IMPLEMENTED**: Monorepo package linking (`pnpm` / `bun` workspaces), React Native mobile local development, and local Dockerized Supabase CLI container orchestration.

---

## 1. Prerequisites

* **Node.js**: `v20.0.0` or higher (`v22.x` recommended) or **Bun**: `v1.1+`
* **Package Manager**: `npm` (v10+) or `bun`

---

## 2. Getting Started

### 2.1 Clone and Install Dependencies
From the repository root (`obru-2`):

```sh
# Using npm
npm install

# Or using bun
bun install
```

### 2.2 Configure Environment Variables
Copy the template to create a local `.env` file:

```sh
cp .env.example .env
```

| Variable | Target Scope | Description |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Client & Server | Supabase project URL (OBRU development project) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client & Server | Supabase public/anon key |
| `VITE_SUPABASE_PROJECT_ID` | Client | Supabase project reference identifier |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Only** | Supabase service role key (never expose to client) |
| `OPENAI_API_KEY` | **Server Only** | Optional: direct OpenAI key for local development |
| `AI_API_KEY` + `AI_BASE_URL` | **Server Only** | Optional: alternate OpenAI-compatible provider (Groq, OpenRouter, Ollama) |
| `LOVABLE_API_KEY` | **Server Only** | Managed secret inside Lovable Cloud environment |

> [!CAUTION]
> **Never commit your `.env` file to source control.** Ensure `SUPABASE_SERVICE_ROLE_KEY` and AI keys are never prefixed with `VITE_` or imported into client components.

---

## 3. Local AI Configuration

For local development outside of the hosted Lovable Cloud environment, `src/lib/ai.server.ts` automatically falls back in this order:

1. **`OPENAI_API_KEY`** (+ optional `OPENAI_BASE_URL`): Uses OpenAI directly.
2. **`AI_API_KEY`** + **`AI_BASE_URL`**: Any OpenAI-compatible gateway (OpenRouter, Groq, local Ollama at `http://localhost:11434/v1`).
3. **`LOVABLE_API_KEY`**: Lovable AI Gateway (used automatically in hosted staging/preview).

Model overrides can be configured via:
* `AI_UNDERSTAND_MODEL` (default: `gpt-4o-mini` or `google/gemini-2.5-flash`)
* `AI_ANSWER_MODEL` (default: `gpt-4o-mini` or `google/gemini-2.5-flash`)
* `AI_EMBED_MODEL` (default: `text-embedding-3-small`, 1536 dimensions)

---

## 4. Common Scripts

```sh
# Start local development server (Vite + Nitro)
npm run dev

# Run ESLint validation
npm run lint

# Run code formatting check / fix
npm run format

# Run development build (with SSR validation)
npm run build:dev

# Production build
npm run build

# Preview production build locally
npm run preview
```

The local development server launches by default at:
`http://localhost:8080` (or the next available port).

---

## 5. Backend & Database Strategy

* **Waitlist Database**: The `obru-waitlist` database must remain untouched.
* **Product Database**: Once the dedicated OBRU development Supabase project is created:
  1. Update `VITE_SUPABASE_URL` and keys in `.env`.
  2. Apply initial product schema migrations.
  3. Verify RLS policies and storage bucket configurations.
