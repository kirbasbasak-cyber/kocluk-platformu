import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik from "@/components/ProfilBaslik";
import KonuSatiri, { type KonuSatirVerisi } from "@/components/KonuSatiri";
import { bugunTR } from "@/lib/bugun";
import { ogrenciDersleri } from "@/lib/dersler";
import { ILK_TEKRAR_GUN, EN_UZUN_ARALIK_GUN, KONU_DURUMLARI, type KonuDurumu, type KonuKaydi } from "@/lib/konu";
import type { Ogrenci } from "@/lib/tanimlar";

const SAYFA = 1000;

export default async function KonuTakibi({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ders?: string; liste?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const bugun = bugunTR();

  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;

  const [{ secenekler }, kayitSorgu] = await Promise.all([
    ogrenciDersleri(supabase, o),
    supabase.from("student_topics").select("topic_id, status, first_studied_on, test_score, last_review_on, next_review_on").eq("student_id", id),
  ]);
  if (kayitSorgu.error) throw new Error(kayitSorgu.error.message);
  const kayit = new Map((kayitSorgu.data as KonuKaydi[]).map((k) => [k.topic_id, k]));

  // Günlük çalışma kayıtlarından konu bazında soru ve ilk çalışma tarihi (sayfa sayfa okunur).
  const gunluk = new Map<string, { soru: number; ilk: string }>();
  for (let bas = 0; ; bas += SAYFA) {
    const r = await supabase.from("study_logs").select("topic_id, question_count, studied_on")
      .eq("student_id", id).not("topic_id", "is", null).order("studied_on").range(bas, bas + SAYFA - 1);
    if (r.error) throw new Error(r.error.message);
    for (const x of r.data) {
      const g = gunluk.get(x.topic_id!) ?? { soru: 0, ilk: x.studied_on };
      g.soru += x.question_count;
      if (x.studied_on < g.ilk) g.ilk = x.studied_on;
      gunluk.set(x.topic_id!, g);
    }
    if (r.data.length < SAYFA) break;
  }

  const durumu = (topicId: string): KonuDurumu => kayit.get(topicId)?.status ?? "baslanmadi";
  const satir = (topicId: string, ad: string, ders?: string): KonuSatirVerisi => ({
    topicId, ad, ders, kayit: kayit.get(topicId) ?? null, soru: gunluk.get(topicId)?.soru ?? 0, ilkKayit: gunluk.get(topicId)?.ilk ?? null,
  });

  const tumKonular = secenekler.flatMap((d) => d.konular.map((k) => ({ ...k, ders: d.ad })));
  const sayac = Object.fromEntries(Object.keys(KONU_DURUMLARI).map((k) => [k, 0])) as Record<KonuDurumu, number>;
  for (const k of tumKonular) sayac[durumu(k.id)]++;
  const toplam = tumKonular.length;
  const tamamOrani = toplam ? Math.round((sayac.tamamlandi / toplam) * 100) : 0;

  const tekrarZamani = tumKonular
    .filter((k) => { const n = kayit.get(k.id)?.next_review_on; return !!n && n <= bugun; })
    .sort((a, b) => kayit.get(a.id)!.next_review_on!.localeCompare(kayit.get(b.id)!.next_review_on!));
  const tamamlanmamis = tumKonular.filter((k) => durumu(k.id) !== "tamamlandi" && durumu(k.id) !== "baslanmadi");

  const liste = q.liste === "tekrar" || q.liste === "eksik" ? q.liste : null;
  const seciliDers = liste ? null : secenekler.find((d) => d.id === q.ders) ?? secenekler[0] ?? null;
  const salt = !!o.archived_at;
  const adres = (p: Record<string, string>) => `/ogrenciler/${id}/konular?${new URLSearchParams(p)}`;

  let gosterilen: KonuSatirVerisi[] = [];
  let baslik = "";
  if (liste === "tekrar") { gosterilen = tekrarZamani.map((k) => satir(k.id, k.ad, k.ders)); baslik = "Tekrar zamanı gelen konular"; }
  else if (liste === "eksik") { gosterilen = tamamlanmamis.map((k) => satir(k.id, k.ad, k.ders)); baslik = "Tamamlanmamış konular"; }
  else if (seciliDers) { gosterilen = seciliDers.konular.map((k) => satir(k.id, k.ad)); baslik = seciliDers.ad; }

  const sekme = (aktif: boolean) =>
    `shrink-0 inline-flex items-center min-h-9 px-3 rounded-full border text-[13px] font-semibold no-underline ${aktif ? "bg-lacivert text-white border-lacivert" : "bg-white text-lacivert border-cizgi-koyu"}`;

  return (
    <>
      <ProfilBaslik o={o} aktif="Konu Takibi" />

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
        <div className="kart gap-1 p-4">
          <span className="text-xs text-soluk">Tamamlanan konu</span>
          <b className="text-xl font-bold">%{tamamOrani}</b>
          <span className="text-xs text-soluk">{sayac.tamamlandi} / {toplam} konu</span>
        </div>
        {(["calisiliyor", "tekrar", "eksik", "baslanmadi"] as KonuDurumu[]).map((k) => (
          <div key={k} className="kart gap-1 p-4">
            <span className="text-xs text-soluk">{KONU_DURUMLARI[k].ad}</span>
            <b className="text-xl font-bold">{sayac[k]}</b>
          </div>
        ))}
        <Link href={adres({ liste: "tekrar" })} className="kart gap-1 p-4 no-underline text-metin hover:border-lacivert">
          <span className="text-xs text-soluk">Tekrar zamanı gelen</span>
          <b className={`text-xl font-bold ${tekrarZamani.length ? "text-dikkat" : ""}`}>{tekrarZamani.length}</b>
          <span className="text-xs text-lacivert font-semibold">Listeyi aç →</span>
        </Link>
      </div>

      <section className="kart" aria-labelledby="ders-ilerleme">
        <h2 id="ders-ilerleme" className="m-0 text-base font-semibold">Ders bazında tamamlanma</h2>
        <ul className="m-0 p-0 list-none grid gap-x-6 gap-y-2.5 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
          {secenekler.map((d) => {
            const n = d.konular.length;
            const t = d.konular.filter((k) => durumu(k.id) === "tamamlandi").length;
            const oran = n ? (t / n) * 100 : 0;
            return (
              <li key={d.id}>
                <Link href={adres({ ders: d.id })} className="flex flex-col gap-1 no-underline text-metin" title={`${d.ad}: ${t} / ${n} konu tamamlandı`}>
                  <span className="flex justify-between gap-2 text-[13px]">
                    <span className="font-semibold truncate">{d.ad}</span>
                    <span className="text-soluk shrink-0">{t} / {n}</span>
                  </span>
                  <span className="block h-2.5 rounded-r bg-[#EEF1F5]">
                    <span className="block h-full rounded-r bg-lacivert" style={{ width: `${Math.max(oran, t ? 2 : 0)}%` }} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <nav aria-label="Konu listesi seçimi" className="flex gap-2 overflow-x-auto pb-1">
        <Link href={adres({ liste: "tekrar" })} className={sekme(liste === "tekrar")}>Tekrar zamanı gelen · {tekrarZamani.length}</Link>
        <Link href={adres({ liste: "eksik" })} className={sekme(liste === "eksik")}>Tamamlanmamış · {tamamlanmamis.length}</Link>
        {secenekler.map((d) => (
          <Link key={d.id} href={adres({ ders: d.id })} className={sekme(seciliDers?.id === d.id)}>{d.ad}</Link>
        ))}
      </nav>

      <section className="kart" aria-labelledby="konu-listesi">
        <h2 id="konu-listesi" className="m-0 text-base font-semibold">{baslik}</h2>
        {liste === "eksik" && <p className="m-0 text-xs text-soluk">Çalışılıyor, tekrar edilmeli veya eksik işaretli konular. Henüz başlanmamış {sayac.baslanmadi} konu bu listede yer almaz.</p>}
        {gosterilen.length ? (
          <ul className="m-0 p-0 list-none flex flex-col">
            {gosterilen.map((v) => (
              <KonuSatiri key={`${v.topicId}-${JSON.stringify(v.kayit)}`} ogrenciId={id} v={v} bugun={bugun} salt={salt} />
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-soluk">{liste === "tekrar" ? "Tekrar zamanı gelen konu yok." : liste === "eksik" ? "Tamamlanmamış konu yok." : "Bu derste konu yok."}</p>
        )}
      </section>

      <p className="m-0 text-xs text-soluk">
        Bir konu ilk kez &quot;Tamamlandı&quot; işaretlenince ilk tekrar {ILK_TEKRAR_GUN} gün sonraya planlanır. &quot;Tekrar yapıldı&quot; dedikçe aralık ikiye katlanır (en fazla {EN_UZUN_ARALIK_GUN} gün). Tarihleri elle de değiştirebilirsiniz.
        Çözülen soru sayısı Günlük Çalışma kayıtlarından gelir. Konu listesi bir başlangıç listesidir; eksik ya da fazla konu görürseniz bildirin.
        {salt && " Öğrenci arşivde; değişiklik için önce arşivden çıkarın."}
      </p>
    </>
  );
}
