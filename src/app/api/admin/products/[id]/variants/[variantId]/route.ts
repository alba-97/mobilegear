import { NextRequest, NextResponse } from "next/server";
import { currentSession } from "@/lib/auth";
import {
  deactivateVariant,
  updateVariant,
  VariantError,
  type VariantUpdateInput,
} from "@/lib/variants";

interface Params {
  params: Promise<{ id: string; variantId: string }>;
}

function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) return null;
  return value;
}

async function authorise(): Promise<NextResponse | null> {
  const session = await currentSession();
  if (!session) return NextResponse.json({ message: "No token provided" }, { status: 401 });
  if (session.role !== "admin") {
    return NextResponse.json({ message: "Access denied. Admin rights required." }, { status: 403 });
  }
  return null;
}

export async function PUT(request: NextRequest, { params }: Params) {
  const denied = await authorise();
  if (denied) return denied;
  const { id: rawId, variantId: rawVariantId } = await params;
  const productId = parseId(rawId);
  const variantId = parseId(rawVariantId);
  if (productId === null) {
    return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  }
  if (variantId === null) {
    return NextResponse.json({ message: "Invalid variant ID" }, { status: 400 });
  }
  const body = (await request.json().catch(() => null)) as VariantUpdateInput | null;
  try {
    const updated = await updateVariant(productId, variantId, body ?? {});
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof VariantError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const denied = await authorise();
  if (denied) return denied;
  const { id: rawId, variantId: rawVariantId } = await params;
  const productId = parseId(rawId);
  const variantId = parseId(rawVariantId);
  if (productId === null) {
    return NextResponse.json({ message: "Invalid product ID" }, { status: 400 });
  }
  if (variantId === null) {
    return NextResponse.json({ message: "Invalid variant ID" }, { status: 400 });
  }
  try {
    const updated = await deactivateVariant(productId, variantId);
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof VariantError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
