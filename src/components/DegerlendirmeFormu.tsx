"use client";

import { startTransition, useActionState } from "react";
import { degerlendirmeKaydet, type IslemSonucu } from "@/app/ogrenciler/[id]/gorusmeler/actions";
import { VERIMLILIK, type Degerlendirme } from "@/lib/gorusme";

export default function DegerlendirmeFormu({ ogrenciId, hafta, mevcut }: { ogrenciId: string; hafta: string; mevcut: Degerlendirme | null }) {
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(degerlendirmeKaydet.bind(null, ogrenciId, hafta), {});
  return (
    <form
      key={hafta + (mevcut?.id ?? "")}
      onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => gonder(v)); }}
      className="flex flex-col gap-3"
    >
      <label className="alan max-w-xs">Haftanın verimliliği
        <select className="girdi" name="efficiency" defaultValue={mevcut?.efficiency ?? ""}>
          <option value="">Seçilmedi</option>
          {VERIMLILIK.map((ad, i) => <option key={ad} value={i + 1}>{i + 1} · {ad}</option>)}
        </select>
      </label>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
        <label className="alan">Zorlandığı alanlar
          <textarea className="girdi py-2 min-h-24" name="difficulties" maxLength={2000} defaultValue={mevcut?.difficulties ?? ""} />
        </label>
        <label className="alan">Gelecek haftanın hedefleri
          <textarea className="girdi py-2 min-h-24" name="next_week_goals" maxLength={2000} defaultValue={mevcut?.next_week_goals ?? ""} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Değerlendirmeyi kaydet"}</button>
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
