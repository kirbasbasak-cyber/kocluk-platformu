"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { oneriyiEkle } from "@/app/ogrenciler/[id]/program/actions";
import { GUNLER, sure } from "@/lib/hafta";
import type { OneriGorevi } from "@/lib/oneri";

const TUR_RENGI: Record<OneriGorevi["tur"], string> = {
  tasinan: "bg-[#FDECEC] text-hata",
  tekrar: "bg-[#E8F1F8] text-[#1F5F8B]",
  deneme: "bg-[#E7F4EC] text-iyi",
  eksik: "bg-[#FFF4E5] text-dikkat",
  devam: "bg-[#EEF1F5] text-[#3E4C63]",
  yeni: "bg-[#EEF1F5] text-[#3E4C63]",
};

type Satir = OneriGorevi & { secili: boolean };

export default function OneriPaneli({ ogrenciId, hafta, gorevler, dersAdi, konuAdi, kapasite, aciklama, geriAdres }: {
  ogrenciId: string; hafta: string; gorevler: OneriGorevi[];
  dersAdi: Record<string, string>; konuAdi: Record<string, string>;
  kapasite: number; aciklama: string[]; geriAdres: string;
}) {
  const router = useRouter();
  const [satirlar, setSatirlar] = useState<Satir[]>(gorevler.map((g) => ({ ...g, secili: true })));
  const [bekliyor, baslat] = useTransition();
  const [hata, setHata] = useState("");
  const degistir = (anahtar: string, d: Partial<Satir>) =>
    setSatirlar((s) => s.map((x) => (x.anahtar === anahtar ? { ...x, ...d } : x)));
  const sayi = (v: string) => (v === "" ? 0 : Math.max(0, Math.min(10000, Math.trunc(Number(v)) || 0)));

  const secili = satirlar.filter((x) => x.secili);
  const dk = secili.reduce((t, x) => t + x.target_minutes, 0);
  const soru = secili.reduce((t, x) => t + x.target_questions, 0);

  const ekle = () => {
    setHata("");
    baslat(async () => {
      const r = await oneriyiEkle(ogrenciId, hafta, secili.map((x) => ({
        day_index: x.day_index, subject_id: x.subject_id, topic_id: x.topic_id, description: x.description,
        target_minutes: x.target_minutes, target_questions: x.target_questions, is_review: x.is_review,
      })));
      if (r.hata) setHata(r.hata);
      else router.replace(geriAdres);
    });
  };

  return (
    <section className="kart border-lacivert" aria-label="Program önerisi">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="m-0 text-base font-semibold">Program önerisi (taslak)</h2>
          <p className="m-0 mt-1 text-sm text-soluk">Hiçbir şey kaydedilmedi. İstemediğiniz görevin işaretini kaldırın, gün, süre ve soruyu değiştirin; sonra programa ekleyin.</p>
        </div>
        <span className="etiket">Haftalık süre: {sure(kapasite)}</span>
      </div>
      <ul className="m-0 pl-5 text-sm text-soluk">
        {aciklama.map((a) => <li key={a}>{a}</li>)}
      </ul>

      {satirlar.length === 0 ? (
        <p className="m-0 text-sm">Önerilecek görev yok.</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-2">
          {satirlar.map((x) => (
            <li key={x.anahtar} className={`rounded-lg border border-[#E3E8EF] p-3 flex flex-col gap-2 ${x.secili ? "" : "opacity-50"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <input type="checkbox" className="w-5 h-5" checked={x.secili} aria-label="Bu görevi ekle"
                  onChange={(e) => degistir(x.anahtar, { secili: e.target.checked })} />
                <b className="text-sm">{x.subject_id ? dersAdi[x.subject_id] ?? "Ders" : "Genel"}</b>
                {x.topic_id && <span className="text-sm">· {konuAdi[x.topic_id] ?? ""}</span>}
                <span className={`text-xs rounded-full px-2 py-0.5 ${TUR_RENGI[x.tur]}`}>{x.neden}</span>
              </div>
              <div className="grid gap-2 grid-cols-3 sm:grid-cols-[130px_1fr_90px_90px]">
                <label className="alan text-xs">Gün
                  <select className="girdi" value={x.day_index} onChange={(e) => degistir(x.anahtar, { day_index: Number(e.target.value) })}>
                    {GUNLER.map((g, i) => <option key={g} value={i}>{g}</option>)}
                  </select>
                </label>
                <label className="alan text-xs col-span-3 sm:col-span-1 order-first sm:order-none">Yapılacak çalışma
                  <input className="girdi" value={x.description} maxLength={200}
                    onChange={(e) => degistir(x.anahtar, { description: e.target.value })} />
                </label>
                <label className="alan text-xs">Süre (dk)
                  <input className="girdi" inputMode="numeric" value={x.target_minutes}
                    onChange={(e) => degistir(x.anahtar, { target_minutes: sayi(e.target.value) })} />
                </label>
                <label className="alan text-xs">Soru
                  <input className="girdi" inputMode="numeric" value={x.target_questions}
                    onChange={(e) => degistir(x.anahtar, { target_questions: sayi(e.target.value) })} />
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-ana" disabled={bekliyor || !secili.length} onClick={ekle}>
          {bekliyor ? "Ekleniyor…" : `Seçilen ${secili.length} görevi programa ekle`}
        </button>
        <Link className="btn" href={geriAdres}>Vazgeç</Link>
        <span className="text-sm text-soluk">Seçilen: {sure(dk)} · {soru.toLocaleString("tr-TR")} soru</span>
        {hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{hata}</p>}
      </div>
    </section>
  );
}
