"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { hedefEkle, type IslemSonucu } from "@/app/ogrenciler/[id]/hedefler/actions";
import { METRIKLER, VADELER, type Metrik } from "@/lib/hedef";

export type FormOturumu = { id: string; code: string; dersler: { id: string; ad: string }[] };

/** Hedef türüne göre önerilen cümle: "TYT Matematik netini 22'ye çıkarmak" gibi. */
function oneri(m: Metrik, oturum?: FormOturumu, ders?: string, hedef?: string): string {
  const h = hedef?.trim() || "…";
  switch (m) {
    case "net": return `${oturum?.code ?? ""}${ders ? ` ${ders}` : ""} netini ${h} yapmak`.trim();
    case "puan": return oturum ? `${oturum.code} puanını ${h} yapmak` : `Puanı ${h} yapmak`;
    case "siralama": return oturum ? `${oturum.code} sıralamasını ${h} veya daha iyiye getirmek` : `Sıralamayı ${h} veya daha iyiye getirmek`;
    case "haftalik_soru": return `Haftada ${h} soru çözmek`;
    case "gunluk_sure": return `Günde ortalama ${h} dakika çalışmak`;
    case "eksik_konu": return h === "0" || h === "…" ? "Eksik konuları tamamlamak" : `Eksik konu sayısını ${h} konuya indirmek`;
  }
}

export default function HedefFormu({ ogrenciId, oturumlar }: { ogrenciId: string; oturumlar: FormOturumu[] }) {
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(hedefEkle.bind(null, ogrenciId), {});
  const [metrik, setMetrik] = useState<Metrik>("net");
  const [oturumId, setOturumId] = useState(oturumlar[0]?.id ?? "");
  const [dersId, setDersId] = useState("");
  const [hedef, setHedef] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (durum.tamam) { formRef.current?.reset(); setHedef(""); setDersId(""); }
  }, [durum]);

  const oturumGerekli = metrik === "net";
  const oturumVar = ["net", "puan", "siralama"].includes(metrik);
  const oturum = oturumlar.find((o) => o.id === oturumId);
  const ders = oturum?.dersler.find((d) => d.id === dersId)?.ad;
  const onerilen = oneri(metrik, oturumVar && oturumId ? oturum : undefined, metrik === "net" ? ders : undefined, hedef);

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        const v = new FormData(e.currentTarget);
        if (!String(v.get("title") ?? "").trim()) v.set("title", onerilen);
        startTransition(() => gonder(v));
      }}
      className="kart"
      aria-labelledby="hedef-form-baslik"
    >
      <h2 id="hedef-form-baslik" className="m-0 text-base font-semibold">Hedef ekle</h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        <label className="alan">Hedef türü
          <select className="girdi" name="metric" value={metrik} onChange={(e) => setMetrik(e.target.value as Metrik)}>
            {Object.entries(METRIKLER).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}
          </select>
        </label>
        {oturumVar && (
          <label className="alan">Oturum{oturumGerekli ? " *" : ""}
            <select className="girdi" name="section_id" value={oturumId} onChange={(e) => { setOturumId(e.target.value); setDersId(""); }}>
              {!oturumGerekli && <option value="">Tüm denemeler</option>}
              {oturumlar.map((o) => <option key={o.id} value={o.id}>{o.code}</option>)}
            </select>
          </label>
        )}
        {metrik === "net" && (
          <label className="alan">Ders
            <select className="girdi" name="subject_id" value={dersId} onChange={(e) => setDersId(e.target.value)}>
              <option value="">Toplam net</option>
              {oturum?.dersler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
            </select>
          </label>
        )}
        <label className="alan">Vade
          <select className="girdi" name="term" defaultValue="kisa">
            {Object.entries(VADELER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <p className="m-0 text-xs text-soluk">Güncel değer: {METRIKLER[metrik].aciklama}.</p>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
        <label className="alan">Başlangıç değeri
          <input className="girdi" name="start_value" inputMode="decimal" placeholder="boş: bugünkü değer" />
        </label>
        <label className="alan">Hedef değer *
          <input className="girdi" name="target_value" inputMode="decimal" required value={hedef} onChange={(e) => setHedef(e.target.value)} />
        </label>
        <label className="alan">Hedef tarihi
          <input className="girdi" type="date" name="due_on" />
        </label>
      </div>
      <label className="alan">Hedef cümlesi
        <input className="girdi" name="title" maxLength={160} placeholder={onerilen} />
      </label>
      <p className="m-0 text-xs text-soluk">Cümleyi boş bırakırsanız gri yazıdaki öneri kullanılır. Başlangıç değerini boş bırakırsanız verilerden bugünkü değer alınır.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Hedefi ekle"}</button>
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
