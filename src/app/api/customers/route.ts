import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { customerSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  // Both roles can read the customer list — salesmen need it to pick a
  // customer when creating an invoice in the field. This intentionally does
  // NOT return markup/pricing data, only which PAN a customer is on.
  const auth = await requireUser();
  if ("error" in auth) return auth.error;

  const activeOnly = req.nextUrl.searchParams.get("active") !== "false";

  const customers = await prisma.customer.findMany({
    where: activeOnly ? { active: true } : undefined,
    include: {
      pan: { select: { id: true, code: true, label: true } },
      taxJurisdiction: { select: { id: true, state: true, county: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(customers);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = customerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const customer = await prisma.customer.create({
    data: {
      ...parsed.data,
      email: parsed.data.email || null,
    },
    include: { pan: true, taxJurisdiction: true },
  });

  return NextResponse.json(customer, { status: 201 });
}
