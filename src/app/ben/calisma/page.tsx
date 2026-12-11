import { createClient } from "@/lib/supabase/server";
import CalismaFormu from "@/components/CalismaFormu";
import KayitSilDugmesi from "@/components/KayitSilDugmesi";
import BagliDegil from "@/components/BagliDegil";
import { ogrenciDersleri } from "@/lib/dersler";
import { benimProfilim, ogrenciGibi } from "@/lib/ogrenciPaneli";
import { bugunTR } from "@/lib/bugun";
import { gunEkle, kisaTarih, pazartesi, sure } from "@/lib/hafta";
import { TURLER, dogruOrani, type CalismaKaydi } from "@/lib/gunluk";

export default async function Calismalarim() {
  const supabase = await createClient();
  const p = await benimProfilim(supabase);
  if (!p) return <BagliDegil />;
  const { data: { user } } = await supabase.auth.getUser();
  const bugun = bugunTR();
  const bas = gunEkle(bugun, -27);

  const [kayitSorgu, { dersAdi, konuAdi, secenekler }] = await Promise.all([
    supabase.from("study_logs").select("id, studied_on, subject_id, topic_id, minutes, question_count, correct, wrong, blank, kind, created_by")
      .eq("student_id", p.id).gte("studied_on", bas).order("studied_on", { ascending: false }).order("created_at", { ascending: false }),
    ogrenciDersleri(supabase, ogrenciGibi(p)),
  ]);
  if (kayitSorgu.error) throw new Error(kayitSorgu.error.message);
  const kayitlar = (kayitSorgu.data ?? []) as (CalismaKaydi & { created_by: string | null })[];

  const buHafta = pazartesi(bugun);
  const hafta = kayitlar.filter((k) => k.studied_on >= buHafta);
  const haftaDk = hafta.reduce((t, k) => t + k.minutes, 0);
  const haftaSoru = hafta.reduce((t, k) => t + k.question_count, 0);
  const gunler = [...new Set(kayitlar.map((k) => k.studied_on))];

  return (
    <>
      <div>
        <h1 className="m-0 text-2xl font-bold">Çalışmalarım</h1>
        <p className="m-0 mt-1 text-sm text-soluk">Bugün ne çalıştıysan kaydet. Bu hafta: <b className="text-metin">{sure(haftaDk)}</b> · <b className="text-metin">{haftaSoru.toLocaleString("tr-TR")} soru</b></p>
      </div>
      <CalismaFormu ogrenciId={p.id} tarih={bugun} enGec={bugun} dersler={secenekler} />

      <section className="kart" aria-labelledby="gecmis-baslik">
        <h2 id="gecmis-baslik" className="m-0 text-base font-semibold">Son 4 hafta</h2>
        {gunler.length === 0 ? <p className="m-0 text-sm text-soluk">Henüz kayıt yok.</p> : gunler.map((g) => {
          const gunun = kayitlar.filter((k) => k.studied_on === g);
          return (
            <div key={g} className="flex flex-col gap-1">
              <h3 className="m-0 text-sm font-semibold flex justify-between border-b border-cizgi pb-1">
                <span>{kisaTarih(g)}{g === bugun ? " · bugün" : ""}</span>
                <span className="font-normal text-soluk">{sure(gunun.reduce((t, k) => t + k.minutes, 0))}</span>
              </h3>
              <ul className="m-0 p-0 list-none">
                {gunun.map((k) => {
                  const oran = dogruOrani(k.correct, k.wrong);
                  return (
                    <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5 text-sm">
                      <span className="min-w-0 grow">
                        <b>{k.subject_id ? dersAdi.get(k.subject_id) ?? "Ders" : "Genel"}</b>
                        <span className="block text-xs text-soluk">{[k.topic_id ? konuAdi.get(k.topic_id) : null, TURLER[k.kind], k.created_by === user?.id ? null : "koçun girdi"].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="text-xs tabular-nums">{sure(k.minutes)}{k.question_count ? ` · ${k.question_count} soru` : ""}{oran != null ? ` · %${oran} doğru` : ""}</span>
                      {k.created_by === user?.id && <KayitSilDugmesi ogrenciId={p.id} kayitId={k.id} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>
    </>
  );
}
