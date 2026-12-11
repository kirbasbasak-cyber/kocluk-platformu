"use client";

import { useState, useTransition } from "react";
import { gorevGuncelle, gorevSil } from "@/app/ogrenciler/[id]/program/actions";
import GorevFormu from "@/components/GorevFormu";
import { DURUMLAR, gerceklesen, type Gorev, type GorevDurumu } from "@/lib/program";
import { sure } from "@/lib/hafta";
import type { DersSecenegi } from "@/lib/dersler";

const tamSayiVeyaBos = (v: string) => (v.trim() === "" ? null : Number(v));

export default function GorevSatiri({ ogrenciId, g, ders, konu, silinebilir = true, hafta, dersler, duzenlenebilir = false }: {
  ogrenciId: string; g: Gorev; ders: string; konu: string | null; silinebilir?: boolean;
  hafta?: string; dersler?: DersSecenegi[]; duzenlenebilir?: boolean;
}) {
  const [bekliyor, baslat] = useTransition();
  const [hata, setHata] = useState("");
  const [duzen, setDuzen] = useState(false);
  const [dk, setDk] = useState(g.actual_minutes?.toString() ?? "");
  const [soru, setSoru] = useState(g.actual_questions?.toString() ?? "");
  const otomatik = gerceklesen({ ...g, actual_minutes: null, actual_questions: null });
  const gercekGirilir = g.status === "tamamlandi" || g.status === "kismen";

  if (duzen && dersler && hafta) {
    return (
      <li className="p-3 rounded-lg border border-cizgi">
        <GorevFormu ogrenciId={ogrenciId} hafta={hafta} dersler={dersler} varsayilanGun={g.day_index} kayit={g} onKapat={() => setDuzen(false)} />
      </li>
    );
  }

  const kaydet = (status: GorevDurumu, d = dk, s = soru) => {
    const actual_minutes = tamSayiVeyaBos(d), actual_questions = tamSayiVeyaBos(s);
    if ([actual_minutes, actual_questions].some((n) => n != null && (!Number.isInteger(n) || n < 0))) {
      setHata("Gerçekleşen değerler 0 veya pozitif tam sayı olmalı.");
      return;
    }
    setHata("");
    baslat(async () => {
      const r = await gorevGuncelle(ogrenciId, g.id, { status, actual_minutes, actual_questions });
      if (r.hata) setHata(r.hata);
    });
  };

  const hedef = [g.target_questions ? `${g.target_questions} soru` : null, g.target_minutes ? sure(g.target_minutes) : null].filter(Boolean).join(" · ");

  return (
    <li className={`flex flex-col gap-2 p-3 rounded-lg border border-cizgi ${bekliyor ? "opacity-60" : ""}`}>
      <div className="flex justify-between gap-2 items-start">
        <div className="min-w-0 flex flex-col">
          <b className="text-sm">{ders}</b>
          {konu && <span className="text-[13px]">{konu}</span>}
          <span className="text-xs text-soluk">{g.description}{hedef && ` · ${hedef}`}</span>
        </div>
        {g.is_review && <span className="etiket bg-[#EAF0FA] text-lacivert shrink-0">Tekrar</span>}
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <select
          aria-label={`${ders} görevinin durumu`}
          className={`min-h-9 px-2 rounded-full text-xs font-semibold border-0 cursor-pointer ${DURUMLAR[g.status].sinif}`}
          value={g.status}
          disabled={bekliyor}
          onChange={(e) => { const s = e.target.value as GorevDurumu; if (s === "planlandi" || s === "yapilmadi") { setDk(""); setSoru(""); kaydet(s, "", ""); } else kaydet(s); }}
        >
          {Object.entries(DURUMLAR).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}
        </select>
        <span className="ml-auto flex items-center gap-2">
          {duzenlenebilir && dersler && hafta && <button
            type="button"
            className="text-xs text-soluk hover:text-lacivert bg-transparent border-0 cursor-pointer min-h-9 px-1"
            disabled={bekliyor}
            onClick={() => setDuzen(true)}
          >Düzenle</button>}
          {silinebilir && <button
            type="button"
            className="text-xs text-soluk hover:text-hata bg-transparent border-0 cursor-pointer min-h-9 px-1"
            disabled={bekliyor}
            onClick={() => { if (confirm("Bu görev silinsin mi?")) baslat(async () => { const r = await gorevSil(ogrenciId, g.id); if (r.hata) setHata(r.hata); }); }}
          >Sil</button>}
        </span>
      </div>
      {gercekGirilir && (
        <div className="flex flex-wrap gap-2 items-end">
          <label className="alan text-xs w-24">Gerçek süre (dk)
            <input className="girdi min-h-9 text-sm" type="number" min={0} inputMode="numeric" value={dk} placeholder={String(otomatik.dakika)}
              onChange={(e) => setDk(e.target.value)} onBlur={() => dk !== (g.actual_minutes?.toString() ?? "") && kaydet(g.status)} />
          </label>
          <label className="alan text-xs w-24">Çözülen soru
            <input className="girdi min-h-9 text-sm" type="number" min={0} inputMode="numeric" value={soru} placeholder={String(otomatik.soru)}
              onChange={(e) => setSoru(e.target.value)} onBlur={() => soru !== (g.actual_questions?.toString() ?? "") && kaydet(g.status)} />
          </label>
          <span className="text-[11px] text-soluk pb-2">Boş bırakılırsa {g.status === "kismen" ? "hedefin yarısı" : "hedef"} sayılır.</span>
        </div>
      )}
      {hata && <p role="alert" className="m-0 text-xs font-semibold text-hata">{hata}</p>}
    </li>
  );
}
