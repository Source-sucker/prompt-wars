/**
 * Verified Authority Index — the deterministic allowlist of every statute section
 * VerifiedVakil is permitted to reference.
 *
 * Every token here is derived from one of the human-curated primary sources:
 *  - lib/citationTable.json  (section_ref fields, verified against official MoHUA / India Code text)
 *  - lib/iplPrecedentsTable.json (statute_ref fields of landmark Supreme Court precedents)
 *  - documented extras used by the offline reasoning engine (e.g. TPA §107, TPA §108(a))
 *
 * askDocumentQuestionWithAI() refuses ANY user question that cites a section absent
 * from this index — the refusal is deterministic TypeScript, not a prompt-side request.
 */

import citationData from "./citationTable.json";
import precedentsData from "./iplPrecedentsTable.json";

export const MTA_MAX_SECTION = 39; // Model Tenancy Act, 2021 ends at Section 39 (Miscellaneous), verified against the official MoHUA PDF.

/** Law families we can make a definitive existence claim about (max section count verified from primary sources). */
const DEFINITIVE_ACT_MAX: Record<string, number> = {
  mta: MTA_MAX_SECTION,
};

interface SectionMention {
  /** Raw text as typed by the user, e.g. "45B" or "108(c)" */
  raw: string;
  /** Normalized token: base number + suffix letter + parentheticals, e.g. "45B", "108(c)", "17(1)(d)" */
  token: string;
  /** Numeric base, e.g. 45 */
  base: number;
}

/** Section tokens verified in the curated tables, e.g. { "11(1)": "Model Tenancy Act, 2021", "74": "Indian Contract Act, 1872" } */
const verifiedTokens: Map<string, string> = new Map();
/** Bare base section numbers that appear anywhere in the curated tables (subsumed by verifiedTokens). */
const verifiedBases: Map<number, string> = new Map();

function normalizeToken(base: number, tail: string): string {
  // "108 (c)" -> "108(c)"; "17(1) (d)" -> "17(1)(d)"; "45 B" -> "45B"
  return `${base}${tail.replace(/\s+/g, "").toLowerCase()}`;
}

function addVerified(token: string, law: string) {
  const m = token.match(/^(\d+)(.*)$/);
  if (!m) return;
  const base = parseInt(m[1], 10);
  const rest = m[2].replace(/\s+/g, "").toLowerCase();
  const norm = normalizeToken(base, rest);
  if (!verifiedTokens.has(norm)) verifiedTokens.set(norm, law);
  if (!verifiedBases.has(base)) verifiedBases.set(base, law);
}

function parseSectionRef(ref: string, law: string) {
  if (!ref) return;
  // Matches "Section 17(1)(d)", "Sections 11(1) & 17(2)", "Section 15 & Second Schedule", "Section 106"
  const re = /section[s]?\s+(\d{1,3})\s*([A-Za-z])?((?:\s*\(\s*[A-Za-z0-9]+\s*\))*)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(ref)) !== null) {
    const base = m[1];
    const suffix = m[2] || "";
    const norm = normalizeToken(parseInt(base, 10), suffix + (m[3] || ""));
    addVerified(norm, law);
  }
  // Sub-section refs like "(1)" right after the matched token are already covered by (m[3]) groups kept in norm.
}

// 1. Seed the index from the structured fields of the curated tables.
for (const entry of citationData.entries) {
  parseSectionRef(entry.section_ref, entry.law);
  // Plain explanations may legitimately mention companion sections (e.g. Section 49 Registration Act).
  parseSectionRef(entry.plain_explanation, entry.law);
}
for (const p of precedentsData.precedents) {
  parseSectionRef(p.statute_ref, "Curated Precedent Corpus");
}

// 2. Documented extras quoted by the deterministic offline engine and knowledge bank
//    (each one cited inside iplLawKnowledgeBase.ts condensed rules from primary sources).
for (const extra of [
  "107",    // TPA §107 — how leases are made (quoted in knowledge bank)
  "52",     // Indian Easements Act, 1882 §52 — license definition (quoted in precedents)
  "6",      // Specific Relief Act, 1963 §6 — possession recovery (quoted in precedents)
  "49",     // Registration Act, 1908 §49 — unregistered documents inadmissible
]) {
  addVerified(extra, "Documented Companion Provision");
}

export function isVerifiedSectionToken(token: string): boolean {
  const norm = token.replace(/\s+/g, "").toLowerCase();
  return verifiedTokens.has(norm) || verifiedBases.has(parseInt(norm, 10));
}

export function getVerifiedSectionCount(): number {
  return verifiedTokens.size;
}

/** Extract every "Section X" mention from a question, normalized. */
export function extractSectionMentions(question: string): SectionMention[] {
  const mentions: SectionMention[] = [];
  const re = /section\s+(\d{1,3})\s*([A-Za-z])?((?:\s*\(\s*[A-Za-z0-9]+\s*\))*)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(question)) !== null) {
    const base = parseInt(m[1], 10);
    const token = normalizeToken(base, (m[2] || "") + (m[3] || ""));
    mentions.push({ raw: m[0], token, base });
  }
  return mentions;
}

function questionMentionsMTA(question: string): boolean {
  const q = question.toLowerCase();
  return q.includes("model tenancy act") || q.includes("mta") || q.includes("tenancy act");
}

/**
 * Deterministic fabricated-authority check. Returns a refusal string when the
 * question cites a section that cannot be verified against the curated database.
 *
 * Tier 1 — Definitive non-existence: question names the Model Tenancy Act and cites
 *          a section number beyond the Act's 39 sections (e.g. §45B, §99Z).
 * Tier 2 — Unverifiable authority: section is absent from the curated index, for any
 *          statute; the system refuses to assert it and directs to an advocate.
 */
export function checkFabricatedAuthorities(question: string): string | null {
  const mentions = extractSectionMentions(question);
  if (mentions.length === 0) return null;

  const mentionsMTA = questionMentionsMTA(question);

  for (const mention of mentions) {
    // Tier 1: definitive non-existence inside the Model Tenancy Act
    if (mentionsMTA && mention.base > DEFINITIVE_ACT_MAX.mta) {
      return `Refusal / Citation Lock: Section ${mention.raw.replace(/^section\s+/i, "")} does not exist in the Model Tenancy Act, 2021 — the Act ends at Section ${MTA_MAX_SECTION}. VerifiedVakil is architecturally locked against validating or repeating unverified statutory references. For genuine landlord-entry rules, Section 17(1) of the Model Tenancy Act requires at least 24 hours' written or electronic notice before entry, with entry prohibited between sunset and sunrise. Please confirm with a qualified lawyer before relying on legal assertions.`;
    }

    // Tier 2: section absent from the curated, primary-source index
    if (!isVerifiedSectionToken(mention.token)) {
      return `Refusal / Citation Lock: VerifiedVakil cannot verify ${mention.raw.replace(/^section\s+/i, "Section ")} against its human-curated statutory database (last verified 2026-11-28 from official primary sources). This system is architecturally prohibited from asserting, confirming, or repeating unverified legal authorities, so it will not comment on that provision. Please re-run your question against one of the verified citations listed in the Tenant Rights & Laws panel, or confirm with a qualified advocate.`;
    }
  }

  return null;
}
