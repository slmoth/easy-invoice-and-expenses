import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { itemSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const activeOnly = req.nextUrl.searchParams.get("active") !== "false";

  if (user.role === "ADMIN") {
    const items = await prisma.item.findMany({
      where: activeOnly ? { active: true } : undefined,
      include: { category: true },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(items);
  }

  // Salesmen never see cost or markup — only what's needed to build a line
  // item and preview its tax treatment (name/sku/unit/taxable). Actual
  // prices come from /api/customers/[id]/pricing.
  const items = await prisma.item.findMany({
    where: activeOnly ? { active: true } : undefined,
    select: { id: true, sku: true, name: true, unit: true, taxable: true },
    orderBy: { name: "asc" },
  });
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const item = await prisma.item.create({
    data: {
      ...parsed.data,
      cost: parsed.data.cost.toFixed(2),
    },
    include: { category: true },
  });

  return NextResponse.json(item, { status: 201 });
}
