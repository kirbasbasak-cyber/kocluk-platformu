/** Görüşme notları ve haftalık değerlendirme: sabitler ve saat yardımcıları. */

export const AJANDA = {
  getirdi: { ad: "Getirdi", sinif: "bg-[#E7F4EC] text-iyi" },
  getirmedi: { ad: "Getirmedi", sinif: "bg-[#FDECEC] text-hata" },
  ogrenci_yok: { ad: "Öğrenci yok", sinif: "bg-[#EEF1F5] text-[#3E4C63]" },
} as const;
export type AjandaDurumu = keyof typeof AJANDA;

export const VERIMLILIK = ["Çok düşük", "Düşük", "Orta", "İyi", "Çok iyi"]; // 1–5

export type Gorusme = {
  id: string; starts_at: string; duration_minutes: number; topic: string | null; student_agenda: string | null;
  academic_review: string | null; decisions: string | null; next_meeting_at: string | null;
};
export type Degerlendirme = {
  id: string; week_start: string; agenda_check: AjandaDurumu | null; efficiency: number | null;
  difficulties: string | null; next_week_goals: string | null;
};
export type OzelNot = { id: string; ciphertext: string; iv: string; salt: string; kdf_iterations: number; created_at: string };

const TZ = "Europe/Istanbul";

/** Zaman damgasını Türkiye saatinde tarih ve saate ayırır: { tarih: "2026-12-10", saat: "14:30" }. */
export function trParcala(iso: string): { tarih: string; saat: string } {
  const d = new Date(iso);
  const tarih = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
  const saat = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return { tarih, saat };
}

/** Türkiye saatindeki tarih ve saatten zaman damgası (Türkiye 2016'dan beri sabit UTC+3). */
export const trZaman = (tarih: string, saat: string) => `${tarih}T${saat}:00+03:00`;

export const gecerliSaat = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** "10 Aralık 2026 Perşembe, 14:30" */
export function tarihSaatYaz(iso: string, gunAdi = true): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: TZ, day: "numeric", month: "long", year: "numeric", ...(gunAdi ? { weekday: "long" } : {}),
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
}
