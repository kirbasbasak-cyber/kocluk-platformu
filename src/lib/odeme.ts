/** Ödeme takibi: taksit planı, durumlar ve para yazımı. */

export const YONTEMLER = { nakit: "Nakit", havale: "Havale / EFT", kart: "Kart", diger: "Diğer" } as const;
export type Yontem = keyof typeof YONTEMLER;

export type Taksit = {
  id: string; package_id: string; installment_no: number; due_on: string; amount: number;
  paid_on: string | null; paid_amount: number | null; method: Yontem | null; note: string | null;
};
export type Paket = {
  id: string; student_id: string; name: string; starts_on: string; ends_on: string;
  total_amount: number; installment_count: number; created_at: string; payments: Taksit[];
};

export const DURUMLAR = {
  odendi: { ad: "Ödendi", sinif: "bg-[#E7F4EC] text-iyi" },
  kismi: { ad: "Kısmi ödendi", sinif: "bg-[#FFF4E5] text-dikkat" },
  gecikti: { ad: "Gecikti", sinif: "bg-[#FDECEC] text-hata" },
  bekliyor: { ad: "Bekliyor", sinif: "bg-[#EEF1F5] text-[#3E4C63]" },
} as const;
export type TaksitDurumu = keyof typeof DURUMLAR;

const kurus = (n: number) => Math.round(Number(n) * 100);

/** Taksitte kalan tutar (TL). */
export const kalanTutar = (t: Pick<Taksit, "amount" | "paid_amount">) => Math.max(0, kurus(t.amount) - kurus(t.paid_amount ?? 0)) / 100;

export function taksitDurumu(t: Pick<Taksit, "amount" | "paid_amount" | "due_on">, bugun: string): TaksitDurumu {
  const kalan = kalanTutar(t);
  if (kalan === 0) return "odendi";
  if (t.due_on < bugun) return "gecikti";
  if ((t.paid_amount ?? 0) > 0) return "kismi";
  return "bekliyor";
}

/** 1500 → "₺1.500", 1500.5 → "₺1.500,50" */
export function para(n: number | null | undefined): string {
  if (n == null) return "—";
  const tam = Number.isInteger(Math.round(n * 100) / 100);
  return Number(n).toLocaleString("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: tam ? 0 : 2, maximumFractionDigits: 2 });
}

/** Aya ekleme; ayın son gününü aşarsa son güne çekilir (31 Ocak + 1 ay → 28/29 Şubat). */
export function ayEkle(iso: string, ay: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const hedef = new Date(Date.UTC(y, m - 1 + ay, 1));
  const sonGun = new Date(Date.UTC(hedef.getUTCFullYear(), hedef.getUTCMonth() + 1, 0)).getUTCDate();
  hedef.setUTCDate(Math.min(d, sonGun));
  return hedef.toISOString().slice(0, 10);
}

/** Toplamı eşit taksitlere böler (kuruş farkı son taksitte), vadeler aylık. */
export function taksitPlani(toplam: number, adet: number, ilkVade: string) {
  const t = kurus(toplam), parca = Math.floor(t / adet);
  const tutarlar = Array.from({ length: adet }, (_, i) => (i === adet - 1 ? t - parca * (adet - 1) : parca) / 100);
  const vadeler = Array.from({ length: adet }, (_, i) => ayEkle(ilkVade, i));
  return { tutarlar, vadeler };
}

export function paketOzeti(p: Pick<Paket, "payments">, bugun: string) {
  let toplam = 0, odenen = 0, geciken = 0;
  for (const t of p.payments) {
    toplam += kurus(t.amount);
    odenen += kurus(t.paid_amount ?? 0);
    if (taksitDurumu(t, bugun) === "gecikti") geciken += kurus(kalanTutar(t));
  }
  const sonraki = [...p.payments].sort((a, b) => a.due_on.localeCompare(b.due_on)).find((t) => kalanTutar(t) > 0) ?? null;
  return { toplam: toplam / 100, odenen: odenen / 100, kalan: Math.max(0, toplam - odenen) / 100, geciken: geciken / 100, sonraki };
}

/** Kullanıcının yazdığı tutar: "1.500,50", "1500.5", "1500" kabul edilir. */
export function tutarOku(s: string): number | null {
  let v = s.trim().replace(/\s|₺|TL/gi, "");
  if (!v) return null;
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, "");
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
