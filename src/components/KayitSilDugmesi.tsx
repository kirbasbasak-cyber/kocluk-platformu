"use client";

import { useTransition } from "react";
import { calismaSil } from "@/app/ogrenciler/[id]/gunluk/actions";

export default function KayitSilDugmesi({ ogrenciId, kayitId }: { ogrenciId: string; kayitId: string }) {
  const [bekliyor, baslat] = useTransition();
  return (
    <button
      type="button"
      className="text-xs text-soluk hover:text-hata bg-transparent border-0 cursor-pointer min-h-9 px-1 disabled:opacity-50"
      disabled={bekliyor}
      onClick={() => {
        if (!confirm("Bu çalışma kaydı silinsin mi?")) return;
        baslat(async () => { const r = await calismaSil(ogrenciId, kayitId); if (r.hata) alert(r.hata); });
      }}
    >{bekliyor ? "Siliniyor…" : "Sil"}</button>
  );
}
