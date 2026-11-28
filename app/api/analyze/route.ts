import { NextRequest, NextResponse } from "next/server";
import { analyzeDocument } from "@/lib/clauseEngine";
import { simplifyClauseWithAI, explainRiskWithAI } from "@/lib/geminiClient";

/** Hard input limits to keep the serverless function bounded. */
const MAX_TEXT_CHARS = 100_000;
const MAX_CLAUSES_ENRICHED = 40;
const AI_CONCURRENCY = 4; // clauses enriched in parallel per batch (2 Gemini calls each)

export async function POST(req: NextRequest) {
  const reqStart = Date.now();

  try {
    const body = await req.json();
    const { text, runAI = true } = body;

    if (!text || typeof text !== "string") {
      return NextResponse.json(
        { error: "Invalid input: 'text' string is required." },
        { status: 400 }
      );
    }

    if (text.length > MAX_TEXT_CHARS) {
      return NextResponse.json(
        {
          error: `Document too large: ${text.length.toLocaleString()} characters. The deterministic engine accepts up to ${MAX_TEXT_CHARS.toLocaleString()} characters per request.`,
        },
        { status: 413 }
      );
    }

    // Client-supplied BYO Gemini key (never persisted server-side), falling back to the server env key.
    const clientApiKey = req.headers.get("x-gemini-api-key") || body.apiKey || undefined;

    // 1. DETERMINISTIC PASS
    const detStart = Date.now();
    const analysis = analyzeDocument(text);
    const deterministicMs = Date.now() - detStart;

    // 2. GENAI ENRICHMENT (concurrency-batched to protect quota and avoid 429s)
    let aiMs = 0;
    if (runAI && analysis.clauses.length > 0) {
      const aiStart = Date.now();

      const enrichTargets = analysis.clauses.slice(0, MAX_CLAUSES_ENRICHED);

      for (let i = 0; i < enrichTargets.length; i += AI_CONCURRENCY) {
        const batch = enrichTargets.slice(i, i + AI_CONCURRENCY);
        await Promise.all(
          batch.map(async (clause) => {
            const [simResult, riskResult] = await Promise.all([
              simplifyClauseWithAI(clause.rawText, clause.clauseLabel, clientApiKey),
              explainRiskWithAI(
                clause.rawText,
                clause.riskScore,
                clause.riskReason,
                clause.citation,
                clause.precedent,
                clientApiKey
              ),
            ]);

            clause.plainRewrite = simResult.plainRewrite;
            clause.aiExplanation = riskResult.explanation;
            clause.suggestedAction = riskResult.suggestedAction;
          })
        );
      }

      aiMs = Date.now() - aiStart;
    }

    const totalMs = Date.now() - reqStart;

    return NextResponse.json({
      success: true,
      data: analysis,
      timings: {
        deterministicMs,
        aiMs,
        totalMs,
        enrichedClauses: runAI ? Math.min(analysis.clauses.length, MAX_CLAUSES_ENRICHED) : 0,
      },
    });
  } catch (error: unknown) {
    console.error("Analysis API error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to analyze document", details: message },
      { status: 500 }
    );
  }
}
