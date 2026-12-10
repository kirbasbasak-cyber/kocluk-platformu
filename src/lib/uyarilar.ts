/** Ana ekrandaki akıllı uyarılar: koçun takip etmesi gereken durumlar, verilerden hesaplanır. */
import { gunEkle, pazartesi } from "@/lib/hafta";
import { haftaOzeti, type Gorev } from "@/lib/program";

export type UyariOgrencisi = { id: string; ad: string; detay?: string; yol: string };
export type Uyari = { kod: string; seviye: "hata" | "dikkat" | "bilgi"; baslik: string; ogrenciler: UyariOgrencisi[] };

export type UyariVerisi = {
  ogrenciler: { id: string; full_name: string; start_date: string }[];
  planlar: { student_id: string; week_start: string; plan_tasks: Gorev[] }[];
  degerlendirmeler: { student_id: string; week_start: string }[];
  denemeler: { student_id: string; taken_on: string }[];
  gorusmeler: { student_id: string; starts_at: string; next_meeting_at: string | null }[];
  tekrarlar: { student_id: string; next_review_on: string }[];
  hedefler: { student_id: string; title: string; due_on: string }[];
};

/** Programın tamamlanmış sayılması için gereken en düşük gerçekleşme oranı (%). */
export const PROGRAM_ESIGI = 70;
/** Bu kadar gündür deneme girilmeyen öğrenci listelenir. */
export const DENEME_GUN = 14;
/** Bu kadar gün içindeki görüşmeler "yaklaşan" sayılır. */
export const YAKLASAN_GUN = 7;

const trTarih = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(iso));
const trSaat = (iso: string) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const kisa = (iso: string) => `${Number(iso.slice(8, 10))} ${AYLAR[Number(iso.slice(5, 7)) - 1]}`;

/**
 * Uyarıları hesaplar. bugun: Türkiye saatine göre "YYYY-MM-DD"; simdi: şu anki zaman (ISO).
 * Yeni başlayan öğrenciler, henüz kapsamadıkları dönemler için uyarılmaz.
 */
