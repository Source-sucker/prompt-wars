import { NextRequest, NextResponse } from "next/server";
import { getAirData } from "@/lib/air/engine";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const city = req.nextUrl.searchParams.get("city");
  try {
    const data = await getAirData(city);
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: "air data unavailable", detail: String(e) },
      { status: 503 },
    );
  }
}
