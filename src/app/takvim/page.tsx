import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { bugunTR } from "@/lib/bugun";
import { gecerliTarih, gunEkle } from "@/lib/hafta";
import { ayEtiketi, ayGunleri, ayKaydir, gecerliAy } from "@/lib/gunluk";
import { ETKINLIK_TURLERI } from "@/lib/takvim";
import { takvimYukle } from "@/lib/takvimVeri";
import HatirlatmaFormu from "@/components/HatirlatmaFormu";
import EtkinlikSatiri, { gunYaz } from "@/components/EtkinlikSatiri";

export const dynamic = "force-dynamic";

const KISA_GUNLER = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const AJANDA_GUN = 14;

export default async function Takvim({ searchParams }: { searchParams: Promise<{ ay?: string; gun?: string }> }) {
  const q = await searchParams;
  const bugun = bugunTR();
  const ay = gecerliAy(q.ay) ? q.ay : gecerliTarih(q.gun) ? q.gun.slice(0, 7) : bugun.slice(0, 7);
  const seciliGun = gecerliTarih(q.gun) && q.gun.startsWith(ay) ? q.gun : ay === bugun.slice(0, 7) ? bugun : `${ay}-01`;
  const { gunler, bosluk } = ayGunleri(ay);
  const ajandaSon = gunEkle(bugun, AJANDA_GUN - 1);
  const bas = gunler[0] < bugun ? gunler[0] : bugun;
  const son = gunler[gunler.length - 1] > ajandaSon ? gunler[gunler.length - 1] : ajandaSon;

  const supabase = await createClient();
  const { etkinlikler, ogrenciler } = await takvimYukle(supabase, bas, son);
  const gunun = (g: string) => etkinlikler.filter((e) => e.tarih === g);
  const ajanda = etkinlikler.filter((e) => e.tarih >= bugun && e.tarih <= ajandaSon && !e.hatirlatma?.tamam && e.tur !== "yapildi");
  const gecikmis = etkinlikler.filter((e) => e.hatirlatma && !e.hatirlatma.tamam && e.tarih < bugun);
  const adres = (p: Record<string, string>) => `/takvim?${new URLSearchParams(p)}`;
  const buAy = bugun.slice(0, 7);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-[28px] font-bold tracking-tight">Takvim</h1>
          <p className="m-0 mt-1 text-sm text-soluk">Görüşmeler, denemeler, hatırlatmalar, ödeme vadeleri ve hedef tarihleri.</p>
        </div>
        <nav aria-label="Ay seçimi" className="flex flex-wrap gap-2">
          <Link className="btn" href={adres({ ay: ayKaydir(ay, -1) })}>← Önceki ay</Link>
          {ay !== buAy && <Link className="btn" href="/takvim">Bugün</Link>}
          <Link className="btn" href={adres({ ay: ayKaydir(ay, 1) })}>Sonraki ay →</Link>
        </nav>
      </div>

      {gecikmis.length > 0 && (
        <section className="kart border-[#F0C27B] bg-[#FFF8EC]" aria-labelledby="gecikmis-baslik">
          <h2 id="gecikmis-baslik" className="m-0 text-base font-semibold text-dikkat">Tarihi geçmiş, tamamlanmamış hatırlatmalar</h2>
          <ul className="m-0 p-0 list-none">{gecikmis.map((e) => <EtkinlikSatiri key={e.anahtar} e={e} gunGoster />)}</ul>
        </section>
      )}

      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(320px,1fr))] items-start">
        <section className="kart" aria-labelledby="ay-baslik">
          <h2 id="ay-baslik" className="m-0 text-lg font-bold">{ayEtiketi(ay)}</h2>
          <div className="grid grid-cols-7 gap-1" role="group" aria-label={`${ayEtiketi(ay)} takvimi`}>
            {KISA_GUNLER.map((g) => <div key={g} className="text-[11px] font-semibold text-soluk py-1 text-center" aria-hidden>{g}</div>)}
            {Array.from({ length: bosluk }, (_, i) => <div key={`b${i}`} />)}
            {gunler.map((g) => {
              const liste = gunun(g);
              const turler = [...new Set(liste.map((e) => e.tur))];
              const secili = g === seciliGun;
              const aciklama = `${gunYaz(g)}: ${liste.length ? `${liste.length} etkinlik` : "etkinlik yok"}`;
              return (
                <Link key={g} href={adres({ ay, gun: g })} title={aciklama} aria-label={aciklama} aria-current={secili ? "date" : undefined}
                  className={`flex flex-col gap-1 min-h-14 sm:min-h-20 p-1 rounded-md no-underline text-metin bg-[#F6F8FB] hover:bg-[#EEF2F7]
                    ${secili ? "outline-2 outline-lacivert outline-offset-1" : ""} ${g === bugun ? "ring-1 ring-inset ring-lacivert" : ""} ${g < bugun ? "opacity-70" : ""}`}>
                  <span className={`text-xs font-semibold ${g === bugun ? "text-lacivert" : ""}`}>{Number(g.slice(8))}</span>
                  <span className="hidden sm:flex flex-col gap-0.5">
                    {liste.slice(0, 2).map((e) => (
                      <span key={e.anahtar} className={`truncate rounded px-1 text-[10px] leading-4 ${ETKINLIK_TURLERI[e.tur].etiket} ${e.hatirlatma?.tamam ? "line-through" : ""}`}>
                        {e.ogrenci ?? e.baslik}
                      </span>
                    ))}
                    {liste.length > 2 && <span className="text-[10px] text-soluk">+{liste.length - 2}</span>}
                  </span>
                  <span className="flex sm:hidden flex-wrap gap-0.5" aria-hidden>
                    {turler.slice(0, 4).map((t) => <span key={t} className={`w-1.5 h-1.5 rounded-full ${ETKINLIK_TURLERI[t].nokta}`} />)}
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-soluk" aria-label="Takvim renkleri">
            {Object.values(ETKINLIK_TURLERI).map((t) => (
              <span key={t.ad} className="inline-flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${t.nokta}`} />{t.ad}</span>
            ))}
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <section className="kart" aria-labelledby="gun-baslik">
            <h2 id="gun-baslik" className="m-0 text-base font-semibold">{gunYaz(seciliGun)}{seciliGun === bugun ? " · bugün" : ""}</h2>
            {gunun(seciliGun).length
              ? <ul className="m-0 p-0 list-none">{gunun(seciliGun).map((e) => <EtkinlikSatiri key={e.anahtar} e={e} />)}</ul>
              : <p className="m-0 text-sm text-soluk">Bu gün için kayıt yok.</p>}
          </section>

          <section className="kart" aria-labelledby="ajanda-baslik">
            <h2 id="ajanda-baslik" className="m-0 text-base font-semibold">Önümüzdeki {AJANDA_GUN} gün</h2>
            {ajanda.length
              ? <ul className="m-0 p-0 list-none">{ajanda.map((e) => <EtkinlikSatiri key={e.anahtar} e={e} gunGoster />)}</ul>
              : <p className="m-0 text-sm text-soluk">Önümüzdeki {AJANDA_GUN} günde planlı bir şey yok.</p>}
          </section>
        </div>
      </div>

      <HatirlatmaFormu ogrenciler={ogrenciler} tarih={seciliGun < bugun ? bugun : seciliGun} />

      <p className="m-0 text-xs text-soluk">
        Planlı görüşmeler, her öğrencinin son görüşme kaydındaki “sonraki görüşme” tarihinden gelir. Denemeler, ödeme vadeleri,
        paket bitişleri ve hedef tarihleri ilgili sekmelerden kendiliğinden eklenir; yalnızca aktif öğrenciler gösterilir.
      </p>
    </>
  );
}
