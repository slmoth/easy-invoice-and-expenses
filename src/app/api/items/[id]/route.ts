import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { itemSchema } from "@/lib/validation";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  if (user.role === "ADMIN") {
    const item = await prisma.item.findUnique({
      where: { id: params.id },
      include: { category: true },
    });
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(item);
  }

  const item = await prisma.item.findUnique({
    where: { id: params.id },
    select: { id: true, sku: true, name: true, unit: true },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(item);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = itemSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { cost, ...itemFields } = parsed.data;

  const item = await prisma.item.update({
    where: { id: params.id },
    data: {
      ...itemFields,
      ...(cost !== undefined ? { cost: cost.toFixed(2) } : {}),
    },
    include: { category: true },
  });

  return NextResponse.json(item);
}