export function uyarilariHesapla(v: UyariVerisi, bugun: string, simdi: string): Uyari[] {
  const buHafta = pazartesi(bugun);
  const gecenHafta = gunEkle(buHafta, -7);
  const plan = (sid: string, hafta: string) => v.planlar.find((p) => p.student_id === sid && p.week_start === hafta);
  const ad = new Map(v.ogrenciler.map((o) => [o.id, o.full_name]));
  const liste = (sids: Iterable<[string, string | undefined, string]>): UyariOgrencisi[] =>
    [...sids].map(([id, detay, yol]) => ({ id, ad: ad.get(id) ?? "Öğrenci", detay, yol: `/ogrenciler/${id}${yol}` }))
      .sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  const uyarilar: Uyari[] = [];
  const ekle = (u: Omit<Uyari, "ogrenciler">, o: UyariOgrencisi[]) => { if (o.length) uyarilar.push({ ...u, ogrenciler: o }); };

  // 1. Geçen haftanın programı tamamlanmamış (gerçekleşme eşiğin altında).
  const eksikProgram: [string, string, string][] = [];
  for (const o of v.ogrenciler) {
    const p = plan(o.id, gecenHafta);
    if (!p || !p.plan_tasks.length) continue;
    const oz = haftaOzeti(p.plan_tasks);
    if (oz.oran >= PROGRAM_ESIGI) continue;
    const detay = oz.bekleyen ? `%${oz.oran} · ${oz.bekleyen} görev işaretlenmedi` : `%${oz.oran}`;
    eksikProgram.push([o.id, detay, `/program?hafta=${gecenHafta}`]);
  }
  ekle({ kod: "program-eksik", seviye: "dikkat", baslik: `öğrencinin geçen haftaki programı tamamlanmamış (%${PROGRAM_ESIGI} altı)` }, liste(eksikProgram));

  // 2. Bu haftanın programı hazırlanmamış.
  ekle({ kod: "program-yok", seviye: "dikkat", baslik: "öğrencinin bu haftaki programı hazırlanmamış" },
    liste(v.ogrenciler.filter((o) => !plan(o.id, buHafta)?.plan_tasks.length).map((o) => [o.id, undefined, "/program"] as [string, undefined, string])));

  // 3. Geçen hafta için haftalık değerlendirme yapılmamış (programı olan ve o hafta başlamış öğrenciler).
  ekle({ kod: "degerlendirme-yok", seviye: "bilgi", baslik: "öğrencinin geçen haftaki değerlendirmesi yapılmamış" },
    liste(v.ogrenciler
      .filter((o) => o.start_date <= gunEkle(gecenHafta, 6) && plan(o.id, gecenHafta)?.plan_tasks.length
        && !v.degerlendirmeler.some((d) => d.student_id === o.id && d.week_start === gecenHafta))
      .map((o) => [o.id, undefined, `/gorusmeler?hafta=${gecenHafta}`] as [string, undefined, string])));

  // 4. Son DENEME_GUN gündür deneme girilmemiş (en az o kadar süredir koçlukta olanlar).
  const sinir = gunEkle(bugun, -DENEME_GUN);
  const denemesiz: [string, string, string][] = [];
  for (const o of v.ogrenciler) {
    if (o.start_date > sinir) continue;
    const son = v.denemeler.filter((d) => d.student_id === o.id).map((d) => d.taken_on).sort().at(-1);
    if (son && son > sinir) continue;
    denemesiz.push([o.id, son ? `son: ${kisa(son)}` : "hiç deneme yok", "/denemeler"]);
  }
  ekle({ kod: "deneme-yok", seviye: "dikkat", baslik: `öğrencinin son ${DENEME_GUN} günde deneme sonucu girilmemiş` }, liste(denemesiz));

  // 5–6. Görüşmeler: her öğrencinin en son görüşmesinde planlanan sonraki görüşme.
  const yaklasan: [string, string, string][] = [];
  const geciken: [string, string, string][] = [];
  const ufuk = gunEkle(bugun, YAKLASAN_GUN);
  for (const o of v.ogrenciler) {
    const son = v.gorusmeler.filter((g) => g.student_id === o.id).sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
    if (!son?.next_meeting_at) continue;
    const t = trTarih(son.next_meeting_at);
    if (son.next_meeting_at >= simdi) {
      if (t <= ufuk) yaklasan.push([o.id, `${t === bugun ? "bugün" : kisa(t)} ${trSaat(son.next_meeting_at)}`, "/gorusmeler"]);
    } else {
      geciken.push([o.id, `${kisa(t)} planlanmıştı`, "/gorusmeler"]);
    }
  }
  ekle({ kod: "gorusme-gecikti", seviye: "hata", baslik: "öğrencinin planlanan görüşmesi geçti, yeni görüşme kaydedilmedi" }, liste(geciken));
  ekle({ kod: "gorusme-yaklasan", seviye: "bilgi", baslik: `öğrencinin görüşmesi ${YAKLASAN_GUN} gün içinde` }, liste(yaklasan));

  // 7. Tekrar zamanı gelen konular.
  const tekrar = new Map<string, number>();
  for (const t of v.tekrarlar) if (t.next_review_on <= bugun) tekrar.set(t.student_id, (tekrar.get(t.student_id) ?? 0) + 1);
  ekle({ kod: "tekrar", seviye: "bilgi", baslik: "öğrencinin tekrar zamanı gelen konusu var" },
    liste([...tekrar].map(([id, n]) => [id, `${n} konu`, "/konular?liste=tekrar"] as [string, string, string])));

  // 8. Hedef tarihi geçmiş ve ulaşıldı işaretlenmemiş hedefler.
  const hedef = new Map<string, number>();
  for (const h of v.hedefler) if (h.due_on < bugun) hedef.set(h.student_id, (hedef.get(h.student_id) ?? 0) + 1);
  ekle({ kod: "hedef-gecti", seviye: "dikkat", baslik: "öğrencinin hedef tarihi geçmiş hedefi var" },
    liste([...hedef].map(([id, n]) => [id, `${n} hedef`, "/hedefler"] as [string, string, string])));

  return uyarilar.map((u) => ({ ...u, ogrenciler: u.ogrenciler.filter((o) => ad.has(o.id)) })).filter((u) => u.ogrenciler.length);
}
