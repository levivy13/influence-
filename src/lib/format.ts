// Transforme 1234567 en "1,2 M" (format français court)
export function formatCompact(n: number): string {
  return new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

// Transforme 1234567 en "1 234 567"
export function formatNumber(n: number): string {
  return new Intl.NumberFormat("fr-FR").format(n);
}
