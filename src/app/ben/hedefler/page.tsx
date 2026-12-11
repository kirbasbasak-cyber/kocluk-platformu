import { createClient } from "@/lib/supabase/server";
import HedefGrafigi from "@/components/HedefGrafigi";
import BagliDegil from "@/components/BagliDegil";
import { benimProfilim } from "@/lib/ogrenciPaneli";
import { bugunTR } from "@/lib/bugun";
import { METRIKLER, VADELER, degerYaz, hedefSerisi, ilerleme, ulasildi, type Hedef, type Vade } from "@/lib/hedef";
import { hedefVerisiYukle } from "@/lib/hedefVeri";
import { tarih as tarihYaz } from "@/lib/tanimlar";

const gunFarki = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export default async function Hedeflerim() {
  const supabase = await createClient();
  const p = await benimProfilim(supabase);
  if (!p) return <BagliDegil />;
  const bugun = bugunTR();
  const [hedefSorgu, oturumSorgu, veri] = await Promise.all([
    supabase.from("goals").select("*").eq("student_id", p.id).is("achieved_at", null).order("created_at"),
    supabase.from("sections").select("id, code, subjects(id, name)").eq("exam_track_id", p.exam_track_id),
    hedefVerisiYukle(supabase, p.id, bugun),
  ]);
  if (hedefSorgu.error) throw new Error(hedefSorgu.error.message);
  type OturumSatiri = { id: string; code: string; subjects: { id: string; name: string }[] };
  const oturumlar = (oturumSorgu.data ?? []) as OturumSatiri[];
  const oturumKodu = new Map(oturumlar.map((s) => [s.id, s.code]));
  const dersAdi = new Map(oturumlar.flatMap((s) => s.subjects.map((d) => [d.id, d.name] as const)));
  const kapsam = (h: Hedef) => [h.section_id ? oturumKodu.get(h.section_id) : null, h.subject_id ? dersAdi.get(h.subject_id) : null].filter(Boolean).join(" ");

  const hedefler = ((hedefSorgu.data ?? []) as Hedef[]).map((h) => {
    const start = Number(h.start_value), target = Number(h.target_value);
    const { seri, guncel } = hedefSerisi(h, veri);
    return { h: { ...h, start_value: start, target_value: target }, seri, guncel, yuzde: ilerleme(start, target, guncel), ulasti: ulasildi(start, target, guncel) };
  });

  return (
    <>
      <div>
        <h1 className="m-0 text-2xl font-bold">Hedeflerim</h1>
        <p className="m-0 mt-1 text-sm text-soluk">Hedeflerini koçun belirler; ilerlemen girdiğin deneme ve çalışma kayıtlarından kendiliğinden hesaplanır.</p>
      </div>
      {hedefler.length === 0 && <p className="kart m-0 text-sm text-soluk">Henüz hedef yok.</p>}
      {(Object.keys(VADELER) as Vade[]).map((vade) => {
        const grup = hedefler.filter((x) => x.h.term === vade);
        if (!grup.length) return null;
        return (
          <section key={vade} aria-labelledby={`vade-${vade}`} className="flex flex-col gap-3">
            <h2 id={`vade-${vade}`} className="m-0 text-base font-semibold">{VADELER[vade]} hedefler</h2>
            <ul className="m-0 p-0 list-none grid gap-3 grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
              {grup.map(({ h, seri, guncel, yuzde, ulasti }) => {
                const m = METRIKLER[h.metric];
                const kalanGun = h.due_on ? gunFarki(bugun, h.due_on) : null;
                return (
                  <li key={h.id} className="kart gap-2" aria-label={h.title}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="m-0 text-[15px] font-semibold grow basis-48">{h.title}</h3>
                      {ulasti && <span className="etiket bg-[#E7F4EC] text-iyi">Ulaştın</span>}
                    </div>
                    <p className="m-0 text-xs text-soluk">
                      {m.ad}{kapsam(h) ? ` · ${kapsam(h)}` : ""}
                      {h.due_on && <> · {tarihYaz(h.due_on)} {kalanGun! >= 0 ? `(${kalanGun === 0 ? "bugün" : `${kalanGun} gün kaldı`})` : `(${-kalanGun!} gün geçti)`}</>}
                    </p>
                    <dl className="m-0 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-zemin py-1.5"><dt className="text-[11px] text-soluk">Başlangıç</dt><dd className="m-0 font-semibold tabular-nums">{degerYaz(h.metric, h.start_value)}</dd></div>
                      <div className="rounded-lg bg-[#EAF0FA] py-1.5"><dt className="text-[11px] text-soluk">Şu an</dt><dd className="m-0 font-bold tabular-nums text-lacivert">{degerYaz(h.metric, guncel)}</dd></div>
                      <div className="rounded-lg bg-zemin py-1.5"><dt className="text-[11px] text-soluk">Hedef</dt><dd className="m-0 font-semibold tabular-nums">{degerYaz(h.metric, h.target_value)}</dd></div>
                    </dl>
                    {yuzde != null && (
                      <div className="h-2 rounded-full bg-[#E3EAF5] overflow-hidden" role="progressbar" aria-valuenow={yuzde} aria-valuemin={0} aria-valuemax={100} aria-label={`${h.title}: %${yuzde}`}>
                        <div className={`h-full rounded-full ${ulasti ? "bg-iyi" : "bg-lacivert"}`} style={{ width: `${Math.max(yuzde, 2)}%` }} />
                      </div>
                    )}
                    {yuzde != null && <span className="text-xs font-semibold">%{yuzde} ilerleme</span>}
                    {seri.length >= 2 && <HedefGrafigi seri={seri} hedef={h.target_value} metrik={h.metric} baslik={h.title} />}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
