/** Deneme analizi: türler ve hesaplar. Net veritabanında hesaplanır; buradaki
 *  hesap yalnızca formda anlık gösterim içindir (aynı kural: doğru − yanlış / katsayı). */

export type Oturum = { id: string; code: string; name: string; wrong_per_correct: number; sort: number };
export type OturumDersi = { id: string; ad: string; soru: number; sort: number };
export type DenemeSonucu = { subject_id: string; correct: number; wrong: number; blank: number; net: number };
export type Deneme = {
  id: string; section_id: string; name: string; publisher: string | null; taken_on: string;
  score: number | null; rank: number | null; exam_results: DenemeSonucu[];
};

export const netHesapla = (dogru: number, yanlis: number, katsayi: number) => dogru - yanlis / katsayi;

export const toplamNet = (d: Deneme) => d.exam_results.reduce((t, r) => t + Number(r.net), 0);

/** Net yazımı: en fazla iki ondalık, Türkçe virgül. */
export function netYaz(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
}

/** İşaretli fark: +2,5 / −1,25 / 0 */
export function farkYaz(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  const r = Math.round(n * 100) / 100;
  if (r === 0) return "0";
  return (r > 0 ? "+" : "−") + Math.abs(r).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
}

export const ortalama = (a: number[]) => (a.length ? a.reduce((t, x) => t + x, 0) / a.length : null);
