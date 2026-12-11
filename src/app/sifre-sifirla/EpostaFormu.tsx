"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { sifirlamaEpostasiGonder, type EpostaDurumu } from "./actions";

export default function EpostaFormu() {
  const [durum, gonder, bekliyor] = useActionState<EpostaDurumu, FormData>(sifirlamaEpostasiGonder, {});
  if (durum.tamam) {
    return (
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm">Bu e-posta sistemde kayıtlıysa, şifre belirleme bağlantısı gönderildi. Gelen kutunuzu ve <b>Spam / Önemsiz</b> klasörünü kontrol edin. Bağlantı 24 saat geçerlidir.</p>
        <Link className="btn" href="/giris">Girişe dön</Link>
      </div>
    );
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => gonder(v)); }}>
      <label className="alan">E-posta
        <input className="girdi" name="email" type="email" autoComplete="email" required />
      </label>
      <button className="btn btn-ana" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Şifre sıfırlama bağlantısı gönder"}</button>
      {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
      <Link className="text-sm" href="/giris">Girişe dön</Link>
    </form>
  );
}
