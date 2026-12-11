// ============================================
// LISTING VIEW COUNTER
// ============================================
// POST /api/listing-view  {"id": "<listingId>"}
// Sent once per visitor session by the detail page (see ListingViewBeacon).
// Feeds the "most popular" section on the home page. Bots are ignored.
// ============================================

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;

export async function POST(req: NextRequest) {
  if (BOT.test(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 204 });
  let id = "";
  try {
    const body = (await req.json()) as { id?: unknown };
    id = typeof body.id === "string" ? body.id : "";
  } catch {
    /* empty or invalid body */
  }
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  await prisma.property
    .updateMany({
      where: { id, status: "PUBLISHED" },
      data: { viewCount: { increment: 1 }, popularity: { increment: 1 } },
    })
    .catch(() => {});
  return new NextResponse(null, { status: 204 });
}
