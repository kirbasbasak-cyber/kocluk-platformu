"use client";

import { useTransition } from "react";

/** Onay soran silme düğmesi. "islem" bağlanmış bir sunucu işlemidir. */
export default function SilDugmesi({ islem, soru, etiket }: {
  islem: () => Promise<{ hata?: string }>; soru: string; etiket: string;
}) {
  const [bekliyor, baslat] = useTransition();
  return (
    <button
      type="button"
      className="text-xs text-soluk hover:text-hata bg-transparent border-0 cursor-pointer min-h-9 px-1 disabled:opacity-50"
      disabled={bekliyor}
      aria-label={etiket}
      onClick={() => {
        if (!confirm(soru)) return;
        baslat(async () => { const r = await islem(); if (r.hata) alert(r.hata); });
      }}
    >{bekliyor ? "Siliniyor…" : "Sil"}</button>
  );
}
