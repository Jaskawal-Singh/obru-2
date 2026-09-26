# OBRU — Security, Privacy & Integrity Architecture

> **Security Status Notice**
> - **CURRENT**: The connected Supabase project (`obru-waitlist`, ref: `habfgnlwedxklsworefl`) is strictly waitlist infrastructure containing only waitlist signups and user research data. It does not contain product data.
> - **PROPOSED**: Strict enterprise-grade personal privacy architecture with zero-trust AI handling, mandatory Row-Level Security, short-lived signed media access, and strict environment separation.
> - **NOT YET IMPLEMENTED**: End-to-end client-side encryption for sensitive documents, cryptographic media provenance hashing, and granular OAuth connector scopes.

---

## 1. Core Security Tenets

### 1.1 No Secrets in Source Control
* Environment variables containing credentials (`SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`, `OPENAI_API_KEY`, private tokens) must **never** be committed to Git.
* `.env`, `.env.local`, and sensitive configuration files are strictly `.gitignore`d.
* Automated CI/CD pipelines and pre-commit hooks must scan for secret leaks.

### 1.2 No Service-Role Key in Client Code
* The Supabase `service_role` key bypasses all Row-Level Security (RLS) policies.
* **Strict Prohibition**: The `service_role` key must **never** be imported, referenced, or bundled into client-facing bundles (browser or mobile app).
* Only public/anon keys (`VITE_SUPABASE_PUBLISHABLE_KEY`) are permitted in client builds. Server functions and edge functions that require elevated privileges must execute exclusively in secure server environments.

### 1.3 Row-Level Security (RLS) Required for All User Data
* Every table created in PostgreSQL must have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` applied by default.
* Every policy must strictly enforce user tenancy via `auth.uid()`:
  ```sql
  -- Example standard tenant isolation policy
  CREATE POLICY "Users access own memories"
    ON public.memories
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
  ```
* Anonymous (`anon`) role access to product memories, entities, or files is completely forbidden.

### 1.4 Personal Memory Data is Private by Default
* Memories, captured documents, receipts, and personal notes represent sensitive personal data.
* No memory record or entity is public by default. Sharing or exporting requires explicit, deliberate user action with cryptographic token generation.

### 1.5 Signed & Private File Access
* Supabase Storage buckets (such as `captures`) must be marked **private**.
* Files are uploaded to user-scoped paths (`<user_id>/<uuid>.<ext>`).
* Client viewing or server-side OCR processing must use short-lived signed URLs (expiring in 5 to 15 minutes), preventing persistent public URL scraping.

### 1.6 AI Output is Untrusted Input
* Outputs returned by Large Language Models (LLMs) and vision APIs are treated as untrusted external user input.
* All AI outputs must undergo strict runtime schema validation (e.g. Zod parsing) before being written to PostgreSQL.
* Content rendered in the UI must be sanitized to protect against prompt-injection-driven Cross-Site Scripting (XSS).

### 1.7 AI Facts Require Ground-Truth Validation
* AI extraction can hallucinate or misread numbers (such as invoice totals, warranty dates, or serial numbers).
* The data model preserves the distinction between:
  1. **Ground Truth**: The raw user input or original document image.
  2. **Inferred Context**: AI-extracted metadata, candidate entities, and summaries.
* Critical user actions (such as paying a bill or scheduling an expiration) must clearly surface the ground-truth document for user confirmation.

### 1.8 Provenance Preservation
* Every memory record must retain its provenance chain:
  * Original capture media path and cryptographic hash (SHA-256).
  * Ingestion source channel (Camera, Share Sheet, Inbound Email).
  * Extraction pipeline version and model identifier.
  * Audit timestamp of capture and last modification.

### 1.9 Least Privilege for External Integrations
* Connectors to third-party services (Apple Photos, Google Drive, WhatsApp, Slack) must request strictly the minimal scopes necessary for ingestion.
* Refresh tokens and OAuth secrets must be stored encrypted at rest with per-tenant encryption keys.

### 1.10 Strict Environment Separation
* **Waitlist Infrastructure (`obru-waitlist`)**: Hosts only waitlist records and early user feedback. Under no circumstances should product tables or test user data be deployed to this instance.
* **OBRU Development Database**: A dedicated Supabase project to be provisioned for active feature development, schema migrations, and synthetic testing.
* **OBRU Production Database**: Separate, hardened production instance with point-in-time recovery (PITR) and restricted administrative access.
