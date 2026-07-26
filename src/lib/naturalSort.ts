/**
 * Sorts PAN codes numerically when they're numeric ("4" before "10"), while
 * still falling back sensibly for non-numeric codes — a plain string sort
 * would put "10" before "4", which reads as wrong to anyone who assigned
 * PAN numbers themselves.
 */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}
