import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import DenemeFormu, { type FormOturumu } from "@/components/DenemeFormu";
import DenemeSilDugmesi from "@/components/DenemeSilDugmesi";
import NetGrafigi from "@/components/NetGrafigi";
import BagliDegil from "@/components/BagliDegil";
import { benimProfilim } from "@/lib/ogrenciPaneli";
import { bugunTR } from "@/lib/bugun";
import { kisaTarih } from "@/lib/hafta";
import { farkYaz, netYaz, ortalama, toplamNet, type Deneme, type Oturum, type OturumDersi } from "@/lib/deneme";

function Ozet({ etiket, deger, alt }: { etiket: string; deger: string; alt?: React.ReactNode }) {
  return (
    <div className="kart gap-1 p-4">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className="text-xl font-bold tabular-nums">{deger}</b>
      {alt && <span className="text-xs text-soluk">{alt}</span>}
    </div>
  );
}
const farkRengi = (n: number | null) => (n == null || Math.abs(n) < 0.005 ? "text-soluk" : n > 0 ? "text-iyi" : "text-hata");

export default async function Denemelerim({ searchParams }: { searchParams: Promise<{ oturum?: string }> }) {
  const supabase = await createClient();
  const p = await benimProfilim(supabase);
  if (!p) return <BagliDegil />;
  const q = await searchParams;
  const { data: { user } } = await supabase.auth.getUser();

  const { data: oturumVeri, error: oHata } = await supabase.from("sections")
    .select("id, code, name, wrong_per_correct, sort").eq("exam_track_id", p.exam_track_id).order("sort");
  if (oHata) throw new Error(oHata.message);
  const tumOturumlar = (oturumVeri ?? []) as Oturum[];
  const [dersSorgu, denemeSorgu, hedefSorgu] = await Promise.all([
    supabase.from("subjects").select("id, name, question_count, fields, sort, section_id").in("section_id", tumOturumlar.map((s) => s.id)).order("sort"),
    supabase.from("exams")
      .select("id, section_id, name, publisher, taken_on, score, rank, created_by, exam_results!exam_results_exam_id_fkey(subject_id, correct, wrong, blank, net)")
      .eq("student_id", p.id).order("taken_on").order("created_at"),
    supabase.from("goals").select("section_id, target_value").eq("student_id", p.id).eq("metric", "net").is("subject_id", null).is("achieved_at", null),
  ]);
  for (const s of [dersSorgu, denemeSorgu, hedefSorgu]) if (s.error) throw new Error(s.error.message);
  type DersSatiri = { id: string; name: string; question_count: number; fields: string[] | null; sort: number; section_id: string };
  const tumDersler = (dersSorgu.data ?? []) as DersSatiri[];
  const denemeler = (denemeSorgu.data ?? []) as unknown as (Deneme & { created_by: string | null })[];
  const hedefler = new Map((hedefSorgu.data ?? []).map((h) => [h.section_id as string, Number(h.target_value)]));
  const dersleri = (sid: string): OturumDersi[] => tumDersler
    .filter((d) => d.section_id === sid && (!d.fields || !p.field || d.fields.includes(p.field)))
    .map((d) => ({ id: d.id, ad: d.name, soru: d.question_count, sort: d.sort }));
  const oturumlar = tumOturumlar.filter((s) =>
    dersleri(s.id).length > 0 && (s.code !== "YDT" || p.field === "DIL" || denemeler.some((d) => d.section_id === s.id)));
  if (!oturumlar.length) return <p className="kart text-sm">Sınavın için oturum tanımı yok.</p>;

  const oturum = oturumlar.find((s) => s.code === q.oturum) ?? oturumlar[0];
  const dersler = dersleri(oturum.id);
  const liste = denemeler.filter((d) => d.section_id === oturum.id);
  const netler = liste.map(toplamNet);
  const sonNet = netler.at(-1) ?? null;
  const oncekiNet = netler.length > 1 ? netler.at(-2)! : null;
  const hedef = hedefler.get(oturum.id) ?? null;
  const kalan = hedef != null && sonNet != null ? hedef - sonNet : null;
  const dersNet = (d: Deneme, sid: string) => { const r = d.exam_results.find((x) => x.subject_id === sid); return r ? Number(r.net) : null; };
  const formOturumlari: FormOturumu[] = oturumlar.map((s) => ({ id: s.id, code: s.code, name: s.name, katsayi: Number(s.wrong_per_correct), dersler: dersleri(s.id) }));

  return (
    <>
      <div>
        <h1 className="m-0 text-2xl font-bold">Denemelerim</h1>
        <p className="m-0 mt-1 text-sm text-soluk">Kendi gelişimini takip et: her deneme yalnızca senin önceki denemelerinle karşılaştırılır.</p>
      </div>
      <nav aria-label="Oturum seçimi" className="flex flex-wrap gap-2">
        {oturumlar.map((s) => {
          const aktif = s.id === oturum.id;
          return (
            <Link key={s.id} href={`/ben/denemeler?oturum=${s.code}`} aria-current={aktif ? "page" : undefined}
              className={`inline-flex items-center min-h-10 px-4 rounded-full text-sm font-semibold no-underline border ${aktif ? "bg-lacivert text-white border-lacivert" : "bg-white text-lacivert border-cizgi-koyu"}`}>
              {s.code} · {denemeler.filter((d) => d.section_id === s.id).length} deneme
            </Link>
          );
        })}
      </nav>

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Ozet etiket="Son deneme" deger={netYaz(sonNet)}
          alt={sonNet != null && oncekiNet != null ? <span className={farkRengi(sonNet - oncekiNet)}>öncekine göre {farkYaz(sonNet - oncekiNet)}</span> : liste.length ? "ilk denemen" : "Henüz deneme yok"} />
        <Ozet etiket="Ortalama net" deger={netYaz(ortalama(netler))} alt={`${liste.length} deneme`} />
        <Ozet etiket="Hedef net" deger={netYaz(hedef)} alt={hedef == null ? "Koçun belirleyecek" : undefined} />
        <Ozet etiket="Hedefe kalan" deger={kalan == null ? "—" : kalan <= 0 ? "Ulaştın" : netYaz(kalan)} />
      </div>

      {liste.length >= 2 && (
        <section className="kart">
          <NetGrafigi baslik={`${oturum.code} toplam net gelişimi`} enFazla={dersler.reduce((t, d) => t + d.soru, 0)} hedef={hedef}
            noktalar={liste.slice(-15).map((d, i) => ({ etiket: kisaTarih(d.taken_on), ad: d.name, net: netler[liste.length - Math.min(15, liste.length) + i] }))} />
        </section>
      )}

      <DenemeFormu ogrenciId={p.id} oturumlar={formOturumlari} varsayilan={oturum.id} bugun={bugunTR()} />

      {liste.length > 0 && (
        <section className="kart" aria-labelledby="liste-baslik">
          <h2 id="liste-baslik" className="m-0 text-base font-semibold">{oturum.code} denemelerin</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left text-xs text-soluk">
                  <th className="py-2 pr-2 font-semibold">Deneme</th>
                  {dersler.map((d) => <th key={d.id} className="py-2 px-2 font-semibold text-right hidden md:table-cell">{d.ad}</th>)}
                  <th className="py-2 px-2 font-semibold text-right">Toplam net</th>
                  <th className="py-2 pl-2"><span className="sr-only">İşlem</span></th>
                </tr>
              </thead>
              <tbody>
                {[...liste].reverse().map((d) => (
                  <tr key={d.id} className="border-t border-cizgi">
                    <th scope="row" className="py-2 pr-2 text-left font-medium">{d.name}<span className="block text-xs font-normal text-soluk">{kisaTarih(d.taken_on)}{d.created_by === user?.id ? "" : " · koçun girdi"}</span></th>
                    {dersler.map((x) => <td key={x.id} className="py-2 px-2 text-right tabular-nums hidden md:table-cell">{netYaz(dersNet(d, x.id))}</td>)}
                    <td className="py-2 px-2 text-right tabular-nums font-semibold">{netYaz(toplamNet(d))}</td>
                    <td className="py-2 pl-2 text-right">{d.created_by === user?.id && <DenemeSilDugmesi ogrenciId={p.id} denemeId={d.id} ad={d.name} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
