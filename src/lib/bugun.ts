/** Türkiye saatine göre bugünün tarihi (YYYY-MM-DD). */
export function bugunTR(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}
