"use client";

import { startTransition, useActionState, useState } from "react";
import { gorevEkle, type IslemSonucu } from "@/app/ogrenciler/[id]/program/actions";
import { GUNLER } from "@/lib/hafta";

export type DersSecenegi = { id: string; ad: string; konular: { id: string; ad: string }[] };
const CALISMA_TURLERI = ["Konu anlatımı", "Soru çözümü", "Konu + soru", "Tekrar", "Deneme", "Deneme analizi"];

export default function GorevFormu({ ogrenciId, hafta, dersler, varsayilanGun }: {
  ogrenciId: string; hafta: string; dersler: DersSecenegi[]; varsayilanGun: number;
}) {
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(gorevEkle.bind(null, ogrenciId, hafta), {});
  const [dersId, setDersId] = useState("");
  const konular = dersler.find((d) => d.id === dersId)?.konular ?? [];

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); const veri = new FormData(e.currentTarget); startTransition(() => gonder(veri)); }}
      className="kart"
    >
      <h2 className="m-0 text-base font-semibold">Görev ekle</h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        <label className="alan">Gün
          <select className="girdi" name="day_index" defaultValue={varsayilanGun}>
            {GUNLER.map((g, i) => <option key={g} value={i}>{g}</option>)}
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
        <label className="alan">Yapılacak çalışma *
          <input className="girdi" name="description" list="calisma-turleri" maxLength={200} required placeholder="Örn. Soru çözümü" />
          <datalist id="calisma-turleri">{CALISMA_TURLERI.map((t) => <option key={t} value={t} />)}</datalist>
        </label>
        <label className="alan">Soru hedefi
          <input className="girdi" name="target_questions" type="number" min={0} max={10000} inputMode="numeric" placeholder="0" />
        </label>
        <label className="alan">Süre (dakika)
          <input className="girdi" name="target_minutes" type="number" min={0} max={10000} step={5} inputMode="numeric" placeholder="0" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm min-h-10 self-start cursor-pointer">
        <input type="checkbox" name="is_review" className="w-5 h-5" /> Tekrar görevi
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Ekleniyor…" : "Görevi ekle"}</button>
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
