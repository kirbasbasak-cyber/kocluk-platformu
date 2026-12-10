import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { bugunTR } from "@/lib/bugun";
import { gunEkle } from "@/lib/hafta";
import { ayEtiketi, ayKaydir, gecerliAy } from "@/lib/gunluk";
import { DURUMLAR, kalanTutar, para, taksitDurumu, type Taksit } from "@/lib/odeme";
import { tarih } from "@/lib/tanimlar";

type Satir = Taksit & {
  packages: { id: string; name: string; starts_on: string; ends_on: string; student_id: string; students: { full_name: string; archived_at: string | null } | null } | null;
};

const gunFarki = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const kurus = (n: number) => Math.round(n * 100);
const topla = (a: number[]) => a.reduce((t, x) => t + kurus(x), 0) / 100;

function Kart({ etiket, deger, alt, vurgu }: { etiket: string; deger: string; alt?: string; vurgu?: boolean }) {
  return (
    <div className="kart gap-1 p-4">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className={`text-xl font-bold tabular-nums ${vurgu ? "text-hata" : ""}`}>{deger}</b>
      {alt && <span className="text-xs text-soluk">{alt}</span>}
    </div>
  );
}

export default async function Finans({ searchParams }: { searchParams: Promise<{ ay?: string }> }) {
  const q = await searchParams;
  const bugun = bugunTR();
  const buAy = bugun.slice(0, 7);
  const ay = gecerliAy(q.ay) ? q.ay : buAy;
  const supabase = await createClient();

  // Bütün taksitler (1000'erli sayfalarla).
  const satirlar: Satir[] = [];
  for (let bas = 0; ; bas += 1000) {
    const { data, error } = await supabase.from("payments")
      .select("*, packages!payments_package_id_fkey(id, name, starts_on, ends_on, student_id, students!packages_student_id_fkey(full_name, archived_at))")
      .order("due_on").range(bas, bas + 999);
    if (error) throw new Error(error.message);
    satirlar.push(...((data ?? []) as unknown as Satir[]));
    if (!data || data.length < 1000) break;
  }
  const t = satirlar.map((s) => ({ ...s, amount: Number(s.amount), paid_amount: s.paid_amount == null ? null : Number(s.paid_amount) }));

  const ayIcinde = (d: string | null, a: string) => !!d && d.slice(0, 7) === a;
  const tahsilat = (a: string) => topla(t.filter((s) => ayIcinde(s.paid_on, a)).map((s) => s.paid_amount ?? 0));
  const ayVadeli = t.filter((s) => ayIcinde(s.due_on, ay));
  const ayBeklenen = topla(ayVadeli.map((s) => s.amount));
  const ayKalan = topla(ayVadeli.map(kalanTutar));
  const geciken = t.filter((s) => taksitDurumu(s, bugun) === "gecikti").sort((a, b) => a.due_on.localeCompare(b.due_on));
  const gecikenOgrenci = new Set(geciken.map((s) => s.packages?.student_id)).size;
  const otuzGun = gunEkle(bugun, 30);
  const yaklasan = t.filter((s) => s.due_on >= bugun && s.due_on <= otuzGun && kalanTutar(s) > 0);

  // Son 6 ayın tahsilatı (seçilen ay dahil).
  const aylar = Array.from({ length: 6 }, (_, i) => ayKaydir(ay, i - 5));
  const seri = aylar.map((a) => ({ ay: a, tutar: tahsilat(a) }));
  const enCok = Math.max(1, ...seri.map((s) => s.tutar));
  const kisaAy = (a: string) => ayEtiketi(a).split(" ")[0].slice(0, 3);

  // Bitmek üzere olan paketler (30 gün içinde biten).
  const paketler = new Map<string, NonNullable<Satir["packages"]>>();
  for (const s of t) if (s.packages) paketler.set(s.packages.id, s.packages);
  const bitecek = [...paketler.values()].filter((p) => p.ends_on >= bugun && p.ends_on <= otuzGun && !p.students?.archived_at)
    .sort((a, b) => a.ends_on.localeCompare(b.ends_on));

  const ogrLink = (s: Satir) => s.packages ? `/ogrenciler/${s.packages.student_id}/odemeler` : "#";
  const ogrAdi = (s: Satir) => s.packages?.students?.full_name ?? "Öğrenci";

  const Liste = ({ kayitlar, bos, gecikme }: { kayitlar: Satir[]; bos: string; gecikme?: boolean }) =>
    kayitlar.length === 0 ? <p className="m-0 text-sm text-soluk">{bos}</p> : (
      <ul className="m-0 p-0 list-none flex flex-col">
        {kayitlar.map((s) => {
          const d = taksitDurumu(s, bugun);
          return (
            <li key={s.id} className="border-t border-cizgi first:border-t-0 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <div className="grow min-w-44">
                <Link href={ogrLink(s)} className="text-sm font-semibold">{ogrAdi(s)}</Link>
                <span className="block text-xs text-soluk">{s.packages?.name} · {s.installment_no}. taksit · vade {tarih(s.due_on)}</span>
              </div>
              {gecikme
                ? <span className="text-xs font-semibold text-hata">{gunFarki(s.due_on, bugun)} gün gecikti</span>
                : <span className={`etiket ${DURUMLAR[d].sinif}`}>{DURUMLAR[d].ad}</span>}
              <b className="text-sm tabular-nums ml-auto text-right">{para(d === "odendi" ? s.amount : kalanTutar(s))}</b>
            </li>
          );
        })}
      </ul>
    );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 mb-1 text-sm text-soluk">{tarih(bugun)}</p>
          <h1 className="m-0 text-[28px] font-bold tracking-tight">Finans</h1>
        </div>
        <nav aria-label="Ay seçimi" className="flex flex-wrap items-center gap-2">
          <Link className="btn" href={`/finans?ay=${ayKaydir(ay, -1)}`}>← Önceki ay</Link>
          {ay !== buAy && <Link className="btn" href="/finans">Bu ay</Link>}
          <Link className="btn" href={`/finans?ay=${ayKaydir(ay, 1)}`}>Sonraki ay →</Link>
        </nav>
      </div>

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        <Kart etiket={`${ayEtiketi(ay)} tahsilatı`} deger={para(tahsilat(ay))} alt="o ay alınan ödemeler" />
        <Kart etiket={`${ayEtiketi(ay)} vadesi gelen`} deger={para(ayBeklenen)} alt={ayVadeli.length ? `${para(ayBeklenen - ayKalan)} ödendi · ${para(ayKalan)} kalan` : "Bu ay taksit yok"} />
        <Kart etiket="Gecikmiş ödemeler" deger={para(topla(geciken.map(kalanTutar)))} vurgu={geciken.length > 0}
          alt={geciken.length ? `${gecikenOgrenci} öğrenci · ${geciken.length} taksit` : "Gecikme yok"} />
        <Kart etiket="Önümüzdeki 30 gün" deger={para(topla(yaklasan.map(kalanTutar)))} alt={`${yaklasan.length} taksit bekleniyor`} />
      </div>

      <section className="kart" aria-labelledby="gelir-baslik">
        <h2 id="gelir-baslik" className="m-0 text-base font-semibold">Aylık tahsilat</h2>
        <div className="flex items-end gap-2 sm:gap-4 h-48 pt-6" role="img"
          aria-label={`Son 6 ayın tahsilatı: ${seri.map((s) => `${ayEtiketi(s.ay)} ${para(s.tutar)}`).join(", ")}`}>
          {seri.map((s) => (
            <div key={s.ay} className="flex-1 h-full flex flex-col justify-end items-center gap-1 min-w-0">
              <span className="text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap">{s.tutar ? para(s.tutar) : "—"}</span>
              <div className={`w-full max-w-16 rounded-t-md ${s.ay === ay ? "bg-lacivert" : "bg-[#7F9BCB]"}`}
                style={{ height: `${Math.max(s.tutar ? 3 : 1, (s.tutar / enCok) * 100)}%` }} />
              <span className={`text-xs ${s.ay === ay ? "font-semibold" : "text-soluk"}`}>{kisaAy(s.ay)}</span>
            </div>
          ))}
        </div>
        <p className="m-0 text-xs text-soluk">Seçilen ay koyu gösterilir. Kısmi ödemeler, taksite son ödemenin girildiği ayda sayılır.</p>
      </section>

      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(340px,1fr))] items-start">
        <section className="kart" aria-labelledby="geciken-baslik">
          <h2 id="geciken-baslik" className="m-0 text-base font-semibold">Gecikmiş ödemeler <span className="text-soluk font-normal">({geciken.length})</span></h2>
          <Liste kayitlar={geciken} bos="Vadesi geçmiş ödeme yok." gecikme />
        </section>
        <section className="kart" aria-labelledby="yaklasan-baslik">
          <h2 id="yaklasan-baslik" className="m-0 text-base font-semibold">Önümüzdeki 30 gün <span className="text-soluk font-normal">({yaklasan.length})</span></h2>
          <Liste kayitlar={yaklasan} bos="Önümüzdeki 30 günde bekleyen ödeme yok." />
        </section>
      </div>

      <section className="kart" aria-labelledby="ay-baslik">
        <h2 id="ay-baslik" className="m-0 text-base font-semibold">{ayEtiketi(ay)} taksitleri <span className="text-soluk font-normal">({ayVadeli.length})</span></h2>
        <Liste kayitlar={ayVadeli} bos="Bu ay vadesi gelen taksit yok." />
      </section>

      {bitecek.length > 0 && (
        <section className="kart" aria-labelledby="bitecek-baslik">
          <h2 id="bitecek-baslik" className="m-0 text-base font-semibold">30 gün içinde biten paketler</h2>
          <ul className="m-0 p-0 list-none flex flex-col">
            {bitecek.map((p) => (
              <li key={p.id} className="border-t border-cizgi first:border-t-0 py-2.5 flex flex-wrap justify-between gap-2">
                <span><Link href={`/ogrenciler/${p.student_id}/odemeler`} className="text-sm font-semibold">{p.students?.full_name}</Link> <span className="text-xs text-soluk">· {p.name}</span></span>
                <span className="text-sm">{tarih(p.ends_on)} <span className="text-xs text-soluk">({gunFarki(bugun, p.ends_on)} gün)</span></span>
              </li>
            ))}
          </ul>
          <p className="m-0 text-xs text-soluk">Paket yenilemesi için öğrenciyle görüşmeyi planlayabilirsiniz.</p>
        </section>
      )}
    </>
  );
}
