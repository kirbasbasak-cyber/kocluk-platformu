/** Konu takibi: durumlar ve tekrar takvimi kuralları. */
import { gunEkle } from "@/lib/hafta";

export const KONU_DURUMLARI = {
  baslanmadi: { ad: "Başlanmadı", sinif: "bg-[#EEF1F5] text-[#3E4C63]" },
  calisiliyor: { ad: "Çalışılıyor", sinif: "bg-[#EAF0FA] text-lacivert" },
  tamamlandi: { ad: "Tamamlandı", sinif: "bg-[#E7F4EC] text-iyi" },
  tekrar: { ad: "Tekrar edilmeli", sinif: "bg-[#FFF4E5] text-dikkat" },
  eksik: { ad: "Eksik", sinif: "bg-[#FDECEC] text-hata" },
} as const;
export type KonuDurumu = keyof typeof KONU_DURUMLARI;

export type KonuKaydi = {
  topic_id: string;
  status: KonuDurumu;
  first_studied_on: string | null;
  test_score: number | null;
  last_review_on: string | null;
  next_review_on: string | null;
};

export const ILK_TEKRAR_GUN = 7;
export const EN_UZUN_ARALIK_GUN = 60;

const gunFarki = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

/**
 * "Tekrar yapıldı" denince bir sonraki tekrar tarihi: önceki aralığın iki katı
 * (ilk tekrarda 7 gün), en fazla 60 gün.
 */
export function sonrakiTekrar(bugun: string, sonTekrar: string | null, sonrakiPlan: string | null): string {
  const onceki = sonTekrar && sonrakiPlan ? gunFarki(sonTekrar, sonrakiPlan) : 0;
  const aralik = onceki > 0 ? Math.min(onceki * 2, EN_UZUN_ARALIK_GUN) : ILK_TEKRAR_GUN;
  return gunEkle(bugun, aralik);
}
