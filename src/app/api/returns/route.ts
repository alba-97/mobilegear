import { NextResponse } from "next/server";
import { listReturns } from "@/lib/returns";
import { currentSession } from "@/lib/auth";

export async function GET() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  return NextResponse.json({ returns: await listReturns(session.id) });
}
