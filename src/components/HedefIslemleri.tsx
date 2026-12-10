"use client";

import { startTransition, useActionState, useState, useTransition } from "react";
import { hedefDurumu, hedefGuncelle, hedefSil, type IslemSonucu } from "@/app/ogrenciler/[id]/hedefler/actions";
import { VADELER, type Hedef } from "@/lib/hedef";

export default function HedefIslemleri({ ogrenciId, hedef }: { ogrenciId: string; hedef: Hedef }) {
  const [duzenle, setDuzenle] = useState(false);
  const [bekliyor, baslat] = useTransition();
  const [durum, gonder, kaydediliyor] = useActionState<IslemSonucu, FormData>(hedefGuncelle.bind(null, ogrenciId, hedef.id), {});
  const tamam = !!hedef.achieved_at;
  const calistir = (f: () => Promise<{ hata?: string }>) => baslat(async () => { const r = await f(); if (r.hata) alert(r.hata); });
  const kucukDugme = "text-xs font-semibold bg-transparent border-0 cursor-pointer min-h-9 px-1 disabled:opacity-50";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3">
        <button type="button" className={`${kucukDugme} text-lacivert`} disabled={bekliyor}
          onClick={() => calistir(() => hedefDurumu(ogrenciId, hedef.id, !tamam))}>
          {tamam ? "Aktif hedeflere geri al" : "Ulaşıldı olarak işaretle"}
        </button>
        {!tamam && (
          <button type="button" className={`${kucukDugme} text-lacivert`} aria-expanded={duzenle} onClick={() => setDuzenle((d) => !d)}>
            {duzenle ? "Kapat" : "Düzenle"}
          </button>
        )}
        <button type="button" className={`${kucukDugme} text-soluk hover:text-hata font-normal`} disabled={bekliyor} aria-label={`${hedef.title} hedefini sil`}
          onClick={() => { if (confirm("Bu hedef silinsin mi?")) calistir(() => hedefSil(ogrenciId, hedef.id)); }}>Sil</button>
      </div>
      {duzenle && !tamam && (
        <form
          onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => gonder(v)); }}
          className="flex flex-col gap-2 rounded-lg bg-zemin p-3"
        >
          <label className="alan text-xs">Hedef
            <input className="girdi" name="title" defaultValue={hedef.title} maxLength={160} required />
          </label>
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
            <label className="alan text-xs">Vade
              <select className="girdi" name="term" defaultValue={hedef.term}>
                {Object.entries(VADELER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="alan text-xs">Başlangıç
              <input className="girdi" name="start_value" inputMode="decimal" defaultValue={String(hedef.start_value).replace(".", ",")} required />
            </label>
            <label className="alan text-xs">Hedef değer
              <input className="girdi" name="target_value" inputMode="decimal" defaultValue={String(hedef.target_value).replace(".", ",")} required />
            </label>
            <label className="alan text-xs">Hedef tarihi
              <input className="girdi" type="date" name="due_on" defaultValue={hedef.due_on ?? ""} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn" disabled={kaydediliyor}>{kaydediliyor ? "Kaydediliyor…" : "Kaydet"}</button>
            {durum.hata && <p role="alert" className="m-0 text-xs font-semibold text-hata">{durum.hata}</p>}
            {durum.tamam && !kaydediliyor && <p role="status" className="m-0 text-xs font-semibold text-iyi">{durum.tamam}</p>}
          </div>
        </form>
      )}
    </div>
  );
}
