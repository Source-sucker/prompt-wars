import { describe, it, expect } from "vitest";
import { POST as analyzePOST } from "../app/api/analyze/route";
import { POST as comparePOST } from "../app/api/compare/route";
import { POST as ocrPOST } from "../app/api/ocr/route";
import { POST as checklistPOST } from "../app/api/checklist/route";
import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";

function makeRequest(route: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost:3000${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Route Handlers — validation & deterministic behavior", () => {
  it("/api/analyze rejects missing text with 400", async () => {
    const res = await analyzePOST(makeRequest("/api/analyze", {}));
    expect(res.status).toBe(400);
  });

  it("/api/analyze rejects oversized documents with 413", async () => {
    const huge = "a".repeat(100_001);
    const res = await analyzePOST(makeRequest("/api/analyze", { text: huge, runAI: false }));
    expect(res.status).toBe(413);
  });

  it("/api/analyze deterministic pass scores the aggressive sample as high risk", async () => {
    const samplePath = path.join(process.cwd(), "public", "sample-docs", "sample-lease-aggressive.txt");
    const text = fs.readFileSync(samplePath, "utf-8");

    const res = await analyzePOST(makeRequest("/api/analyze", { text, runAI: false }));
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.riskCounts.high).toBeGreaterThanOrEqual(3);
    expect(json.data.safetyScore).toBeLessThan(50);
    // Deposit must be extracted for the dashboard statutory-cap test
    expect(json.data.extractedSecurityDeposit).toBe(350000);
    expect(json.data.extractedMonthlyRent).toBe(35000);
    expect(json.timings.deterministicMs).toBeGreaterThanOrEqual(0);
  });

  it("/api/compare flags the 10-month deposit as unfavorable vs the fair baseline", async () => {
    const samplePath = path.join(process.cwd(), "public", "sample-docs", "sample-lease-aggressive.txt");
    const userText = fs.readFileSync(samplePath, "utf-8");

    const res = await comparePOST(makeRequest("/api/compare", { userText }));
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);

    const depositRow = json.comparisons.find(
      (c: { feature: string }) => c.feature === "Security Deposit"
    );
    expect(depositRow).toBeDefined();
    expect(depositRow.isFavorableToTenant).toBe(false);
    expect(depositRow.statutoryStandard).toContain("11(1)");

    const entryRow = json.comparisons.find(
      (c: { feature: string }) => c.feature === "Landlord Inspection Notice"
    );
    expect(entryRow.statutoryStandard).toContain("17(1)");
  });

  it("/api/compare rejects missing userText with 400", async () => {
    const res = await comparePOST(makeRequest("/api/compare", {}));
    expect(res.status).toBe(400);
  });

  it("/api/ocr rejects missing base64Data with 400 and disallowed mime with 415", async () => {
    const missing = await ocrPOST(makeRequest("/api/ocr", {}));
    expect(missing.status).toBe(400);

    const badMime = await ocrPOST(
      makeRequest("/api/ocr", { base64Data: Buffer.from("x").toString("base64"), mimeType: "application/zip" })
    );
    expect(badMime.status).toBe(415);
  });

  it("/api/checklist rejects non-array clauses with 400 and falls back deterministically", async () => {
    const bad = await checklistPOST(makeRequest("/api/checklist", { clauses: "not-an-array" }));
    expect(bad.status).toBe(400);

    const good = await checklistPOST(
      makeRequest("/api/checklist", {
        clauses: [
          {
            id: "clause-1",
            clauseLabel: "Security Deposit",
            riskLevel: "HIGH_RISK",
            riskReason: "10 months deposit",
            citation: null,
          },
        ],
      })
    );
    expect(good.status).toBe(200);
    const json = await good.json();
    expect(json.success).toBe(true);
    expect(json.checklist.length).toBe(1);
    expect(json.checklist[0].clauseId).toBe("clause-1");
  });
});
