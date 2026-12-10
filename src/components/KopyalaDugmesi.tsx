"use client";

import { useState, useTransition } from "react";
import { oncekiHaftayiKopyala } from "@/app/ogrenciler/[id]/program/actions";

export default function KopyalaDugmesi({ ogrenciId, hafta }: { ogrenciId: string; hafta: string }) {
  const [bekliyor, baslat] = useTransition();
  const [mesaj, setMesaj] = useState<{ hata?: string; tamam?: string }>({});
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn" disabled={bekliyor}
        onClick={() => baslat(async () => setMesaj(await oncekiHaftayiKopyala(ogrenciId, hafta)))}>
        {bekliyor ? "Kopyalanıyor…" : "Önceki haftayı kopyala"}
      </button>
      {mesaj.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{mesaj.hata}</p>}
    </div>
  );
}
