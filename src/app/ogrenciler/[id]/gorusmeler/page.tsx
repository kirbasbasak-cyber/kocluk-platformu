import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik from "@/components/ProfilBaslik";
import DegerlendirmeFormu from "@/components/DegerlendirmeFormu";
import GorusmeFormu from "@/components/GorusmeFormu";
import OzelNotlar from "@/components/OzelNotlar";
import SilDugmesi from "@/components/SilDugmesi";
import { gorusmeSil } from "./actions";
import { bugunTR } from "@/lib/bugun";
import { GUNLER, gecerliTarih, gunEkle, haftaEtiketi, kisaTarih, pazartesi, sure } from "@/lib/hafta";
import { DURUMLAR, haftaOzeti, type Gorev } from "@/lib/program";
import { AJANDA, VERIMLILIK, tarihSaatYaz, type Degerlendirme, type Gorusme, type OzelNot } from "@/lib/gorusme";
import type { Ogrenci } from "@/lib/tanimlar";

function Alan({ etiket, metin }: { etiket: string; metin: string | null }) {
  if (!metin) return null;
  return (
    <div>
      <dt className="text-xs font-semibold text-soluk">{etiket}</dt>
      <dd className="m-0 text-sm whitespace-pre-wrap">{metin}</dd>
    </div>
  );
}

