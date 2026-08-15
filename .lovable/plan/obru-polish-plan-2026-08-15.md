# Obru polish plan

## Goal
Make the MVP production-cleaner: split the AI pipeline into a proper domain layer, add asynchronous upload + processing status, introduce an OCR abstraction for future upgrades, and document the codebase so it is easy to understand and extend.

## Scope
1. **AI / domain architecture refactor**
   - Move orchestration out of `memories.functions.ts` into a new domain service (`src/lib/memory.service.ts`).
   - `memories.functions.ts` stays a thin wrapper: validates input, calls the service, returns data.
   - `ai.server.ts` stays the AI-provider adapter; add a thin `ocr.server.ts` adapter.
   - New flow: `UI → createServerFn → domain service → OCR/AI → database`.

2. **Async upload + processing status**
   - Create a `memory_uploads` table with `status` (pending → uploaded → processing → ready → failed).
   - Capture flow: upload the image first, return an upload id, then background-process understanding and save the final memory.
   - For the MVP, keep the same user-facing experience but show honest progress (“Uploading…”, “Understanding…”, “Saving…”).
   - If processing fails, the upload row keeps the error and the user can retry.

3. **OCR layer**
   - Add `src/lib/ocr.server.ts` with an `extractTextFromImage(imageUrl): Promise<string>` interface.
   - Default implementation returns an empty string (placeholder) so the AI still uses the image directly, but the seam is ready for a real OCR provider or local model later.
   - Pipe OCR text into the understanding prompt as additional context.

4. **Environment variables**
   - Add `.env.example` listing the variables needed for local development and how to fill them.
   - Ensure `LOVABLE_API_KEY` is provisioned via the AI gateway tool.
   - Keep using existing `VITE_SUPABASE_*` / `SUPABASE_*` variables; do not rename them.

5. **Documentation**
   - `docs/ARCHITECTURE.md` — system overview, data flow, folder conventions.
   - `docs/DEVELOPMENT.md` — local setup, env vars, common commands.
   - `docs/DATA_FLOW.md` — capture → upload → OCR → understand → save → search.

6. **UI/UX polish**
   - Add a progress/loading state on the capture button that reflects the real upload + processing phases.
   - Add a subtle retry button if processing fails.
   - Keep the existing calm, premium visual style.

## Out of scope
- Replacing the AI provider.
- Adding real-time OCR provider integration.
- Adding new routes or public sharing.
- Subscription/billing.

## Verification
- Run `bun run build:dev` to confirm the build passes.
- Open the capture flow in the preview and verify the upload + processing states appear.
- Confirm the database migration applies cleanly.
