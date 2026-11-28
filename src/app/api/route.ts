import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "airmitra",
    challenge: "PromptWars Virtual - Main Challenge 06 (Urban Air Quality Assistant)",
    phase: "P0 scaffold",
    time: new Date().toISOString(),
  });
}
