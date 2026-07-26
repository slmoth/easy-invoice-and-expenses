import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

/**
 * Resolved tax jurisdiction for this customer — state/county rates only, no
 * raw jurisdiction table access needed. Used by the invoice form for a live
 * tax preview while building an invoice in the field. Null fields mean no
 * jurisdiction is assigned yet (0% tax; the invoice form should warn rather
 * than silently omit tax if any line is taxable).
 */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;

  const customer = await prisma.customer.findUnique({
    where: { id: params.id },
    include: { taxJurisdiction: true },
  });
  if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    state: customer.taxJurisdiction?.state ?? null,
    county: customer.taxJurisdiction?.county ?? null,
    stateRate: customer.taxJurisdiction?.stateRate.toString() ?? "0",
    countyRate: customer.taxJurisdiction?.countyRate.toString() ?? "0",
  });
}
