# OBRU — Architectural Decision Records (ADRs)

This document chronicles significant architectural and product engineering decisions for the OBRU platform.

---

## ADR Index

| ADR ID | Title | Status | Date |
| :--- | :--- | :--- | :--- |
| [ADR-001](#adr-001-keep-existing-prototype-as-starting-codebase) | Keep Existing Lovable/TanStack/Supabase Prototype as Starting Codebase | **Accepted** | 2026-09-17 |
| [ADR-002](#adr-002-use-obru-2-as-active-engineering-repository) | Use `obru-2` as Active Engineering Repository | **Accepted** | 2026-09-17 |
| [ADR-003](#adr-003-supabase-as-primary-backend-for-mvpearly-product) | Supabase as Primary Backend for MVP/Early Product | **Accepted** | 2026-09-17 |
| [ADR-004](#adr-004-isolate-waitlist-infrastructure-from-product-database) | Isolate `obru-waitlist` Infrastructure from Product Database | **Accepted** | 2026-09-17 |
| [ADR-005](#adr-005-mobile-first-architecture-with-shared-backend) | Mobile-First Architecture with Shared Backend for Mobile & Web | **Decided (Pending Implementation)** | 2026-09-17 |

---

## ADR-001: Keep Existing Prototype as Starting Codebase

### Status
**Accepted**

### Context
An initial functional prototype was scaffolded using Lovable, TanStack Start (React 19, Vite, Nitro), Tailwind CSS v4, and Supabase client libraries. The prototype implements core capture UI, server functions, AI understanding orchestration seams, and basic memory search routes.

### Decision
We will build upon the existing prototype rather than discarding it and rewriting from scratch. The existing code contains valuable layout primitives, server function mechanics, and design tokens that accelerate initial velocity.

### Consequences
* **Positive**: Fast iteration speed; retains working UI components and client-server wiring.
* **Neutral / Effort Required**: The codebase will need systematic refactoring over time into the target monorepo structure (`apps/`, `packages/`).

---

## ADR-002: Use `obru-2` as Active Engineering Repository

### Status
**Accepted**

### Context
The workspace contains multiple directories, including `obru-waitlist` (the marketing and waitlist portal) and `obru-2` (the product prototype).

### Decision
`obru-2` is designated as the sole active repository for core OBRU engineering, application code, and technical documentation. All new features, monorepo migrations, and product implementations will occur within `obru-2`.

### Consequences
* **Positive**: Clear separation of concerns between marketing/waitlist operations and active core product development.
* **Mitigation**: Changes in `obru-waitlist` are frozen except for standalone marketing updates.

---

## ADR-003: Supabase as Primary Backend for MVP/Early Product

### Status
**Accepted**

### Context
OBRU requires authentication, relational persistence, vector embeddings (`pgvector`), secure object storage for media captures, and edge execution with fast time-to-market.

### Decision
Supabase (managed PostgreSQL, GoTrue Auth, Storage, and Edge Functions) remains the foundational backend platform for the MVP and early product lifecycle.

### Consequences
* **Positive**: Native `pgvector` support, unified SQL migrations, row-level security (RLS) enforcement out of the box, and low operational overhead.
* **Caution**: Strict discipline must be maintained to avoid vendor lock-in by isolating Supabase interactions behind repository and domain service abstractions.

---

## ADR-004: Isolate Waitlist Infrastructure from Product Database

### Status
**Accepted**

### Context
The currently connected Supabase project (`obru-waitlist`, ID `habfgnlwedxklsworefl`) contains active marketing waitlist signups and user research survey responses. It currently contains only 2 tables (`waitlist_signups`, `waitlist_research`), no storage buckets, and no product tables.

### Decision
The existing `obru-waitlist` project will remain strictly isolated as waitlist infrastructure. A separate, dedicated OBRU development Supabase project will be provisioned for product database development and testing before any product schema or migrations are applied.

### Consequences
* **Positive**: Complete zero-risk isolation of real waitlist user records from experimental product schema migrations, test data, and development churn.
* **Requirement**: No product migrations, tables, or storage buckets will be created on `habfgnlwedxklsworefl`.

---

## ADR-005: Mobile-First Architecture with Shared Backend

### Status
**Decided (Pending Implementation)**

### Context
OBRU's primary value proposition ("Take things I don't want to deal with right now") requires sub-second ambient capture via mobile cameras, share sheets, and on-the-go access. While a web prototype exists today, mobile is the dominant user paradigm.

### Decision
OBRU is architected mobile-first. A unified backend and shared domain packages (`packages/core`, `packages/contracts`, `packages/validation`) will power both the primary native mobile application (iOS and Android via React Native/Expo) and the web application.

### Consequences
* **Status**: Decided as target architecture; implementation will commence in the upcoming phases.
* **Positive**: Ensures cross-platform consistency and zero duplication of core domain logic, AI parsing routines, and validation rules.
