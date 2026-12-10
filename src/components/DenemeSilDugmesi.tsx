"use client";

import { useTransition } from "react";
import { denemeSil } from "@/app/ogrenciler/[id]/denemeler/actions";

export default function DenemeSilDugmesi({ ogrenciId, denemeId, ad }: { ogrenciId: string; denemeId: string; ad: string }) {
  const [bekliyor, baslat] = useTransition();
  return (
    <button
      type="button"
      className="text-xs text-soluk hover:text-hata bg-transparent border-0 cursor-pointer min-h-9 px-1 disabled:opacity-50"
      disabled={bekliyor}
      aria-label={`${ad} denemesini sil`}
      onClick={() => {
        if (!confirm(`"${ad}" denemesi ve ders sonuçları silinsin mi?`)) return;
        baslat(async () => { const r = await denemeSil(ogrenciId, denemeId); if (r.hata) alert(r.hata); });
      }}
    >{bekliyor ? "Siliniyor…" : "Sil"}</button>
  );
}
