/** Öğrenci girişi: rol ve izin verilen yollar (middleware ve sayfalar ortak kullanır). */
export const OGRENCI_ROLU = "ogrenci";
export const OGRENCI_ANA = "/ben";
/** Öğrencinin açabildiği yollar. */
export const OGRENCI_YOLLARI = ["/ben", "/sifre-belirle"];
/** Giriş yapmadan açılabilen yollar. */
export const ACIK_YOLLAR = ["/giris", "/davet", "/sifre-sifirla"];

export const yolEslesir = (yol: string, liste: string[]) => liste.some((p) => yol === p || yol.startsWith(p + "/"));

/** Davet için gereken KVKK onayları: aydınlatma metni + veli açık rızası veya (18+ ise) öğrencinin açık rızası. */
export function davetOnayEksigi(onaylar: string[]): string | null {
  if (!onaylar.includes("aydinlatma")) return "Aydınlatma metninin verildiği kayıtlı değil.";
  if (!onaylar.includes("veli_acik_riza") && !onaylar.includes("ogrenci_acik_riza"))
    return "Velinin açık rızası (18 yaş altı) veya öğrencinin açık rızası (18 yaş ve üstü) kayıtlı değil.";
  return null;
}
