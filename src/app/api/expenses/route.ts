import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { expenseSchema } from "@/lib/validation";
import type { Prisma, PaymentMethod } from "@prisma/client";

// Expense tracking is admin-only end to end — salesmen have no route here at all.
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const params = req.nextUrl.searchParams;
  const payee = params.get("payee") || undefined;
  const category = params.get("category") || undefined;
  const paymentMethod = params.get("paymentMethod") || undefined;
  const dateFrom = params.get("dateFrom");
  const dateTo = params.get("dateTo");

  const where: Prisma.ExpenseWhereInput = {};
  if (payee) where.payee = { contains: payee, mode: "insensitive" };
  if (category) where.category = category;
  if (paymentMethod) where.paymentMethod = paymentMethod as PaymentMethod;
  if (dateFrom || dateTo) {
    where.date = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };
  }

  const expenses = await prisma.expense.findMany({
    where,
    include: { createdByUser: { select: { id: true, name: true } } },
    orderBy: { date: "desc" },
  });

  return NextResponse.json(expenses);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json();
  const parsed = expenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const expense = await prisma.expense.create({
    data: {
      ...parsed.data,
      amount: parsed.data.amount.toFixed(2),
      createdByUserId: user.id,
    },
  });

  return NextResponse.json(expense, { status: 201 });
}
