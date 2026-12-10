import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik from "@/components/ProfilBaslik";
import HedefFormu, { type FormOturumu } from "@/components/HedefFormu";
import HedefGrafigi from "@/components/HedefGrafigi";
import HedefIslemleri from "@/components/HedefIslemleri";
import { bugunTR } from "@/lib/bugun";
import { METRIKLER, VADELER, degerYaz, hedefSerisi, ilerleme, ulasildi, type Hedef, type Vade } from "@/lib/hedef";
import { hedefVerisiYukle } from "@/lib/hedefVeri";
import { tarih as tarihYaz, type Ogrenci } from "@/lib/tanimlar";

const gunFarki = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export default async function Hedefler({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bugun = bugunTR();
  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;

  const [hedefSorgu, oturumSorgu, veri] = await Promise.all([
    supabase.from("goals").select("*").eq("student_id", id).order("created_at"),
    supabase.from("sections").select("id, code, sort, subjects(id, name, fields, sort)").eq("exam_track_id", o.exam_track_id).order("sort"),
    hedefVerisiYukle(supabase, id, bugun),
  ]);
  if (hedefSorgu.error) throw new Error(hedefSorgu.error.message);
  if (oturumSorgu.error) throw new Error(oturumSorgu.error.message);

  type OturumSatiri = { id: string; code: string; subjects: { id: string; name: string; fields: string[] | null; sort: number }[] };
  const oturumlar: FormOturumu[] = ((oturumSorgu.data ?? []) as OturumSatiri[])
    .map((s) => ({
      id: s.id, code: s.code,
      dersler: s.subjects.filter((d) => !d.fields || !o.field || d.fields.includes(o.field)).sort((a, b) => a.sort - b.sort).map((d) => ({ id: d.id, ad: d.name })),
    }))
    .filter((s) => s.dersler.length && (s.code !== "YDT" || o.field === "DIL"));
  const oturumKodu = new Map(oturumlar.map((s) => [s.id, s.code]));
  const dersAdi = new Map(oturumlar.flatMap((s) => s.dersler.map((d) => [d.id, d.ad] as const)));

  const hedefler = ((hedefSorgu.data ?? []) as Hedef[]).map((h) => {
    const start = Number(h.start_value), target = Number(h.target_value);
    const { seri, guncel } = hedefSerisi(h, veri);
    return {
      h: { ...h, start_value: start, target_value: target }, seri, guncel,
      yuzde: ilerleme(start, target, guncel), ulasti: ulasildi(start, target, guncel),
    };
  });
  const aktif = hedefler.filter((x) => !x.h.achieved_at);
  const tamamlanan = hedefler.filter((x) => x.h.achieved_at).sort((a, b) => b.h.achieved_at!.localeCompare(a.h.achieved_at!));
  const gecikmis = aktif.filter((x) => x.h.due_on && x.h.due_on < bugun && !x.ulasti).length;
  const yuzdeler = aktif.map((x) => x.yuzde).filter((y): y is number => y != null);
  const ortIlerleme = yuzdeler.length ? Math.round(yuzdeler.reduce((t, y) => t + y, 0) / yuzdeler.length) : null;

  const kapsam = (h: Hedef) => [h.section_id ? oturumKodu.get(h.section_id) : null, h.subject_id ? dersAdi.get(h.subject_id) : null].filter(Boolean).join(" ");

  return (
    <>
      <ProfilBaslik o={o} aktif="Hedefler" />

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <div className="kart gap-1 p-4"><span className="text-xs text-soluk">Aktif hedef</span><b className="text-xl font-bold">{aktif.length}</b></div>
        <div className="kart gap-1 p-4"><span className="text-xs text-soluk">Ortalama ilerleme</span><b className="text-xl font-bold">{ortIlerleme == null ? "—" : `%${ortIlerleme}`}</b></div>
        <div className="kart gap-1 p-4"><span className="text-xs text-soluk">Verilere göre ulaşılan</span><b className="text-xl font-bold">{aktif.filter((x) => x.ulasti).length}</b><span className="text-xs text-soluk">henüz işaretlenmemiş</span></div>
        <div className="kart gap-1 p-4"><span className="text-xs text-soluk">Tarihi geçen</span><b className={`text-xl font-bold ${gecikmis ? "text-hata" : ""}`}>{gecikmis}</b></div>
        <div className="kart gap-1 p-4"><span className="text-xs text-soluk">Ulaşılan (işaretli)</span><b className="text-xl font-bold">{tamamlanan.length}</b></div>
      </div>

      {aktif.length === 0 && (
        <p className="kart m-0 text-sm text-soluk">Aktif hedef yok. Aşağıdaki formdan kısa, orta veya uzun vadeli bir hedef ekleyin.</p>
      )}

      {(Object.keys(VADELER) as Vade[]).map((vade) => {
        const grup = aktif.filter((x) => x.h.term === vade);
        if (!grup.length) return null;
        return (
          <section key={vade} aria-labelledby={`vade-${vade}`} className="flex flex-col gap-3">
            <h2 id={`vade-${vade}`} className="m-0 text-base font-semibold">{VADELER[vade]} hedefler <span className="text-soluk font-normal">({grup.length})</span></h2>
            <ul className="m-0 p-0 list-none grid gap-3 grid-cols-[repeat(auto-fill,minmax(320px,1fr))]">
              {grup.map(({ h, seri, guncel, yuzde, ulasti }) => {
                const m = METRIKLER[h.metric];
                const kalanGun = h.due_on ? gunFarki(bugun, h.due_on) : null;
                const fark = guncel == null ? null : Math.abs(h.target_value - guncel);
                return (
                  <li key={h.id} className="kart gap-2" aria-label={h.title}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="m-0 text-[15px] font-semibold grow basis-48">{h.title}</h3>
                      {ulasti && <span className="etiket bg-[#E7F4EC] text-iyi">Hedefe ulaşıldı</span>}
                    </div>
                    <p className="m-0 text-xs text-soluk">
                      {m.ad}{kapsam(h) ? ` · ${kapsam(h)}` : ""}
                      {h.due_on && <> · Hedef tarihi {tarihYaz(h.due_on)}{" "}
                        {kalanGun! >= 0
                          ? <span>({kalanGun === 0 ? "bugün" : `${kalanGun} gün kaldı`})</span>
                          : <span className={ulasti ? "" : "text-hata font-semibold"}>({-kalanGun!} gün geçti)</span>}</>}
                    </p>
                    <dl className="m-0 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-zemin py-1.5"><dt className="text-[11px] text-soluk">Başlangıç</dt><dd className="m-0 font-semibold tabular-nums">{degerYaz(h.metric, h.start_value)}</dd></div>
                      <div className="rounded-lg bg-[#EAF0FA] py-1.5"><dt className="text-[11px] text-soluk">Şu an</dt><dd className="m-0 font-bold tabular-nums text-lacivert">{degerYaz(h.metric, guncel)}</dd></div>
                      <div className="rounded-lg bg-zemin py-1.5"><dt className="text-[11px] text-soluk">Hedef</dt><dd className="m-0 font-semibold tabular-nums">{degerYaz(h.metric, h.target_value)}</dd></div>
                    </dl>
                    {yuzde == null ? (
                      <p className="m-0 text-xs text-soluk">Güncel değer için henüz veri yok ({m.aciklama.toLowerCase()}).</p>
                    ) : (
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold">%{yuzde} ilerleme</span>
                          {!ulasti && fark != null && <span className="text-soluk">Kalan: {degerYaz(h.metric, fark).replace(/\.$/, "")} {h.metric === "gunluk_sure" ? "" : m.birim}</span>}
                        </div>
                        <div className="h-2 rounded-full bg-[#E3EAF5] overflow-hidden" role="progressbar" aria-valuenow={yuzde} aria-valuemin={0} aria-valuemax={100} aria-label={`${h.title} ilerlemesi`}>
                          <div className={`h-full rounded-full ${ulasti ? "bg-iyi" : "bg-lacivert"}`} style={{ width: `${Math.max(yuzde, 2)}%` }} />
                        </div>
                      </div>
                    )}
                    {seri.length >= 2 && <HedefGrafigi seri={seri} hedef={h.target_value} metrik={h.metric} baslik={h.title} />}
                    <HedefIslemleri ogrenciId={id} hedef={h} />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {tamamlanan.length > 0 && (
        <details className="kart">
          <summary className="cursor-pointer text-base font-semibold min-h-8">Ulaşılan hedefler ({tamamlanan.length})</summary>
          <ul className="m-0 p-0 list-none flex flex-col">
            {tamamlanan.map(({ h, guncel }) => (
              <li key={h.id} className="border-t border-cizgi first:border-t-0 py-2.5 flex flex-col gap-1">
                <b className="text-sm">{h.title}</b>
                <span className="text-xs text-soluk">
                  {VADELER[h.term]} · {degerYaz(h.metric, h.start_value)} → {degerYaz(h.metric, h.target_value)} · şu an {degerYaz(h.metric, guncel)} · {tarihYaz(h.achieved_at!.slice(0, 10))} tarihinde işaretlendi
                </span>
                <HedefIslemleri ogrenciId={id} hedef={h} />
              </li>
            ))}
          </ul>
        </details>
      )}

      <HedefFormu ogrenciId={id} oturumlar={oturumlar} />

      <p className="m-0 text-xs text-soluk">
        Güncel değerler girdiğiniz verilerden kendiliğinden hesaplanır: net, puan ve sıralama Deneme Analizleri&apos;nden; haftalık soru ve günlük süre
        Günlük Çalışma kayıtlarından (son 7 gün); eksik konu sayısı Konu Takibi&apos;nden. Deneme sayfasında belirlediğiniz hedef netler burada uzun vadeli hedef olarak görünür.
      </p>
    </>
  );
}
