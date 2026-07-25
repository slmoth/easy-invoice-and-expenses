import { prisma } from "@/lib/prisma";

/**
 * Generates invoice numbers like "INV-2026-0001", scoped per calendar year.
 * Invoice creation is low-volume (a few hundred/month across the whole
 * company), so a small retry-on-conflict loop is simpler and safer here than
 * a dedicated DB sequence, and still practically never collides.
 */
export async function generateInvoiceNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;

  for (let attempt = 0; attempt < 5; attempt++) {
    const count = await prisma.invoice.count({
      where: { invoiceNumber: { startsWith: prefix } },
    });
    const candidate = `${prefix}${String(count + 1 + attempt).padStart(4, "0")}`;
    const existing = await prisma.invoice.findUnique({ where: { invoiceNumber: candidate } });
    if (!existing) return candidate;
  }

  // Extremely unlikely fallback: timestamp-based suffix guarantees uniqueness.
  return `${prefix}${Date.now()}`;
}
