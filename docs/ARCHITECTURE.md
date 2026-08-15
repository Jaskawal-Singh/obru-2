# Obru architecture

Obru is a personal memory app built on TanStack Start with a Supabase backend.

## Core loop

```text
Capture → Upload → OCR → Understand → Save → Search → Answer
```

## Folder conventions

| Folder | Purpose |
|--------|---------|
| `src/routes/` | TanStack Start file-based routes. Every `.tsx` file is a page or layout. |
| `src/routes/_authenticated/` | Routes that require a signed-in user. |
| `src/lib/` | Business logic, server functions, and client utilities. |
| `src/lib/*.functions.ts` | `createServerFn` wrappers that routes/components import. |
| `src/lib/*.server.ts` | Server-only helpers (AI, OCR, domain services). |
| `src/components/` | Reusable UI components. |
| `src/integrations/supabase/` | Auto-generated Supabase clients and types. Do not edit by hand. |
| `docs/` | Human-readable documentation. |

## Key layers

### UI layer

Routes live in `src/routes/`. They are responsible for:
- rendering the interface
- collecting user input
- calling server functions through `useServerFn`
- showing loading, error, and empty states

They never talk directly to the AI provider or contain business rules.

### Server function layer

`src/lib/memories.functions.ts` exposes type-safe RPCs to the UI. Each function:
- validates input with Zod
- authenticates the caller via `requireSupabaseAuth`
- delegates to a domain service
- returns a plain serializable DTO

Server functions are intentionally thin. They do not contain AI prompts, OCR logic, or complex orchestration.

### Domain service layer

`src/lib/memory.service.ts` owns the capture-to-memory flow:
- `createMemoryRecord` — creates a placeholder memory with status `processing`
- `understandAndSaveMemory` — runs OCR, calls the AI model, computes embeddings, and updates the memory to `ready`
- `searchMemories` — performs semantic + keyword search and asks the AI to answer directly when appropriate

### AI / OCR adapters

`src/lib/ai.server.ts` is the only module that talks to the Lovable AI Gateway. It exposes:
- `understandCapture` — returns a structured understanding from text and/or an image
- `embed` — returns a vector for semantic search
- `answerFromMemories` — returns a direct answer based on retrieved memories

`src/lib/ocr.server.ts` is the only module that knows about OCR. Today it is a placeholder that returns empty text, so the vision-capable model reads the image directly. When a dedicated OCR provider is added, only this file changes.

### Data layer

Supabase provides:
- Authentication (managed by Lovable Cloud)
- `public.memories` — the memory records, one row per user per capture
- `public.memory_entities` — extracted entities (phone, email, address, etc.)
- `public.profiles` — user profile cache
- Storage bucket `captures` — original images
- `public.match_memories` — vector + keyword search function

Row-level security policies ensure users can only read and write their own data.

## Data flow

See [DATA_FLOW.md](DATA_FLOW.md) for a step-by-step capture walkthrough.

## Future seams

- Replace `ocr.server.ts` with a real provider without changing the rest of the app.
- Replace `ai.server.ts` with a different model or gateway without changing domain logic.
- Add a background queue for processing if volumes grow; the `status` column already supports pending/processing/ready/failed states.
