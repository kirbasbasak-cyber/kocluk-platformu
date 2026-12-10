/** Hedef takibi: hedef türleri, güncel değerin verilerden hesaplanması ve ilerleme. */
import { gunEkle } from "@/lib/hafta";
import type { Deneme } from "@/lib/deneme";

export const VADELER = { kisa: "Kısa vadeli", orta: "Orta vadeli", uzun: "Uzun vadeli" } as const;
export type Vade = keyof typeof VADELER;

/** yon: 1 → büyüdükçe iyi, -1 → küçüldükçe iyi */
export const METRIKLER = {
  net: { ad: "Net", birim: "net", yon: 1, aciklama: "Seçilen oturumdaki son denemenin toplam neti ya da seçilen dersin neti" },
  puan: { ad: "Puan", birim: "puan", yon: 1, aciklama: "Son denemede girilen puan" },
  siralama: { ad: "Sıralama", birim: "sıra", yon: -1, aciklama: "Son denemede girilen sıralama (küçüldükçe iyi)" },
  haftalik_soru: { ad: "Haftalık soru", birim: "soru", yon: 1, aciklama: "Günlük Çalışma kayıtlarında son 7 günde çözülen soru" },
  gunluk_sure: { ad: "Günlük çalışma süresi", birim: "dk", yon: 1, aciklama: "Günlük Çalışma kayıtlarında son 7 günün günlük ortalaması (dakika)" },
  eksik_konu: { ad: "Eksik konu sayısı", birim: "konu", yon: -1, aciklama: "Konu Takibi'nde \"Eksik\" işaretli konu sayısı" },
} as const;
export type Metrik = keyof typeof METRIKLER;

export type Hedef = {
  id: string; term: Vade; title: string; metric: Metrik; subject_id: string | null; section_id: string | null;
  start_value: number; target_value: number; due_on: string | null; achieved_at: string | null; created_at: string;
};

export type CalismaOzeti = { studied_on: string; minutes: number; question_count: number };
export type Nokta = { etiket: string; deger: number };

export type HedefVerisi = {
  denemeler: Deneme[]; // eskiden yeniye
  calismalar: CalismaOzeti[];
  eksikKonu: number;
  bugun: string;
};

/** Hedefin zaman içindeki değerleri (grafik için) ve güncel değer. */
export function hedefSerisi(h: Pick<Hedef, "metric" | "section_id" | "subject_id">, v: HedefVerisi): { seri: Nokta[]; guncel: number | null } {
  switch (h.metric) {
    case "net": {
      const seri = v.denemeler
        .filter((d) => d.section_id === h.section_id)
        .map((d) => {
          const r = h.subject_id ? d.exam_results.find((x) => x.subject_id === h.subject_id) : null;
          if (h.subject_id && !r) return null;
          const net = h.subject_id ? Number(r!.net) : d.exam_results.reduce((t, x) => t + Number(x.net), 0);
          return { etiket: d.taken_on, deger: net };
        })
        .filter((x): x is Nokta => !!x);
      return { seri, guncel: seri.at(-1)?.deger ?? null };
    }
    case "puan":
    case "siralama": {
      const alan = h.metric === "puan" ? "score" : "rank";
      const seri = v.denemeler
        .filter((d) => (!h.section_id || d.section_id === h.section_id) && d[alan] != null)
        .map((d) => ({ etiket: d.taken_on, deger: Number(d[alan]) }));
      return { seri, guncel: seri.at(-1)?.deger ?? null };
    }
    case "haftalik_soru":
    case "gunluk_sure": {
      // Bugünle biten 8 adet 7 günlük dönem (en eskiden en yeniye).
      const seri: Nokta[] = [];
      for (let i = 7; i >= 0; i--) {
        const son = gunEkle(v.bugun, -7 * i), ilk = gunEkle(son, -6);
        const kayitlar = v.calismalar.filter((c) => c.studied_on >= ilk && c.studied_on <= son);
        const deger = h.metric === "haftalik_soru"
          ? kayitlar.reduce((t, c) => t + c.question_count, 0)
          : Math.round(kayitlar.reduce((t, c) => t + c.minutes, 0) / 7);
        seri.push({ etiket: son, deger });
      }
      return { seri, guncel: seri.at(-1)!.deger };
    }
    case "eksik_konu":
      return { seri: [], guncel: v.eksikKonu };
  }
}

/** Başlangıçtan hedefe ilerleme yüzdesi (0–100). Yön, hedef türüne göre değil başlangıç–hedef farkına göre belirlenir. */
export function ilerleme(baslangic: number, hedef: number, guncel: number | null): number | null {
  if (guncel == null) return null;
  if (hedef === baslangic) return ulasildi(baslangic, hedef, guncel) ? 100 : 0;
  const oran = (guncel - baslangic) / (hedef - baslangic);
  return Math.max(0, Math.min(100, Math.round(oran * 100)));
}

/** Güncel değer hedefe ulaştı mı (başlangıca göre doğru yönde)? */
export function ulasildi(baslangic: number, hedef: number, guncel: number | null): boolean {
  if (guncel == null) return false;
  return hedef >= baslangic ? guncel >= hedef : guncel <= hedef;
}

export function degerYaz(m: Metrik, n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  const s = n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
  if (m === "siralama") return `${s}.`;
  if (m === "gunluk_sure") return `${s} dk`;
  return s;
}
