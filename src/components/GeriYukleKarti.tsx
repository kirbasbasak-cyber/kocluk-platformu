"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { yedegiYukle, type GeriYukleDurum } from "@/app/ayarlar/actions";

const baslangic: GeriYukleDurum = {};

type Onizleme = { ad: string; tarih?: string; kayit?: number; hata?: string };

export default function GeriYukleKarti() {
  const formRef = useRef<HTMLFormElement>(null);
  const [durum, calistir, bekliyor] = useActionState(yedegiYukle, baslangic);
  const [onizleme, setOnizleme] = useState<Onizleme | null>(null);
  const [onay, setOnay] = useState(false);

  async function dosyaSecildi(e: React.ChangeEvent<HTMLInputElement>) {
    setOnay(false);
    const f = e.target.files?.[0];
    if (!f) { setOnizleme(null); return; }
    try {
      const veri = JSON.parse(await f.text());
      if (veri?.bicim !== "kocluk-platformu-yedek") {
        setOnizleme({ ad: f.name, hata: "Bu dosya bu platformun yedeği değil." });
        return;
      }
      const t = (veri.tablolar ?? {}) as Record<string, unknown[]>;
      const kayit = Object.values(t).reduce((a, r) => a + (Array.isArray(r) ? r.length : 0), 0);
      const tarih = veri.olusturulma
        ? new Date(veri.olusturulma).toLocaleDateString("tr-TR", { dateStyle: "long" })
        : undefined;
      setOnizleme({ ad: f.name, tarih, kayit });
    } catch {
      setOnizleme({ ad: f.name, hata: "Dosya okunamadı. Geçerli bir .json yedek dosyası seçin." });
    }
  }

  function gonder() {
    const form = formRef.current;
    if (!form) return;
    startTransition(() => calistir(new FormData(form)));
  }

  const yuklendi = Boolean(durum.tamam);

  return (
    <section className="kart" aria-labelledby="geri-baslik">
      <h2 id="geri-baslik" className="m-0 text-lg font-semibold">Yedeği geri yükle</h2>
      <p className="m-0 text-sm">
        Daha önce indirdiğiniz bir yedek dosyasını (<b>.json</b>) geri yükleyebilirsiniz. Aynı kayıtların
        <b> üzerine yazılır</b>, silinmiş kayıtlar geri gelir. Yedeği aldıktan sonra eklediğiniz kayıtlar silinmez.
      </p>
      <form ref={formRef} className="flex flex-col gap-3">
        <input
          type="file"
          name="dosya"
          accept=".json,application/json"
          onChange={dosyaSecildi}
          className="text-sm text-soluk file:mr-3 file:min-h-9 file:cursor-pointer file:rounded-lg file:border file:border-cizgi-koyu file:bg-white file:px-3 file:text-sm file:font-semibold file:text-lacivert"
        />
        {onizleme?.hata && <p className="m-0 text-sm font-semibold text-dikkat">{onizleme.hata}</p>}
        {onizleme && !onizleme.hata && (
          <div className="flex flex-col gap-2 rounded-lg bg-zemin p-3 text-sm">
            <span>
              <b>{onizleme.ad}</b><br />
              {onizleme.tarih && <>Yedek tarihi: {onizleme.tarih}<br /></>}
              {onizleme.kayit} kayıt
            </span>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={onay} onChange={(e) => setOnay(e.target.checked)} className="mt-1" />
              <span>Bu yedeği geri yüklemek istediğimi, aynı kayıtların üzerine yazılacağını anladım.</span>
            </label>
            <button type="button" className="btn-ana self-start" disabled={!onay || bekliyor} onClick={gonder}>
              {bekliyor ? "Geri yükleniyor…" : "Geri yükle"}
            </button>
          </div>
        )}
      </form>
      {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-dikkat">{durum.hata}</p>}
      {yuklendi && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
    </section>
  );
}
