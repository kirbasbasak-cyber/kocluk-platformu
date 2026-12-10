"use client";

import { startTransition, useActionState, useState } from "react";
import { calismaEkle, type IslemSonucu } from "@/app/ogrenciler/[id]/gunluk/actions";
import { TURLER } from "@/lib/gunluk";
import type { DersSecenegi } from "@/lib/dersler";

export default function CalismaFormu({ ogrenciId, tarih, enGec, dersler }: {
  ogrenciId: string; tarih: string; enGec: string; dersler: DersSecenegi[];
}) {
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(calismaEkle.bind(null, ogrenciId), {});
  const [dersId, setDersId] = useState("");
  const konular = dersler.find((d) => d.id === dersId)?.konular ?? [];

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); const veri = new FormData(e.currentTarget); startTransition(() => gonder(veri)); }}
      className="kart"
    >
      <h2 className="m-0 text-base font-semibold">Çalışma kaydı ekle</h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
        <label className="alan">Tarih
          <input className="girdi" type="date" name="studied_on" defaultValue={tarih} max={enGec} required key={tarih} />
        </label>
        <label className="alan">Çalışma türü
          <select className="girdi" name="kind" defaultValue="soru">
            {Object.entries(TURLER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="alan">Ders *
          <select className="girdi" name="subject_id" value={dersId} onChange={(e) => setDersId(e.target.value)} required>
            <option value="" disabled>Seçin</option>
            {dersler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
          </select>
        </label>
        <label className="alan">Konu
          <select className="girdi" name="topic_id" defaultValue="" key={dersId} disabled={!konular.length}>
            <option value="">{dersId ? "Genel (konu seçilmedi)" : "Önce ders seçin"}</option>
            {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        <label className="alan">Süre (dakika)
          <input className="girdi" name="minutes" type="number" min={0} max={10000} step={5} inputMode="numeric" placeholder="0" />
        </label>
      </div>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(110px,1fr))]">
        <label className="alan">Soru sayısı
          <input className="girdi" name="question_count" type="number" min={0} max={10000} inputMode="numeric" placeholder="D+Y+B" />
        </label>
        <label className="alan">Doğru
          <input className="girdi" name="correct" type="number" min={0} max={10000} inputMode="numeric" placeholder="0" />
        </label>
        <label className="alan">Yanlış
          <input className="girdi" name="wrong" type="number" min={0} max={10000} inputMode="numeric" placeholder="0" />
        </label>
        <label className="alan">Boş
          <input className="girdi" name="blank" type="number" min={0} max={10000} inputMode="numeric" placeholder="kalan" />
        </label>
      </div>
      <p className="m-0 text-xs text-soluk">Soru sayısını boş bırakırsanız doğru + yanlış + boş toplamı alınır. Boş alanını boş bırakırsanız kalan sorular boş sayılır.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</button>
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
