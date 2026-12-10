"use client";

import { startTransition, useActionState, useState } from "react";
import { hedefNetKaydet, type IslemSonucu } from "@/app/ogrenciler/[id]/denemeler/actions";

export default function HedefNetFormu({ ogrenciId, sectionId, kod, sonNet, hedef }: {
  ogrenciId: string; sectionId: string; kod: string; sonNet: number | null; hedef: number | null;
}) {
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(
    hedefNetKaydet.bind(null, ogrenciId, sectionId, kod, sonNet), {},
  );
  const [acik, setAcik] = useState(false);
  if (!acik) {
    return (
      <button type="button" className="self-start text-xs font-semibold text-lacivert bg-transparent border-0 p-0 cursor-pointer underline min-h-6"
        onClick={() => setAcik(true)}>{hedef == null ? "Hedef net belirle" : "Değiştir"}</button>
    );
  }
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => gonder(v)); }}
    >
      <label className="alan text-xs w-24">{kod} hedef neti
        <input className="girdi" name="hedef" inputMode="decimal" defaultValue={hedef ?? ""} autoFocus placeholder="ör. 90" />
      </label>
      <button className="btn min-h-10" disabled={bekliyor}>{bekliyor ? "…" : "Kaydet"}</button>
      <button type="button" className="text-xs text-soluk bg-transparent border-0 cursor-pointer min-h-10" onClick={() => setAcik(false)}>Kapat</button>
      {durum.hata && <p role="alert" className="m-0 w-full text-xs font-semibold text-hata">{durum.hata}</p>}
      {durum.tamam && !bekliyor && <p role="status" className="m-0 w-full text-xs font-semibold text-iyi">{durum.tamam} Boş bırakıp kaydederseniz hedef kaldırılır.</p>}
    </form>
  );
}
