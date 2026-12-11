"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { gorevEkle, gorevIcerikGuncelle, type IslemSonucu } from "@/app/ogrenciler/[id]/program/actions";
import { GUNLER } from "@/lib/hafta";
import type { Gorev } from "@/lib/program";
import type { DersSecenegi } from "@/lib/dersler";
const CALISMA_TURLERI = ["Konu anlatımı", "Soru çözümü", "Konu + soru", "Tekrar", "Deneme", "Deneme analizi"];

export default function GorevFormu({ ogrenciId, hafta, dersler, varsayilanGun, kayit, onKapat }: {
  ogrenciId: string; hafta: string; dersler: DersSecenegi[]; varsayilanGun: number;
  kayit?: Gorev; onKapat?: () => void;
}) {
  const duzenle = Boolean(kayit);
  const eylem = duzenle
    ? gorevIcerikGuncelle.bind(null, ogrenciId, kayit!.id)
    : gorevEkle.bind(null, ogrenciId, hafta);
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(eylem, {});
  const [dersId, setDersId] = useState(kayit?.subject_id ?? "");
  const konular = dersler.find((d) => d.id === dersId)?.konular ?? [];

  // Düzenleme kaydedilince formu kapat.
  useEffect(() => {
    if (duzenle && durum.tamam && onKapat) onKapat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durum.tamam]);

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); const veri = new FormData(e.currentTarget); startTransition(() => gonder(veri)); }}
      className={duzenle ? "flex flex-col gap-3" : "kart"}
    >
      <h2 className="m-0 text-base font-semibold">{duzenle ? "Görevi düzenle" : "Görev ekle"}</h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        <label className="alan">Gün
          <select className="girdi" name="day_index" defaultValue={kayit?.day_index ?? varsayilanGun}>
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
          <select className="girdi" name="topic_id" defaultValue={kayit?.topic_id ?? ""} key={dersId} disabled={!konular.length}>
            <option value="">{dersId ? "Genel (konu seçilmedi)" : "Önce ders seçin"}</option>
            {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        <label className="alan">Yapılacak çalışma *
          <input className="girdi" name="description" list="calisma-turleri" maxLength={200} required placeholder="Örn. Soru çözümü" defaultValue={kayit?.description ?? ""} />
          <datalist id="calisma-turleri">{CALISMA_TURLERI.map((t) => <option key={t} value={t} />)}</datalist>
        </label>
        <label className="alan">Soru hedefi
          <input className="girdi" name="target_questions" type="number" min={0} max={10000} inputMode="numeric" placeholder="0" defaultValue={kayit?.target_questions || ""} />
        </label>
        <label className="alan">Süre (dakika)
          <input className="girdi" name="target_minutes" type="number" min={0} max={10000} step={5} inputMode="numeric" placeholder="0" defaultValue={kayit?.target_minutes || ""} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm min-h-10 self-start cursor-pointer">
        <input type="checkbox" name="is_review" className="w-5 h-5" defaultChecked={kayit?.is_review ?? false} /> Tekrar görevi
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : duzenle ? "Güncelle" : "Görevi ekle"}</button>
        {duzenle && onKapat && <button type="button" className="btn" onClick={onKapat} disabled={bekliyor}>Vazgeç</button>}
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && !duzenle && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
