"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { denemeEkle, denemeGuncelle, type IslemSonucu } from "@/app/ogrenciler/[id]/denemeler/actions";
import { netHesapla, netYaz, type OturumDersi } from "@/lib/deneme";

export type FormOturumu = { id: string; code: string; name: string; katsayi: number; dersler: OturumDersi[] };
export type DenemeKayit = {
  id: string; section_id: string; name: string; publisher: string | null; taken_on: string;
  score: number | null; rank: number | null; sonuclar: { subject_id: string; correct: number; wrong: number }[];
};

const sayiVeyaBos = (s: string | undefined) => (s == null || s.trim() === "" ? null : Number(s));

export default function DenemeFormu({ ogrenciId, oturumlar, varsayilan, bugun, kayit, geriAdres }: {
  ogrenciId: string; oturumlar: FormOturumu[]; varsayilan: string; bugun: string;
  kayit?: DenemeKayit; geriAdres?: string;
}) {
  const duzenle = Boolean(kayit);
  const router = useRouter();
  const eylem = duzenle
    ? denemeGuncelle.bind(null, ogrenciId, kayit!.id)
    : denemeEkle.bind(null, ogrenciId);
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(eylem, {});
  const [oturumId, setOturumId] = useState(kayit?.section_id ?? varsayilan);
  const [degerler, setDegerler] = useState<Record<string, string>>(() => {
    const d: Record<string, string> = {};
    for (const s of kayit?.sonuclar ?? []) { d[`d_${s.subject_id}`] = String(s.correct); d[`y_${s.subject_id}`] = String(s.wrong); }
    return d;
  });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!durum.tamam) return;
    if (duzenle) {
      if (geriAdres) { router.push(geriAdres); router.refresh(); }
    } else {
      formRef.current?.reset(); setDegerler({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durum.tamam]);

  const oturum = oturumlar.find((o) => o.id === oturumId) ?? oturumlar[0];

  const satirlar = oturum.dersler.map((d) => {
    const dogru = sayiVeyaBos(degerler[`d_${d.id}`]);
    const yanlis = sayiVeyaBos(degerler[`y_${d.id}`]);
    const girildi = dogru != null || yanlis != null;
    const gecerli = (v: number | null) => v == null || (Number.isInteger(v) && v >= 0);
    const asim = girildi && gecerli(dogru) && gecerli(yanlis) && (dogru ?? 0) + (yanlis ?? 0) > d.soru;
    const hatali = !gecerli(dogru) || !gecerli(yanlis) || asim;
    const net = girildi && !hatali ? netHesapla(dogru ?? 0, yanlis ?? 0, oturum.katsayi) : null;
    const bos = girildi && !hatali ? d.soru - (dogru ?? 0) - (yanlis ?? 0) : null;
    return { d, girildi, asim, hatali, net, bos };
  });
  const toplam = satirlar.reduce((t, s) => t + (s.net ?? 0), 0);
  const girilen = satirlar.filter((s) => s.girildi && !s.hatali).length;

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        const veri = new FormData(e.currentTarget);
        startTransition(() => gonder(veri));
      }}
      className="kart"
      aria-labelledby="deneme-form-baslik"
    >
      <h2 id="deneme-form-baslik" className="m-0 text-base font-semibold">{duzenle ? "Denemeyi düzenle" : "Deneme ekle"}</h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <label className="alan">Oturum
          <select className="girdi" name="section_id" value={oturum.id} disabled={duzenle}
            onChange={(e) => { setOturumId(e.target.value); setDegerler({}); }}>
            {oturumlar.map((o) => <option key={o.id} value={o.id}>{o.code}</option>)}
          </select>
        </label>
        <label className="alan">Deneme adı *
          <input className="girdi" name="name" required maxLength={120} placeholder="ör. Deneme-5" defaultValue={kayit?.name ?? ""} />
        </label>
        <label className="alan">Yayın
          <input className="girdi" name="publisher" maxLength={80} defaultValue={kayit?.publisher ?? ""} />
        </label>
        <label className="alan">Tarih *
          <input className="girdi" type="date" name="taken_on" defaultValue={kayit?.taken_on ?? bugun} max={bugun} required />
        </label>
        <label className="alan">Puan
          <input className="girdi" name="score" inputMode="decimal" placeholder="varsa" defaultValue={kayit?.score ?? ""} />
        </label>
        <label className="alan">Sıralama
          <input className="girdi" name="rank" type="number" min={1} inputMode="numeric" placeholder="varsa" defaultValue={kayit?.rank ?? ""} />
        </label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <caption className="sr-only">{oturum.code} ders sonuçları</caption>
          <thead>
            <tr className="text-left text-xs text-soluk">
              <th className="py-2 pr-2 font-semibold">Ders</th>
              <th className="py-2 px-1 font-semibold w-16 sm:w-20">Doğru</th>
              <th className="py-2 px-1 font-semibold w-16 sm:w-20">Yanlış</th>
              <th className="py-2 px-1 font-semibold w-14 text-right hidden sm:table-cell">Boş</th>
              <th className="py-2 pl-1 font-semibold w-16 text-right">Net</th>
            </tr>
          </thead>
          <tbody>
            {satirlar.map(({ d, asim, hatali, net, bos }) => (
              <tr key={d.id} className="border-t border-cizgi">
                <th scope="row" className="py-1.5 pr-2 text-left font-medium">
                  {d.ad} <span className="text-xs font-normal text-soluk">({d.soru})</span>
                  {asim && <span className="block text-xs font-semibold text-hata">Doğru + yanlış {d.soru} soruyu geçiyor</span>}
                </th>
                {(["d", "y"] as const).map((k) => (
                  <td key={k} className="py-1.5 px-1">
                    <input
                      className={`girdi w-full px-2 text-center ${hatali ? "border-hata" : ""}`} name={`${k}_${d.id}`} type="number" min={0} max={d.soru}
                      inputMode="numeric" aria-label={`${d.ad} ${k === "d" ? "doğru" : "yanlış"}`}
                      value={degerler[`${k}_${d.id}`] ?? ""}
                      onChange={(e) => setDegerler((v) => ({ ...v, [`${k}_${d.id}`]: e.target.value }))}
                    />
                  </td>
                ))}
                <td className="py-1.5 px-1 text-right tabular-nums text-soluk hidden sm:table-cell">{bos ?? "—"}</td>
                <td className="py-1.5 pl-1 text-right tabular-nums font-semibold">{netYaz(net)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-cizgi">
              <th scope="row" className="py-2 text-left">Toplam net</th>
              <td colSpan={4} className="py-2 text-right tabular-nums font-bold text-base">{girilen ? netYaz(toplam) : "—"}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="m-0 text-xs text-soluk">
        Boş sayısı ve net kendiliğinden hesaplanır ({oturum.code}: {oturum.katsayi} yanlış 1 doğruyu götürür). Girmediğiniz dersler denemeye eklenmez.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : duzenle ? "Güncelle" : "Kaydet"}</button>
        {duzenle && geriAdres && <a href={geriAdres} className="btn">Vazgeç</a>}
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && !duzenle && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
