import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireAdmin } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { updateInvoiceSchema } from "@/lib/validation";
import { buildLineItemsData } from "@/lib/invoiceService";
import { logAudit } from "@/lib/audit";

const invoiceInclude = {
  customer: true,
  salesman: true,
  createdByUser: true,
  reviewedByUser: true,
  lineItems: { include: { item: true }, orderBy: { sortOrder: "asc" as const } },
};

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const invoice = await prisma.invoice.findUnique({
    where: { id: params.id },
    include: invoiceInclude,
  });

  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Server-side ownership check, independent of anything the UI hides:
  // a salesman requesting another salesman's invoice by ID gets 404, not
  // the invoice data.
  if (user.role === "SALESMAN" && invoice.createdByUserId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(invoice);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  // Invoices are not editable by salesmen once created, only by admins —
  // this protects the commission-relevant fields (salesman attribution,
  // prices, status) from after-the-fact tampering by the person the
  // commission is paid to.
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const existing = await prisma.invoice.findUnique({ where: { id: params.id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;

  const data: Record<string, unknown> = {};
  if (input.invoiceDate !== undefined) data.invoiceDate = input.invoiceDate;
  if (input.dueDate !== undefined) data.dueDate = input.dueDate;
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.status !== undefined) data.status = input.status;

  if (input.salesmanId && input.salesmanId !== existing.salesmanId) {
    const newSalesman = await prisma.user.findUnique({ where: { id: input.salesmanId } });
    if (!newSalesman) {
      return NextResponse.json({ error: "salesmanId does not reference a real user" }, { status: 400 });
    }
    data.salesmanId = input.salesmanId;
    await logAudit({
      entityType: "Invoice",
      entityId: existing.id,
      action: "reassign_salesman",
      field: "salesmanId",
      oldValue: existing.salesmanId,
      newValue: input.salesmanId,
      changedByUserId: user.id,
    });
  }

  let lineItemsUpdate: Awaited<ReturnType<typeof buildLineItemsData>>["lineData"] | undefined;
  if (input.lineItems) {
    const {
      lineData,
      subtotal,
      taxState,
      taxCounty,
      stateTaxRate,
      countyTaxRate,
      stateTaxAmount,
      countyTaxAmount,
      total,
      needsReview,
    } = await buildLineItemsData(existing.customerId, input.lineItems);
    data.subtotal = subtotal;
    data.taxState = taxState;
    data.taxCounty = taxCounty;
    data.stateTaxRate = stateTaxRate;
    data.countyTaxRate = countyTaxRate;
    data.stateTaxAmount = stateTaxAmount;
    data.countyTaxAmount = countyTaxAmount;
    data.total = total;
    data.needsReview = needsReview;
    lineItemsUpdate = lineData;

    await logAudit({
      entityType: "Invoice",
      entityId: existing.id,
      action: "edit_line_items",
      oldValue: existing.total.toString(),
      newValue: total,
      changedByUserId: user.id,
    });
  }

  const invoice = await prisma.$transaction(async (tx) => {
    if (lineItemsUpdate) {
      await tx.invoiceLineItem.deleteMany({ where: { invoiceId: existing.id } });
    }
    return tx.invoice.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(lineItemsUpdate ? { lineItems: { create: lineItemsUpdate } } : {}),
      },
      include: invoiceInclude,
    });
  });

  return NextResponse.json(invoice);
}
