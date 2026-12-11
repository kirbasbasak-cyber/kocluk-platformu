"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { calismaEkle, calismaGuncelle, type IslemSonucu } from "@/app/ogrenciler/[id]/gunluk/actions";
import { TURLER, type CalismaKaydi } from "@/lib/gunluk";
import type { DersSecenegi } from "@/lib/dersler";

export default function CalismaFormu({ ogrenciId, tarih, enGec, dersler, kayit, onKapat }: {
  ogrenciId: string; tarih: string; enGec: string; dersler: DersSecenegi[];
  kayit?: CalismaKaydi; onKapat?: () => void;
}) {
  const duzenle = Boolean(kayit);
  const eylem = duzenle
    ? calismaGuncelle.bind(null, ogrenciId, kayit!.id)
    : calismaEkle.bind(null, ogrenciId);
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
      onSubmit={(e) => {
        e.preventDefault();
        const veri = new FormData(e.currentTarget);
        startTransition(() => gonder(veri));
      }}
      className={duzenle ? "flex flex-col gap-3" : "kart"}
    >
      <h2 className="m-0 text-base font-semibold">{duzenle ? "Çalışma kaydını düzenle" : "Çalışma kaydı ekle"}</h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
        <label className="alan">Tarih
          <input className="girdi" type="date" name="studied_on" defaultValue={kayit?.studied_on ?? tarih} max={enGec} required key={kayit?.id ?? tarih} />
        </label>
        <label className="alan">Çalışma türü
          <select className="girdi" name="kind" defaultValue={kayit?.kind ?? "soru"}>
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
          <select className="girdi" name="topic_id" defaultValue={kayit?.topic_id ?? ""} key={dersId} disabled={!konular.length}>
            <option value="">{dersId ? "Genel (konu seçilmedi)" : "Önce ders seçin"}</option>
            {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        <label className="alan">Süre (dakika)
          <input className="girdi" name="minutes" type="number" min={0} max={10000} step={5} inputMode="numeric" placeholder="0" defaultValue={kayit?.minutes || ""} />
        </label>
      </div>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(110px,1fr))]">
        <label className="alan">Soru sayısı
          <input className="girdi" name="question_count" type="number" min={0} max={10000} inputMode="numeric" placeholder="D+Y+B" defaultValue={kayit?.question_count || ""} />
        </label>
        <label className="alan">Doğru
          <input className="girdi" name="correct" type="number" min={0} max={10000} inputMode="numeric" placeholder="0" defaultValue={kayit?.correct || ""} />
        </label>
        <label className="alan">Yanlış
          <input className="girdi" name="wrong" type="number" min={0} max={10000} inputMode="numeric" placeholder="0" defaultValue={kayit?.wrong || ""} />
        </label>
        <label className="alan">Boş
          <input className="girdi" name="blank" type="number" min={0} max={10000} inputMode="numeric" placeholder="kalan" defaultValue={kayit?.blank || ""} />
        </label>
      </div>
      <p className="m-0 text-xs text-soluk">Soru sayısını boş bırakırsanız doğru + yanlış + boş toplamı alınır. Boş alanını boş bırakırsanız kalan sorular boş sayılır.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : duzenle ? "Güncelle" : "Kaydet"}</button>
        {duzenle && onKapat && <button type="button" className="btn" onClick={onKapat} disabled={bekliyor}>Vazgeç</button>}
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && !duzenle && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
