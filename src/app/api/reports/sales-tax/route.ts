import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

/**
 * Sales tax actually collected, grouped by (state, county), over a date
 * range — what gets remitted to each authority. County tax is broken out
 * separately from state tax per row since they're reported/remitted to
 * different authorities.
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
      taxState: { not: null },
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
    select: {
      taxState: true,
      taxCounty: true,
      stateTaxAmount: true,
      countyTaxAmount: true,
    },
  });

  const byJurisdiction = new Map<
    string,
    { state: string; county: string | null; invoiceCount: number; stateTax: number; countyTax: number }
  >();

  for (const inv of invoices) {
    const key = `${inv.taxState}::${inv.taxCounty ?? ""}`;
    const existing = byJurisdiction.get(key) ?? {
      state: inv.taxState!,
      county: inv.taxCounty,
      invoiceCount: 0,
      stateTax: 0,
      countyTax: 0,
    };
    existing.invoiceCount += 1;
    existing.stateTax += Number(inv.stateTaxAmount);
    existing.countyTax += Number(inv.countyTaxAmount);
    byJurisdiction.set(key, existing);
  }

  const rows = Array.from(byJurisdiction.values())
    .map((r) => ({
      ...r,
      stateTax: Number(r.stateTax.toFixed(2)),
      countyTax: Number(r.countyTax.toFixed(2)),
      totalTax: Number((r.stateTax + r.countyTax).toFixed(2)),
    }))
    .sort((a, b) => a.state.localeCompare(b.state) || (a.county ?? "").localeCompare(b.county ?? ""));

  const grandTotalState = Number(rows.reduce((sum, r) => sum + r.stateTax, 0).toFixed(2));
  const grandTotalCounty = Number(rows.reduce((sum, r) => sum + r.countyTax, 0).toFixed(2));

  return NextResponse.json({ rows, grandTotalState, grandTotalCounty });
}
