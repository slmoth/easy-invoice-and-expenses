import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

/**
 * Invoice totals grouped by salesman (commission attribution field) over a
 * date range, for admin commission calculations. Admin-only.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const params = req.nextUrl.searchParams;
  const dateFrom = params.get("dateFrom");
  const dateTo = params.get("dateTo");
  const status = params.get("status") || undefined;

  const invoices = await prisma.invoice.findMany({
    where: {
      ...(dateFrom || dateTo
        ? {
            invoiceDate: {
              ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
              ...(dateTo ? { lte: new Date(dateTo) } : {}),
            },
          }
        : {}),
      ...(status ? { status: status as "DRAFT" | "SENT" | "PAID" } : {}),
    },
    include: { salesman: { select: { id: true, name: true } } },
  });

  const bySalesman = new Map<
    string,
    { salesmanId: string; salesmanName: string; invoiceCount: number; total: number }
  >();

  for (const inv of invoices) {
    const key = inv.salesmanId;
    const existing = bySalesman.get(key) ?? {
      salesmanId: inv.salesmanId,
      salesmanName: inv.salesman.name,
      invoiceCount: 0,
      total: 0,
    };
    existing.invoiceCount += 1;
    existing.total += Number(inv.total);
    bySalesman.set(key, existing);
  }

  const rows = Array.from(bySalesman.values())
    .map((r) => ({ ...r, total: Number(r.total.toFixed(2)) }))
    .sort((a, b) => b.total - a.total);

  const grandTotal = Number(rows.reduce((sum, r) => sum + r.total, 0).toFixed(2));

  return NextResponse.json({ rows, grandTotal });
}
