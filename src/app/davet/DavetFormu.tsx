"use client";

import { startTransition, useActionState } from "react";
import { davetiTamamla, type DavetDurumu } from "./actions";

export default function DavetFormu({ t }: { t: string }) {
  const [durum, gonder, bekliyor] = useActionState<DavetDurumu, FormData>(davetiTamamla, {});
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => gonder(v)); }}>
      <input type="hidden" name="t" value={t} />
      <label className="alan">Yeni şifre
        <input className="girdi" type="password" name="password" autoComplete="new-password" minLength={10} required />
      </label>
      <label className="alan">Yeni şifre (tekrar)
        <input className="girdi" type="password" name="password2" autoComplete="new-password" minLength={10} required />
      </label>
      <button className="btn btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Şifreyi kaydet ve gir"}</button>
      {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
    </form>
  );
}
