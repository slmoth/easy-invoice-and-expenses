import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import type { Prisma } from "@prisma/client";

export type InvoiceForPdf = Prisma.InvoiceGetPayload<{
  include: {
    customer: true;
    salesman: true;
    lineItems: { include: { item: true } };
  };
}>;

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: "Helvetica", color: "#1a1a1a" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  companyName: { fontSize: 16, fontWeight: 700, marginBottom: 4 },
  small: { fontSize: 9, color: "#555" },
  invoiceTitle: { fontSize: 20, fontWeight: 700, textAlign: "right" },
  metaTable: { marginTop: 8, textAlign: "right" },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  billTo: { fontSize: 10 },
  billToLabel: { fontSize: 9, color: "#555", marginBottom: 4, textTransform: "uppercase" },
  table: { display: "flex", width: "100%", borderTop: "1px solid #ddd" },
  tableRow: { flexDirection: "row", borderBottom: "1px solid #eee", paddingVertical: 6 },
  tableHeaderRow: {
    flexDirection: "row",
    borderBottom: "1px solid #333",
    paddingBottom: 6,
    fontWeight: 700,
  },
  colDesc: { width: "46%" },
  colQty: { width: "12%", textAlign: "right" },
  colPrice: { width: "18%", textAlign: "right" },
  colTotal: { width: "24%", textAlign: "right" },
  totalsBlock: { marginTop: 16, alignItems: "flex-end" },
  totalsRow: { flexDirection: "row", width: 200, justifyContent: "space-between", marginBottom: 4 },
  grandTotalRow: {
    flexDirection: "row",
    width: 200,
    justifyContent: "space-between",
    marginTop: 4,
    paddingTop: 4,
    borderTop: "1px solid #333",
    fontWeight: 700,
    fontSize: 12,
  },
  notes: { marginTop: 24, fontSize: 9, color: "#555" },
  footer: { position: "absolute", bottom: 24, left: 32, right: 32, fontSize: 8, color: "#999", textAlign: "center" },
  statusBadge: { marginTop: 6, fontSize: 9, textAlign: "right", textTransform: "uppercase", letterSpacing: 1 },
});

function money(value: unknown): string {
  return `$${Number(value).toFixed(2)}`;
}

function formatDate(date: Date | string | null): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function InvoiceDocument({ invoice }: { invoice: InvoiceForPdf }) {
  const company = {
    name: process.env.COMPANY_NAME || "Your Company Name",
    address: process.env.COMPANY_ADDRESS || "",
    phone: process.env.COMPANY_PHONE || "",
    email: process.env.COMPANY_EMAIL || "",
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.companyName}>{company.name}</Text>
            {company.address ? <Text style={styles.small}>{company.address}</Text> : null}
            {company.phone ? <Text style={styles.small}>{company.phone}</Text> : null}
            {company.email ? <Text style={styles.small}>{company.email}</Text> : null}
          </View>
          <View>
            <Text style={styles.invoiceTitle}>INVOICE</Text>
            <View style={styles.metaTable}>
              <Text style={styles.small}>#{invoice.invoiceNumber}</Text>
              <Text style={styles.small}>Date: {formatDate(invoice.invoiceDate)}</Text>
              <Text style={styles.small}>Due: {formatDate(invoice.dueDate)}</Text>
            </View>
            <Text style={styles.statusBadge}>{invoice.status}</Text>
          </View>
        </View>

        <View style={styles.sectionRow}>
          <View style={styles.billTo}>
            <Text style={styles.billToLabel}>Bill To</Text>
            <Text>{invoice.customer.name}</Text>
            {invoice.customer.contactName ? <Text>{invoice.customer.contactName}</Text> : null}
            {invoice.customer.address ? <Text>{invoice.customer.address}</Text> : null}
            {invoice.customer.phone ? <Text>{invoice.customer.phone}</Text> : null}
          </View>
          <View style={styles.billTo}>
            <Text style={styles.billToLabel}>Salesman</Text>
            <Text>{invoice.salesman.name}</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHeaderRow}>
            <Text style={styles.colDesc}>Description</Text>
            <Text style={styles.colQty}>Qty</Text>
            <Text style={styles.colPrice}>Unit Price</Text>
            <Text style={styles.colTotal}>Total</Text>
          </View>
          {invoice.lineItems.map((line) => (
            <View style={styles.tableRow} key={line.id}>
              <Text style={styles.colDesc}>{line.description}{line.taxable ? "" : " *"}</Text>
              <Text style={styles.colQty}>
                {Number(line.qty).toString()} {line.item.unit}
              </Text>
              <Text style={styles.colPrice}>{money(line.finalUnitPrice)}</Text>
              <Text style={styles.colTotal}>{money(line.lineTotal)}</Text>
            </View>
          ))}
        </View>

        {invoice.lineItems.some((l) => !l.taxable) ? (
          <Text style={styles.small}>* not subject to sales tax</Text>
        ) : null}

        <View style={styles.totalsBlock}>
          <View style={styles.totalsRow}>
            <Text>Subtotal</Text>
            <Text>{money(invoice.subtotal)}</Text>
          </View>
          {invoice.taxState ? (
            <View style={styles.totalsRow}>
              <Text>
                {invoice.taxState} Tax ({Number(invoice.stateTaxRate)}%)
              </Text>
              <Text>{money(invoice.stateTaxAmount)}</Text>
            </View>
          ) : null}
          {invoice.taxCounty ? (
            <View style={styles.totalsRow}>
              <Text>
                {invoice.taxCounty} County Tax ({Number(invoice.countyTaxRate)}%)
              </Text>
              <Text>{money(invoice.countyTaxAmount)}</Text>
            </View>
          ) : null}
          <View style={styles.grandTotalRow}>
            <Text>Total Due</Text>
            <Text>{money(invoice.total)}</Text>
          </View>
        </View>

        {invoice.notes ? (
          <View style={styles.notes}>
            <Text style={styles.billToLabel}>Notes</Text>
            <Text>{invoice.notes}</Text>
          </View>
        ) : null}

        <Text style={styles.footer}>
          {company.name} &middot; Invoice {invoice.invoiceNumber} &middot; Generated {formatDate(new Date())}
        </Text>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(invoice: InvoiceForPdf): Promise<Buffer> {
  return renderToBuffer(<InvoiceDocument invoice={invoice} />);
}
