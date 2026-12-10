import Link from "next/link";
import { arsivDurumu } from "@/app/ogrenciler/actions";
import { netYaz } from "@/lib/deneme";
import { ALANLAR, basHarfler, sayi, tarih, type Ogrenci } from "@/lib/tanimlar";

// Profil sekmeleri. "yol" olmayanlar sonraki teslimlerde açılacak ve tıklanamaz.
const SEKMELER: { ad: string; yol?: string }[] = [
  { ad: "Genel Bakış", yol: "" },
  { ad: "Haftalık Program", yol: "/program" },
  { ad: "Günlük Çalışma", yol: "/gunluk" },
  { ad: "Deneme Analizleri", yol: "/denemeler" },
  { ad: "Konu Takibi", yol: "/konular" },
  { ad: "Görüşme Notları", yol: "/gorusmeler" },
  { ad: "Hedefler", yol: "/hedefler" },
  { ad: "Ödeme Geçmişi", yol: "/odemeler" },
];

export function Bilgi({ etiket, deger }: { etiket: string; deger: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className="text-sm font-semibold">{deger}</b>
    </div>
  );
}

/** sonNetler: Genel Bakış'ta her oturumun son deneme neti (ör. TYT 64,5). */
export default function ProfilBaslik({ o, aktif, sonNetler }: { o: Ogrenci; aktif: string; sonNetler?: { kod: string; net: number }[] }) {
  const arsivde = !!o.archived_at;
  const arsivIslemi = arsivDurumu.bind(null, o.id, !arsivde);
  const etiketler = (
    <>
      <span className="etiket bg-[#EAF0FA] text-lacivert">{[o.exam_tracks?.code, o.grade, o.field ? ALANLAR[o.field] : null].filter(Boolean).join(" · ")}</span>
      <span className={`etiket ${arsivde ? "bg-[#EEF1F5] text-[#3E4C63]" : "bg-[#E7F4EC] text-iyi"}`}>{arsivde ? "Arşivde" : "Aktif"}</span>
    </>
  );
  // Genel Bakış dışındaki sekmelerde başlık küçük: ad ve etiketler.
  const kucuk = aktif !== "Genel Bakış";
  return (
    <>
      <Link href="/ogrenciler" className="self-start text-sm font-semibold text-lacivert no-underline min-h-7 inline-flex items-center">← Öğrenciler</Link>

      {kucuk ? (
        <section className="kart flex-row flex-wrap gap-3 items-center py-3">
          <div className="w-10 h-10 rounded-full bg-lacivert text-white flex items-center justify-center text-sm font-bold shrink-0">{basHarfler(o.full_name)}</div>
          <Link href={`/ogrenciler/${o.id}`} className="m-0 text-lg font-bold tracking-tight text-metin no-underline">{o.full_name}</Link>
          {etiketler}
          {o.target_program && <span className="text-xs text-soluk">Hedef: {o.target_program}</span>}
        </section>
      ) : (
      <section className="kart flex-row flex-wrap gap-5 items-start">
        <div className="w-[72px] h-[72px] rounded-full bg-lacivert text-white flex items-center justify-center text-2xl font-bold shrink-0">{basHarfler(o.full_name)}</div>
        <div className="grow basis-64 min-w-0 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-[26px] font-bold tracking-tight">{o.full_name}</h1>
            {etiketler}
          </div>
          <div className="grid gap-x-5 gap-y-2.5 grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
            <Bilgi etiket="Hedef" deger={o.target_program ?? "—"} />
            <Bilgi etiket="Hedef sıralama" deger={sayi(o.target_rank)} />
            {sonNetler?.length
              ? sonNetler.map((n) => <Bilgi key={n.kod} etiket={`Son ${n.kod} neti`} deger={netYaz(n.net)} />)
              : <Bilgi etiket="Son deneme neti" deger="Henüz deneme yok" />}
            <Bilgi etiket="Koçluk başlangıcı" deger={tarih(o.start_date)} />
            <Bilgi etiket="Görüşme sıklığı" deger={o.meeting_frequency ?? "—"} />
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link className="btn" href={`/ogrenciler/${o.id}/duzenle`}>Düzenle</Link>
          <form action={arsivIslemi}><button className="btn">{arsivde ? "Arşivden çıkar" : "Arşivle"}</button></form>
        </div>
      </section>
      )}

      <nav aria-label="Profil sekmeleri" className="flex gap-1 overflow-x-auto border-b border-[#DCE2EB]">
        {SEKMELER.map((s) => s.yol === undefined ? (
          <span key={s.ad} title="Sonraki teslimde" className="shrink-0 inline-flex items-center gap-1.5 min-h-11 px-3.5 text-sm text-[#93A0B3] whitespace-nowrap">{s.ad}<span className="text-[10px]">yakında</span></span>
        ) : s.ad === aktif ? (
          <span key={s.ad} aria-current="page" className="shrink-0 inline-flex items-center min-h-11 px-3.5 text-sm font-bold text-lacivert border-b-[3px] border-lacivert whitespace-nowrap">{s.ad}</span>
        ) : (
          <Link key={s.ad} href={`/ogrenciler/${o.id}${s.yol}`} className="shrink-0 inline-flex items-center min-h-11 px-3.5 text-sm font-semibold text-[#3E4C63] no-underline whitespace-nowrap border-b-[3px] border-transparent hover:text-lacivert">{s.ad}</Link>
        ))}
      </nav>
    </>
  );
}
