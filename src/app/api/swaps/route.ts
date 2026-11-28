import { NextRequest, NextResponse } from "next/server";
import { computeSwaps } from "@/lib/air/engine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      commute?: string;
      heating?: string;
      waste?: string;
    };
    const { results, totals } = computeSwaps({
      commute: body.commute,
      heating: body.heating,
      waste: body.waste,
    });
    return NextResponse.json({ results, totals });
  } catch (e) {
    return NextResponse.json({ error: "swaps failed", detail: String(e) }, { status: 500 });
  }
}
