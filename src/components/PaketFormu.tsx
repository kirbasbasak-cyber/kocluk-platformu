"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { paketEkle, type IslemSonucu } from "@/app/ogrenciler/[id]/odemeler/actions";
import { ayEkle, para, taksitPlani, tutarOku } from "@/lib/odeme";
import { kisaTarih } from "@/lib/hafta";

export default function PaketFormu({ ogrenciId, bugun }: { ogrenciId: string; bugun: string }) {
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(paketEkle.bind(null, ogrenciId), {});
  const [bas, setBas] = useState(bugun);
  const [bitis, setBitis] = useState(ayEkle(bugun, 3));
  const [ilk, setIlk] = useState("");
  const [toplam, setToplam] = useState("");
  const [adet, setAdet] = useState("3");
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (durum.tamam) { formRef.current?.reset(); setToplam(""); setIlk(""); }
  }, [durum]);

  const t = tutarOku(toplam), n = Number(adet);
  const gecerli = t != null && !Number.isNaN(t) && t > 0 && Number.isInteger(n) && n >= 1 && n <= 36 && /^\d{4}-\d{2}-\d{2}$/.test(ilk || bas);
  const plan = gecerli ? taksitPlani(t!, n, ilk || bas) : null;

  return (
    <form
      ref={formRef}
      onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => gonder(v)); }}
      className="kart"
      aria-labelledby="paket-form-baslik"
    >
      <h2 id="paket-form-baslik" className="m-0 text-base font-semibold">Paket ekle</h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <label className="alan">Paket adı *
          <input className="girdi" name="name" required maxLength={120} placeholder="ör. 3 aylık YKS koçluğu" />
        </label>
        <label className="alan">Başlangıç *
          <input className="girdi" type="date" name="starts_on" value={bas} onChange={(e) => setBas(e.target.value)} required />
        </label>
        <label className="alan">Bitiş *
          <input className="girdi" type="date" name="ends_on" value={bitis} min={bas} onChange={(e) => setBitis(e.target.value)} required />
        </label>
      </div>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <label className="alan">Toplam ücret (TL) *
          <input className="girdi" name="total_amount" inputMode="decimal" required value={toplam} onChange={(e) => setToplam(e.target.value)} placeholder="ör. 12.000" />
        </label>
        <label className="alan">Taksit sayısı *
          <input className="girdi" name="installment_count" type="number" min={1} max={36} required value={adet} onChange={(e) => setAdet(e.target.value)} inputMode="numeric" />
        </label>
        <label className="alan">İlk taksit tarihi
          <input className="girdi" type="date" name="ilk_vade" value={ilk || bas} onChange={(e) => setIlk(e.target.value)} />
        </label>
      </div>
      {plan && (
        <div className="rounded-lg bg-zemin p-3">
          <p className="m-0 mb-1.5 text-xs font-semibold text-soluk">Taksit planı (aylık)</p>
          <ol className="m-0 p-0 list-none flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {plan.vadeler.map((v, i) => <li key={i} className="tabular-nums"><span className="text-soluk">{i + 1}.</span> {kisaTarih(v)} · <b>{para(plan.tutarlar[i])}</b></li>)}
          </ol>
        </div>
      )}
      <p className="m-0 text-xs text-soluk">Ücret eşit taksitlere bölünür, kuruş farkı son taksite eklenir. Taksitlerin tarih ve tutarını sonra tek tek değiştirebilirsiniz.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Paketi ekle"}</button>
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
