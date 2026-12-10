import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik from "@/components/ProfilBaslik";
import GorevFormu, { type DersSecenegi } from "@/components/GorevFormu";
import GorevSatiri from "@/components/GorevSatiri";
import KopyalaDugmesi from "@/components/KopyalaDugmesi";
import { bugunTR } from "@/lib/bugun";
import { GUNLER, gecerliTarih, gunEkle, haftaEtiketi, kisaTarih, pazartesi, sure } from "@/lib/hafta";
import { haftaOzeti, type Gorev } from "@/lib/program";
import type { Ogrenci } from "@/lib/tanimlar";

type Ders = { id: string; name: string; fields: string[] | null; sort: number; sections: { code: string; sort: number } };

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
  params: Promise<{ id: string }>; searchParams: Promise<{ hafta?: string }>;
}) {
  const { id } = await params;
  const { hafta: istenen } = await searchParams;
  const bugun = bugunTR();
  const buHafta = pazartesi(bugun);
  const hafta = gecerliTarih(istenen) ? pazartesi(istenen) : buHafta;

  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;

  const [plan, dersSorgu, oncekiPlan] = await Promise.all([
    supabase.from("weekly_plans").select("id").eq("student_id", id).eq("week_start", hafta).maybeSingle(),
    supabase.from("subjects").select("id, name, fields, sort, sections!inner(code, sort, exam_track_id)").eq("sections.exam_track_id", o.exam_track_id),
    supabase.from("weekly_plans").select("id").eq("student_id", id).eq("week_start", gunEkle(hafta, -7)).maybeSingle(),
  ]);
  if (plan.error || dersSorgu.error) throw new Error((plan.error ?? dersSorgu.error)!.message);

  // Öğrencinin alanına uyan dersler (alanı boş olan dersler herkese açık).
  const dersler = ((dersSorgu.data ?? []) as unknown as Ders[])
    .filter((d) => !d.fields || !o.field || d.fields.includes(o.field))
    .sort((a, b) => a.sections.sort - b.sections.sort || a.sort - b.sort);
  const { data: konular, error: konuHata } = dersler.length
    ? await supabase.from("topics").select("id, subject_id, name").in("subject_id", dersler.map((d) => d.id)).order("sort")
    : { data: [], error: null };
  if (konuHata) throw new Error(konuHata.message);

  let gorevler: Gorev[] = [];
  if (plan.data) {
    const r = await supabase.from("plan_tasks").select("*").eq("plan_id", plan.data.id).order("day_index").order("sort");
    if (r.error) throw new Error(r.error.message);
    gorevler = r.data as Gorev[];
  }

  const dersAdi = new Map(dersler.map((d) => [d.id, `${d.sections.code} ${d.name}`]));
  const konuAdi = new Map((konular ?? []).map((k) => [k.id, k.name]));
  const secenekler: DersSecenegi[] = dersler.map((d) => ({
    id: d.id,
    ad: dersAdi.get(d.id)!,
    konular: (konular ?? []).filter((k) => k.subject_id === d.id).map((k) => ({ id: k.id, ad: k.name })),
  }));
  const s = haftaOzeti(gorevler);
  const adres = (h: string) => `/ogrenciler/${id}/program${h === buHafta ? "" : `?hafta=${h}`}`;
  const bugunIndeksi = hafta === buHafta ? (new Date(`${bugun}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;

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
          <GorevFormu ogrenciId={id} hafta={hafta} dersler={secenekler} varsayilanGun={bugunIndeksi} />
          {gorevler.length === 0 && oncekiPlan.data && <KopyalaDugmesi ogrenciId={id} hafta={hafta} />}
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
                    />
                  ))}
                </ul>
              ) : <p className="m-0 text-xs text-soluk">Görev yok.</p>}
            </section>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-soluk">
        <button className="btn" disabled title="Sonraki aşamada">Gelecek hafta için program öner · yakında</button>
        <span>Gerçekleşen süre ve soru: tamamlanan görevde hedefin tamamı, kısmen yapılanda yarısı sayılır; gerçek değeri görevin altına yazabilirsiniz. Gerçekleşme oranında tamamlanan görev 1, kısmen yapılan 0,5 sayılır.</span>
      </div>
    </>
  );
}
