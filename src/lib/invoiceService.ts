import { prisma } from "@/lib/prisma";
import { computeUnitPrice, sumLineTotal, sumInvoiceTotal } from "@/lib/pricing";
import { generateInvoiceNumber } from "@/lib/invoiceNumber";
import type { z } from "zod";
import type { createInvoiceSchema, invoiceLineInputSchema } from "@/lib/validation";

type LineInput = z.infer<typeof invoiceLineInputSchema>;
type CreateInput = z.infer<typeof createInvoiceSchema>;

/**
 * Shared by invoice create (POST /api/invoices) and admin edit
 * (PATCH /api/invoices/[id]). Always recomputes the "correct" price from the
 * pricing engine for every line, then applies an override on top if the
 * caller supplied one. Any line where the final price differs from the
 * computed price marks the whole invoice for admin review — this is the only
 * guardrail once a price is overridden, per the "allow full override, flag
 * for review" policy: nothing blocks the override, but nothing that deviates
 * from the customer's group pricing goes unnoticed either.
 */
export async function buildLineItemsData(customerId: string, lines: LineInput[]) {
  const customer = await prisma.customer.findUniqueOrThrow({ where: { id: customerId } });

  const items = await prisma.item.findMany({
    where: { id: { in: lines.map((l) => l.itemId) } },
  });
  const itemById = new Map(items.map((i) => [i.id, i]));

  let anyOverridden = false;

  const lineData = await Promise.all(
    lines.map(async (line, index) => {
      const item = itemById.get(line.itemId);
      if (!item) throw new Error(`Item ${line.itemId} not found`);

      const computedUnitPrice = await computeUnitPrice(line.itemId, customer.panId);
      const finalUnitPrice =
        line.unitPriceOverride !== undefined ? line.unitPriceOverride.toFixed(2) : computedUnitPrice;
      const overridden = finalUnitPrice !== computedUnitPrice;
      if (overridden) anyOverridden = true;

      return {
        itemId: item.id,
        description: line.description || item.name,
        qty: line.qty.toString(),
        computedUnitPrice,
        finalUnitPrice,
        overridden,
        lineTotal: sumLineTotal(line.qty, finalUnitPrice),
        sortOrder: index,
      };
    })
  );

  const subtotal = sumInvoiceTotal(lineData.map((l) => l.lineTotal));

  return { lineData, subtotal, total: subtotal, needsReview: anyOverridden };
}

export async function createInvoice(input: CreateInput, actingUserId: string) {
  const { lineData, subtotal, total, needsReview } = await buildLineItemsData(
    input.customerId,
    input.lineItems
  );
  const invoiceNumber = await generateInvoiceNumber();

  return prisma.invoice.create({
    data: {
      invoiceNumber,
      customerId: input.customerId,
      createdByUserId: actingUserId,
      salesmanId: actingUserId,
      invoiceDate: input.invoiceDate,
      dueDate: input.dueDate ?? null,
      notes: input.notes ?? null,
      status: input.status ?? "DRAFT",
      subtotal,
      total,
      needsReview,
      lineItems: { create: lineData },
    },
    include: { customer: true, salesman: true, createdByUser: true, lineItems: { include: { item: true } } },
  });
}
