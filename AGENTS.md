<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# OBRU — AI Agent Instructions & Operating Rules

All AI agents (Antigravity, Lovable, Claude, Cursor, Copilot, etc.) working on this repository must read and strictly adhere to these instructions.

---

## 1. Mandatory Reading Before Action

Before proposing plans or modifying any files, agents must consult the core documentation:

* **Product Purpose & Scope**: Read [PRODUCT.md](PRODUCT.md) to understand what OBRU is, what it is NOT, and its core capture-to-action loop.
* **Architecture & Layers**: Read [ARCHITECTURE.md](ARCHITECTURE.md) to understand current state, target monorepo layout, and the AI/data pipelines.
* **UI & Styling Work**: Read [DESIGN.md](DESIGN.md) before modifying or creating components. Adhere strictly to the warm ember/stone OKLCH tokens and typography (`Instrument Serif`, `DM Sans`).
* **Auth, Storage & Data Work**: Read [SECURITY.md](SECURITY.md) before touching Supabase, API endpoints, or database queries.
* **Architectural Decisions**: Read [DECISIONS.md](DECISIONS.md) to understand settled design choices (ADR-001 through ADR-005).

---

## 2. Agent Operational Rules

1. **Inspect Existing Code First**: Always examine existing implementations, patterns, and utilities before writing new code.
2. **Plan Before Large Changes**: Produce a concrete implementation plan for major modifications, architectural shifts, or multi-file edits.
3. **Avoid Unrelated Refactors**: Stay strictly scoped to the user's specific request. Do not format, reorder, or refactor unrelated files or modules.
4. **Never Expose Secrets**: Never log, hardcode, or commit API keys, service-role tokens, or environment secrets to source control.
5. **Never Invent Functionality**: Implement strictly what is specified in product requirements. Do not add unrequested speculative features or third-party libraries.
6. **Strict Database Safety**:
   * The currently connected Supabase project (`obru-waitlist`, ID `habfgnlwedxklsworefl`) is **strictly waitlist infrastructure**. Under no circumstances should product tables, migrations, or test user data be deployed to this project.
   * Never execute destructive operations (`DROP TABLE`, `TRUNCATE`, bulk `DELETE`) without explicit, direct user approval.
7. **Verify Before Completion**:
   * Run the linter (`npm run lint` or `bun run lint`).
   * Run type checking (`npx tsc --noEmit`).
   * Run build validation (`npm run build` or `npm run build:dev`).
   * Report exact pass/fail outputs to the user.
8. **Commit Meaningful Checkpoints**: Commit working, clean increments with descriptive conventional commit messages.
