import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { arsivDurumu } from "../actions";
import { ALANLAR, basHarfler, sayi, tarih, type Ogrenci } from "@/lib/tanimlar";

// Sekmeler; "hazir: false" olanlar sonraki teslimlerde açılacak ve tıklanamaz.
const SEKMELER = [
  { ad: "Genel Bakış", hazir: true },
  { ad: "Haftalık Program", hazir: false },
  { ad: "Günlük Çalışma", hazir: false },
  { ad: "Deneme Analizleri", hazir: false },
  { ad: "Konu Takibi", hazir: false },
  { ad: "Görüşme Notları", hazir: false },
  { ad: "Hedefler", hazir: false },
  { ad: "Ödeme Geçmişi", hazir: false },
];

function Bilgi({ etiket, deger }: { etiket: string; deger: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className="text-sm font-semibold">{deger}</b>
    </div>
  );
}

export default async function OgrenciProfili({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data, error }, { data: veliler }, { data: onaylar }] = await Promise.all([
    supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle(),
    supabase.from("guardians").select("full_name, relation, phone, email").eq("student_id", id),
    supabase.from("consents").select("kind, given_at, given_by").eq("student_id", id),
  ]);
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;
  const arsivde = !!o.archived_at;
  const arsivIslemi = arsivDurumu.bind(null, o.id, !arsivde);
  const onay = (k: string) => onaylar?.find((x) => x.kind === k);

  return (
    <>
      <Link href="/ogrenciler" className="self-start text-sm font-semibold text-lacivert no-underline min-h-7 inline-flex items-center">← Öğrenciler</Link>

      <section className="kart flex-row flex-wrap gap-5 items-start">
        <div className="w-[72px] h-[72px] rounded-full bg-lacivert text-white flex items-center justify-center text-2xl font-bold shrink-0">{basHarfler(o.full_name)}</div>
        <div className="grow basis-64 min-w-0 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-[26px] font-bold tracking-tight">{o.full_name}</h1>
            <span className="etiket bg-[#EAF0FA] text-lacivert">{[o.exam_tracks?.code, o.grade, o.field ? ALANLAR[o.field] : null].filter(Boolean).join(" · ")}</span>
            <span className={`etiket ${arsivde ? "bg-[#EEF1F5] text-[#3E4C63]" : "bg-[#E7F4EC] text-iyi"}`}>{arsivde ? "Arşivde" : "Aktif"}</span>
          </div>
          <div className="grid gap-x-5 gap-y-2.5 grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
            <Bilgi etiket="Hedef" deger={o.target_program ?? "—"} />
            <Bilgi etiket="Hedef sıralama" deger={sayi(o.target_rank)} />
            <Bilgi etiket="Mevcut TYT neti" deger="Deneme girilince" />
            <Bilgi etiket="Mevcut AYT neti" deger="Deneme girilince" />
            <Bilgi etiket="Koçluk başlangıcı" deger={tarih(o.start_date)} />
            <Bilgi etiket="Görüşme sıklığı" deger={o.meeting_frequency ?? "—"} />
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link className="btn" href={`/ogrenciler/${o.id}/duzenle`}>Düzenle</Link>
          <form action={arsivIslemi}><button className="btn">{arsivde ? "Arşivden çıkar" : "Arşivle"}</button></form>
        </div>
      </section>

      <nav aria-label="Profil sekmeleri" className="flex gap-1 overflow-x-auto border-b border-[#DCE2EB]">
        {SEKMELER.map((s) => s.hazir ? (
          <span key={s.ad} aria-current="page" className="shrink-0 inline-flex items-center min-h-11 px-3.5 text-sm font-bold text-lacivert border-b-[3px] border-lacivert whitespace-nowrap">{s.ad}</span>
        ) : (
          <span key={s.ad} title="Sonraki teslimde" className="shrink-0 inline-flex items-center gap-1.5 min-h-11 px-3.5 text-sm text-[#93A0B3] whitespace-nowrap">{s.ad}<span className="text-[10px]">yakında</span></span>
        ))}
      </nav>

      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
        <section className="kart">
          <h2 className="m-0 text-base font-semibold">İletişim</h2>
          <Bilgi etiket="Telefon" deger={o.phone ?? "—"} />
          <Bilgi etiket="E-posta" deger={o.email ?? "—"} />
          <Bilgi etiket="Hedef üniversite" deger={o.target_university ?? "—"} />
          <Bilgi etiket="Hedef puan" deger={sayi(o.target_score)} />
        </section>
        <section className="kart">
          <h2 className="m-0 text-base font-semibold">Veli</h2>
          {veliler?.length ? veliler.map((v) => (
            <div key={v.full_name} className="flex flex-col gap-2">
              <Bilgi etiket={v.relation ?? "Veli"} deger={v.full_name} />
              <Bilgi etiket="Telefon" deger={v.phone ?? "—"} />
              <Bilgi etiket="E-posta" deger={v.email ?? "—"} />
            </div>
          )) : <p className="m-0 text-sm text-soluk">Veli bilgisi girilmemiş.</p>}
        </section>
        <section className="kart">
          <h2 className="m-0 text-base font-semibold">KVKK onayları</h2>
          {[["aydinlatma", "Aydınlatma metni"], ["veli_acik_riza", "Veli açık rızası"]].map(([k, ad]) => {
            const x = onay(k);
            return <Bilgi key={k} etiket={ad} deger={x ? <span className="text-iyi">{tarih(x.given_at)} · {x.given_by}</span> : <span className="text-dikkat">Eksik</span>} />;
          })}
        </section>
      </div>

      {o.notes && (
        <section className="kart">
          <h2 className="m-0 text-base font-semibold">Özel takip notları</h2>
          <p className="m-0 text-sm whitespace-pre-wrap leading-relaxed">{o.notes}</p>
        </section>
      )}
      <p className="m-0 text-xs text-soluk">Gelişim merkezi ve net grafikleri, Deneme Analizleri modülüyle birlikte bu sekmeye gelecek.</p>
    </>
  );
}
