import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik from "@/components/ProfilBaslik";
import CalismaFormu from "@/components/CalismaFormu";
import KayitSilDugmesi from "@/components/KayitSilDugmesi";
import { bugunTR } from "@/lib/bugun";
import { ogrenciDersleri } from "@/lib/dersler";
import { gecerliTarih, sure } from "@/lib/hafta";
import { TURLER, ayEtiketi, ayGunleri, ayKaydir, dogruOrani, gecerliAy, type CalismaKaydi } from "@/lib/gunluk";
import { tarih as tarihYaz, type Ogrenci } from "@/lib/tanimlar";

const KISA_GUNLER = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

// Takvimde günlük süre: tek renk, açıktan koyuya (lacivert ölçeği).
const KADEMELER = [
  { alt: 1, etiket: "1 saatten az", sinif: "bg-[#E3EAF5] text-metin" },
  { alt: 60, etiket: "1–2 saat", sinif: "bg-[#B9CAE6] text-metin" },
  { alt: 120, etiket: "2–3 saat", sinif: "bg-[#7F9BCB] text-metin" },
  { alt: 180, etiket: "3 saat ve üzeri", sinif: "bg-[#2F4C86] text-white" },
];
const kademe = (dk: number) => [...KADEMELER].reverse().find((k) => dk >= k.alt);

function Ozet({ etiket, deger, alt }: { etiket: string; deger: string; alt?: string }) {
  return (
    <div className="kart gap-1 p-4">
      <span className="text-xs text-soluk">{etiket}</span>
      <b className="text-xl font-bold">{deger}</b>
      {alt && <span className="text-xs text-soluk">{alt}</span>}
    </div>
  );
}

