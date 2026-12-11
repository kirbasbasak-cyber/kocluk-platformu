/**
 * Tek tıkla haftalık program önerisi.
 * Kurallı ve açıklanabilir: geçen haftadan kalanlar, tekrar zamanı gelen konular,
 * eksik konular, devam eden konular ve sıradaki yeni konular; haftalık süre
 * öğrencinin son haftalarda gerçekten yaptığı çalışmadan hesaplanır.
 * Öneri yalnızca taslaktır; koç seçip düzenledikten sonra programa eklenir.
 */
import { gunEkle } from "@/lib/hafta";
import { haftaOzeti, type Gorev } from "@/lib/program";

export type OneriDersi = { id: string; ad: string; soru: number; konular: { id: string; ad: string }[] };
export type KonuDurumKaydi = { topic_id: string; status: string; next_review_on: string | null };
export type GecmisHafta = { hafta: string; gorevler: Gorev[] };

export type OneriGirdisi = {
  hafta: string;
  dersler: OneriDersi[];
  konuDurumlari: KonuDurumKaydi[];
  /** Bu haftadan önceki haftalar (en yakını önce). */
  gecmis: GecmisHafta[];
  /** Bu haftadan önceki 14 günün Günlük Çalışma toplam dakikası. */
  son14GunDk: number;
  mevcut: Gorev[];
  hedefHaftalikSoru: number | null;
  hedefGunlukDk: number | null;
  /** Görev konabilecek ilk gün (0 = Pazartesi). Bu hafta için bugün; geçmiş günlere görev konmaz. */
  ilkGun?: number;
};

export type OneriGorevi = {
  anahtar: string;
  day_index: number;
  subject_id: string | null;
  topic_id: string | null;
  description: string;
  target_minutes: number;
  target_questions: number;
  is_review: boolean;
  tur: "tasinan" | "tekrar" | "deneme" | "eksik" | "devam" | "yeni";
  neden: string;
};

export type Oneri = { gorevler: OneriGorevi[]; kapasite: number; kalan: number; aciklama: string[] };

export const VARSAYILAN_KAPASITE = 600;
const EN_AZ = 120;
const EN_COK = 4200;
const yuvarla = (n: number, adim: number) => Math.round(n / adim) * adim;
const sinirla = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export const saatYaz = (dk: number) => dk < 60 ? `${dk} dk` : (dk % 60 ? `${Math.floor(dk / 60)} sa ${dk % 60} dk` : `${dk / 60} sa`);

/** Haftalık çalışma kapasitesi (dakika) ve nasıl bulunduğu. */
export function kapasiteHesapla(g: Pick<OneriGirdisi, "gecmis" | "son14GunDk" | "hedefGunlukDk">) {
  const aciklama: string[] = [];
  const isaretli = g.gecmis
    .map((h) => ({ h, o: haftaOzeti(h.gorevler) }))
    .filter(({ o }) => o.toplam > 0 && o.bekleyen < o.toplam);
  let kapasite: number;
  if (isaretli.length) {
    const ort = isaretli.reduce((t, x) => t + x.o.gercekDk, 0) / isaretli.length;
    const son = isaretli[0].o;
    if (ort === 0) {
      const ortPlan = isaretli.reduce((t, x) => t + x.o.planDk, 0) / isaretli.length;
      kapasite = ortPlan * 0.6;
      aciklama.push(`Son ${isaretli.length} haftada gerçekleşen çalışma görünmüyor; planlananın %60'ı alındı.`);
    } else if (son.oran >= 85) {
      kapasite = ort * 1.1;
      aciklama.push(`Son ${isaretli.length} haftada ortalama ${saatYaz(yuvarla(ort, 10))} gerçekleşti; son hafta %${son.oran} olduğu için %10 artırıldı.`);
    } else {
      kapasite = ort;
      aciklama.push(`Son ${isaretli.length} haftada ortalama ${saatYaz(yuvarla(ort, 10))} gerçekleşti${son.oran < 60 ? ` (son hafta %${son.oran}); artırılmadı` : ""}.`);
    }
  } else if (g.son14GunDk > 0) {
    kapasite = g.son14GunDk / 2;
    aciklama.push(`Program geçmişi yok; Günlük Çalışma'ya göre son 14 günde haftada ortalama ${saatYaz(yuvarla(kapasite, 10))} çalışılmış.`);
  } else {
    kapasite = VARSAYILAN_KAPASITE;
    aciklama.push(`Geçmiş veri yok; başlangıç için haftada ${saatYaz(VARSAYILAN_KAPASITE)} alındı.`);
  }
  if (g.hedefGunlukDk && kapasite < g.hedefGunlukDk * 7) {
    const yeni = Math.min(g.hedefGunlukDk * 7, kapasite * 1.15);
    if (yeni > kapasite) {
      aciklama.push(`Günlük ${g.hedefGunlukDk} dk hedefine doğru en fazla %15 artırıldı.`);
      kapasite = yeni;
    }
  }
  return { kapasite: sinirla(yuvarla(kapasite, 30), EN_AZ, EN_COK), aciklama };
}

