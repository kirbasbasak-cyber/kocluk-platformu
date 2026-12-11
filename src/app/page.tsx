import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ALANLAR, tarih } from "@/lib/tanimlar";
import { bugunTR } from "@/lib/bugun";
import { kalanTutar, para } from "@/lib/odeme";
import { gunEkle, pazartesi } from "@/lib/hafta";
import { takvimYukle } from "@/lib/takvimVeri";
import EtkinlikSatiri from "@/components/EtkinlikSatiri";
import { uyarilariHesapla, type Uyari, type UyariVerisi } from "@/lib/uyarilar";

const SEVIYE = {
  hata: { sira: 0, nokta: "bg-hata", metin: "text-hata" },
  dikkat: { sira: 1, nokta: "bg-dikkat", metin: "text-dikkat" },
  bilgi: { sira: 2, nokta: "bg-lacivert", metin: "text-metin" },
} as const;

export default async function AnaEkran() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("id, full_name, grade, field, start_date, exam_tracks(code), consents!consents_student_id_fkey(kind)")
    .is("archived_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  type Satir = { id: string; full_name: string; grade: string | null; field: keyof typeof ALANLAR | null; start_date: string; exam_tracks: { code: string } | null; consents: { kind: string }[] };
  const ogrenciler = (data ?? []) as unknown as Satir[];
  const say = (k: string) => ogrenciler.filter((o) => o.exam_tracks?.code === k).length;
  const onaysiz = ogrenciler.filter((o) => !o.consents.some((c) => c.kind === "aydinlatma"));

  // Vadesi geçmiş ve tamamı ödenmemiş taksitler, öğrenci bazında.
  const { data: gVeri, error: gHata } = await supabase.from("payments")
    .select("amount, paid_amount, due_on, packages!payments_package_id_fkey(student_id, students!packages_student_id_fkey(full_name))")
    .lt("due_on", bugunTR());
  if (gHata) throw new Error(gHata.message);
  type GSatir = { amount: number; paid_amount: number | null; due_on: string; packages: { student_id: string; students: { full_name: string } | null } | null };
  const gecikenler = new Map<string, { ad: string; tutar: number }>();
  for (const g of (gVeri ?? []) as unknown as GSatir[]) {
    const kalan = kalanTutar({ amount: Number(g.amount), paid_amount: g.paid_amount == null ? null : Number(g.paid_amount) });
    if (!kalan || !g.packages) continue;
    const k = gecikenler.get(g.packages.student_id) ?? { ad: g.packages.students?.full_name ?? "Öğrenci", tutar: 0 };
    k.tutar = Math.round((k.tutar + kalan) * 100) / 100;
    gecikenler.set(g.packages.student_id, k);
  }

  // Akıllı uyarılar için veriler (yalnızca aktif öğrenciler değerlendirilir).
  const bugun = bugunTR();
  const buHafta = pazartesi(bugun);
  const gecenHafta = gunEkle(buHafta, -7);
  const [planlar, degerlendirmeler, denemeler, gorusmeler, tekrarlar, hedefler] = await Promise.all([
    supabase.from("weekly_plans").select("student_id, week_start, plan_tasks!plan_tasks_plan_id_fkey(*)").in("week_start", [gecenHafta, buHafta]),
    supabase.from("weekly_reviews").select("student_id, week_start").eq("week_start", gecenHafta),
    supabase.from("exams").select("student_id, taken_on").order("taken_on", { ascending: false }).limit(5000),
    supabase.from("meetings").select("student_id, starts_at, next_meeting_at").order("starts_at", { ascending: false }).limit(5000),
    supabase.from("student_topics").select("student_id, next_review_on").lte("next_review_on", bugun),
    supabase.from("goals").select("student_id, title, due_on").is("achieved_at", null).lt("due_on", bugun),
  ]);
  for (const r of [planlar, degerlendirmeler, denemeler, gorusmeler, tekrarlar, hedefler]) if (r.error) throw new Error(r.error.message);
  const veri = {
    ogrenciler, planlar: planlar.data, degerlendirmeler: degerlendirmeler.data, denemeler: denemeler.data,
    gorusmeler: gorusmeler.data, tekrarlar: tekrarlar.data, hedefler: hedefler.data,
  } as unknown as UyariVerisi;
  const uyarilar: Uyari[] = uyarilariHesapla(veri, bugun, new Date().toISOString());
  if (gecikenler.size) uyarilar.push({
    kod: "odeme", seviye: "hata", baslik: "öğrencinin ödemesi gecikti",
    ogrenciler: [...gecikenler].map(([id, g]) => ({ id, ad: g.ad, detay: para(g.tutar), yol: `/ogrenciler/${id}/odemeler` })),
  });
  if (onaysiz.length) uyarilar.push({
    kod: "kvkk", seviye: "dikkat", baslik: "öğrencinin KVKK onayı eksik",
    ogrenciler: onaysiz.map((o) => ({ id: o.id, ad: o.full_name, yol: `/ogrenciler/${o.id}/duzenle` })),
  });
  uyarilar.sort((a, b) => SEVIYE[a.seviye].sira - SEVIYE[b.seviye].sira);

  // Planlanan görüşmeler: her öğrencinin son görüşmesinde belirlenen sonraki görüşme.
  const aktif = new Set(ogrenciler.map((o) => o.id));
  const sonraki = new Map<string, string>();
  for (const g of (gorusmeler.data ?? []) as { student_id: string; next_meeting_at: string | null }[])
    if (!sonraki.has(g.student_id)) sonraki.set(g.student_id, g.next_meeting_at ?? "");
  const gunu = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(iso));
  const planli = [...sonraki].filter(([id, t]) => t && aktif.has(id)).map(([, t]) => gunu(t));
  const bugunGorusme = planli.filter((t) => t === bugun).length;
  const haftaGorusme = planli.filter((t) => t >= bugun && t <= gunEkle(buHafta, 6)).length;

  // Bugünün takvimi ve tarihi geçmiş, tamamlanmamış hatırlatmalar.
  const [{ etkinlikler: bugunTakvim }, eskiHatirlatma] = await Promise.all([
    takvimYukle(supabase, bugun, bugun),
    supabase.from("tasks").select("id, student_id, title, due_on, due_time, kind").is("done_at", null).lt("due_on", bugun).order("due_on"),
  ]);
  if (eskiHatirlatma.error) throw new Error(eskiHatirlatma.error.message);
  const adi = new Map(ogrenciler.map((o) => [o.id, o.full_name]));
  const gecmisHatirlatmalar = (eskiHatirlatma.data ?? [])
    .filter((h) => !h.student_id || adi.has(h.student_id))
    .map((h) => ({
      anahtar: `h${h.id}`, tarih: h.due_on as string, saat: (h.due_time as string | null)?.slice(0, 5), tur: h.kind as "hatirlatma" | "sinav",
      baslik: h.title as string, hatirlatma: { id: h.id as string, tamam: false },
      ...(h.student_id ? { ogrenci: adi.get(h.student_id), yol: `/ogrenciler/${h.student_id}` } : {}),
    }));
  const bugunListe = bugunTakvim.filter((e) => e.tur !== "yapildi");

  const { data: { user } } = await supabase.auth.getUser();
  const { data: koc } = await supabase.from("coaches").select("last_backup_at").eq("id", user!.id).single();
  const yedekGunu = koc?.last_backup_at ? Math.floor((Date.now() - new Date(koc.last_backup_at).getTime()) / 86_400_000) : null;
  const yedekGerekli = ogrenciler.length > 0 && (yedekGunu === null || yedekGunu >= 7);

  return (
    <>
      <div>
        <p className="m-0 mb-1 text-sm text-soluk">{tarih(bugunTR())}</p>
        <h1 className="m-0 text-[28px] font-bold tracking-tight">Ana ekran</h1>
      </div>

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <div className="kart gap-1 p-4">
          <span className="text-[13px] text-soluk">Aktif öğrenci</span><b className="text-[28px]">{ogrenciler.length}</b>
          <span className="text-xs text-soluk">{["YKS", "LGS", "KPSS", "AGS"].map((k) => `${k} ${say(k)}`).join(" · ")}</span>
        </div>
        <div className="kart gap-1 p-4"><span className="text-[13px] text-soluk">Bugünkü görüşme</span><b className="text-[28px]">{bugunGorusme}</b></div>
        <div className="kart gap-1 p-4"><span className="text-[13px] text-soluk">Bu hafta kalan görüşme</span><b className="text-[28px]">{haftaGorusme}</b></div>
      </div>

      {yedekGerekli && (
        <section className="kart border-[#F0C27B] bg-[#FFF8EC]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-base font-semibold text-dikkat">
              {yedekGunu === null ? "Henüz yedek almadınız" : `Son yedek ${yedekGunu} gün önce alındı`}
            </h2>
            <Link href="/ayarlar" className="btn">Yedek al</Link>
          </div>
          <p className="m-0 text-sm">Ücretsiz planda otomatik yedek yok. Haftada bir yedek indirmenizi öneririm.</p>
        </section>
      )}

      <section className="kart" aria-labelledby="bugun-baslik">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="bugun-baslik" className="m-0 text-base font-semibold">Bugün</h2>
          <Link href="/takvim" className="text-sm font-semibold">Takvim →</Link>
        </div>
        {bugunListe.length || gecmisHatirlatmalar.length ? (
          <ul className="m-0 p-0 list-none">
            {gecmisHatirlatmalar.map((e) => <EtkinlikSatiri key={e.anahtar} e={e} gunGoster />)}
            {bugunListe.map((e) => <EtkinlikSatiri key={e.anahtar} e={e} />)}
          </ul>
        ) : <p className="m-0 text-sm text-soluk">Bugün için görüşme, hatırlatma veya ödeme yok.</p>}
      </section>

      {ogrenciler.length > 0 && (
        <section className="kart" aria-labelledby="uyari-baslik">
          <h2 id="uyari-baslik" className="m-0 text-base font-semibold">Takip edilmesi gerekenler</h2>
          {uyarilar.length === 0 ? (
            <p className="m-0 text-sm text-iyi font-semibold">Her şey yolunda; takip edilecek bir durum yok.</p>
          ) : (
            <ul className="m-0 p-0 list-none flex flex-col divide-y divide-cizgi">
              {uyarilar.map((u) => (
                <li key={u.kod} className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
                  <p className={`m-0 text-[15px] font-semibold flex items-center gap-2 ${SEVIYE[u.seviye].metin}`}>
                    <span aria-hidden className={`w-2 h-2 rounded-full shrink-0 ${SEVIYE[u.seviye].nokta}`} />
                    {u.ogrenciler.length} {u.baslik}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pl-4">
                    {u.ogrenciler.map((o) => (
                      <Link key={o.id} href={o.yol} className="text-sm font-semibold">
                        {o.ad}{o.detay && <span className="font-normal text-soluk"> · {o.detay}</span>}
                      </Link>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="kart">
        <div className="flex justify-between items-center gap-3 flex-wrap">
          <h2 className="m-0 text-base font-semibold">Öğrencilerim</h2>
          <Link className="btn" href="/ogrenciler/yeni">+ Öğrenci</Link>
        </div>
        {ogrenciler.length === 0 ? (
          <p className="m-0 text-sm text-soluk">Henüz öğrenci yok. <Link href="/ogrenciler/yeni">İlk öğrencinizi ekleyin.</Link></p>
        ) : (
          <div className="grid gap-2.5 grid-cols-[repeat(auto-fill,minmax(230px,1fr))]">
            {ogrenciler.map((o) => (
              <Link key={o.id} href={`/ogrenciler/${o.id}`} className="flex flex-col gap-1.5 p-3.5 border border-cizgi rounded-lg no-underline text-metin hover:border-cizgi-koyu">
                <span className="flex justify-between gap-2"><b className="text-[15px]">{o.full_name}</b><span className="etiket bg-[#EAF0FA] text-lacivert">{o.exam_tracks?.code}</span></span>
                <span className="text-[13px] text-soluk">{[o.grade, o.field ? ALANLAR[o.field] : null].filter(Boolean).join(" · ")}</span>
                <span className="text-[13px] text-soluk">Başlangıç: {tarih(o.start_date)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
