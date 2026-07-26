export const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-status-draftBg text-status-draftFg",
  SENT: "bg-status-sentBg text-status-sentFg",
  PAID: "bg-status-paidBg text-status-paidFg",
};

export function money(v: string) {
  return `$${Number(v).toFixed(2)}`;
}
