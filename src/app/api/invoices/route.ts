import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { createInvoiceSchema } from "@/lib/validation";
import { createInvoice } from "@/lib/invoiceService";
import type { Prisma, InvoiceStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const params = req.nextUrl.searchParams;
  const customerId = params.get("customerId") || undefined;
  const status = params.get("status") || undefined;
  const dateFrom = params.get("dateFrom");
  const dateTo = params.get("dateTo");
  // Admin-only filter. Deliberately read AFTER the role check below decides
  // whether it's honored, so a salesman can never widen their own query by
  // passing salesmanId on the URL.
  const requestedSalesmanId = params.get("salesmanId") || undefined;

  const where: Prisma.InvoiceWhereInput = {};
  if (customerId) where.customerId = customerId;
  if (status) where.status = status as InvoiceStatus;
  if (dateFrom || dateTo) {
    where.invoiceDate = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };
  }

  if (user.role === "SALESMAN") {
    // Hard server-side boundary: a salesman can only ever see invoices they
    // personally created, no matter what query params are sent.
    where.createdByUserId = user.id;
  } else if (requestedSalesmanId) {
    where.createdByUserId = requestedSalesmanId;
  }

  const invoices = await prisma.invoice.findMany({
    where,
    include: {
      customer: { select: { id: true, name: true } },
      salesman: { select: { id: true, name: true } },
      createdByUser: { select: { id: true, name: true } },
    },
    orderBy: { invoiceDate: "desc" },
  });

  return NextResponse.json(invoices);
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await req.json();
  const parsed = createInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const invoice = await createInvoice(parsed.data, user.id);
    return NextResponse.json(invoice, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create invoice";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
