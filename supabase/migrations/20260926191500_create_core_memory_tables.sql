-- ============================================================================
-- OBRU Migration 001: Core Vertical Slice (Memories, Assets, Chunks)
-- Target: obru-development (PostgreSQL 17)
-- ============================================================================

-- Ensure pgcrypto extension is active
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- 1. Table: public.memories
-- ----------------------------------------------------------------------------
CREATE TABLE public.memories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Content & Context
    title TEXT,
    content TEXT,
    summary TEXT,
    
    -- Processing State
    status TEXT NOT NULL DEFAULT 'captured' 
        CHECK (status IN ('captured', 'processing', 'ready', 'failed')),
    processing_error TEXT,
    
    -- Provenance & Metadata
    source_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    
    -- Lifecycle Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ NULL,

    -- Composite unique key to enforce strict tenancy in child table foreign keys
    CONSTRAINT uq_memories_id_user_id UNIQUE (id, user_id)
);

ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 2. Table: public.memory_assets
-- ----------------------------------------------------------------------------
CREATE TABLE public.memory_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    memory_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Storage Location (Bucket: 'captures', Object: "<user_id>/<memory_id>/<asset_id>.<ext>")
    storage_path TEXT NOT NULL,
    
    -- Media Properties
    mime_type TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes >= 0),
    original_filename TEXT,
    sha256_checksum TEXT,
    
    asset_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Composite Foreign Key: Enforces that child asset and parent memory belong to the same user
    CONSTRAINT fk_memory_assets_parent
        FOREIGN KEY (memory_id, user_id) 
        REFERENCES public.memories(id, user_id) 
        ON DELETE CASCADE
);

ALTER TABLE public.memory_assets ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. Table: public.memory_chunks
-- ----------------------------------------------------------------------------
CREATE TABLE public.memory_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    memory_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    chunk_index INTEGER NOT NULL DEFAULT 0,
    content TEXT NOT NULL,
    
    chunk_type TEXT NOT NULL DEFAULT 'content'
        CHECK (chunk_type IN ('user_note', 'ocr_text', 'ai_summary', 'structured_field', 'content')),
    
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Composite Foreign Key: Enforces that chunk and parent memory share the exact same user_id
    CONSTRAINT fk_memory_chunks_parent
        FOREIGN KEY (memory_id, user_id) 
        REFERENCES public.memories(id, user_id) 
        ON DELETE CASCADE
);

ALTER TABLE public.memory_chunks ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX idx_memories_user_created 
    ON public.memories (user_id, created_at DESC) 
    WHERE archived_at IS NULL;

CREATE INDEX idx_memories_user_status 
    ON public.memories (user_id, status) 
    WHERE status IN ('captured', 'processing');

CREATE INDEX idx_memory_assets_memory_user 
    ON public.memory_assets (memory_id, user_id);

CREATE INDEX idx_memory_chunks_memory_user 
    ON public.memory_chunks (memory_id, user_id, chunk_index);

-- ----------------------------------------------------------------------------
-- RLS Policies: public.memories
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can select own memories"
    ON public.memories FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own memories"
    ON public.memories FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own memories"
    ON public.memories FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own memories"
    ON public.memories FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- RLS Policies: public.memory_assets
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can select own memory assets"
    ON public.memory_assets FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own memory assets"
    ON public.memory_assets FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own memory assets"
    ON public.memory_assets FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- RLS Policies: public.memory_chunks
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can select own memory chunks"
    ON public.memory_chunks FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own memory chunks"
    ON public.memory_chunks FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own memory chunks"
    ON public.memory_chunks FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own memory chunks"
    ON public.memory_chunks FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Storage: Private Bucket & Policies
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('captures', 'captures', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users can upload own captures"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'captures' 
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

CREATE POLICY "Users can view own captures"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'captures' 
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

CREATE POLICY "Users can delete own captures"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'captures' 
        AND (storage.foldername(name))[1] = auth.uid()::text
    );
