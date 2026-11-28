import { NextRequest, NextResponse } from "next/server";
import { rankIndoorHacks } from "@/lib/air/engine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      homeType?: string;
      roomSqft?: number;
      budgetInr?: number;
    };
    const homeType = ["apartment", "independent", "floor"].includes(body.homeType ?? "")
      ? (body.homeType as string)
      : "apartment";
    const roomSqft = Math.min(400, Math.max(40, Number(body.roomSqft) || 120));
    const budgetInr = Math.min(30000, Math.max(0, Number(body.budgetInr) ?? 3000));
    const { hacks, roomFactor } = rankIndoorHacks(homeType, roomSqft, budgetInr);
    return NextResponse.json({
      homeType,
      roomSqft,
      budgetInr,
      roomFactor: Math.round(roomFactor * 100) / 100,
      hacks,
    });
  } catch (e) {
    return NextResponse.json({ error: "ranking failed", detail: String(e) }, { status: 500 });
  }
}