export default async function GunlukCalisma({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ay?: string; gun?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const bugun = bugunTR();
  const ay = gecerliAy(q.ay) ? q.ay : gecerliTarih(q.gun) ? q.gun.slice(0, 7) : bugun.slice(0, 7);
  const seciliGun = gecerliTarih(q.gun) && q.gun.startsWith(ay) ? q.gun : ay === bugun.slice(0, 7) ? bugun : null;

  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const o = data as Ogrenci;

  const { gunler, bosluk } = ayGunleri(ay);
  const [kayitSorgu, { dersAdi, konuAdi, secenekler }] = await Promise.all([
    supabase.from("study_logs").select("*").eq("student_id", id)
      .gte("studied_on", gunler[0]).lte("studied_on", gunler[gunler.length - 1])
      .order("studied_on").order("created_at"),
    ogrenciDersleri(supabase, o),
  ]);
  if (kayitSorgu.error) throw new Error(kayitSorgu.error.message);
  const ogrenciHesabi = (o as { user_id?: string | null }).user_id ?? null;
  const kayitlar = kayitSorgu.data as CalismaKaydi[];

  // Gün ve ders bazında toplamlar.
  const gunluk = new Map<string, { dk: number; soru: number }>();
  const dersBazli = new Map<string, { dk: number; soru: number }>();
  let topDk = 0, topSoru = 0, topDogru = 0, topYanlis = 0;
  for (const k of kayitlar) {
    const g = gunluk.get(k.studied_on) ?? { dk: 0, soru: 0 };
    g.dk += k.minutes; g.soru += k.question_count; gunluk.set(k.studied_on, g);
    const anahtar = k.subject_id ?? "genel";
    const d = dersBazli.get(anahtar) ?? { dk: 0, soru: 0 };
    d.dk += k.minutes; d.soru += k.question_count; dersBazli.set(anahtar, d);
    topDk += k.minutes; topSoru += k.question_count; topDogru += k.correct; topYanlis += k.wrong;
  }
  const calisilanGun = [...gunluk.values()].filter((g) => g.dk > 0 || g.soru > 0).length;
  const oran = dogruOrani(topDogru, topYanlis);
  const dagilim = [...dersBazli.entries()]
    .map(([k, v]) => ({ ad: k === "genel" ? "Genel" : dersAdi.get(k) ?? "Ders", ...v }))
    .sort((a, b) => b.dk - a.dk || b.soru - a.soru);
  const enCokDk = Math.max(1, ...dagilim.map((d) => d.dk));
  const gununKayitlari = seciliGun ? kayitlar.filter((k) => k.studied_on === seciliGun) : [];

  const adres = (p: { ay?: string; gun?: string }) => {
    const s = new URLSearchParams(p as Record<string, string>).toString();
    return `/ogrenciler/${id}/gunluk${s ? `?${s}` : ""}`;
  };
  const buAy = bugun.slice(0, 7);

  return (
    <>
      <ProfilBaslik o={o} aktif="Günlük Çalışma" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-xl font-bold">{ayEtiketi(ay)}</h2>
          <p className="m-0 mt-1 text-sm text-soluk">Bir güne dokunarak o günün kayıtlarını açın.</p>
        </div>
        <nav aria-label="Ay seçimi" className="flex flex-wrap gap-2">
          <Link className="btn" href={adres({ ay: ayKaydir(ay, -1) })}>← Önceki ay</Link>
          {ay !== buAy && <Link className="btn" href={adres({})}>Bu ay</Link>}
          {ay < buAy && <Link className="btn" href={adres({ ay: ayKaydir(ay, 1) })}>Sonraki ay →</Link>}
        </nav>
      </div>

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <Ozet etiket="Toplam süre" deger={sure(topDk)} />
        <Ozet etiket="Çözülen soru" deger={topSoru.toLocaleString("tr-TR")} />
        <Ozet etiket="Çalışılan gün" deger={`${calisilanGun} gün`} />
        <Ozet etiket="Çalışılan gün başına" deger={calisilanGun ? sure(Math.round(topDk / calisilanGun)) : "—"} />
        <Ozet etiket="Doğru oranı" deger={oran == null ? "—" : `%${oran}`} alt={oran == null ? "Doğru/yanlış girilince" : `${topDogru} doğru, ${topYanlis} yanlış`} />
      </div>

      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(320px,1fr))] items-start">
        <section className="kart" aria-labelledby="takvim-baslik">
          <h3 id="takvim-baslik" className="m-0 text-base font-semibold">Çalışma takvimi</h3>
          <div className="grid grid-cols-7 gap-1 text-center" role="group" aria-label={`${ayEtiketi(ay)} çalışma takvimi`}>
            {KISA_GUNLER.map((g) => <div key={g} className="text-[11px] font-semibold text-soluk py-1" aria-hidden>{g}</div>)}
            {Array.from({ length: bosluk }, (_, i) => <div key={`b${i}`} />)}
            {gunler.map((g) => {
              const t = gunluk.get(g);
              const k = t ? kademe(t.dk) : undefined;
              const ileri = g > bugun;
              const secili = g === seciliGun;
              const icerik = (
                <>
                  <span className="text-xs font-semibold">{Number(g.slice(8))}</span>
                  <span className="text-[10px] leading-tight min-h-3">{t?.dk ? `${t.dk} dk` : t?.soru ? `${t.soru} s` : ""}</span>
                </>
              );
              const sinif = `flex flex-col items-center justify-center gap-0.5 min-h-12 rounded-md no-underline ${k?.sinif ?? "bg-[#F6F8FB] text-metin"} ${secili ? "outline-2 outline-lacivert outline-offset-1" : ""} ${g === bugun ? "ring-1 ring-inset ring-lacivert" : ""}`;
              const aciklama = `${tarihYaz(g)}: ${t ? `${sure(t.dk)}, ${t.soru} soru` : "kayıt yok"}`;
              return ileri ? (
                <div key={g} className={`${sinif} opacity-40`} aria-label={`${tarihYaz(g)}: ileri tarih`}>{icerik}</div>
              ) : (
                <Link key={g} href={adres({ ay, gun: g })} className={sinif} title={aciklama} aria-label={aciklama} aria-current={secili ? "date" : undefined}>{icerik}</Link>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-soluk" aria-label="Takvim renkleri">
            {KADEMELER.map((k) => (
              <span key={k.alt} className="inline-flex items-center gap-1"><span className={`w-3 h-3 rounded-sm ${k.sinif}`} />{k.etiket}</span>
            ))}
          </div>
        </section>

        <section className="kart" aria-labelledby="dagilim-baslik">
          <h3 id="dagilim-baslik" className="m-0 text-base font-semibold">Ders bazında çalışma süresi · {ayEtiketi(ay)}</h3>
          {dagilim.length ? (
            <ul className="m-0 p-0 list-none flex flex-col gap-2.5">
              {dagilim.map((d) => (
                <li key={d.ad} className="flex flex-col gap-1" title={`${d.ad}: ${sure(d.dk)}, ${d.soru} soru`}>
                  <div className="flex justify-between gap-2 text-[13px]">
                    <span className="font-semibold truncate">{d.ad}</span>
                    <span className="text-soluk shrink-0">{sure(d.dk)}{d.soru ? ` · ${d.soru.toLocaleString("tr-TR")} soru` : ""}</span>
                  </div>
                  <div className="h-2.5 rounded-r bg-[#EEF1F5]">
                    <div className="h-full rounded-r bg-lacivert" style={{ width: `${Math.max((d.dk / enCokDk) * 100, d.dk ? 2 : 0)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="m-0 text-sm text-soluk">Bu ay henüz çalışma kaydı yok.</p>}
        </section>
      </div>

      {seciliGun && (
        <section className="kart" aria-labelledby="gun-baslik">
          <h3 id="gun-baslik" className="m-0 text-base font-semibold">{tarihYaz(seciliGun)}{seciliGun === bugun ? " · bugün" : ""}</h3>
          {gununKayitlari.length ? (
            <ul className="m-0 p-0 list-none flex flex-col">
              {gununKayitlari.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 border-t border-cizgi first:border-t-0">
                  <div className="grow basis-48 min-w-0">
                    <b className="text-sm font-semibold">{k.subject_id ? dersAdi.get(k.subject_id) ?? "Ders" : "Genel"}</b>
                    <span className="block text-xs text-soluk">{[k.topic_id ? konuAdi.get(k.topic_id) : null, TURLER[k.kind], ogrenciHesabi && (k as { created_by?: string }).created_by === ogrenciHesabi ? "öğrenci girdi" : null].filter(Boolean).join(" · ")}</span>
                  </div>
                  <dl className="m-0 flex gap-4 text-sm">
                    <div><dt className="text-[11px] text-soluk">Süre</dt><dd className="m-0 font-semibold">{k.minutes ? sure(k.minutes) : "—"}</dd></div>
                    <div><dt className="text-[11px] text-soluk">Soru</dt><dd className="m-0 font-semibold">{k.question_count || "—"}</dd></div>
                    <div><dt className="text-[11px] text-soluk">D / Y / B</dt><dd className="m-0 font-semibold">{k.question_count ? `${k.correct} / ${k.wrong} / ${k.blank}` : "—"}</dd></div>
                  </dl>
                  {!o.archived_at && <KayitSilDugmesi ogrenciId={id} kayitId={k.id} />}
                </li>
              ))}
            </ul>
          ) : <p className="m-0 text-sm text-soluk">Bu gün için kayıt yok.</p>}
        </section>
      )}

      {o.archived_at ? (
        <p className="kart m-0 text-sm">Öğrenci arşivde. Kayıtları görüntüleyebilirsiniz; yeni kayıt eklemek için önce arşivden çıkarın.</p>
      ) : (
        <CalismaFormu ogrenciId={id} tarih={seciliGun ?? bugun} enGec={bugun} dersler={secenekler} />
      )}
    </>
  );
}
