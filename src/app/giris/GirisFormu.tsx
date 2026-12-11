"use client";

import { startTransition, useActionState } from "react";
import { girisYap, type GirisDurumu } from "./actions";

export default function GirisFormu({ davetGecersiz }: { davetGecersiz: boolean }) {
  const [durum, gonder, bekliyor] = useActionState<GirisDurumu, FormData>(girisYap, {});
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-lacivert">
      <form onSubmit={(e) => { e.preventDefault(); const veri = new FormData(e.currentTarget); startTransition(() => gonder(veri)); }} className="kart w-full max-w-sm gap-4 p-7">
        <div>
          <p className="text-sm text-soluk m-0">Başak Kırbaş · Eğitim Koçluğu</p>
          <h1 className="text-2xl font-bold m-0 mt-1">Giriş yap</h1>
        </div>
        <label className="alan">
          E-posta
          <input className="girdi" name="email" type="email" autoComplete="email" required />
        </label>
        <label className="alan">
          Şifre
          <input className="girdi" name="password" type="password" autoComplete="current-password" required />
        </label>
        {davetGecersiz && !durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">Bu bağlantı geçersiz veya süresi dolmuş. Koçundan yeni bir bağlantı iste; şifreni daha önce belirlediysen aşağıdan giriş yapabilirsin.</p>}
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Giriş yapılıyor…" : "Giriş yap"}</button>
        <a href="/sifre-sifirla" className="text-sm text-soluk text-center no-underline hover:underline">Şifremi unuttum</a>
      </form>
    </main>
  );
}
