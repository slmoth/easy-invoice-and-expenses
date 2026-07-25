import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { computeAllPricesForCustomer } from "@/lib/pricing";

/**
 * Returns { itemId: computedUnitPrice } for this customer's volume group.
 * Deliberately the only pricing-related data a salesman's session can reach:
 * no item cost, no markup percentage, just the final number to bill. Used by
 * the invoice form to auto-populate line prices when a customer is selected.
 */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;

  const customer = await prisma.customer.findUnique({ where: { id: params.id } });
  if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const prices = await computeAllPricesForCustomer(params.id);
  return NextResponse.json(prices);
}
