import { NextRequest, NextResponse } from "next/server";
import { listNotifications, markAllNotificationsRead } from "@/lib/notifications";
import { currentSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const unreadOnly = request.nextUrl.searchParams.get("unread") === "true";
  return NextResponse.json(await listNotifications(session.id, unreadOnly));
}

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { all?: boolean } | null;
  if (!body?.all) return NextResponse.json({ message: "Nothing to do" }, { status: 400 });
  const marked = await markAllNotificationsRead(session.id);
  return NextResponse.json({ marked });
}
