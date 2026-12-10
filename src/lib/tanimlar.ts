/** Ekranlarda kullanılan sabit etiketler ve tipler. */

export const ALANLAR = {
  SAY: "Sayısal", EA: "Eşit Ağırlık", SOZ: "Sözel", DIL: "Dil",
  LISANS: "Lisans", ONLISANS: "Ön Lisans", ORTAOGRETIM: "Ortaöğretim", AGRUBU: "Lisans + A Grubu",
} as const;
export type Alan = keyof typeof ALANLAR;

/** Sınava göre seçilebilen alanlar (KPSS'de sınav düzeyi). Listede olmayan sınavda alan sorulmaz. */
export const SINAV_ALANLARI: Record<string, { etiket: string; secenekler: Alan[] }> = {
  YKS: { etiket: "Alan", secenekler: ["SAY", "EA", "SOZ", "DIL"] },
  KPSS: { etiket: "KPSS düzeyi", secenekler: ["LISANS", "AGRUBU", "ONLISANS", "ORTAOGRETIM"] },
};

export const SINIFLAR = ["9. sınıf", "10. sınıf", "11. sınıf", "12. sınıf", "Mezun", "8. sınıf", "7. sınıf", "Lisans", "Ön lisans", "Ortaöğretim"];
export const GORUSME_SIKLIGI = ["Haftada 1", "Haftada 2", "2 haftada 1", "Ayda 1"];

export type Ogrenci = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  grade: string | null;
  exam_track_id: string;
  field: Alan | null;
  target_program: string | null;
  target_university: string | null;
  target_score: number | null;
  target_rank: number | null;
  start_date: string;
  meeting_frequency: string | null;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  exam_tracks?: { code: string; name: string } | null;
};

/** "2026-12-10" → "10 Aralık 2026" (tarih yerel gün olarak okunur). */
export function tarih(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const ay = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"][m - 1];
  return `${d} ${ay} ${y}`;
}

export function sayi(n: number | null | undefined): string {
  return n == null ? "—" : n.toLocaleString("tr-TR");
}

export function basHarfler(ad: string): string {
  return ad.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toLocaleUpperCase("tr-TR") ?? "").join("");
}
