import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import type { Prisma, PaymentMethod } from "@prisma/client";

/**
 * Expenses grouped by payee, category, and payment method over a date
 * range. Admin-only. Grouping is done in-process rather than with a raw SQL
 * GROUP BY since expense volume at this scale is tiny (a few hundred rows a
 * month at most).
 */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const params = req.nextUrl.searchParams;
  const dateFrom = params.get("dateFrom");
  const dateTo = params.get("dateTo");
  const paymentMethod = params.get("paymentMethod") || undefined;

  const where: Prisma.ExpenseWhereInput = {};
  if (dateFrom || dateTo) {
    where.date = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };
  }
  if (paymentMethod) where.paymentMethod = paymentMethod as PaymentMethod;

  const expenses = await prisma.expense.findMany({ where });

  function groupBy<K extends string>(keyFn: (e: (typeof expenses)[number]) => K) {
    const map = new Map<K, { key: K; count: number; total: number }>();
    for (const e of expenses) {
      const key = keyFn(e);
      const existing = map.get(key) ?? { key, count: 0, total: 0 };
      existing.count += 1;
      existing.total += Number(e.amount);
      map.set(key, existing);
    }
    return Array.from(map.values())
      .map((r) => ({ ...r, total: Number(r.total.toFixed(2)) }))
      .sort((a, b) => b.total - a.total);
  }

  const byPayee = groupBy((e) => e.payee);
  const byCategory = groupBy((e) => e.category);
  const byPaymentMethod = groupBy((e) => e.paymentMethod);
  const grandTotal = Number(expenses.reduce((sum, e) => sum + Number(e.amount), 0).toFixed(2));

  return NextResponse.json({ byPayee, byCategory, byPaymentMethod, grandTotal, count: expenses.length });
}
