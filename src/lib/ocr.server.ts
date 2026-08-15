/**
 * OCR extraction layer for Obru.
 *
 * This module owns the seam between a captured image and any text-extraction
 * service. The default implementation is a no-op placeholder: images are
 * understood directly by the vision-capable AI model. When a dedicated OCR
 * provider (local model, cloud OCR, etc.) is wired in later, only this file needs
 * to change.
 */

export type OcrResult = {
  text: string;
  confidence?: number;
};

export async function extractTextFromImage(imageUrl: string): Promise<OcrResult> {
  // Placeholder: return empty text so the vision model handles the image.
  // To add a real OCR provider, swap the body of this function and keep the
  // return shape `{ text: string }`.
  void imageUrl;
  return { text: "" };
}
