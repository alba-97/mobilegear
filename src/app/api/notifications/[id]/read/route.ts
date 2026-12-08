import { NextRequest, NextResponse } from "next/server";
import { markNotificationRead } from "@/lib/notifications";
import { currentSession } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(_request: NextRequest, { params }: Params) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const { id } = await params;
  const ok = await markNotificationRead(session.id, Number(id));
  if (!ok) return NextResponse.json({ message: "Notification not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
