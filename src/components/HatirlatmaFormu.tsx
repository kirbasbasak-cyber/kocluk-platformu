"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { hatirlatmaEkle, type IslemSonucu } from "@/app/takvim/actions";

export default function HatirlatmaFormu({ ogrenciler, tarih }: { ogrenciler: { id: string; full_name: string }[]; tarih: string }) {
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(hatirlatmaEkle, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (durum.tamam) form.current?.reset(); }, [durum]);
  return (
    <form ref={form} className="kart" aria-labelledby="hatirlatma-baslik"
      onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => gonder(v)); }}>
      <h2 id="hatirlatma-baslik" className="m-0 text-base font-semibold">Hatırlatma ekle</h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <label className="alan sm:col-span-2">Ne yapılacak? *
          <input className="girdi" name="title" required maxLength={200} placeholder="ör. Veliyi ara, YKS başvurusu" />
        </label>
        <label className="alan">Tarih *
          <input key={tarih} className="girdi" type="date" name="due_on" defaultValue={tarih} required />
        </label>
        <label className="alan">Saat
          <input className="girdi" type="time" name="due_time" />
        </label>
        <label className="alan">Tür
          <select className="girdi" name="kind" defaultValue="hatirlatma">
            <option value="hatirlatma">Hatırlatma</option>
            <option value="sinav">Sınav tarihi</option>
          </select>
        </label>
        <label className="alan">Öğrenci
          <select className="girdi" name="student_id" defaultValue="">
            <option value="">Genel (öğrencisiz)</option>
            {ogrenciler.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Ekle"}</button>
        {durum.hata && !bekliyor && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
      <p className="m-0 text-xs text-soluk">Resmî sınav tarihlerini “Sınav tarihi” türüyle ekleyin; takvimde ayrı renkte görünür.</p>
    </form>
  );
}
