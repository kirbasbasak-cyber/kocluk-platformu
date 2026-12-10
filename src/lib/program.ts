/** Haftalık program: görev durumları ve otomatik hesaplamalar. */

export const DURUMLAR = {
  planlandi: { ad: "Planlandı", sinif: "bg-[#EEF1F5] text-[#3E4C63]" },
  tamamlandi: { ad: "Tamamlandı", sinif: "bg-[#E7F4EC] text-iyi" },
  kismen: { ad: "Kısmen", sinif: "bg-[#FFF4E5] text-dikkat" },
  yapilmadi: { ad: "Yapılmadı", sinif: "bg-[#FDECEC] text-hata" },
} as const;
export type GorevDurumu = keyof typeof DURUMLAR;

export type Gorev = {
  id: string;
  day_index: number;
  subject_id: string | null;
  topic_id: string | null;
  description: string;
  target_questions: number;
  target_minutes: number;
  is_review: boolean;
  status: GorevDurumu;
  actual_questions: number | null;
  actual_minutes: number | null;
  sort: number;
};

/**
 * Gerçekleşen süre ve soru. Koç elle girdiyse o değer kullanılır; girmediyse
 * tamamlanan görevde hedefin tamamı, kısmen yapılanda yarısı sayılır.
 */
export function gerceklesen(g: Pick<Gorev, "status" | "target_minutes" | "target_questions" | "actual_minutes" | "actual_questions">) {
  const oran = g.status === "tamamlandi" ? 1 : g.status === "kismen" ? 0.5 : 0;
  return {
    dakika: oran === 0 ? 0 : g.actual_minutes ?? Math.round(g.target_minutes * oran),
    soru: oran === 0 ? 0 : g.actual_questions ?? Math.round(g.target_questions * oran),
    elle: oran !== 0 && (g.actual_minutes != null || g.actual_questions != null),
  };
}

export function haftaOzeti(gorevler: Gorev[]) {
  let planDk = 0, gercekDk = 0, planSoru = 0, gercekSoru = 0, tamam = 0, kismen = 0, yapilmadi = 0;
  for (const g of gorevler) {
    const x = gerceklesen(g);
    planDk += g.target_minutes;
    planSoru += g.target_questions;
    gercekDk += x.dakika;
    gercekSoru += x.soru;
    if (g.status === "tamamlandi") tamam++;
    else if (g.status === "kismen") kismen++;
    else if (g.status === "yapilmadi") yapilmadi++;
  }
  const n = gorevler.length;
  return {
    planDk, gercekDk, planSoru, gercekSoru, tamam, kismen, yapilmadi,
    bekleyen: n - tamam - kismen - yapilmadi,
    toplam: n,
    // Görev bazında: tamamlanan 1, kısmen 0,5 sayılır.
    oran: n ? Math.round(((tamam + kismen * 0.5) / n) * 100) : 0,
  };
}
