"use client";

import { useTransition } from "react";
import { hatirlatmaDurumu, hatirlatmaSil } from "@/app/takvim/actions";

/** Hatırlatmayı tamamlandı işaretleme / geri alma ve silme. */
export default function HatirlatmaIslemleri({ id, tamam, baslik }: { id: string; tamam: boolean; baslik: string }) {
  const [bekliyor, baslat] = useTransition();
  const calistir = (f: () => Promise<{ hata?: string }>) => baslat(async () => { const r = await f(); if (r.hata) alert(r.hata); });
  const dugme = "text-xs font-semibold bg-transparent border-0 cursor-pointer min-h-9 px-1 disabled:opacity-50";
  return (
    <span className="inline-flex items-center gap-1 shrink-0">
      <button type="button" className={`${dugme} text-lacivert`} disabled={bekliyor} aria-label={`${baslik}: ${tamam ? "tamamlanmadı olarak işaretle" : "tamamlandı olarak işaretle"}`}
        onClick={() => calistir(() => hatirlatmaDurumu(id, !tamam))}>{tamam ? "Geri al" : "Tamamlandı"}</button>
      <button type="button" className={`${dugme} text-soluk hover:text-hata font-normal`} disabled={bekliyor} aria-label={`${baslik}: sil`}
        onClick={() => { if (confirm("Bu hatırlatma silinsin mi?")) calistir(() => hatirlatmaSil(id)); }}>Sil</button>
    </span>
  );
}
