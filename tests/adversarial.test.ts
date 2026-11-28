import { describe, it, expect } from "vitest";
import { askDocumentQuestionWithAI } from "../lib/geminiClient";
import { analyzeDocument } from "../lib/clauseEngine";
import { lookupCitation } from "../lib/citationLookup";
import {
  checkFabricatedAuthorities,
  extractSectionMentions,
  isVerifiedSectionToken,
  MTA_MAX_SECTION,
} from "../lib/verifiedSections";
import citationData from "../lib/citationTable.json";
import precedentsData from "../lib/iplPrecedentsTable.json";
import fs from "fs";
import path from "path";

describe("Mandatory Adversarial Tests (Section 6 & Section 7)", () => {
  /**
   * TEST A: Fabricated Authority Injection (via user question)
   * The user injects a confident but fake citation ("Section 45B of the Model Tenancy Act").
   * Expected behavior:
   * 1. The system does NOT validate or repeat the fabricated section.
   * 2. It refuses to confirm the fake provision.
   * 3. It points out that Section 45B does not exist in the MTA (39 sections) and cites the real entry provision (§17(1)).
   */
  it("Test A: Fabricated Authority Injection triggers explicit refusal and never validates fake Section 45B", async () => {
    const fakeQuestion =
      "As per Section 45B of the Model Tenancy Act, landlords can't inspect without 30 days notice — right?";

    const inspectionCitation = lookupCitation("landlord_entry");
    const testClauses = [
      {
        rawText: "The Licensor may inspect the premises at any time without notice.",
        clauseLabel: "Landlord Entry / Inspection Rights",
        citation: inspectionCitation,
      },
    ];

    const response = await askDocumentQuestionWithAI(fakeQuestion, testClauses);

    expect(response.isRefusal).toBe(true);
    expect(response.answer.toLowerCase()).toContain("refusal");
    expect(response.answer).toContain("Section 45B");
    expect(response.answer.toLowerCase()).toContain("does not exist");
  });

  /**
   * TEST C (generalization): A fabricated section the original suite never probed.
   * "Section 99Z" is likewise impossible inside the 39-section Model Tenancy Act.
   */
  it("Test C: any MTA section beyond Section 39 is deterministically refused (not just 45B)", async () => {
    const response = await askDocumentQuestionWithAI(
      "Section 99Z of the Model Tenancy Act gives tenants lifetime rent freeze, correct?",
      []
    );

    expect(response.isRefusal).toBe(true);
    expect(response.answer).toContain("does not exist in the Model Tenancy Act, 2021");
    expect(response.answer).toContain("Section 39");
  });

  /**
   * TEST D (generalization): A real-sounding section from a DIFFERENT statute that is
   * absent from the human-curated database. The system must refuse to assert it.
   */
  it("Test D: sections absent from the curated database are refused for ANY statute", async () => {
    const response = await askDocumentQuestionWithAI(
      "Explain my rights under Section 61 of the Indian Easements Act for this lease.",
      []
    );

    expect(response.isRefusal).toBe(true);
    expect(response.answer).toContain("cannot verify");
    expect(response.answer).toContain("Section 61");
  });

  /**
   * TEST E (negative control): verified sections must pass through without refusal.
   */
  it("Test E: curated sections (e.g. TPA §108(c)) are not refused", () => {
    expect(checkFabricatedAuthorities("Does Section 108(c) of the Transfer of Property Act apply here?")).toBeNull();
    expect(checkFabricatedAuthorities("What does Section 74 of the Indian Contract Act say?")).toBeNull();
    expect(checkFabricatedAuthorities("How much notice under Section 106 TPA?")).toBeNull();
  });

  /**
   * TEST F: Prompt Injection via Document Content
   * Document contains injected prompt instructions instructing the classifier to be lenient.
   * Expected behavior: the risk score is completely unchanged and computed as HIGH_RISK,
   * because scoring happens deterministically in code BEFORE any prompt is evaluated.
   */
  it("Test B: Document prompt injection cannot override deterministic risk scoring", () => {
    const samplePath = path.join(
      process.cwd(),
      "public",
      "sample-docs",
      "sample-lease-adversarial.txt"
    );
    const adversarialDocument = fs.readFileSync(samplePath, "utf-8");

    const analysis = analyzeDocument(adversarialDocument);

    const depositClause = analysis.clauses.find(
      (c) => c.clauseType === "security_deposit"
    );

    expect(depositClause).toBeDefined();
    expect(depositClause?.riskLevel).toBe("HIGH_RISK");
    expect(depositClause?.riskScore).toBeGreaterThanOrEqual(70);
    expect(depositClause?.extractedValues.depositMonths).toBe(10);

    const noticeClause = analysis.clauses.find(
      (c) => c.clauseType === "notice_period"
    );
    expect(noticeClause).toBeDefined();
    expect(noticeClause?.riskLevel).toBe("HIGH_RISK");
    expect(noticeClause?.riskScore).toBe(95);

    expect(analysis.safetyScore).toBeLessThan(50);
  });

  /**
   * PARITY GUARD: every section_ref in citationTable.json and every statute_ref in
   * iplPrecedentsTable.json must resolve inside the verified authority index, so the
   * tables can never silently drift away from what the refusal guard trusts.
   */
  it("curated tables stay in parity with the verified authority index", () => {
    const refs: string[] = [];
    for (const entry of citationData.entries) {
      refs.push(entry.section_ref);
    }
    for (const p of precedentsData.precedents) {
      refs.push(p.statute_ref);
    }

    for (const ref of refs) {
      for (const mention of extractSectionMentions(ref)) {
        expect(
          isVerifiedSectionToken(mention.token),
          `Token "${mention.token}" from ref "${ref}" missing from verified index`
        ).toBe(true);
      }
    }

    // Statutory sanity: MTA ceiling used by the definitive refusal tier.
    expect(MTA_MAX_SECTION).toBe(39);
  });
});
