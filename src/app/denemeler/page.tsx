import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { bugunTR } from "@/lib/bugun";
import { netYaz, farkYaz } from "@/lib/deneme";
import { tarih as tarihYaz } from "@/lib/tanimlar";

export const dynamic = "force-dynamic";

const GUN = 86_400_000;
const gunFarki = (iso: string) => Math.floor((Date.parse(`${bugunTR()}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / GUN);
const ESKI_GUN = 14; // Bu kadar gündür deneme girilmemiş öğrenciler uyarıya girer.

type Ogr = { id: string; full_name: string; exam_track_id: string; exam_tracks: { code: string; name: string } | null };
type Satir = {
  id: string; student_id: string; section_id: string; name: string; taken_on: string; created_at: string;
  score: number | null; rank: number | null;
  sections: { code: string; exam_tracks: { code: string } | null } | null;
  exam_results: { net: number }[];
};

function Kart({ etiket, deger, alt }: { etiket: string; deger: string; alt?: string }) {
  return (
    <div className="kart gap-1 p-4">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className="text-xl font-bold tabular-nums">{deger}</b>
      {alt && <span className="text-xs text-soluk">{alt}</span>}
    </div>
  );
}

export default async function DenemeMerkezi({ searchParams }: { searchParams: Promise<{ tur?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();

  const [ogrSorgu, denemeSorgu] = await Promise.all([
    supabase.from("students").select("id, full_name, exam_track_id, exam_tracks(code, name)").is("archived_at", null).order("full_name"),
    supabase.from("exams")
      .select("id, student_id, section_id, name, taken_on, created_at, score, rank, sections(code, exam_tracks(code)), exam_results!exam_results_exam_id_fkey(net)")
      .order("taken_on", { ascending: true }).order("created_at", { ascending: true }),
  ]);
  if (ogrSorgu.error) throw new Error(ogrSorgu.error.message);
  if (denemeSorgu.error) throw new Error(denemeSorgu.error.message);
  const ogrenciler = (ogrSorgu.data ?? []) as unknown as Ogr[];
  const denemeler = (denemeSorgu.data ?? []) as unknown as Satir[];

  // Aktif öğrencisi olan sınav türleri (sekme olur).
  const SIRA = ["YKS", "LGS", "KPSS", "AGS"];
  const turAdi = new Map<string, string>();
  const turSayisi = new Map<string, number>();
  for (const o of ogrenciler) {
    const k = o.exam_tracks?.code;
    if (!k) continue;
    turSayisi.set(k, (turSayisi.get(k) ?? 0) + 1);
    if (o.exam_tracks) turAdi.set(k, o.exam_tracks.name);
  }
  const turler = [...turSayisi.keys()].sort((a, b) => SIRA.indexOf(a) - SIRA.indexOf(b));
  const tur = turler.includes(q.tur ?? "") ? q.tur! : turler[0];

  const ogrAdi = new Map(ogrenciler.map((o) => [o.id, o.full_name]));
  const turOgrenciler = ogrenciler.filter((o) => o.exam_tracks?.code === tur);

  // Toplam net ve öğrenci+oturum içinde önceki denemeye göre değişim.
  const net = (d: Satir) => d.exam_results.reduce((t, r) => t + Number(r.net), 0);
  const turDenemeleri = denemeler.filter((d) => d.sections?.exam_tracks?.code === tur && ogrAdi.has(d.student_id));
  const oncekiNet = new Map<string, number>(); // key: student+section → son görülen net
  const degisim = new Map<string, number | null>(); // exam id → fark
  for (const d of turDenemeleri) { // artan sırada
    const k = `${d.student_id}:${d.section_id}`;
    const n = net(d);
    degisim.set(d.id, oncekiNet.has(k) ? n - oncekiNet.get(k)! : null);
    oncekiNet.set(k, n);
  }
  const sonDenemeler = [...turDenemeleri].reverse().slice(0, 50); // en yeni önce

  // Her öğrencinin (herhangi oturumda) en son denemesi.
  const sonTarih = new Map<string, string>();
  for (const d of denemeler) {
    if (!ogrAdi.has(d.student_id)) continue;
    const v = sonTarih.get(d.student_id);
    if (!v || d.taken_on > v) sonTarih.set(d.student_id, d.taken_on);
  }
  const girilmemis = turOgrenciler
    .map((o) => ({ o, son: sonTarih.get(o.id) ?? null }))
    .filter((x) => !x.son || gunFarki(x.son) > ESKI_GUN)
    // Önce hiç denemesi olmayanlar, sonra en eski denemeden yeniye.
    .sort((a, b) => {
      if (!a.son && !b.son) return a.o.full_name.localeCompare(b.o.full_name, "tr");
      if (!a.son) return -1;
      if (!b.son) return 1;
      return gunFarki(b.son) - gunFarki(a.son);
    });

  const buAy = bugunTR().slice(0, 7);
  const buAyDeneme = turDenemeleri.filter((d) => d.taken_on.slice(0, 7) === buAy).length;

  return (
    <>
      <h1 className="m-0 text-[28px] font-bold tracking-tight">Deneme merkezi</h1>

      {turler.length === 0 ? (
        <p className="kart m-0 text-sm">Henüz aktif öğrenci yok. Öğrenci ekleyince denemeleri burada toplu görürsünüz.</p>
      ) : (
        <>
          <nav aria-label="Sınav türü" className="flex flex-wrap gap-2">
            {turler.map((t) => (
              <Link key={t} href={`/denemeler?tur=${t}`} aria-current={t === tur ? "page" : undefined}
                className={`btn ${t === tur ? "btn-ana" : ""}`}>
                {t} <span className="ml-1 text-xs opacity-80">({turSayisi.get(t)})</span>
              </Link>
            ))}
          </nav>

          <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
            <Kart etiket="Öğrenci" deger={String(turOgrenciler.length)} alt={turAdi.get(tur)} />
            <Kart etiket="Bu ay girilen deneme" deger={String(buAyDeneme)} />
            <Kart etiket="Deneme girilmemiş" deger={String(girilmemis.length)} alt={`${ESKI_GUN} günden eski veya hiç yok`} />
          </div>

          <section className="kart" aria-labelledby="girilmemis-baslik">
            <h2 id="girilmemis-baslik" className="m-0 text-base font-semibold">Deneme girilmemiş öğrenciler</h2>
            {girilmemis.length === 0 ? (
              <p className="m-0 text-sm text-soluk">Bütün öğrencilerin son {ESKI_GUN} günde denemesi girilmiş.</p>
            ) : (
              <ul className="m-0 p-0 list-none flex flex-col">
                {girilmemis.map(({ o, son }) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 border-t border-cizgi first:border-t-0">
                    <Link href={`/ogrenciler/${o.id}/denemeler`} className="text-sm font-semibold text-lacivert no-underline hover:underline">{o.full_name}</Link>
                    <span className={`text-xs ${son ? "text-soluk" : "text-dikkat font-semibold"}`}>
                      {son ? `son deneme ${gunFarki(son)} gün önce` : "hiç deneme yok"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="kart" aria-labelledby="son-baslik">
            <h2 id="son-baslik" className="m-0 text-base font-semibold">Son denemeler</h2>
            {sonDenemeler.length === 0 ? (
              <p className="m-0 text-sm text-soluk">Bu türde henüz deneme girilmemiş.</p>
            ) : (
              <ul className="m-0 p-0 list-none flex flex-col">
                {sonDenemeler.map((d) => {
                  const fark = degisim.get(d.id);
                  return (
                    <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 border-t border-cizgi first:border-t-0">
                      <div className="grow basis-48 min-w-0">
                        <Link href={`/ogrenciler/${d.student_id}/denemeler?oturum=${d.sections?.code ?? ""}`}
                          className="text-sm font-semibold text-lacivert no-underline hover:underline">{ogrAdi.get(d.student_id)}</Link>
                        <span className="block text-xs text-soluk">{d.sections?.code} · {d.name} · {tarihYaz(d.taken_on)}</span>
                      </div>
                      <span className="text-sm tabular-nums"><b>{netYaz(net(d))}</b> net</span>
                      {fark != null && (
                        <span className={`text-xs tabular-nums font-semibold ${fark > 0 ? "text-iyi" : fark < 0 ? "text-hata" : "text-soluk"}`}>
                          {farkYaz(fark)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="m-0 text-xs text-soluk">
              Değişim, her öğrencinin aynı oturumdaki bir önceki denemesine göredir (öğrenci yalnızca kendi geçmişiyle karşılaştırılır).
              Deneme girmek veya düzeltmek için öğrencinin adına dokunun. En yeni 50 deneme gösterilir.
            </p>
          </section>
        </>
      )}
    </>
  );
}
