/** Haftalık program için tarih yardımcıları. Tarihler "YYYY-MM-DD" metnidir. */

export const GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const yaz = (t: Date) => t.toISOString().slice(0, 10);

export function gunEkle(iso: string, gun: number): string {
  const t = utc(iso);
  t.setUTCDate(t.getUTCDate() + gun);
  return yaz(t);
}

/** Verilen günün haftasının pazartesisi. */
export function pazartesi(iso: string): string {
  const gun = (utc(iso).getUTCDay() + 6) % 7; // pazartesi = 0
  return gunEkle(iso, -gun);
}

export function gecerliTarih(s: string | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s).getTime()) && yaz(utc(s)) === s;
}

/** "7–13 Aralık 2026" veya "29 Aralık 2026 – 4 Ocak 2027" */
export function haftaEtiketi(pzt: string): string {
  const a = utc(pzt), b = utc(gunEkle(pzt, 6));
  const g = (t: Date) => t.getUTCDate(), ay = (t: Date) => AYLAR[t.getUTCMonth()], yil = (t: Date) => t.getUTCFullYear();
  if (yil(a) !== yil(b)) return `${g(a)} ${ay(a)} ${yil(a)} – ${g(b)} ${ay(b)} ${yil(b)}`;
  if (ay(a) !== ay(b)) return `${g(a)} ${ay(a)} – ${g(b)} ${ay(b)} ${yil(b)}`;
  return `${g(a)}–${g(b)} ${ay(a)} ${yil(a)}`;
}

/** "8 Ara" */
export function kisaTarih(iso: string): string {
  const t = utc(iso);
  return `${t.getUTCDate()} ${AYLAR[t.getUTCMonth()].slice(0, 3)}`;
}

/** 130 → "2 sa 10 dk" */
export function sure(dk: number): string {
  const s = Math.floor(dk / 60), d = Math.round(dk % 60);
  if (!s) return `${d} dk`;
  return d ? `${s} sa ${d} dk` : `${s} sa`;
}