export default async function GorusmeNotlari({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ hafta?: string; duzenle?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const bugun = bugunTR();
  const buHafta = pazartesi(bugun);
  const hafta = gecerliTarih(q.hafta) ? pazartesi(q.hafta) : buHafta;

  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;

  const [gorusmeSorgu, degSorgu, planSorgu, notSorgu, dogrulamaSorgu, dersSorgu] = await Promise.all([
    supabase.from("meetings").select("id, starts_at, duration_minutes, topic, student_agenda, academic_review, decisions, next_meeting_at")
      .eq("student_id", id).order("starts_at", { ascending: false }),
    supabase.from("weekly_reviews").select("id, week_start, agenda_check, efficiency, difficulties, next_week_goals")
      .eq("student_id", id).order("week_start", { ascending: false }).limit(52),
    supabase.from("weekly_plans").select("id, plan_tasks!plan_tasks_plan_id_fkey(*)").eq("student_id", id).eq("week_start", hafta).maybeSingle(),
    supabase.from("private_notes").select("id, ciphertext, iv, salt, kdf_iterations, created_at").eq("student_id", id).order("created_at"),
    // Not şifresini doğrulamak için koçun herhangi bir notu (bütün öğrencilerde aynı şifre).
    supabase.from("private_notes").select("ciphertext, iv, salt, kdf_iterations").order("created_at").limit(1).maybeSingle(),
    supabase.from("subjects").select("id, name, sections(code)"),
  ]);
  for (const s of [gorusmeSorgu, degSorgu, planSorgu, notSorgu, dogrulamaSorgu, dersSorgu]) if (s.error) throw new Error(s.error.message);

  const gorusmeler = (gorusmeSorgu.data ?? []) as Gorusme[];
  const degerlendirmeler = (degSorgu.data ?? []) as Degerlendirme[];
  const mevcut = degerlendirmeler.find((d) => d.week_start === hafta) ?? null;
  const gorevler = ((planSorgu.data?.plan_tasks ?? []) as Gorev[]).sort((a, b) => a.day_index - b.day_index || a.sort - b.sort);
  const ozet = haftaOzeti(gorevler);
  const dersAdi = new Map((dersSorgu.data ?? []).map((d) => [d.id as string, `${(d.sections as unknown as { code: string } | null)?.code ?? ""} ${d.name}`.trim()]));
  const gorevAdi = (g: Gorev) => [g.subject_id ? dersAdi.get(g.subject_id) : null, g.description].filter(Boolean).join(" · ");
  const tamamlanan = gorevler.filter((g) => g.status === "tamamlandi");
  const yapilamayan = gorevler.filter((g) => g.status === "yapilmadi" || g.status === "kismen");

  const simdi = new Date();
  const sonraki = gorusmeler.map((g) => g.next_meeting_at).filter((t): t is string => !!t && new Date(t) > simdi).sort()[0] ?? null;
  const duzenlenen = gorusmeler.find((g) => g.id === q.duzenle) ?? null;

  const adres = (p: { hafta?: string; duzenle?: string }) => {
    const s = new URLSearchParams(Object.entries({ hafta: p.hafta && p.hafta !== buHafta ? p.hafta : undefined, duzenle: p.duzenle })
      .filter(([, v]) => v) as [string, string][]).toString();
    return `/ogrenciler/${id}/gorusmeler${s ? `?${s}` : ""}`;
  };
  const ajandaGecmisi = degerlendirmeler.filter((d) => d.agenda_check).slice(0, 8);

  return (
    <>
      <ProfilBaslik o={o} aktif="Görüşme Notları" />

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        <div className="kart gap-1 p-4">
          <span className="text-xs text-soluk">Sonraki görüşme</span>
          <b className="text-base font-bold">{sonraki ? tarihSaatYaz(sonraki) : "Planlanmadı"}</b>
          {!sonraki && <span className="text-xs text-soluk">Görüşme kaydındaki “Sonraki görüşme” alanından girilir</span>}
        </div>
        <div className="kart gap-1 p-4">
          <span className="text-xs text-soluk">Son görüşme</span>
          <b className="text-base font-bold">{gorusmeler[0] ? tarihSaatYaz(gorusmeler[0].starts_at) : "—"}</b>
        </div>
        <div className="kart gap-1 p-4">
          <span className="text-xs text-soluk">Toplam görüşme</span>
          <b className="text-xl font-bold">{gorusmeler.length}</b>
          <span className="text-xs text-soluk">{sure(gorusmeler.reduce((t, g) => t + g.duration_minutes, 0))}</span>
        </div>
      </div>

      <section className="kart" aria-labelledby="deg-baslik">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="deg-baslik" className="m-0 text-base font-semibold">Haftalık değerlendirme</h2>
            <p className="m-0 mt-1 text-sm text-soluk">{haftaEtiketi(hafta)}{hafta === buHafta ? " · bu hafta" : ""}</p>
          </div>
          <nav aria-label="Hafta seçimi" className="flex flex-wrap gap-2">
            <Link className="btn" href={adres({ hafta: gunEkle(hafta, -7) })} scroll={false}>← Önceki</Link>
            {hafta !== buHafta && <Link className="btn" href={adres({})} scroll={false}>Bu hafta</Link>}
            {hafta < buHafta && <Link className="btn" href={adres({ hafta: gunEkle(hafta, 7) })} scroll={false}>Sonraki →</Link>}
          </nav>
        </div>

        <div className="rounded-lg bg-zemin p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <b className="text-sm">Haftalık programdan</b>
            <Link className="text-xs font-semibold text-lacivert" href={`/ogrenciler/${id}/program${hafta === buHafta ? "" : `?hafta=${hafta}`}`}>Programı aç →</Link>
          </div>
          {gorevler.length === 0 ? (
            <p className="m-0 text-sm text-soluk">Bu hafta için program yok.</p>
          ) : (
            <>
              <p className="m-0 text-sm">
                <b>%{ozet.oran}</b> gerçekleşme · {ozet.tamam} tamamlandı, {ozet.kismen} kısmen, {ozet.yapilmadi} yapılmadı
                {ozet.bekleyen ? `, ${ozet.bekleyen} işaretlenmedi` : ""} · {sure(ozet.gercekDk)} / {sure(ozet.planDk)} çalışma
              </p>
              <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
                <div>
                  <h3 className="m-0 mb-1 text-xs font-semibold text-soluk">Tamamlanan görevler ({tamamlanan.length})</h3>
                  {tamamlanan.length ? (
                    <ul className="m-0 pl-4 text-sm flex flex-col gap-0.5">
                      {tamamlanan.map((g) => <li key={g.id}><span className="text-soluk">{GUNLER[g.day_index]}:</span> {gorevAdi(g)}</li>)}
                    </ul>
                  ) : <p className="m-0 text-sm text-soluk">Yok</p>}
                </div>
                <div>
                  <h3 className="m-0 mb-1 text-xs font-semibold text-soluk">Yapılamayan görevler ({yapilamayan.length})</h3>
                  {yapilamayan.length ? (
                    <ul className="m-0 pl-4 text-sm flex flex-col gap-0.5">
                      {yapilamayan.map((g) => (
                        <li key={g.id}><span className="text-soluk">{GUNLER[g.day_index]}:</span> {gorevAdi(g)}
                          {" "}<span className={`etiket ${DURUMLAR[g.status].sinif}`}>{DURUMLAR[g.status].ad}</span></li>
                      ))}
                    </ul>
                  ) : <p className="m-0 text-sm text-soluk">Yok</p>}
                </div>
              </div>
            </>
          )}
        </div>

        <DegerlendirmeFormu ogrenciId={id} hafta={hafta} mevcut={mevcut} />

        {ajandaGecmisi.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <h3 className="m-0 text-xs font-semibold text-soluk">Ajanda geçmişi</h3>
            <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
              {ajandaGecmisi.map((d) => (
                <li key={d.id}>
                  <Link href={adres({ hafta: d.week_start })} scroll={false}
                    className={`etiket no-underline ${AJANDA[d.agenda_check!].sinif} ${d.week_start === hafta ? "ring-2 ring-lacivert" : ""}`}>
                    {kisaTarih(d.week_start)} haftası · {AJANDA[d.agenda_check!].ad}
                    {d.efficiency ? ` · verim ${d.efficiency}/5` : ""}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <GorusmeFormu ogrenciId={id} duzenlenen={duzenlenen} bugun={bugun} iptalAdresi={adres({ hafta })} />

      <section className="kart" aria-labelledby="gecmis-baslik">
        <h2 id="gecmis-baslik" className="m-0 text-base font-semibold">Görüşme geçmişi</h2>
        {gorusmeler.length === 0 ? (
          <p className="m-0 text-sm text-soluk">Henüz görüşme kaydı yok.</p>
        ) : (
          <ol className="m-0 p-0 list-none flex flex-col">
            {gorusmeler.map((g) => {
              const icerikVar = g.student_agenda || g.academic_review || g.decisions;
              return (
                <li key={g.id} className={`border-t border-cizgi first:border-t-0 py-3 flex flex-col gap-2 ${duzenlenen?.id === g.id ? "bg-[#EAF0FA] -mx-2 px-2 rounded-lg" : ""}`}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <div className="grow min-w-48">
                      <b className="text-sm">{tarihSaatYaz(g.starts_at)}</b>
                      <span className="block text-xs text-soluk">{g.duration_minutes} dakika{g.topic ? ` · ${g.topic}` : ""}</span>
                    </div>
                    <Link href={`${adres({ hafta, duzenle: g.id })}#gorusme-formu`} className="text-xs font-semibold text-lacivert min-h-9 inline-flex items-center">Düzenle</Link>
                    <SilDugmesi islem={gorusmeSil.bind(null, id, g.id)} soru="Bu görüşme kaydı silinsin mi?" etiket={`${tarihSaatYaz(g.starts_at, false)} görüşmesini sil`} />
                  </div>
                  {icerikVar && (
                    <dl className="m-0 grid gap-2 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
                      <Alan etiket="Öğrencinin gündemi" metin={g.student_agenda} />
                      <Alan etiket="Akademik değerlendirme" metin={g.academic_review} />
                      <Alan etiket="Alınan kararlar" metin={g.decisions} />
                    </dl>
                  )}
                  {g.next_meeting_at && <p className="m-0 text-xs text-soluk">Sonraki görüşme: {tarihSaatYaz(g.next_meeting_at)}</p>}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <OzelNotlar ogrenciId={id} notlar={(notSorgu.data ?? []) as OzelNot[]} dogrulama={dogrulamaSorgu.data ?? null} />

      <p className="m-0 text-xs text-soluk">
        Görüşme kayıtları yalnızca sizin hesabınızda görünür. Verimlilik ölçeği: {VERIMLILIK.map((v, i) => `${i + 1} ${v.toLowerCase()}`).join(", ")}.
      </p>
    </>
  );
}
