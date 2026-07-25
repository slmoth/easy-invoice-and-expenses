import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

/**
 * Clears the price-review flag on an invoice after an admin has looked at
 * its overridden line item prices. Does not change any pricing data itself.
 */
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const existing = await prisma.invoice.findUnique({ where: { id: params.id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const invoice = await prisma.invoice.update({
    where: { id: params.id },
    data: {
      needsReview: false,
      reviewedAt: new Date(),
      reviewedByUserId: user.id,
    },
  });

  return NextResponse.json(invoice);
}
