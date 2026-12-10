import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ALANLAR, tarih } from "@/lib/tanimlar";
import { bugunTR } from "@/lib/bugun";
import { kalanTutar, para } from "@/lib/odeme";

export default async function AnaEkran() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("id, full_name, grade, field, start_date, exam_tracks(code), consents!consents_student_id_fkey(kind)")
    .is("archived_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  type Satir = { id: string; full_name: string; grade: string | null; field: keyof typeof ALANLAR | null; start_date: string; exam_tracks: { code: string } | null; consents: { kind: string }[] };
  const ogrenciler = (data ?? []) as unknown as Satir[];
  const say = (k: string) => ogrenciler.filter((o) => o.exam_tracks?.code === k).length;
  const onaysiz = ogrenciler.filter((o) => !o.consents.some((c) => c.kind === "aydinlatma"));

  // Vadesi geçmiş ve tamamı ödenmemiş taksitler, öğrenci bazında.
  const { data: gVeri, error: gHata } = await supabase.from("payments")
    .select("amount, paid_amount, due_on, packages!payments_package_id_fkey(student_id, students!packages_student_id_fkey(full_name))")
    .lt("due_on", bugunTR());
  if (gHata) throw new Error(gHata.message);
  type GSatir = { amount: number; paid_amount: number | null; due_on: string; packages: { student_id: string; students: { full_name: string } | null } | null };
  const gecikenler = new Map<string, { ad: string; tutar: number }>();
  for (const g of (gVeri ?? []) as unknown as GSatir[]) {
    const kalan = kalanTutar({ amount: Number(g.amount), paid_amount: g.paid_amount == null ? null : Number(g.paid_amount) });
    if (!kalan || !g.packages) continue;
    const k = gecikenler.get(g.packages.student_id) ?? { ad: g.packages.students?.full_name ?? "Öğrenci", tutar: 0 };
    k.tutar = Math.round((k.tutar + kalan) * 100) / 100;
    gecikenler.set(g.packages.student_id, k);
  }

  const { data: { user } } = await supabase.auth.getUser();
  const { data: koc } = await supabase.from("coaches").select("last_backup_at").eq("id", user!.id).single();
  const yedekGunu = koc?.last_backup_at ? Math.floor((Date.now() - new Date(koc.last_backup_at).getTime()) / 86_400_000) : null;
  const yedekGerekli = ogrenciler.length > 0 && (yedekGunu === null || yedekGunu >= 7);

  return (
    <>
      <div>
        <p className="m-0 mb-1 text-sm text-soluk">{tarih(bugunTR())}</p>
        <h1 className="m-0 text-[28px] font-bold tracking-tight">Ana ekran</h1>
      </div>

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
        {[["Aktif öğrenci", ogrenciler.length], ["YKS", say("YKS")], ["KPSS", say("KPSS")], ["AGS", say("AGS")], ["LGS", say("LGS")]].map(([e, n]) => (
          <div key={e} className="kart gap-1 p-4"><span className="text-[13px] text-soluk">{e}</span><b className="text-[28px]">{n}</b></div>
        ))}
      </div>

      {yedekGerekli && (
        <section className="kart border-[#F0C27B] bg-[#FFF8EC]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-base font-semibold text-dikkat">
              {yedekGunu === null ? "Henüz yedek almadınız" : `Son yedek ${yedekGunu} gün önce alındı`}
            </h2>
            <Link href="/ayarlar" className="btn">Yedek al</Link>
          </div>
          <p className="m-0 text-sm">Ücretsiz planda otomatik yedek yok. Haftada bir yedek indirmenizi öneririm.</p>
        </section>
      )}

      {onaysiz.length > 0 && (
        <section className="kart border-[#F0C27B] bg-[#FFF8EC]">
          <h2 className="m-0 text-base font-semibold text-dikkat">{onaysiz.length} öğrencinin KVKK onayı eksik</h2>
          <div className="flex flex-wrap gap-2">
            {onaysiz.map((o) => <Link key={o.id} href={`/ogrenciler/${o.id}/duzenle`} className="text-sm font-semibold">{o.full_name}</Link>)}
          </div>
        </section>
      )}

      {gecikenler.size > 0 && (
        <section className="kart border-[#E8B4B4] bg-[#FDF3F3]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-base font-semibold text-hata">{gecikenler.size} öğrencinin ödemesi gecikti</h2>
            <Link href="/finans" className="text-sm font-semibold">Finans →</Link>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {[...gecikenler.entries()].map(([sid, g]) => (
              <Link key={sid} href={`/ogrenciler/${sid}/odemeler`} className="text-sm font-semibold">{g.ad} <span className="font-normal text-hata">{para(g.tutar)}</span></Link>
            ))}
          </div>
        </section>
      )}

      <section className="kart">
        <div className="flex justify-between items-center gap-3 flex-wrap">
          <h2 className="m-0 text-base font-semibold">Öğrencilerim</h2>
          <Link className="btn" href="/ogrenciler/yeni">+ Öğrenci</Link>
        </div>
        {ogrenciler.length === 0 ? (
          <p className="m-0 text-sm text-soluk">Henüz öğrenci yok. <Link href="/ogrenciler/yeni">İlk öğrencinizi ekleyin.</Link></p>
        ) : (
          <div className="grid gap-2.5 grid-cols-[repeat(auto-fill,minmax(230px,1fr))]">
            {ogrenciler.map((o) => (
              <Link key={o.id} href={`/ogrenciler/${o.id}`} className="flex flex-col gap-1.5 p-3.5 border border-cizgi rounded-lg no-underline text-metin hover:border-cizgi-koyu">
                <span className="flex justify-between gap-2"><b className="text-[15px]">{o.full_name}</b><span className="etiket bg-[#EAF0FA] text-lacivert">{o.exam_tracks?.code}</span></span>
                <span className="text-[13px] text-soluk">{[o.grade, o.field ? ALANLAR[o.field] : null].filter(Boolean).join(" · ")}</span>
                <span className="text-[13px] text-soluk">Başlangıç: {tarih(o.start_date)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <p className="m-0 text-xs text-soluk">Görüşmeler, görevler, yaklaşan denemeler ve akıllı uyarılar sonraki aşamada bu ekrana eklenecek.</p>
    </>
  );
}
