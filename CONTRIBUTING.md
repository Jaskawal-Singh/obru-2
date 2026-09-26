# Contributing to OBRU

Welcome to the OBRU engineering repository (`obru-2`). This document outlines guidelines and workflow expectations for contributors and agents.

---

## 1. Guiding Principles

1. **Safety First**: Never perform destructive database actions (`DROP`, `TRUNCATE`, bulk deletions) without explicit human consent.
2. **Infrastructure Boundary**: The currently connected Supabase project (`obru-waitlist`) is **strictly waitlist infrastructure**. Never add product tables, run migrations, or write test data to it.
3. **Respect Architectural Layers**: Follow the established data flow:
   `UI → Server Functions → Domain Services → AI / Data Adapters`
   Do not introduce tight coupling across layer boundaries.
4. **Plan Before Major Changes**: Major refactors, domain model adjustments, or new package introductions must be proposed and approved via an implementation plan or ADR update before execution.

---

## 2. Development Workflow

### 2.1 Branching Strategy
* `main`: Stable, deployable branch reflecting current active prototype and documentation.
* Feature branches: `feat/<feature-name>`, `fix/<issue-name>`, or `chore/<task-name>`.
* Keep branch history clean and avoid force-pushing rewritten history to remote shared branches.

### 2.2 Commit Message Standards
Follow standard conventional commits:
* `feat: add hybrid search reranking pipeline`
* `fix: correct bounding box parsing in OCR seam`
* `docs: record ADR-006 for storage retention`
* `refactor: extract Zod validation schemas into shared contract`
* `chore: update dependencies`

---

## 3. Code Standards & Verification

Before opening a pull request or marking any engineering turn complete, verify:

1. **Lint**: Run `npm run lint` or `bun run lint` (ensure zero errors).
2. **Typecheck**: Verify TypeScript validity (`npx tsc --noEmit`).
3. **Build**: Run `npm run build` or `npm run build:dev` to ensure SSR and client builds succeed.
4. **Formatting**: Run `npm run format` (Prettier).

---

## 4. Architectural Boundaries Checklist

When modifying code, ensure:
* [ ] No secrets or sensitive tokens (`SUPABASE_SERVICE_ROLE_KEY`, AI keys) are added to client-side code or committed to Git.
* [ ] New database tables are accompanied by SQL migration files with `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` and strict `auth.uid()` tenant policies.
* [ ] AI outputs are parsed using runtime validation (Zod schemas) before persistence.
* [ ] UI elements respect the design system tokens (`oklch` colors, `Instrument Serif` headers, `DM Sans` text).
