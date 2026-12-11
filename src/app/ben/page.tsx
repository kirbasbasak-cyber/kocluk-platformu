import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import GorevSatiri from "@/components/GorevSatiri";
import BagliDegil from "@/components/BagliDegil";
import { ogrenciDersleri } from "@/lib/dersler";
import { benimProfilim, ogrenciGibi } from "@/lib/ogrenciPaneli";
import { bugunTR } from "@/lib/bugun";
import { GUNLER, gecerliTarih, gunEkle, haftaEtiketi, kisaTarih, pazartesi, sure } from "@/lib/hafta";
import { haftaOzeti, type Gorev } from "@/lib/program";

function Ozet({ etiket, deger, alt }: { etiket: string; deger: string; alt?: string }) {
  return (
    <div className="kart gap-1 p-4">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className="text-xl font-bold">{deger}</b>
      {alt && <span className="text-xs text-soluk">{alt}</span>}
    </div>
  );
}

export default async function BuHafta({ searchParams }: { searchParams: Promise<{ hafta?: string }> }) {
  const supabase = await createClient();
  const p = await benimProfilim(supabase);
  if (!p) return <BagliDegil />;

  const { hafta: istenen } = await searchParams;
  const bugun = bugunTR();
  const buHafta = pazartesi(bugun);
  const hafta = gecerliTarih(istenen) ? pazartesi(istenen) : buHafta;

  const [plan, { dersAdi, konuAdi }] = await Promise.all([
    supabase.from("weekly_plans").select("id, plan_tasks!plan_tasks_plan_id_fkey(*)").eq("student_id", p.id).eq("week_start", hafta).maybeSingle(),
    ogrenciDersleri(supabase, ogrenciGibi(p)),
  ]);
  if (plan.error) throw new Error(plan.error.message);
  const gorevler = ((plan.data?.plan_tasks ?? []) as Gorev[]).sort((a, b) => a.day_index - b.day_index || a.sort - b.sort);
  const s = haftaOzeti(gorevler);
  const adres = (h: string) => `/ben${h === buHafta ? "" : `?hafta=${h}`}`;
  const ad = p.full_name.split(" ")[0];

  return (
    <>
      <div>
        <h1 className="m-0 text-2xl font-bold">Merhaba {ad}</h1>
        <p className="m-0 mt-1 text-sm text-soluk">
          {p.target_program ? `Hedefin: ${p.target_program}${p.target_university ? ` · ${p.target_university}` : ""}. ` : ""}
          Görevini yaptıkça durumunu işaretle; koçun ilerlemeni buradan görüyor.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-xl font-bold">{haftaEtiketi(hafta)} haftası</h2>
        <nav aria-label="Hafta seçimi" className="flex flex-wrap gap-2">
          <Link className="btn" href={adres(gunEkle(hafta, -7))}>← Önceki</Link>
          {hafta !== buHafta && <Link className="btn" href={adres(buHafta)}>Bu hafta</Link>}
          <Link className="btn" href={adres(gunEkle(hafta, 7))}>Sonraki →</Link>
        </nav>
      </div>

      {gorevler.length === 0 ? (
        <p className="kart m-0 text-sm">Bu hafta için henüz program yok. Koçun programı hazırlayınca burada göreceksin.</p>
      ) : (
        <>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
            <Ozet etiket="Tamamlanan görev" deger={`${s.tamam} / ${s.toplam}`} alt={s.kismen ? `${s.kismen} kısmen` : undefined} />
            <Ozet etiket="Gerçekleşme" deger={`%${s.oran}`} alt={s.bekleyen ? `${s.bekleyen} görev işaretlenmedi` : undefined} />
            <Ozet etiket="Çalışma süresi" deger={sure(s.gercekDk)} alt={`hedef ${sure(s.planDk)}`} />
            <Ozet etiket="Çözülen soru" deger={s.gercekSoru.toLocaleString("tr-TR")} alt={`hedef ${s.planSoru.toLocaleString("tr-TR")}`} />
          </div>
          <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
            {GUNLER.map((gun, i) => {
              const gunun = gorevler.filter((g) => g.day_index === i);
              const tarih = gunEkle(hafta, i);
              if (!gunun.length && tarih !== bugun) return null;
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
                          ogrenciId={p.id} g={g} silinebilir={false}
                          ders={g.subject_id ? dersAdi.get(g.subject_id) ?? "Ders" : "Genel"}
                          konu={g.topic_id ? konuAdi.get(g.topic_id) ?? null : null}
                        />
                      ))}
                    </ul>
                  ) : <p className="m-0 text-xs text-soluk">Bugün görev yok.</p>}
                </section>
              );
            })}
          </div>
          <p className="m-0 text-xs text-soluk">Tamamlandı veya kısmen seçince gerçek süre ve çözdüğün soru sayısını yazabilirsin; boş bırakırsan hedef sayılır.</p>
        </>
      )}
    </>
  );
}
