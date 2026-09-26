# OBRU Engineering Rules (Antigravity Operational Constraints)

These rules govern Antigravity's autonomous and interactive execution within `obru-2`.

---

## 1. Supabase & Database Safeguards

* **Waitlist Isolation**: The currently connected Supabase project (`obru-waitlist`, ref: `habfgnlwedxklsworefl`) contains only waitlist and research data. **DO NOT** create tables, run migrations, alter schema, or insert test product data into this database.
* **Read-Only Mode on Current Project**: Keep all interactions with `obru-waitlist` strictly non-destructive and read-only.
* **Destructive Command Ban**: Never run `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, or unconstrained `DELETE` without explicit human authorization.
* **RLS Mandatory**: Every new PostgreSQL table must have Row-Level Security (`ENABLE ROW LEVEL SECURITY`) and tenant isolation policies (`auth.uid() = user_id`).

---

## 2. Architectural Boundaries

* **Data Flow Direction**: `UI Component → Server Function (RPC) → Domain Service → AI/Data Provider Adapter`.
* **Thin Server Functions**: Server functions (`*.functions.ts`) must only validate inputs (Zod) and authenticate sessions before delegating to domain services (`*.service.ts`).
* **Seams for External Services**: AI interactions and OCR must remain isolated inside adapter modules (`ai.server.ts`, `ocr.server.ts`).
* **No Client Secrets**: Never import `SUPABASE_SERVICE_ROLE_KEY` or raw AI credentials into client-side code (`src/routes/` or `src/components/`).

---

## 3. Design System & Aesthetics

* **Design Parity**: Maintain the exact warm glowing visual aesthetic, colors, and typography of `obru-waitlist`.
* **OKLCH Native**: All color definitions must use the `oklch()` format (e.g. `--primary: oklch(0.52 0.14 46.5)`, `--glow: oklch(0.66 0.15 58)`).
* **Typography Pairing**:
  * Headings & Display: `Instrument Serif` (`font-display`).
  * Body & UI: `DM Sans` (`font-sans`).
* **Mobile-First Capture**: Prioritize single-tap camera/photo capture, bottom floating triggers, and zero-organization workflows.

---

## 4. Engineering Discipline

* **No Unrequested Dependencies**: Never install new npm packages unless explicitly approved or required by the task.
* **No Speculative Features**: Build strictly what was requested. Avoid unprompted refactoring of unrelated components.
* **Verification**: Always run `npm run lint`, TypeScript checks (`npx tsc --noEmit`), and `npm run build` where appropriate before concluding a turn.
