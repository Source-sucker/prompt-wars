import { NextRequest, NextResponse } from "next/server";
import { explain } from "@/lib/ai";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { topic?: string; payload?: unknown };
    const topic = ["air", "planner", "indoor", "swaps", "ledger"].includes(body.topic ?? "")
      ? (body.topic as string)
      : "air";
    const result = await explain(topic, body.payload ?? {});
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: "explain failed", detail: String(e) }, { status: 500 });
  }
}
