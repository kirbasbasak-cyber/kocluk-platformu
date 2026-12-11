import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik from "@/components/ProfilBaslik";
import DenemeFormu, { type FormOturumu } from "@/components/DenemeFormu";
import DenemeSilDugmesi from "@/components/DenemeSilDugmesi";
import HedefNetFormu from "@/components/HedefNetFormu";
import NetGrafigi from "@/components/NetGrafigi";
import { bugunTR } from "@/lib/bugun";
import { gunEkle, kisaTarih } from "@/lib/hafta";
import { farkYaz, netYaz, ortalama, toplamNet, type Deneme, type Oturum, type OturumDersi } from "@/lib/deneme";
import { sayi, tarih as tarihYaz, type Ogrenci } from "@/lib/tanimlar";

function Ozet({ etiket, deger, alt, children }: { etiket: string; deger: string; alt?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="kart gap-1 p-4">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className="text-xl font-bold tabular-nums">{deger}</b>
      {alt && <span className="text-xs text-soluk">{alt}</span>}
      {children}
    </div>
  );
}

const farkRengi = (n: number | null) => (n == null || Math.abs(n) < 0.005 ? "text-soluk" : n > 0 ? "text-iyi" : "text-hata");

export default async function DenemeAnalizleri({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ oturum?: string; deneme?: string; a?: string; b?: string; duzenle?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const bugun = bugunTR();

  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;

  const { data: oturumVeri, error: oHata } = await supabase.from("sections")
    .select("id, code, name, wrong_per_correct, sort").eq("exam_track_id", o.exam_track_id).order("sort");
  if (oHata) throw new Error(oHata.message);
  const tumOturumlar = (oturumVeri ?? []) as Oturum[];

  const [dersSorgu, denemeSorgu, hedefSorgu] = await Promise.all([
    supabase.from("subjects").select("id, name, question_count, fields, sort, section_id")
      .in("section_id", tumOturumlar.map((s) => s.id)).order("sort"),
    supabase.from("exams")
      .select("id, section_id, name, publisher, taken_on, score, rank, created_by, exam_results!exam_results_exam_id_fkey(subject_id, correct, wrong, blank, net)")
      .eq("student_id", id).order("taken_on").order("created_at"),
    supabase.from("goals").select("section_id, target_value")
      .eq("student_id", id).eq("metric", "net").is("subject_id", null).is("achieved_at", null),
  ]);
  for (const s of [dersSorgu, denemeSorgu, hedefSorgu]) if (s.error) throw new Error(s.error.message);

  type DersSatiri = { id: string; name: string; question_count: number; fields: string[] | null; sort: number; section_id: string };
  const tumDersler = (dersSorgu.data ?? []) as DersSatiri[];
  const denemeler = (denemeSorgu.data ?? []) as unknown as Deneme[];
  const hedefler = new Map((hedefSorgu.data ?? []).map((h) => [h.section_id as string, Number(h.target_value)]));

  // Öğrencinin alanına uyan dersler; YDT yalnızca Dil alanında veya o oturumda deneme varsa.
  const dersleri = (sid: string): OturumDersi[] => tumDersler
    .filter((d) => d.section_id === sid && (!d.fields || !o.field || d.fields.includes(o.field)))
    .map((d) => ({ id: d.id, ad: d.name, soru: d.question_count, sort: d.sort }));
  const oturumlar = tumOturumlar.filter((s) =>
    dersleri(s.id).length > 0 && (s.code !== "YDT" || o.field === "DIL" || denemeler.some((d) => d.section_id === s.id)));

  if (!oturumlar.length) {
    return (
      <>
        <ProfilBaslik o={o} aktif="Deneme Analizleri" />
        <p className="kart text-sm">Bu öğrencinin sınavı için oturum tanımı yok.</p>
      </>
    );
  }

  const oturum = oturumlar.find((s) => s.code === q.oturum) ?? oturumlar[0];
  const dersler = dersleri(oturum.id);
  const enFazlaSoru = dersler.reduce((t, d) => t + d.soru, 0);
  const liste = denemeler.filter((d) => d.section_id === oturum.id); // eskiden yeniye
  const netler = liste.map(toplamNet);
  const son = liste.at(-1);
  const sonNet = netler.at(-1) ?? null;
  const oncekiNet = netler.length > 1 ? netler.at(-2)! : null;
  const enYuksekIdx = netler.length ? netler.indexOf(Math.max(...netler)) : -1;
  const hedef = hedefler.get(oturum.id) ?? null;
  const kalan = hedef != null && sonNet != null ? hedef - sonNet : null;

  // Gelişim: kendi geçmişiyle karşılaştırma (son 30 gün ve önceki 30 gün ortalaması).
  const sinir1 = gunEkle(bugun, -29), sinir2 = gunEkle(bugun, -59);
  const son30 = ortalama(liste.filter((d) => d.taken_on >= sinir1).map(toplamNet));
  const onceki30 = ortalama(liste.filter((d) => d.taken_on >= sinir2 && d.taken_on < sinir1).map(toplamNet));
  const ilkNet = netler[0] ?? null;

  // Ders bazında: ilk, son, değişim, en yüksek, ortalama.
  const dersNet = (d: Deneme, sid: string) => {
    const r = d.exam_results.find((x) => x.subject_id === sid);
    return r ? Number(r.net) : null;
  };
  const dersOzetleri = dersler.map((ders) => {
    const seri = liste.map((d) => dersNet(d, ders.id)).filter((n): n is number => n != null);
    return {
      ders, adet: seri.length, ilk: seri[0] ?? null, son: seri.at(-1) ?? null,
      degisim: seri.length > 1 ? seri.at(-1)! - seri[0] : null,
      enYuksek: seri.length ? Math.max(...seri) : null, ort: ortalama(seri),
      sonDegisim: seri.length > 1 ? seri.at(-1)! - seri.at(-2)! : null,
    };
  });

  // Karşılaştırma: varsayılan son iki deneme.
  const bul = (did?: string) => liste.find((d) => d.id === did);
  const karsiB = bul(q.b) ?? son;
  const karsiA = bul(q.a) ?? (liste.length > 1 ? liste.filter((d) => d.id !== karsiB?.id).at(-1) : undefined);
  const secili = bul(q.deneme);
  const duzenlenen = bul(q.duzenle);

  const adres = (p: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries({ oturum: oturum.code, ...p }).filter(([, v]) => v) as [string, string][]).toString();
    return `/ogrenciler/${id}/denemeler?${s}`;
  };
  const dersAdi = new Map(tumDersler.map((d) => [d.id, d.name]));
  const formOturumlari: FormOturumu[] = oturumlar.map((s) => ({
    id: s.id, code: s.code, name: s.name, katsayi: Number(s.wrong_per_correct), dersler: dersleri(s.id),
  }));

  return (
    <>
      <ProfilBaslik o={o} aktif="Deneme Analizleri" />

      <nav aria-label="Oturum seçimi" className="flex flex-wrap gap-2">
        {oturumlar.map((s) => {
          const adet = denemeler.filter((d) => d.section_id === s.id).length;
          const aktif = s.id === oturum.id;
          return (
            <Link key={s.id} href={`/ogrenciler/${id}/denemeler?oturum=${s.code}`} aria-current={aktif ? "page" : undefined}
              className={`inline-flex items-center min-h-10 px-4 rounded-full text-sm font-semibold no-underline border ${aktif ? "bg-lacivert text-white border-lacivert" : "bg-white text-lacivert border-cizgi-koyu"}`}>
              {s.code} · {adet} deneme
            </Link>
          );
        })}
      </nav>

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <Ozet etiket="Son deneme" deger={netYaz(sonNet)}
          alt={son ? <>{kisaTarih(son.taken_on)} · <span className={farkRengi(sonNet != null && oncekiNet != null ? sonNet - oncekiNet : null)}>öncekine göre {farkYaz(sonNet != null && oncekiNet != null ? sonNet - oncekiNet : null)}</span></> : "Henüz deneme yok"} />
        <Ozet etiket="Ortalama net" deger={netYaz(ortalama(netler))} alt={`${liste.length} deneme`} />
        <Ozet etiket="En yüksek net" deger={enYuksekIdx >= 0 ? netYaz(netler[enYuksekIdx]) : "—"} alt={enYuksekIdx >= 0 ? liste[enYuksekIdx].name : undefined} />
        <Ozet etiket="Hedef net" deger={netYaz(hedef)}>
          <HedefNetFormu ogrenciId={id} sectionId={oturum.id} kod={oturum.code} sonNet={sonNet} hedef={hedef} />
        </Ozet>
        <Ozet etiket="Hedefe kalan" deger={kalan == null ? "—" : kalan <= 0 ? "Ulaşıldı" : netYaz(kalan)}
          alt={kalan == null ? (hedef == null ? "Hedef net belirleyin" : "Deneme girilince") : kalan <= 0 ? `Hedefin ${netYaz(-kalan)} net üstünde` : "net, son denemeye göre"} />
      </div>

      <section className="kart" aria-labelledby="gelisim-baslik">
        <h2 id="gelisim-baslik" className="m-0 text-base font-semibold">Gelişim · {oturum.code} toplam net</h2>
        <p className="m-0 text-sm text-soluk">Öğrenci yalnızca kendi geçmişiyle karşılaştırılır.</p>
        <dl className="m-0 grid gap-3 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
          <div><dt className="text-xs text-soluk">Son 30 gün ortalaması</dt><dd className="m-0 font-semibold tabular-nums">{netYaz(son30)}</dd></div>
          <div><dt className="text-xs text-soluk">Önceki 30 güne göre</dt>
            <dd className={`m-0 font-semibold tabular-nums ${farkRengi(son30 != null && onceki30 != null ? son30 - onceki30 : null)}`}>
              {son30 != null && onceki30 != null ? `${farkYaz(son30 - onceki30)} net` : <span className="text-xs font-normal text-soluk">İki dönemde de deneme gerekli</span>}
            </dd></div>
          <div><dt className="text-xs text-soluk">İlk denemeye göre</dt>
            <dd className={`m-0 font-semibold tabular-nums ${farkRengi(liste.length > 1 && ilkNet != null && sonNet != null ? sonNet - ilkNet : null)}`}>
              {liste.length > 1 && ilkNet != null && sonNet != null ? `${farkYaz(sonNet - ilkNet)} net (${netYaz(ilkNet)} → ${netYaz(sonNet)})` : "—"}
            </dd></div>
        </dl>
        {liste.length >= 2 ? (
          <NetGrafigi baslik={`${oturum.code} toplam net gelişimi`} enFazla={enFazlaSoru} hedef={hedef}
            noktalar={liste.slice(-15).map((d, i) => ({ etiket: kisaTarih(d.taken_on), ad: d.name, net: netler[liste.length - Math.min(15, liste.length) + i] }))} />
        ) : (
          <p className="m-0 text-sm text-soluk">Grafik için en az iki {oturum.code} denemesi girin.</p>
        )}
        {liste.length > 15 && <p className="m-0 text-xs text-soluk">Grafikte son 15 deneme gösteriliyor.</p>}
      </section>

      {liste.length > 0 && (
        <section className="kart" aria-labelledby="ders-baslik">
          <h2 id="ders-baslik" className="m-0 text-base font-semibold">Ders bazında net değişimi</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left text-xs text-soluk">
                  <th className="py-2 pr-2 font-semibold">Ders</th>
                  <th className="py-2 px-2 font-semibold text-right">İlk</th>
                  <th className="py-2 px-2 font-semibold text-right">Son</th>
                  <th className="py-2 px-2 font-semibold text-right">Değişim</th>
                  <th className="py-2 px-2 font-semibold text-right hidden md:table-cell">Öncekine göre</th>
                  <th className="py-2 px-2 font-semibold text-right hidden md:table-cell">En yüksek</th>
                  <th className="py-2 pl-2 font-semibold text-right hidden md:table-cell">Ortalama</th>
                </tr>
              </thead>
              <tbody>
                {dersOzetleri.map((s) => (
                  <tr key={s.ders.id} className="border-t border-cizgi">
                    <th scope="row" className="py-2 pr-2 text-left font-medium">{s.ders.ad} <span className="text-xs font-normal text-soluk whitespace-nowrap">/ {s.ders.soru}</span></th>
                    {s.adet === 0 ? (
                      <td colSpan={6} className="py-2 px-2 text-right text-xs text-soluk">Bu derste sonuç girilmedi</td>
                    ) : (
                      <>
                        <td className="py-2 px-2 text-right tabular-nums">{netYaz(s.ilk)}</td>
                        <td className="py-2 px-2 text-right tabular-nums font-semibold">{netYaz(s.son)}</td>
                        <td className={`py-2 px-2 text-right tabular-nums font-semibold ${farkRengi(s.degisim)}`}>{farkYaz(s.degisim)}</td>
                        <td className={`py-2 px-2 text-right tabular-nums hidden md:table-cell ${farkRengi(s.sonDegisim)}`}>{farkYaz(s.sonDegisim)}</td>
                        <td className="py-2 px-2 text-right tabular-nums hidden md:table-cell">{netYaz(s.enYuksek)}</td>
                        <td className="py-2 pl-2 text-right tabular-nums hidden md:table-cell">{netYaz(s.ort)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {liste.length >= 2 && karsiA && karsiB && (
        <section className="kart" aria-labelledby="karsi-baslik">
          <h2 id="karsi-baslik" className="m-0 text-base font-semibold">İki denemeyi karşılaştır</h2>
          <form method="get" action={`/ogrenciler/${id}/denemeler`} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="oturum" value={oturum.code} />
            {([["a", "1. deneme", karsiA], ["b", "2. deneme", karsiB]] as const).map(([ad, etiket, d]) => (
              <label key={ad} className="alan grow basis-52">{etiket}
                <select className="girdi" name={ad} defaultValue={d.id}>
                  {[...liste].reverse().map((x) => <option key={x.id} value={x.id}>{kisaTarih(x.taken_on)} · {x.name}</option>)}
                </select>
              </label>
            ))}
            <button className="btn">Karşılaştır</button>
          </form>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[420px]">
              <thead>
                <tr className="text-left text-xs text-soluk">
                  <th className="py-2 pr-2 font-semibold">Ders</th>
                  <th className="py-2 px-2 font-semibold text-right">{karsiA.name}<span className="block font-normal">{kisaTarih(karsiA.taken_on)}</span></th>
                  <th className="py-2 px-2 font-semibold text-right">{karsiB.name}<span className="block font-normal">{kisaTarih(karsiB.taken_on)}</span></th>
                  <th className="py-2 pl-2 font-semibold text-right">Fark</th>
                </tr>
              </thead>
              <tbody>
                {dersler.map((ders) => {
                  const a = dersNet(karsiA, ders.id), b = dersNet(karsiB, ders.id);
                  if (a == null && b == null) return null;
                  const f = a != null && b != null ? b - a : null;
                  return (
                    <tr key={ders.id} className="border-t border-cizgi">
                      <th scope="row" className="py-2 pr-2 text-left font-medium">{ders.ad}</th>
                      <td className="py-2 px-2 text-right tabular-nums">{netYaz(a)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{netYaz(b)}</td>
                      <td className={`py-2 pl-2 text-right tabular-nums font-semibold ${farkRengi(f)}`}>{farkYaz(f)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-cizgi">
                  <th scope="row" className="py-2 pr-2 text-left">Toplam net</th>
                  <td className="py-2 px-2 text-right tabular-nums font-bold">{netYaz(toplamNet(karsiA))}</td>
                  <td className="py-2 px-2 text-right tabular-nums font-bold">{netYaz(toplamNet(karsiB))}</td>
                  <td className={`py-2 pl-2 text-right tabular-nums font-bold ${farkRengi(toplamNet(karsiB) - toplamNet(karsiA))}`}>{farkYaz(toplamNet(karsiB) - toplamNet(karsiA))}</td>
                </tr>
                {(karsiA.score != null || karsiB.score != null) && (
                  <tr>
                    <th scope="row" className="py-1 pr-2 text-left font-medium text-soluk">Puan</th>
                    <td className="py-1 px-2 text-right tabular-nums">{netYaz(karsiA.score)}</td>
                    <td className="py-1 px-2 text-right tabular-nums">{netYaz(karsiB.score)}</td>
                    <td className="py-1 pl-2 text-right tabular-nums">{karsiA.score != null && karsiB.score != null ? farkYaz(Number(karsiB.score) - Number(karsiA.score)) : "—"}</td>
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
          <p className="m-0 text-xs text-soluk">Fark, 2. denemenin 1. denemeye göre değişimidir.</p>
        </section>
      )}

      <section className="kart" aria-labelledby="liste-baslik">
        <h2 id="liste-baslik" className="m-0 text-base font-semibold">{oturum.code} denemeleri</h2>
        {liste.length === 0 ? (
          <p className="m-0 text-sm text-soluk">Henüz {oturum.code} denemesi yok. Aşağıdaki formdan ekleyin.</p>
        ) : (
          <ul className="m-0 p-0 list-none flex flex-col">
            {[...liste].reverse().map((d) => {
              const acik = secili?.id === d.id;
              return (
                <li key={d.id} className="border-t border-cizgi first:border-t-0 py-2.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <div className="grow min-w-40">
                      <b className="text-sm">{d.name}</b>{(o as { user_id?: string | null }).user_id && (d as { created_by?: string }).created_by === (o as { user_id?: string | null }).user_id && <span className="etiket ml-1">öğrenci girdi</span>}
                      <span className="block text-xs text-soluk">{tarihYaz(d.taken_on)}{d.publisher ? ` · ${d.publisher}` : ""}</span>
                    </div>
                    <span className="text-sm tabular-nums"><b>{netYaz(toplamNet(d))}</b> net</span>
                    {d.score != null && <span className="text-sm tabular-nums text-soluk">{netYaz(d.score)} puan</span>}
                    {d.rank != null && <span className="text-sm tabular-nums text-soluk">{sayi(d.rank)}. sıra</span>}
                    <Link href={acik ? adres({}) : adres({ deneme: d.id })} scroll={false} aria-expanded={acik}
                      className="text-xs font-semibold text-lacivert min-h-9 inline-flex items-center">{acik ? "Kapat" : "Ayrıntı"}</Link>
                    <Link href={`${adres({ duzenle: d.id })}#deneme-form-baslik`}
                      className="text-xs font-semibold text-lacivert min-h-9 inline-flex items-center">Düzenle</Link>
                    <DenemeSilDugmesi ogrenciId={id} denemeId={d.id} ad={d.name} />
                  </div>
                  {acik && (
                    <div className="overflow-x-auto mt-2">
                      <table className="w-full text-sm border-collapse min-w-[380px]">
                        <thead>
                          <tr className="text-left text-xs text-soluk">
                            <th className="py-1.5 pr-2 font-semibold">Ders</th>
                            <th className="py-1.5 px-2 font-semibold text-right">Doğru</th>
                            <th className="py-1.5 px-2 font-semibold text-right">Yanlış</th>
                            <th className="py-1.5 px-2 font-semibold text-right">Boş</th>
                            <th className="py-1.5 pl-2 font-semibold text-right">Net</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...d.exam_results]
                            .sort((x, y) => (dersler.findIndex((z) => z.id === x.subject_id) - dersler.findIndex((z) => z.id === y.subject_id)))
                            .map((r) => (
                              <tr key={r.subject_id} className="border-t border-cizgi">
                                <th scope="row" className="py-1.5 pr-2 text-left font-medium">{dersAdi.get(r.subject_id) ?? "Ders"}</th>
                                <td className="py-1.5 px-2 text-right tabular-nums">{r.correct}</td>
                                <td className="py-1.5 px-2 text-right tabular-nums">{r.wrong}</td>
                                <td className="py-1.5 px-2 text-right tabular-nums">{r.blank}</td>
                                <td className="py-1.5 pl-2 text-right tabular-nums font-semibold">{netYaz(Number(r.net))}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {duzenlenen ? (
        <DenemeFormu
          key={duzenlenen.id}
          ogrenciId={id} oturumlar={formOturumlari} varsayilan={oturum.id} bugun={bugun}
          geriAdres={adres({})}
          kayit={{
            id: duzenlenen.id, section_id: duzenlenen.section_id, name: duzenlenen.name,
            publisher: duzenlenen.publisher, taken_on: duzenlenen.taken_on,
            score: duzenlenen.score, rank: duzenlenen.rank,
            sonuclar: duzenlenen.exam_results.map((r) => ({ subject_id: r.subject_id, correct: r.correct, wrong: r.wrong })),
          }}
        />
      ) : (
        <DenemeFormu key="ekle" ogrenciId={id} oturumlar={formOturumlari} varsayilan={oturum.id} bugun={bugun} />
      )}

      <p className="m-0 text-xs text-soluk">
        Net = doğru − yanlış ÷ {oturum.wrong_per_correct} ({o.exam_tracks?.code} kuralı). Puan ve sıralama yayının verdiği değer olarak elle girilir; sistem tahmini puan hesaplamaz.
        Hedef net, Hedefler bölümünde de uzun vadeli hedef olarak görünecek.
      </p>
    </>
  );
}
