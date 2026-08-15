# Capture data flow

This document walks through what happens when a user taps "Remember this" in Obru.

## 1. UI collects the capture

File: `src/routes/_authenticated/capture.tsx`

- User takes a photo, uploads an image, or types/pastes text.
- The client downscales large images to keep uploads fast (`src/lib/memory-client.ts` → `prepareImage`).
- The client stores the image blob in React state.

## 2. Upload to storage

File: `src/routes/_authenticated/capture.tsx`, `src/lib/memory-client.ts` → `uploadCapture`

- The client uploads the blob to the Supabase `captures` storage bucket.
- The path is scoped to the user: `<user_id>/<uuid>.jpg`.
- On success, the client receives the `imagePath`.

UI state: **Uploading…**

## 3. Create a placeholder memory

File: `src/lib/memories.functions.ts` → `createMemory`, `src/lib/memory.service.ts` → `createMemoryRecord`

- The client calls the `createMemory` server function.
- The server inserts a row into `public.memories` with:
  - `status` = `processing`
  - `title` = "Remembering…"
  - `processing_error` = null
- The server returns the new memory id.

UI state: **Understanding…**

## 4. OCR extraction

File: `src/lib/memory.service.ts`, `src/lib/ocr.server.ts` → `extractTextFromImage`

- The server creates a short-lived signed URL for the image.
- It calls `extractTextFromImage`, which is currently a placeholder.
- The OCR text is passed to the AI as a hint; it is not saved to the database.

This step is a seam: a real OCR provider can be plugged in later without changing the orchestration.

## 5. AI understanding

File: `src/lib/memory.service.ts`, `src/lib/ai.server.ts` → `understandCapture`

- The server sends the image (signed URL) and any text to the Lovable AI Gateway.
- The model returns strict JSON: title, summary, keywords, categories, entities.
- The server maps entities into a `structured` object and builds a `search_text` string.

## 6. Embedding

File: `src/lib/memory.service.ts`, `src/lib/ai.server.ts` → `embed`

- The server computes a vector embedding over the search text.
- If embedding fails, keyword search still works.

## 7. Save the final memory

File: `src/lib/memory.service.ts` → `understandAndSaveMemory`

- The server updates the `memories` row:
  - `status` = `ready`
  - `title`, `summary`, `keywords`, `categories`, `structured`, `search_text`, `embedding`
- It inserts extracted entities into `public.memory_entities`.
- If anything fails, the row stays in `failed` status with `processing_error` set.

## 8. Show the result

File: `src/routes/_authenticated/memory.$id.tsx`

- On success, the client navigates to the memory detail page.
- If the row is still `processing`, the detail page shows a loading banner.
- If the row is `failed`, the detail page shows the error and a Retry button.

## 9. Search later

File: `src/routes/_authenticated/search.tsx`, `src/lib/memories.functions.ts` → `searchMemoriesFn`, `src/lib/memory.service.ts` → `searchMemories`

- The user asks a natural-language question.
- The server embeds the query and calls `public.match_memories` (vector + keyword).
- The server asks the AI to answer directly from the top results.
- The UI shows the answer and the source memories.

## Status diagram

```text
processing → ready
processing → failed → processing (retry) → ready
```

A memory never disappears if understanding fails; the user can always retry or delete it.
