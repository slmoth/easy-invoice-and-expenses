import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { customerSchema } from "@/lib/validation";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;

  const customer = await prisma.customer.findUnique({
    where: { id: params.id },
    include: {
      pan: { select: { id: true, code: true, label: true } },
      taxJurisdiction: { select: { id: true, state: true, county: true } },
    },
  });
  if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(customer);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = customerSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const customer = await prisma.customer.update({
    where: { id: params.id },
    data: {
      ...parsed.data,
      email: parsed.data.email === "" ? null : parsed.data.email,
    },
    include: { pan: true, taxJurisdiction: true },
  });

  return NextResponse.json(customer);
}
