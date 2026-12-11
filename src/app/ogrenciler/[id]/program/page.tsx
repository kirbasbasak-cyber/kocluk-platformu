import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik from "@/components/ProfilBaslik";
import GorevFormu from "@/components/GorevFormu";
import { ogrenciDersleri } from "@/lib/dersler";
import GorevSatiri from "@/components/GorevSatiri";
import KopyalaDugmesi from "@/components/KopyalaDugmesi";
import OneriPaneli from "@/components/OneriPaneli";
import { programOner, type Oneri } from "@/lib/oneri";
import { bugunTR } from "@/lib/bugun";
import { GUNLER, gecerliTarih, gunEkle, haftaEtiketi, kisaTarih, pazartesi, sure } from "@/lib/hafta";
import { haftaOzeti, type Gorev } from "@/lib/program";
import type { Ogrenci } from "@/lib/tanimlar";

function Ozet({ etiket, deger, alt }: { etiket: string; deger: string; alt?: string }) {
  return (
    <div className="kart gap-1 p-4">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className="text-xl font-bold">{deger}</b>
      {alt && <span className="text-xs text-soluk">{alt}</span>}
    </div>
  );
}

export default async function HaftalikProgram({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ hafta?: string; oneri?: string }>;
}) {
  const { id } = await params;
  const { hafta: istenen, oneri: oneriIstendi } = await searchParams;
  const bugun = bugunTR();
  const buHafta = pazartesi(bugun);
  const hafta = gecerliTarih(istenen) ? pazartesi(istenen) : buHafta;

  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;

  const [plan, oncekiPlan, { dersAdi, konuAdi, secenekler }] = await Promise.all([
    supabase.from("weekly_plans").select("id").eq("student_id", id).eq("week_start", hafta).maybeSingle(),
    supabase.from("weekly_plans").select("id").eq("student_id", id).eq("week_start", gunEkle(hafta, -7)).maybeSingle(),
    ogrenciDersleri(supabase, o),
  ]);
  if (plan.error) throw new Error(plan.error.message);

  let gorevler: Gorev[] = [];
  if (plan.data) {
    const r = await supabase.from("plan_tasks").select("*").eq("plan_id", plan.data.id).order("day_index").order("sort");
    if (r.error) throw new Error(r.error.message);
    gorevler = r.data as Gorev[];
  }

  const bugunIndeksi = hafta === buHafta ? (new Date(`${bugun}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  // Tek tıkla öneri: yalnızca bu hafta ve sonrası, arşivde olmayan öğrenci için
  const oneriAcik = !o.archived_at && hafta >= buHafta;
  let oneri: Oneri | null = null;
  if (oneriAcik && oneriIstendi === "1") {
    const [konular, gecmis, calisma, hedefler] = await Promise.all([
      supabase.from("student_topics").select("topic_id, status, next_review_on").eq("student_id", id),
      supabase.from("weekly_plans").select("week_start, plan_tasks!plan_tasks_plan_id_fkey(*)").eq("student_id", id)
        .gte("week_start", gunEkle(hafta, -21)).lt("week_start", hafta).order("week_start", { ascending: false }),
      supabase.from("study_logs").select("minutes").eq("student_id", id).gte("studied_on", gunEkle(hafta, -14)).lt("studied_on", hafta),
      supabase.from("goals").select("metric, target_value").eq("student_id", id).is("achieved_at", null).in("metric", ["haftalik_soru", "gunluk_sure"]),
    ]);
    for (const r of [konular, gecmis, calisma, hedefler]) if (r.error) throw new Error(r.error.message);
    const hedef = (m: string) => {
      const v = (hedefler.data ?? []).filter((h) => h.metric === m).map((h) => Number(h.target_value));
      return v.length ? Math.max(...v) : null;
    };
    oneri = programOner({
      hafta,
      dersler: secenekler,
      konuDurumlari: konular.data ?? [],
      gecmis: (gecmis.data ?? []).map((p) => ({ hafta: p.week_start as string, gorevler: (p.plan_tasks ?? []) as Gorev[] })),
      son14GunDk: (calisma.data ?? []).reduce((t, x) => t + x.minutes, 0),
      mevcut: gorevler,
      hedefHaftalikSoru: hedef("haftalik_soru"),
      hedefGunlukDk: hedef("gunluk_sure"),
      ilkGun: hafta === buHafta ? bugunIndeksi : 0,
    });
  }

  const s = haftaOzeti(gorevler);
  const adres = (h: string) => `/ogrenciler/${id}/program${h === buHafta ? "" : `?hafta=${h}`}`;

  return (
    <>
      <ProfilBaslik o={o} aktif="Haftalık Program" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-xl font-bold">{haftaEtiketi(hafta)} haftası</h2>
          <p className="m-0 mt-1 text-sm text-soluk">Görevin durumunu değiştirdiğinizde özet kendiliğinden güncellenir.</p>
        </div>
        <nav aria-label="Hafta seçimi" className="flex flex-wrap gap-2">
          <Link className="btn" href={adres(gunEkle(hafta, -7))}>← Önceki</Link>
          {hafta !== buHafta && <Link className="btn" href={adres(buHafta)}>Bu hafta</Link>}
          <Link className="btn" href={adres(gunEkle(hafta, 7))}>Sonraki →</Link>
        </nav>
      </div>

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <Ozet etiket="Planlanan süre" deger={sure(s.planDk)} />
        <Ozet etiket="Gerçekleşen süre" deger={sure(s.gercekDk)} />
        <Ozet etiket="Planlanan soru" deger={s.planSoru.toLocaleString("tr-TR")} />
        <Ozet etiket="Çözülen soru" deger={s.gercekSoru.toLocaleString("tr-TR")} />
        <Ozet etiket="Tamamlanan görev" deger={`${s.tamam} / ${s.toplam}`} alt={s.kismen || s.yapilmadi ? `${s.kismen} kısmen, ${s.yapilmadi} yapılmadı` : undefined} />
        <Ozet etiket="Gerçekleşme oranı" deger={`%${s.oran}`} alt={s.bekleyen ? `${s.bekleyen} görev henüz işaretlenmedi` : undefined} />
      </div>

      {o.archived_at ? (
        <p className="kart m-0 text-sm">Öğrenci arşivde. Programı görüntüleyebilirsiniz; yeni görev eklemek için önce arşivden çıkarın.</p>
      ) : (
        <>
          {oneri ? (
            <OneriPaneli
              ogrenciId={id} hafta={hafta} gorevler={oneri.gorevler} kapasite={oneri.kapasite} aciklama={oneri.aciklama}
              dersAdi={Object.fromEntries(dersAdi)} konuAdi={Object.fromEntries(konuAdi)} geriAdres={adres(hafta)}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              {oneriAcik && <Link className="btn btn-ana" href={`/ogrenciler/${id}/program?hafta=${hafta}&oneri=1`}>Program öner</Link>}
              {gorevler.length === 0 && oncekiPlan.data && <KopyalaDugmesi ogrenciId={id} hafta={hafta} />}
              {oneriAcik && <span className="text-xs text-soluk">Öneri; geçen haftadan kalanlara, tekrar zamanı gelen, eksik ve sıradaki konulara ve son haftalarda gerçekleşen çalışma süresine göre hazırlanır. Siz onaylamadan kaydedilmez.</span>}
            </div>
          )}
          <GorevFormu ogrenciId={id} hafta={hafta} dersler={secenekler} varsayilanGun={bugunIndeksi} />
        </>
      )}

      <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
        {GUNLER.map((gun, i) => {
          const gunun = gorevler.filter((g) => g.day_index === i);
          const tarih = gunEkle(hafta, i);
          return (
            <section key={gun} className={`kart gap-2 p-4 ${tarih === bugun ? "border-lacivert" : ""}`}>
              <h3 className="m-0 text-sm font-semibold flex justify-between">
                <span>{gun}</span>
                <span className="text-soluk font-normal">{kisaTarih(tarih)}{tarih === bugun ? " · bugün" : ""}</span>
              </h3>
              {gunun.length ? (
                <ul className="m-0 p-0 list-none flex flex-col gap-2">
                  {gunun.map((g) => (
                    <GorevSatiri
                      key={`${g.id}-${g.status}-${g.actual_minutes}-${g.actual_questions}`}
                      ogrenciId={id} g={g}
                      ders={g.subject_id ? dersAdi.get(g.subject_id) ?? "Ders" : "Genel"}
                      konu={g.topic_id ? konuAdi.get(g.topic_id) ?? null : null}
                      hafta={hafta} dersler={secenekler} duzenlenebilir={!o.archived_at}
                    />
                  ))}
                </ul>
              ) : <p className="m-0 text-xs text-soluk">Görev yok.</p>}
            </section>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-soluk">
        <span>Gerçekleşen süre ve soru: tamamlanan görevde hedefin tamamı, kısmen yapılanda yarısı sayılır; gerçek değeri görevin altına yazabilirsiniz. Gerçekleşme oranında tamamlanan görev 1, kısmen yapılan 0,5 sayılır.</span>
      </div>
    </>
  );
}
