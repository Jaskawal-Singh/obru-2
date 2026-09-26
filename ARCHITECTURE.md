# OBRU — System Architecture

> **System Boundary Notice**
> - **CURRENT Repository State**: Monolithic TanStack Start application in `obru-2` with file-based routes (`src/routes`), server functions (`src/lib`), and Supabase client integration.
> - **CURRENT Supabase State**: The connected Supabase project (`obru-waitlist`, ref: `habfgnlwedxklsworefl`) is **strictly waitlist infrastructure** hosting only `waitlist_signups` and `waitlist_research` tables. It contains zero product data, zero storage buckets, and zero vector indexes.
> - **PROPOSED Architecture**: Modular monorepo with cross-platform clients (Web & Mobile), shared core packages, and a dedicated OBRU development/production Supabase backend.
> - **NOT YET IMPLEMENTED**: Monorepo packages extraction, mobile application, dedicated OBRU database schema, pgvector vector matching in product DB, background queue workers, and external connector pipelines.

---

## 1. System Overview & Evolution

```mermaid
graph TD
    subgraph Current_Prototype ["CURRENT (Prototype in obru-2)"]
        WebProto["Web Client (TanStack Start + React 19)"]
        ServerFns["Server Functions (src/lib/*.functions.ts)"]
        DomainSvc["Domain Service (src/lib/memory.service.ts)"]
        AIAdapters["AI / OCR Server (src/lib/ai.server.ts)"]
        WaitlistDB[("Supabase: obru-waitlist (WAITLIST ONLY)")]
        
        WebProto --> ServerFns
        ServerFns --> DomainSvc
        DomainSvc --> AIAdapters
    end

    subgraph Proposed_Architecture ["PROPOSED (Target Modular Architecture)"]
        AppWeb["apps/web (Next.js or TanStack Start)"]
        AppMobile["apps/mobile (React Native / Expo)"]
        
        PkgCore["packages/core (Domain Engine)"]
        PkgContracts["packages/contracts (API & Schema Types)"]
        PkgValidation["packages/validation (Zod Schemas)"]
        PkgAI["packages/ai (Multi-provider Abstraction)"]
        PkgTokens["packages/design-tokens (OKLCH, Typography)"]
        
        ProductDB[("Dedicated OBRU Supabase (Auth, PG, Vector, Storage)")]
        EdgeFn["supabase/functions (Async Ingestion & Webhooks)"]
        
        AppWeb & AppMobile --> PkgTokens
        AppWeb & AppMobile --> PkgContracts
        AppWeb & AppMobile --> PkgCore
        PkgCore --> PkgAI
        PkgCore --> PkgValidation
        PkgCore --> ProductDB
        EdgeFn --> PkgCore
    end
```

---

## 2. Target Workspace Directory Layout

The target codebase will transition from a single web app into an organized monorepo workspace:

```text
obru/
├── apps/
│   ├── web/                     # Web application (SSR, desktop review, dashboard)
│   └── mobile/                  # Native mobile app (iOS & Android via React Native/Expo)
│
├── packages/
│   ├── core/                    # Core business logic, domain services, orchestration
│   ├── contracts/               # Shared API DTOs, database models, event definitions
│   ├── validation/              # Zod validation schemas shared across client & server
│   ├── ai/                      # AI abstraction layer, provider drivers, embeddings, prompts
│   └── design-tokens/           # Design system tokens (colors, typography, radii, animations)
│
├── supabase/
│   ├── migrations/              # Deterministic database migrations (SQL)
│   ├── functions/               # Supabase Edge Functions (webhooks, background tasks)
│   └── seed/                    # Development seed fixtures and synthetic test cases
│
└── docs/                        # Specifications, architectural decision records, security policies
```

---

## 3. Target Platform Architecture

OBRU is mobile-first, but ensures parity across all user touchpoints by binding clients to a unified backend and shared domain model:

```text
┌─────────────────────────────────────────────────────────────┐
│                       Client Layer                          │
│   iOS Native (Share Sheet, Camera, Local Cache)             │
│   Android Native (Share Intent, Camera, Local Cache)        │
│   Web Application (Desktop review, search, bulk actions)    │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTPS / RPC / WebSockets
┌──────────────────────────────▼──────────────────────────────┐
│                    Shared OBRU Backend                      │
│   - Supabase Auth (JWT session management)                  │
│   - Domain Services (Capture, Entity Resolution, Memory)    │
│   - Supabase Edge Functions (Async enrichment, webhooks)    │
│   - PostgreSQL with Row Level Security (RLS)                │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Target Backend Architecture

The backend utilizes PostgreSQL managed through a **dedicated OBRU Supabase project** (distinct from the `obru-waitlist` infrastructure):

* **PostgreSQL Engine**: Postgres 15+ with strict typing and relational constraints.
* **Supabase Auth**: Passwordless OTP, Passkeys/OAuth, and native mobile Apple/Google auth.
* **Row Level Security (RLS)**: Mandatory multi-tenant isolation guaranteeing every record is scoped strictly to `auth.uid()`.
* **Supabase Storage**:
  * Private bucket `captures`: stores original raw images and media documents.
  * Signed URLs with short expiration windows (e.g. 5–15 minutes) for viewing and AI inference.
* **pgvector Extension**:
  * High-dimensional vector indexing (`HNSW` or `IVFFlat`) over 1536-dimensional embeddings.
* **Edge Functions & Asynchronous Jobs**:
  * Edge Functions handle external webhooks and asynchronous media pipelines.
  * Multi-stage pipeline prevents blocking client capture responses while running OCR and deep LLM extraction.

---

## 5. Target AI & Processing Architecture

The AI subsystem strictly decouples application logic from specific LLM providers via an abstraction interface:

```mermaid
flowchart LR
    A["UI Layer"] --> B["Application / Domain Service"]
    B --> C["AI Abstraction Interface"]
    C --> D["Provider Adapter"]
    D --> E1["OpenAI (gpt-4o, text-embedding-3)"]
    D --> E2["Gemini (gemini-2.5-flash)"]
    D --> E3["Local / Self-hosted (Ollama / vLLM)"]
