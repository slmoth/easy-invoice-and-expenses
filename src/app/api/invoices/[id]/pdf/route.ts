import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { renderInvoicePdf } from "@/lib/invoicePdf";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const invoice = await prisma.invoice.findUnique({
    where: { id: params.id },
    include: { customer: true, salesman: true, lineItems: { include: { item: true }, orderBy: { sortOrder: "asc" } } },
  });

  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (user.role === "SALESMAN" && invoice.createdByUserId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const pdfBuffer = await renderInvoicePdf(invoice);

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${invoice.invoiceNumber}.pdf"`,
    },
  });
}
