import { NextRequest, NextResponse } from "next/server";
import { performOCRWithGemini } from "@/lib/geminiClient";

/** ~5.3 MB decoded image budget (base64 inflates by ~33%). */
const MAX_BASE64_CHARS = 7_000_000;
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/gif",
]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { base64Data, mimeType = "image/jpeg" } = body;

    if (!base64Data || typeof base64Data !== "string") {
      return NextResponse.json(
        { error: "Missing 'base64Data' in request payload." },
        { status: 400 }
      );
    }

    if (base64Data.length > MAX_BASE64_CHARS) {
      return NextResponse.json(
        { error: "Image too large. Please upload a scan under 5 MB." },
        { status: 413 }
      );
    }

    if (!ALLOWED_MIME.has(mimeType)) {
      return NextResponse.json(
        { error: `Unsupported image type: ${mimeType}. Allowed: ${[...ALLOWED_MIME].join(", ")}` },
        { status: 415 }
      );
    }

    const clientApiKey = req.headers.get("x-gemini-api-key") || body.apiKey || undefined;
    const result = await performOCRWithGemini(base64Data, mimeType, clientApiKey);

    return NextResponse.json({
      success: true,
      text: result.text,
      latencyMs: result.latencyMs,
    });
  } catch (error: unknown) {
    console.error("OCR API error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to perform OCR on document", details: message },
      { status: 500 }
    );
  }
}
