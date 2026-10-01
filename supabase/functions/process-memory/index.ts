import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ProcessMemoryPayload {
  memoryId?: string;
  memory_id?: string;
  isRetry?: boolean;
}

Deno.serve(async (req: Request) => {
  // 1. CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 2. Authenticate caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || supabaseAnonKey;

    // Client scoped to authenticated user to verify identity & ownership
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Parse input
    const body = (await req.json()) as ProcessMemoryPayload;
    const memoryId = body.memoryId || body.memory_id;
    const isRetry = Boolean(body.isRetry);

    if (!memoryId || typeof memoryId !== "string") {
      return new Response(JSON.stringify({ error: "Invalid or missing memory ID" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 4. Privileged internal client (kept strictly on server side)
    const serverClient = createClient(supabaseUrl, supabaseServiceKey);

    // Verify ownership: memory must belong to caller
    const { data: memory, error: fetchError } = await serverClient
      .from("memories")
      .select("id, status, user_id")
      .eq("id", memoryId)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !memory) {
      return new Response(JSON.stringify({ error: "Memory not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Duplicate execution guard
    if (memory.status === "ready" && !isRetry) {
      return new Response(
        JSON.stringify({ id: memory.id, status: "ready", processed: false }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Atomic transition to 'processing'
    const validPrevStatuses = isRetry
      ? ["captured", "failed", "processing"]
      : ["captured", "failed"];

    const { data: locked } = await serverClient
      .from("memories")
      .update({
        status: "processing",
        processing_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", memoryId)
      .eq("user_id", user.id)
      .in("status", validPrevStatuses)
      .select("id, status");

    if (!locked || locked.length === 0) {
      return new Response(
        JSON.stringify({ id: memoryId, status: memory.status, processed: false }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 5. Fetch associated image assets
    const { data: assets } = await serverClient
      .from("memory_assets")
      .select("id, storage_path, mime_type")
      .eq("memory_id", memoryId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (!assets || assets.length === 0) {
      // Text-only memory: mark ready immediately
      await serverClient
        .from("memories")
        .update({
          status: "ready",
          processing_error: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", memoryId)
        .eq("user_id", user.id);

      return new Response(
        JSON.stringify({ id: memoryId, status: "ready", processed: true }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const primaryAsset = assets[0];

    // Generate short-lived signed URL for OCR worker
    const { data: signedData, error: signError } = await serverClient.storage
      .from("captures")
      .createSignedUrl(primaryAsset.storage_path, 120);

    if (signError || !signedData?.signedUrl) {
      throw new Error("Could not access image asset for processing.");
    }

    // 6. Run OCR extraction
    const ocrApiKey = Deno.env.get("OCR_SPACE_API_KEY");
    if (!ocrApiKey || !ocrApiKey.trim()) {
      const configError = "Text extraction is unavailable due to a service configuration error.";
      await serverClient
        .from("memories")
        .update({
          status: "failed",
          processing_error: configError,
          updated_at: new Date().toISOString(),
        })
        .eq("id", memoryId)
        .eq("user_id", user.id);

      return new Response(
        JSON.stringify({ id: memoryId, status: "failed", processed: false, error: configError }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const ocrFormData = new FormData();
    ocrFormData.append("url", signedData.signedUrl);
    ocrFormData.append("language", "eng");
    ocrFormData.append("isOverlayRequired", "false");
    ocrFormData.append("detectOrientation", "true");
    ocrFormData.append("scale", "true");

    const ocrResponse = await fetch("https://api.ocr.space/parse/image", {
      method: "POST",
      headers: { apikey: ocrApiKey },
      body: ocrFormData,
    });

    let extractedText = "";
    if (ocrResponse.ok) {
      const ocrJson = await ocrResponse.json();
      if (!ocrJson.IsErroredOnProcessing) {
        const parsedResults = ocrJson.ParsedResults ?? [];
        if (parsedResults.length > 0) {
          extractedText = (parsedResults[0]?.ParsedText ?? "").trim();
        }
      }
    }

    // 7. Write chunk idempotently
    await serverClient
      .from("memory_chunks")
      .delete()
      .eq("memory_id", memoryId)
      .eq("user_id", user.id)
      .eq("chunk_type", "ocr_text");

    if (extractedText) {
      await serverClient.from("memory_chunks").insert({
        id: crypto.randomUUID(),
        memory_id: memoryId,
        user_id: user.id,
        chunk_index: 0,
        chunk_type: "ocr_text",
        content: extractedText,
        metadata: {
          asset_id: primaryAsset.id,
          source: "ocr",
          engine: "ocr.space",
          char_count: extractedText.length,
        },
      });
    }

    // 8. Update status to 'ready'
    await serverClient
      .from("memories")
      .update({
        status: "ready",
        processing_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", memoryId)
      .eq("user_id", user.id);

    return new Response(
      JSON.stringify({
        id: memoryId,
        status: "ready",
        processed: true,
        extractedText,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[process-memory-edge] Error:", err instanceof Error ? err.message : err);
    return new Response(
      JSON.stringify({
        error: "Text extraction could not be completed. You can retry anytime.",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
