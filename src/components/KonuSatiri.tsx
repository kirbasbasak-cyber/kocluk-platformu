"use client";

import { useState, useTransition } from "react";
import { konuKaydet, tekrarYapildi } from "@/app/ogrenciler/[id]/konular/actions";
import { KONU_DURUMLARI, type KonuDurumu, type KonuKaydi } from "@/lib/konu";
import { tarih as tarihYaz } from "@/lib/tanimlar";
import { kisaTarih } from "@/lib/hafta";

export type KonuSatirVerisi = {
  topicId: string;
  ad: string;
  ders?: string;
  kayit: KonuKaydi | null;
  soru: number; // günlük kayıtlardan
  ilkKayit: string | null; // günlük kayıtlardaki ilk tarih
};

export default function KonuSatiri({ ogrenciId, v, bugun, salt }: { ogrenciId: string; v: KonuSatirVerisi; bugun: string; salt: boolean }) {
  const k = v.kayit;
  const [bekliyor, baslat] = useTransition();
  const [hata, setHata] = useState("");
  const [acik, setAcik] = useState(false);
  const [d, setD] = useState({
    status: (k?.status ?? "baslanmadi") as KonuDurumu,
    first_studied_on: k?.first_studied_on ?? "",
    test_score: k?.test_score?.toString() ?? "",
    last_review_on: k?.last_review_on ?? "",
    next_review_on: k?.next_review_on ?? "",
  });

  const kaydet = (yeni: typeof d) => {
    setD(yeni);
    const puan = yeni.test_score.trim() === "" ? null : Number(yeni.test_score.replace(",", "."));
    if (puan != null && (!Number.isFinite(puan) || puan < 0 || puan > 100)) { setHata("Konu testi 0–100 arasında olmalı."); return; }
    setHata("");
    baslat(async () => {
      const r = await konuKaydet(ogrenciId, v.topicId, {
        status: yeni.status,
        first_studied_on: yeni.first_studied_on || null,
        test_score: puan,
        last_review_on: yeni.last_review_on || null,
        next_review_on: yeni.next_review_on || null,
      });
      if (r.hata) setHata(r.hata);
    });
  };

  const gecikti = !!k?.next_review_on && k.next_review_on <= bugun;
  const ozet = [
    v.soru ? `${v.soru.toLocaleString("tr-TR")} soru` : null,
    k?.test_score != null ? `Test %${k.test_score}` : null,
    k?.last_review_on ? `Son tekrar ${kisaTarih(k.last_review_on)}` : null,
    k?.next_review_on && !gecikti ? `Sonraki tekrar ${kisaTarih(k.next_review_on)}` : null,
  ].filter(Boolean).join(" · ");
  const tekrarDugmesi = !salt && (d.status === "tamamlandi" || d.status === "tekrar");
  const alan = "alan text-[11px]";
  const kucukGirdi = "girdi min-h-9 text-sm";

  return (
    <li className={`flex flex-col gap-2 py-3 border-t border-cizgi first:border-t-0 ${bekliyor ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="min-w-0">
          <b className="text-sm font-semibold">{v.ad}</b>
          {v.ders && <span className="block text-xs text-soluk">{v.ders}</span>}
          {ozet && <span className="block text-xs text-soluk">{ozet}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {gecikti && <span className="etiket bg-[#FFF4E5] text-dikkat">Tekrar zamanı: {tarihYaz(k!.next_review_on)}</span>}
          <select
            aria-label={`${v.ad} konusunun durumu`}
            className={`min-h-9 px-2 rounded-full text-xs font-semibold border-0 cursor-pointer ${KONU_DURUMLARI[d.status].sinif}`}
            value={d.status}
            disabled={bekliyor || salt}
            onChange={(e) => kaydet({ ...d, status: e.target.value as KonuDurumu })}
          >
            {Object.entries(KONU_DURUMLARI).map(([key, x]) => <option key={key} value={key}>{x.ad}</option>)}
          </select>
          {tekrarDugmesi && (
            <button type="button" className="btn min-h-9 px-3 text-xs" disabled={bekliyor}
              onClick={() => baslat(async () => { const r = await tekrarYapildi(ogrenciId, v.topicId); if (r.hata) setHata(r.hata); })}>
              Tekrar yapıldı
            </button>
          )}
          <button type="button" className="text-xs font-semibold text-lacivert bg-transparent border-0 cursor-pointer min-h-9 px-1"
            aria-expanded={acik} onClick={() => setAcik(!acik)}>{acik ? "Kapat" : "Ayrıntılar"}</button>
        </div>
      </div>
      {acik && (
      <div className="flex flex-wrap gap-2 items-end">
        <label className={`${alan} w-36`}>Çalışma tarihi
          <input className={kucukGirdi} type="date" max={bugun} value={d.first_studied_on} disabled={salt}
            onChange={(e) => setD({ ...d, first_studied_on: e.target.value })}
            onBlur={() => d.first_studied_on !== (k?.first_studied_on ?? "") && kaydet(d)} />
        </label>
        <div className={`${alan} w-24`}>Çözülen soru
          <span className="min-h-9 flex items-center text-sm font-semibold text-metin" title="Günlük çalışma kayıtlarından">{v.soru.toLocaleString("tr-TR")}</span>
        </div>
        <label className={`${alan} w-24`}>Konu testi (%)
          <input className={kucukGirdi} type="number" min={0} max={100} inputMode="decimal" value={d.test_score} disabled={salt} placeholder="—"
            onChange={(e) => setD({ ...d, test_score: e.target.value })}
            onBlur={() => d.test_score !== (k?.test_score?.toString() ?? "") && kaydet(d)} />
        </label>
        <label className={`${alan} w-36`}>Son tekrar
          <input className={kucukGirdi} type="date" max={bugun} value={d.last_review_on} disabled={salt}
            onChange={(e) => setD({ ...d, last_review_on: e.target.value })}
            onBlur={() => d.last_review_on !== (k?.last_review_on ?? "") && kaydet(d)} />
        </label>
        <label className={`${alan} w-36`}>Sonraki tekrar
          <input className={kucukGirdi} type="date" value={d.next_review_on} disabled={salt}
            onChange={(e) => setD({ ...d, next_review_on: e.target.value })}
            onBlur={() => d.next_review_on !== (k?.next_review_on ?? "") && kaydet(d)} />
        </label>
      </div>
      )}
      {acik && !d.first_studied_on && v.ilkKayit && <p className="m-0 text-[11px] text-soluk">Günlük kayıtlarda ilk çalışma: {tarihYaz(v.ilkKayit)}</p>}
      {hata && <p role="alert" className="m-0 text-xs font-semibold text-hata">{hata}</p>}
    </li>
  );
}
