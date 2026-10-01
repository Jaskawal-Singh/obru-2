/**
 * OCR extraction layer for Obru.
 *
 * This module owns the seam between a captured image and text-extraction.
 * It calls the OCR service with a short-lived image URL or image buffer,
 * parses the response, and handles empty/no-text images gracefully.
 */

export type OcrResult = {
  text: string;
  confidence?: number;
  engine?: string;
};

export class OcrConfigurationError extends Error {
  constructor(message = "OCR service configuration error: missing API key.") {
    super(message);
    this.name = "OcrConfigurationError";
  }
}

export async function extractTextFromImage(
  imageUrlOrBuffer: string | { buffer: ArrayBuffer; mimeType: string },
): Promise<OcrResult> {
  const apiKey = process.env["OCR_SPACE_API_KEY"];
  if (!apiKey || !apiKey.trim()) {
    throw new OcrConfigurationError();
  }
  const formData = new FormData();

  if (typeof imageUrlOrBuffer === "string") {
    formData.append("url", imageUrlOrBuffer);
  } else {
    const blob = new Blob([imageUrlOrBuffer.buffer], { type: imageUrlOrBuffer.mimeType });
    formData.append("file", blob, "image.jpg");
  }

  formData.append("language", "eng");
  formData.append("isOverlayRequired", "false");
  formData.append("detectOrientation", "true");
  formData.append("scale", "true");

  try {
    const response = await fetch("https://api.ocr.space/parse/image", {
      method: "POST",
      headers: { apikey: apiKey },
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`OCR service HTTP status ${response.status}`);
    }

    const json = (await response.json()) as {
      ParsedResults?: Array<{ ParsedText?: string; TextOverlay?: { Lines?: unknown[] } }>;
      IsErroredOnProcessing?: boolean;
      ErrorMessage?: string | string[];
    };

    if (json.IsErroredOnProcessing && json.ErrorMessage) {
      const errText = Array.isArray(json.ErrorMessage)
        ? json.ErrorMessage.join(", ")
        : String(json.ErrorMessage);

      // Gracefully handle images with no recognizable text or tiny/empty images
      const lower = errText.toLowerCase();
      if (
        errText.includes("E505") ||
        lower.includes("no text") ||
        lower.includes("too small") ||
        lower.includes("empty")
      ) {
        return { text: "", engine: "ocr.space" };
      }
      throw new Error(`OCR extraction failed: ${errText}`);
    }

    const parsedResults = json.ParsedResults ?? [];
    if (parsedResults.length === 0) {
      return { text: "", engine: "ocr.space" };
    }

    const extracted = (parsedResults[0]?.ParsedText ?? "").trim();
    return {
      text: extracted,
      confidence: parsedResults[0]?.TextOverlay?.Lines?.length ? 0.9 : 0.8,
      engine: "ocr.space",
    };
  } catch (err) {
    if (err instanceof OcrConfigurationError) {
      throw err;
    }
    console.error("[obru-ocr] OCR extraction error:", err instanceof Error ? err.message : "Extraction error");
    throw err;
  }
}
