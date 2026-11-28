import { NextRequest, NextResponse } from "next/server";
import { getAirData, planDay, ACTIVITY_DEFS } from "@/lib/air/engine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { city?: string; activities?: string[] };
    const ids = (body.activities ?? []).filter((id) =>
      ACTIVITY_DEFS.some((d) => d.id === id),
    );
    const air = await getAirData(body.city);
    const plan = planDay(air.hourly, ids);
    return NextResponse.json({
      city: air.city,
      source: air.source,
      provenance: air.provenance,
      fetchedAt: air.fetchedAt,
      plan,
    });
  } catch (e) {
    return NextResponse.json({ error: "plan failed", detail: String(e) }, { status: 500 });
  }
}
