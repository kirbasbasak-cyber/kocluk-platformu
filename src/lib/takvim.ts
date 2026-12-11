/** Takvim: görüşmeler, denemeler, hatırlatmalar, ödeme vadeleri, paket bitişleri ve hedef tarihleri. */
import { kalanTutar, para } from "@/lib/odeme";

export const ETKINLIK_TURLERI = {
  gorusme: { ad: "Planlı görüşme", nokta: "bg-lacivert", etiket: "bg-[#EAF0FA] text-lacivert" },
  yapildi: { ad: "Yapılan görüşme", nokta: "bg-[#8FA3C2]", etiket: "bg-[#F1F4F8] text-[#3E4C63]" },
  sinav: { ad: "Sınav tarihi", nokta: "bg-[#6B2FA0]", etiket: "bg-[#F3ECFA] text-[#5A2687]" },
  hatirlatma: { ad: "Hatırlatma", nokta: "bg-dikkat", etiket: "bg-[#FFF4E5] text-dikkat" },
  deneme: { ad: "Deneme", nokta: "bg-iyi", etiket: "bg-[#E7F4EC] text-iyi" },
  odeme: { ad: "Ödeme vadesi", nokta: "bg-hata", etiket: "bg-[#FDECEC] text-hata" },
  paket: { ad: "Paket bitişi", nokta: "bg-[#B26B00]", etiket: "bg-[#FFF4E5] text-dikkat" },
  hedef: { ad: "Hedef tarihi", nokta: "bg-[#2F6F8F]", etiket: "bg-[#E8F2F7] text-[#245A75]" },
} as const;
export type EtkinlikTuru = keyof typeof ETKINLIK_TURLERI;

export type Etkinlik = {
  anahtar: string;
  tarih: string; // YYYY-MM-DD (Türkiye saati)
  saat?: string; // SS:DD
  tur: EtkinlikTuru;
  baslik: string;
  ogrenci?: string;
  yol?: string;
  /** Hatırlatmalar için: kayıt kimliği ve tamamlanma durumu. */
  hatirlatma?: { id: string; tamam: boolean };
};

export type TakvimVerisi = {
  ogrenciler: { id: string; full_name: string }[];
  gorusmeler: { id: string; student_id: string; starts_at: string; next_meeting_at: string | null; topic: string | null }[];
  denemeler: { id: string; student_id: string; name: string; taken_on: string; sections: { code: string } | null }[];
  hatirlatmalar: { id: string; student_id: string | null; title: string; due_on: string; due_time: string | null; kind: "hatirlatma" | "sinav"; done_at: string | null }[];
  taksitler: { id: string; amount: number; paid_amount: number | null; due_on: string; packages: { student_id: string; name: string } | null }[];
  paketler: { id: string; student_id: string; name: string; ends_on: string }[];
  hedefler: { id: string; student_id: string; title: string; due_on: string; achieved_at: string | null }[];
};

const TZ = "Europe/Istanbul";
export const trGun = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
export const trSaat = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** [bas, son] aralığındaki (dahil) etkinlikler, tarih ve saate göre sıralı. */
export function etkinlikleriTopla(v: TakvimVerisi, bas: string, son: string): Etkinlik[] {
  const ad = new Map(v.ogrenciler.map((o) => [o.id, o.full_name]));
  const e: Etkinlik[] = [];
  const icinde = (t: string) => t >= bas && t <= son;
  const ogr = (sid: string | null | undefined, yol: string) =>
    sid && ad.has(sid) ? { ogrenci: ad.get(sid)!, yol: `/ogrenciler/${sid}${yol}` } : {};

  // Görüşmeler: yapılanlar ve her öğrencinin son görüşmesinde planlanan sonraki görüşme.
  const sonGorusme = new Map<string, TakvimVerisi["gorusmeler"][number]>();
  for (const g of v.gorusmeler) {
    if (!ad.has(g.student_id)) continue;
    const t = trGun(g.starts_at);
    if (icinde(t)) e.push({ anahtar: `g${g.id}`, tarih: t, saat: trSaat(g.starts_at), tur: "yapildi", baslik: g.topic || "Görüşme", ...ogr(g.student_id, "/gorusmeler") });
    const onceki = sonGorusme.get(g.student_id);
    if (!onceki || g.starts_at > onceki.starts_at) sonGorusme.set(g.student_id, g);
  }
  for (const g of sonGorusme.values()) {
    if (!g.next_meeting_at) continue;
    const t = trGun(g.next_meeting_at);
    if (icinde(t)) e.push({ anahtar: `p${g.id}`, tarih: t, saat: trSaat(g.next_meeting_at), tur: "gorusme", baslik: "Görüşme", ...ogr(g.student_id, "/gorusmeler") });
  }

  for (const d of v.denemeler)
    if (ad.has(d.student_id) && icinde(d.taken_on))
      e.push({ anahtar: `d${d.id}`, tarih: d.taken_on, tur: "deneme", baslik: [d.sections?.code, d.name].filter(Boolean).join(" · "), ...ogr(d.student_id, "/denemeler") });

  for (const h of v.hatirlatmalar) {
    if (!icinde(h.due_on) || (h.student_id && !ad.has(h.student_id))) continue;
    e.push({
      anahtar: `h${h.id}`, tarih: h.due_on, saat: h.due_time?.slice(0, 5), tur: h.kind, baslik: h.title,
      hatirlatma: { id: h.id, tamam: !!h.done_at }, ...ogr(h.student_id, ""),
    });
  }

  for (const t of v.taksitler) {
    const kalan = kalanTutar({ amount: Number(t.amount), paid_amount: t.paid_amount == null ? null : Number(t.paid_amount) });
    if (!kalan || !t.packages || !ad.has(t.packages.student_id) || !icinde(t.due_on)) continue;
    e.push({ anahtar: `o${t.id}`, tarih: t.due_on, tur: "odeme", baslik: `${para(kalan)} · ${t.packages.name}`, ...ogr(t.packages.student_id, "/odemeler") });
  }

  for (const p of v.paketler)
    if (ad.has(p.student_id) && icinde(p.ends_on))
      e.push({ anahtar: `k${p.id}`, tarih: p.ends_on, tur: "paket", baslik: p.name, ...ogr(p.student_id, "/odemeler") });

  for (const h of v.hedefler)
    if (!h.achieved_at && ad.has(h.student_id) && icinde(h.due_on))
      e.push({ anahtar: `t${h.id}`, tarih: h.due_on, tur: "hedef", baslik: h.title, ...ogr(h.student_id, "/hedefler") });

  const sira = Object.keys(ETKINLIK_TURLERI);
  return e.sort((a, b) => a.tarih.localeCompare(b.tarih) || (a.saat ?? "99").localeCompare(b.saat ?? "99")
    || sira.indexOf(a.tur) - sira.indexOf(b.tur) || a.baslik.localeCompare(b.baslik, "tr"));
}