export function programOner(g: OneriGirdisi): Oneri {
  const { kapasite: tamKapasite, aciklama } = kapasiteHesapla(g);
  const ilk = Math.min(6, Math.max(0, g.ilkGun ?? 0));
  // Hafta ortasında öneri: kapasite kalan günlere oranlanır
  const kapasite = ilk ? yuvarla((tamKapasite * (7 - ilk)) / 7, 30) : tamKapasite;
  if (ilk) aciklama.push(`Hafta başladığı için yalnızca kalan ${7 - ilk} güne (${saatYaz(kapasite)}) görev önerildi.`);
  const mevcutDk = g.mevcut.reduce((t, x) => t + x.target_minutes, 0);
  let kalan = kapasite - mevcutDk;
  if (mevcutDk) aciklama.push(`Bu haftada zaten ${saatYaz(mevcutDk)} görev var; öneri kalan süreye göre yapıldı.`);

  const konuDers = new Map<string, string>();
  const konuAdi = new Map<string, string>();
  const dersAdi = new Map<string, string>();
  for (const d of g.dersler) {
    dersAdi.set(d.id, d.ad);
    for (const k of d.konular) { konuDers.set(k.id, d.id); konuAdi.set(k.id, k.ad); }
  }
  const durum = new Map(g.konuDurumlari.map((k) => [k.topic_id, k]));
  const kullanilan = new Set(g.mevcut.map((x) => x.topic_id).filter(Boolean) as string[]);
  const haftaSonu = gunEkle(g.hafta, 6);
  const cikti: OneriGorevi[] = [];
  let sayac = 0;

  const ekle = (x: Omit<OneriGorevi, "anahtar" | "day_index">, gun = -1): boolean => {
    if (cikti.length >= 30 || x.target_minutes > kalan) return false;
    if (x.topic_id) {
      if (kullanilan.has(x.topic_id)) return false;
      kullanilan.add(x.topic_id);
    }
    kalan -= x.target_minutes;
    cikti.push({ ...x, anahtar: `o${sayac++}`, day_index: gun });
    return true;
  };

  // 1) Geçen haftadan kalanlar
  const gecen = g.gecmis.find((h) => h.hafta === gunEkle(g.hafta, -7));
  for (const t of (gecen?.gorevler ?? []).filter((t) => t.status === "yapilmadi" || t.status === "kismen").slice(0, 5)) {
    if (t.topic_id && durum.get(t.topic_id)?.status === "tamamlandi") continue;
    const oran = t.status === "kismen" ? 0.5 : 1;
    const dk = Math.max(15, yuvarla(t.target_minutes * oran, 5));
    ekle({
      subject_id: t.subject_id, topic_id: t.topic_id,
      description: t.description.startsWith("Geçen haftadan") ? t.description : `Geçen haftadan: ${t.description}`.slice(0, 200),
      target_minutes: t.target_minutes ? dk : 0, target_questions: yuvarla(t.target_questions * oran, 5),
      is_review: t.is_review, tur: "tasinan",
      neden: t.status === "kismen" ? "Geçen hafta kısmen yapıldı" : "Geçen hafta yapılmadı",
    });
  }

  // 2) Tekrar zamanı gelen konular
  const tekrarlar = g.konuDurumlari
    .filter((k) => konuDers.has(k.topic_id) && (k.status === "tamamlandi" || k.status === "tekrar") && k.next_review_on && k.next_review_on <= haftaSonu)
    .sort((a, b) => a.next_review_on!.localeCompare(b.next_review_on!))
    .slice(0, 6);
  for (const k of tekrarlar) {
    const gun = Math.max(ilk, k.next_review_on! < g.hafta ? 0 : Math.round((Date.parse(k.next_review_on!) - Date.parse(g.hafta)) / 86400000));
    ekle({
      subject_id: konuDers.get(k.topic_id)!, topic_id: k.topic_id,
      description: "Tekrar: konu özeti + soru çözümü", target_minutes: 30, target_questions: 20, is_review: true, tur: "tekrar",
      neden: k.next_review_on! < g.hafta ? "Tekrar tarihi geçti" : "Tekrar zamanı bu hafta",
    }, gun);
  }

  // 3) Haftalık deneme
  if (kapasite >= 600 && !g.mevcut.some((x) => /deneme/i.test(x.description))) {
    ekle({
      subject_id: null, topic_id: null, description: "Deneme sınavı + yanlış analizi",
      target_minutes: 150, target_questions: 0, is_review: false, tur: "deneme", neden: "Haftalık deneme",
    }, 6);
  }

  // 4) Eksik ve "tekrar edilmeli" konular, 5) devam eden konular
  const sira = (s: string) => g.dersler.flatMap((d) => d.konular).filter((k) => durum.get(k.id)?.status === s);
  for (const k of sira("eksik").concat(sira("tekrar").filter((k) => !durum.get(k.id)?.next_review_on)).slice(0, 6)) {
    ekle({
      subject_id: konuDers.get(k.id)!, topic_id: k.id, description: "Eksik kapatma: konu tekrarı + soru çözümü",
      target_minutes: 60, target_questions: 30, is_review: false, tur: "eksik",
      neden: durum.get(k.id)?.status === "eksik" ? "Konu eksik işaretli" : "Konu tekrar edilmeli",
    });
  }
  for (const k of sira("calisiliyor").slice(0, 6)) {
    ekle({
      subject_id: konuDers.get(k.id)!, topic_id: k.id, description: "Konuya devam: soru çözümü",
      target_minutes: 50, target_questions: 30, is_review: false, tur: "devam", neden: "Konu çalışılıyor",
    });
  }

  // 6) Sıradaki yeni konular: soru ağırlığı yüksek derse daha sık sıra gelir
  const kuyruk = g.dersler
    .map((d) => ({ d, konular: d.konular.filter((k) => !kullanilan.has(k.id) && (durum.get(k.id)?.status ?? "baslanmadi") === "baslanmadi"), verilen: 0 }))
    .filter((x) => x.konular.length && x.d.soru > 0);
  while (kalan >= 60 && cikti.length < 30) {
    const aday = kuyruk.filter((x) => x.konular.length).sort((a, b) => a.verilen / a.d.soru - b.verilen / b.d.soru)[0];
    if (!aday) break;
    const k = aday.konular.shift()!;
    aday.verilen++;
    ekle({
      subject_id: aday.d.id, topic_id: k.id, description: "Yeni konu: konu anlatımı + soru çözümü",
      target_minutes: 60, target_questions: 25, is_review: false, tur: "yeni", neden: "Sıradaki başlanmamış konu",
    });
  }

  // Soru hedefi: hedef varsa toplam soruyu ona göre ölçekle
  const toplamSoru = cikti.reduce((t, x) => t + x.target_questions, 0);
  if (g.hedefHaftalikSoru && toplamSoru > 0) {
    const mevcutSoru = g.mevcut.reduce((t, x) => t + x.target_questions, 0);
    const istenen = Math.max(0, Math.round((g.hedefHaftalikSoru * (7 - ilk)) / 7) - mevcutSoru);
    const kat = istenen / toplamSoru;
    // Dakikada en fazla 1,5 soru: hedef süreye sığmıyorsa soru sayısı sınırda kalır.
    for (const x of cikti) if (x.target_questions) x.target_questions = Math.max(5, Math.min(yuvarla(x.target_minutes * 1.5, 5), yuvarla(x.target_questions * kat, 5)));
    const yeniToplam = cikti.reduce((t, x) => t + x.target_questions, 0);
    aciklama.push(yeniToplam + 10 < istenen
      ? `Haftalık ${g.hedefHaftalikSoru.toLocaleString("tr-TR")} soru hedefi bu süreye sığmıyor; görev başına dakikada en fazla 1,5 soru alındı.`
      : `Soru sayıları haftalık ${g.hedefHaftalikSoru.toLocaleString("tr-TR")} soru hedefine göre ayarlandı${ilk ? " (kalan günlere oranlandı)" : ""}.`);
  }

  // Günlere dağıt: sabit günlü olanlar yerinde; diğerleri Pzt–Cmt arasında en boş güne, aynı ders aynı güne düşmesin
  const gunDk = Array(7).fill(0) as number[];
  const gunDers = Array.from({ length: 7 }, () => new Set<string>());
  for (const x of g.mevcut) { gunDk[x.day_index] += x.target_minutes; if (x.subject_id) gunDers[x.day_index].add(x.subject_id); }
  for (const x of cikti.filter((x) => x.day_index >= 0)) { gunDk[x.day_index] += x.target_minutes; if (x.subject_id) gunDers[x.day_index].add(x.subject_id); }
  for (const x of cikti.filter((x) => x.day_index < 0)) {
    const gunler = (ilk <= 5 ? [0, 1, 2, 3, 4, 5].filter((i) => i >= ilk) : [6]).sort((a, b) => gunDk[a] - gunDk[b] || a - b);
    const gun = gunler.find((i) => !x.subject_id || !gunDers[i].has(x.subject_id)) ?? gunler[0];
    x.day_index = gun;
    gunDk[gun] += x.target_minutes;
    if (x.subject_id) gunDers[gun].add(x.subject_id);
  }
  cikti.sort((a, b) => a.day_index - b.day_index);

  if (!cikti.length) aciklama.push(kalan <= 0 ? "Bu haftanın süresi zaten dolu." : "Önerilecek konu bulunamadı.");
  return { gorevler: cikti, kapasite, kalan: Math.max(0, kalan), aciklama };
}
