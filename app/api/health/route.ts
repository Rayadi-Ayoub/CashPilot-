import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

/**
 * Health check used by Docker, Kubernetes probes and Ansible.
 * - GET /api/health?probe=live -> the process answers (liveness, no database call)
 * - GET /api/health            -> the database answers too (readiness)
 */
export async function GET(request: Request) {
  const probe = new URL(request.url).searchParams.get("probe");

  if (probe === "live") {
    return NextResponse.json({ status: "ok" }, { headers: noStore });
  }

  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "up" }, { headers: noStore });
  } catch {
    return NextResponse.json({ status: "error", database: "down" }, { status: 503, headers: noStore });
  }
}
