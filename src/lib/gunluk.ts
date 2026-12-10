/** Günlük çalışma: çalışma türleri ve ay yardımcıları. */

export const TURLER = { konu: "Konu anlatımı", soru: "Soru çözümü", tekrar: "Tekrar", deneme: "Deneme" } as const;
export type CalismaTuru = keyof typeof TURLER;

export type CalismaKaydi = {
  id: string;
  studied_on: string;
  subject_id: string | null;
  topic_id: string | null;
  minutes: number;
  question_count: number;
  correct: number;
  wrong: number;
  blank: number;
  kind: CalismaTuru;
};

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export const gecerliAy = (s: string | undefined): s is string => !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function ayEtiketi(ay: string) {
  const [y, m] = ay.split("-").map(Number);
  return `${AYLAR[m - 1]} ${y}`;
}

export function ayKaydir(ay: string, n: number) {
  const [y, m] = ay.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return t.toISOString().slice(0, 7);
}

/** Ayın günleri ve ilk günün haftadaki yeri (pazartesi = 0). */
export function ayGunleri(ay: string) {
  const [y, m] = ay.split("-").map(Number);
  const gunSayisi = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const bosluk = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const gunler = Array.from({ length: gunSayisi }, (_, i) => `${ay}-${String(i + 1).padStart(2, "0")}`);
  return { gunler, bosluk };
}

/** Cevaplanan sorularda doğru oranı (%), cevap yoksa null. */
export function dogruOrani(dogru: number, yanlis: number) {
  return dogru + yanlis ? Math.round((dogru / (dogru + yanlis)) * 100) : null;
}