```

1. **UI Layer**: Captures intent, triggers actions, and presents structured facts.
2. **Domain Service (`memory.service.ts`)**: Orchestrates persistence, validation, state transitions, and retrieval logic.
3. **AI Abstraction (`packages/ai`)**: Defines vendor-neutral capabilities:
   * `understandCapture(media, context): Promise<MemoryStructured>`
   * `embed(text): Promise<number[]>`
   * `answerFromMemories(query, memories): Promise<AnswerWithCitations>`
4. **Provider Adapter**: Handles concrete provider SDKs, retry loops, rate limits, and fallback logic.

---

## 6. Target Retrieval Pipeline

Retrieval combines multiple search modalities into a unified ranking step to deliver precise recall:

```mermaid
flowchart TD
    Q["User Query"] --> Parse["Query Parsing & Expansion"]
    Parse --> Lexical["Lexical Search (Postgres FTS / BM25)"]
    Parse --> Vector["Semantic Search (pgvector Cosine/L2)"]
    Parse --> Metadata["Structured Metadata Filter (Dates, Tags, Status)"]
    Parse --> Entity["Entity Matching (People, Places, Serial #)"]
    
    Lexical & Vector & Metadata & Entity --> Merge["Candidate Pool Fusion"]
    Merge --> Rerank["Reranking & Context Selection"]
    Rerank --> Gen["Grounded Answer Generation + Provenance Links"]
```

* **Lexical Search**: Handles exact keyword matches, SKU numbers, product names, and serial numbers.
* **Semantic Search**: Handles conceptual and semantic similarity for fuzzy queries.
* **Structured Filtering**: Restricts candidates by user-specified or inferred date bounds, categories, or active commitments.
* **Entity Matching**: Discovers memories sharing common entity identifiers (e.g., all documents belonging to "MacBook Pro").
* **Reranker & Synthesis**: Orders top-k candidates and feeds them with ground-truth citations to generate deterministic answers.

---

## 7. Target Domain Model

The core schema revolves around rich relational entities:

```text
┌──────────────┐       1:N       ┌────────────────────────┐
│     User     ├─────────────────►         Memory         │
└──────────────┘                 └───────────┬────────────┘
                                             │
                       ┌─────────────────────┼────────────────────┐
                       │ 1:N                 │ 1:N                │ 1:N
              ┌────────▼────────┐   ┌────────▼────────┐   ┌───────▼────────┐
              │     Entity      │   │ Relationship    │   │ Responsibility │
              │ (Person/Place/  │   │ (Connection to  │   │ (Warranty/Bill/│
              │  Device/Vendor) │   │  other Memory)  │   │  Expiry Action)│
              └─────────────────┘   └─────────────────┘   └────────────────┘
                       ▲
                       │
              ┌────────┴────────┐
              │   Source /      │
              │   Provenance    │
              │ (Capture Media/ │
              │  Origin App)    │
              └─────────────────┘
```

1. **User**: Account identity, tenant boundary, and personal preferences.
2. **Memory**: The atomic record of captured cognitive context (raw input, summary, structured JSON, embeddings, and processing state).
3. **Entity**: Distinct real-world concepts extracted from memories (e.g., a person, phone number, vehicle, appliance, or vendor).
4. **Relationship**: Directed connections between memories and entities (e.g., "Receipt relates to MacBook Pro").
5. **Responsibility**: Actionable obligations derived from memories (e.g., "Return policy expires on Oct 12", "Car inspection due November").
6. **Integration**: Third-party connected services (Google Drive, Apple Photos, WhatsApp, email inbox).
7. **Source / Provenance**: Auditable record of origin (file SHA-256 hash, raw image path, capture timestamp, original client metadata).

---

## 8. Target Integration Architecture

External context flows into OBRU through a normalized ingestion gate:

```mermaid
sequenceDiagram
    participant Ext as External App (Email / WhatsApp / Share)
    participant Gate as Authorized Connector / Share Sheet
    participant Ingest as Normalized Ingestion Gateway
    participant Pipe as Memory Pipeline (OCR → AI → Vector)
    participant DB as OBRU Product Database

    Ext->>Gate: User shares document / sends message
    Gate->>Ingest: Authenticate user & post raw payload
    Ingest->>DB: Write raw capture record (status: pending)
    Ingest->>Pipe: Dispatch async processing job
    Pipe->>Pipe: Extract OCR & infer structured entities
    Pipe->>Pipe: Compute vector embedding
    Pipe->>DB: Update memory (status: ready, entities, vectors)
```

* **Least Privilege**: External connectors only receive ingest-only scopes.
* **Normalization**: All inputs convert into a standard `RawCapture` interface regardless of origin.
* **Idempotency**: Hash-based deduplication ensures duplicate shares do not clutter user context.
