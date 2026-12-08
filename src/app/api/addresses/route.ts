import { NextRequest, NextResponse } from "next/server";
import { listAddresses, createAddress, type AddressInput } from "@/lib/addresses";
import { ShopError } from "@/lib/orders";
import { currentSession } from "@/lib/auth";

export async function GET() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  return NextResponse.json({ addresses: await listAddresses(session.id) });
}

export async function POST(request: NextRequest) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as AddressInput | null;
  if (!body) return NextResponse.json({ message: "Invalid address" }, { status: 400 });
  try {
    const created = await createAddress(session.id, {
      label: body.label ?? "",
      street: body.street ?? "",
      city: body.city ?? "",
      state: body.state ?? "",
      zipCode: body.zipCode ?? "",
      country: body.country ?? "",
      isDefault: body.isDefault ?? false,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof ShopError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
