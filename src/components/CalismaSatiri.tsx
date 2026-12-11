"use client";

import { useState } from "react";
import CalismaFormu from "@/components/CalismaFormu";
import KayitSilDugmesi from "@/components/KayitSilDugmesi";
import { sure } from "@/lib/hafta";
import type { CalismaKaydi } from "@/lib/gunluk";
import type { DersSecenegi } from "@/lib/dersler";

export default function CalismaSatiri({ ogrenciId, k, dersAd, konuAd, turEtiket, ogrenciGirdi, enGec, dersler, duzenlenebilir }: {
  ogrenciId: string; k: CalismaKaydi; dersAd: string; konuAd: string | null; turEtiket: string;
  ogrenciGirdi: boolean; enGec: string; dersler: DersSecenegi[]; duzenlenebilir: boolean;
}) {
  const [duzen, setDuzen] = useState(false);

  if (duzen) {
    return (
      <li className="py-3 border-t border-cizgi first:border-t-0">
        <CalismaFormu ogrenciId={ogrenciId} tarih={k.studied_on} enGec={enGec} dersler={dersler} kayit={k} onKapat={() => setDuzen(false)} />
      </li>
    );
  }

  const altBilgi = [konuAd, turEtiket, ogrenciGirdi ? "öğrenci girdi" : null].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 border-t border-cizgi first:border-t-0">
      <div className="grow basis-48 min-w-0">
        <b className="text-sm font-semibold">{dersAd}</b>
        <span className="block text-xs text-soluk">{altBilgi}</span>
      </div>
      <dl className="m-0 flex gap-4 text-sm">
        <div><dt className="text-[11px] text-soluk">Süre</dt><dd className="m-0 font-semibold">{k.minutes ? sure(k.minutes) : "—"}</dd></div>
        <div><dt className="text-[11px] text-soluk">Soru</dt><dd className="m-0 font-semibold">{k.question_count || "—"}</dd></div>
        <div><dt className="text-[11px] text-soluk">D / Y / B</dt><dd className="m-0 font-semibold">{k.question_count ? `${k.correct} / ${k.wrong} / ${k.blank}` : "—"}</dd></div>
      </dl>
      {duzenlenebilir && (
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={() => setDuzen(true)}>Düzenle</button>
          <KayitSilDugmesi ogrenciId={ogrenciId} kayitId={k.id} />
        </div>
      )}
    </li>
  );
}
