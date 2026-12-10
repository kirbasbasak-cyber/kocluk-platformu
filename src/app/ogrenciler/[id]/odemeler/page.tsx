import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik from "@/components/ProfilBaslik";
import PaketFormu from "@/components/PaketFormu";
import TaksitSatiri from "@/components/TaksitSatiri";
import SilDugmesi from "@/components/SilDugmesi";
import { paketSil } from "./actions";
import { bugunTR } from "@/lib/bugun";
import { para, paketOzeti, type Paket } from "@/lib/odeme";
import { tarih, type Ogrenci } from "@/lib/tanimlar";

function Ozet({ etiket, deger, alt, vurgu }: { etiket: string; deger: string; alt?: string; vurgu?: boolean }) {
  return (
    <div className="kart gap-1 p-4">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className={`text-xl font-bold tabular-nums ${vurgu ? "text-hata" : ""}`}>{deger}</b>
      {alt && <span className="text-xs text-soluk">{alt}</span>}
    </div>
  );
}

export default async function OdemeGecmisi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bugun = bugunTR();
  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;

  const { data: pVeri, error: pHata } = await supabase.from("packages")
    .select("*, payments!payments_package_id_fkey(*)")
    .eq("student_id", id).order("starts_on", { ascending: false }).order("created_at", { ascending: false });
  if (pHata) throw new Error(pHata.message);
  const paketler = ((pVeri ?? []) as Paket[]).map((p) => ({
    ...p, payments: [...p.payments].sort((a, b) => a.installment_no - b.installment_no),
  }));
  const ozetler = paketler.map((p) => paketOzeti(p, bugun));
  const top = ozetler.reduce((t, x) => ({ toplam: t.toplam + x.toplam, odenen: t.odenen + x.odenen, kalan: t.kalan + x.kalan, geciken: t.geciken + x.geciken }),
    { toplam: 0, odenen: 0, kalan: 0, geciken: 0 });
  const sonraki = ozetler.map((x) => x.sonraki).filter((t) => t != null).sort((a, b) => a!.due_on.localeCompare(b!.due_on))[0] ?? null;

  return (
    <>
      <ProfilBaslik o={o} aktif="Ödeme Geçmişi" />

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <Ozet etiket="Toplam ücret" deger={para(top.toplam)} alt={`${paketler.length} paket`} />
        <Ozet etiket="Ödenen" deger={para(top.odenen)} />
        <Ozet etiket="Kalan" deger={para(top.kalan)} />
        <Ozet etiket="Geciken" deger={para(top.geciken)} vurgu={top.geciken > 0} alt={top.geciken > 0 ? "vadesi geçmiş" : undefined} />
        <Ozet etiket="Sonraki taksit" deger={sonraki ? para(Number(sonraki.amount) - Number(sonraki.paid_amount ?? 0)) : "—"} alt={sonraki ? tarih(sonraki.due_on) : "Bekleyen taksit yok"} />
      </div>

      {paketler.length === 0 && <p className="kart m-0 text-sm text-soluk">Henüz paket yok. Aşağıdaki formdan öğrencinin koçluk paketini ve taksitlerini ekleyin.</p>}

      {paketler.map((p, i) => {
        const z = ozetler[i];
        const aktif = p.starts_on <= bugun && p.ends_on >= bugun;
        const yuzde = z.toplam > 0 ? Math.round((z.odenen / z.toplam) * 100) : 100;
        return (
          <section key={p.id} className="kart" aria-label={`${p.name} paketi`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="m-0 text-base font-semibold">{p.name}</h2>
                <p className="m-0 mt-0.5 text-xs text-soluk">{tarih(p.starts_on)} – {tarih(p.ends_on)} · {p.payments.length} taksit</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`etiket ${aktif ? "bg-[#E7F4EC] text-iyi" : p.starts_on > bugun ? "bg-[#EAF0FA] text-lacivert" : "bg-[#EEF1F5] text-[#3E4C63]"}`}>
                  {aktif ? "Devam ediyor" : p.starts_on > bugun ? "Başlamadı" : "Bitti"}
                </span>
                <SilDugmesi islem={paketSil.bind(null, id, p.id)} soru={`"${p.name}" paketi ve bütün taksit kayıtları silinsin mi?`} etiket={`${p.name} paketini sil`} />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span><b className="tabular-nums">{para(z.odenen)}</b> <span className="text-soluk">/ {para(z.toplam)} ödendi</span></span>
                <span className="text-soluk">Kalan <b className="text-metin tabular-nums">{para(z.kalan)}</b>{z.geciken > 0 && <> · <b className="text-hata">{para(z.geciken)} gecikmiş</b></>}</span>
              </div>
              <div className="h-2 rounded-full bg-[#E3EAF5] overflow-hidden" role="progressbar" aria-valuenow={yuzde} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.name} ödeme durumu`}>
                <div className="h-full rounded-full bg-lacivert" style={{ width: `${yuzde}%` }} />
              </div>
            </div>
            <ol className="m-0 p-0 list-none flex flex-col">
              {p.payments.map((t) => <TaksitSatiri key={`${t.id}-${t.paid_amount}-${t.amount}-${t.due_on}`} ogrenciId={id} t={t} bugun={bugun} />)}
            </ol>
          </section>
        );
      })}

      <PaketFormu ogrenciId={id} bugun={bugun} />

      <p className="m-0 text-xs text-soluk">
        Kısmi ödemeler aynı taksite eklenir; taksitte son ödeme tarihi görünür. Bütün öğrencilerin gelir ve beklenen ödemeleri için menüdeki Finans ekranına bakın.
      </p>
    </>
  );
}
