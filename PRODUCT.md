# OBRU — Product Specification

> **Status Reference**
> - **CURRENT**: TanStack Start + Supabase prototype in `obru-2` providing single-shot text/image capture, AI understanding, and basic memory search.
> - **PROPOSED**: Cross-platform, mobile-first ambient intelligence and personal memory system with deep entity graph, multi-modal ingestion, and actionable intelligence.
> - **NOT YET IMPLEMENTED**: Mobile apps (React Native / iOS / Android), external integrations, push notifications, voice transcription, automated reminder triggers, and proactive context surface.

---

## 1. The Core Job

```text
"Take things I don't want to deal with or remember right now,
understand them, and make them easy to find and act on later."
```

Modern life bombards individuals with fragmented context: receipts, warranties, book recommendations, medical follow-ups, scribbled notes, lease agreements, flight details, and spontaneous thoughts. People capture photos or text as a cognitive offload mechanism, but existing tools demand manual filing, tagging, and folder hierarchies.

**OBRU removes the burden of organization.** You throw whatever comes your way into OBRU; the system understands what it is, extracts its meaning, connects it to related people and responsibilities, and makes it discoverable and actionable the moment you need it.

---

## 2. The Core Loop

```mermaid
flowchart LR
    A["1. Capture"] --> B["2. Understand"]
    B --> C["3. Connect"]
    C --> D["4. Remember"]
    D --> E["5. Retrieve"]
    E --> F["6. Act"]
```

1. **Capture**: Frictionless ingestion of any input (photo, receipt, voice note, screenshot, document, clipboard paste, or message share). Time-to-capture is sub-second.
2. **Understand**: Multi-modal AI and OCR extract structured facts, key entities, dates, categories, obligations, and intent without requiring manual input.
3. **Connect**: Link the new memory to existing knowledge (people, companies, previous purchases, existing projects, or ongoing responsibilities).
4. **Remember**: Store the memory with rich vector embeddings, full-text indexes, and structured relational metadata in secure personal storage.
5. **Retrieve**: Natural-language hybrid retrieval (semantic search + lexical search + structured filters) finds memories even with vague, imprecise queries.
6. **Act**: Transform retrieved context into direct answers, proactive notifications, phone calls, calendar events, or follow-ups.

---

## 3. What OBRU Is

* **Mobile-First**: Optimized for on-the-go interactions, instant camera access, device share sheets, and quick thumb gestures.
* **Cross-Platform**: Accessible anywhere you are—mobile (iOS/Android) for ambient capture and web for deep review and management.
* **A Personal Memory & Context System**: A private, durable cognitive extension that retains your personal history, commitments, and documents.
* **Designed for Near-Zero Organization**: No required folders, no mandatory tagging, and no rigid schema. OBRU infers structure so you don't have to build it.
* **Eventually Available From Outside the App**: Seamless entry points via system share extensions, email forwarding, messaging bots, and browser extensions.

---

## 4. What OBRU Is NOT

* **NOT a warranty-only application**: While it excels at tracking warranties and receipts, that is merely one capability of general memory capture.
* **NOT merely a notes application**: Notes apps require active authoring, styling, and categorization. OBRU handles passive, raw, messy artifacts.
* **NOT merely a photo application**: Photos store pixels; OBRU extracts semantics, obligations, and actionable details from images.
* **NOT merely a second-brain chatbot**: OBRU is grounded in your deterministic, verifiable personal records—not a generic conversational LLM hallucinating advice.
* **NOT an all-in-one clone of existing productivity apps**: It does not aim to replace Notion, Jira, or Google Calendar, but rather feeds structured context into your life and workflows.

---

## 5. Feature Status Matrix

| Capability | Current State (`obru-2`) | Proposed Target | Implementation Status |
| :--- | :--- | :--- | :--- |
| **Image & Text Capture** | Web camera snapshot & text field | Native camera, multi-image, audio, share sheet | **Prototype Web Ingestion** |
| **OCR Text Extraction** | Client image upload; placeholder OCR seam | Cloud/device OCR pipeline (PaddleOCR/Vision API) | **NOT YET IMPLEMENTED** (placeholder seam) |
| **AI Understanding** | Lovable AI / OpenAI structured JSON extraction | Multi-modal pipeline with prompt caching & entity resolution | **Prototype Active** |
| **Vector Embeddings** | `text-embedding-3-small` (1536 dim) | Hybrid pgvector + lexical BM25 indexing | **Prototype Schema Defined** |
| **Entity & Relation Graph** | Basic `memory_entities` table schema | Knowledge graph connecting memories, people, and objects | **NOT YET IMPLEMENTED** |
| **Hybrid Search & Q&A** | Basic SQL vector match + LLM synthesis | Reranked hybrid search + citations & source verification | **Prototype Search Route** |
| **Mobile App** | Responsive web app | React Native (iOS & Android) with background sync | **NOT YET IMPLEMENTED** |
| **External Integrations** | None | Email inbound, WhatsApp/Telegram forward, Safari extension | **NOT YET IMPLEMENTED** |
| **Actionable Triggers** | Static memory view | Expiry alerts, warranty reminder notifications, calendar sync | **NOT YET IMPLEMENTED** |

---

## 6. Target User Personas

1. **The Overwhelmed Professional**: Receives dozens of receipts, contracts, serial numbers, and business cards weekly; hates organizing folders.
2. **The Ambient Thinker**: Takes screenshots of articles, books, and design ideas; needs to retrieve them months later with fuzzy recall ("what was that book about habits?").
3. **The Household Manager**: Manages appliance warranties, vehicle service records, home renovation receipts, and insurance policies for a family.
