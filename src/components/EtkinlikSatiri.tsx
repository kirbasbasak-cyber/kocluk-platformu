import Link from "next/link";
import { ETKINLIK_TURLERI, type Etkinlik } from "@/lib/takvim";
import HatirlatmaIslemleri from "@/components/HatirlatmaIslemleri";

export const gunYaz = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${iso}T00:00:00Z`));

export default function EtkinlikSatiri({ e, gunGoster }: { e: Etkinlik; gunGoster?: boolean }) {
  const t = ETKINLIK_TURLERI[e.tur];
  const tamam = e.hatirlatma?.tamam;
  return (
    <li className="flex flex-wrap items-center gap-x-2.5 gap-y-1 py-2 border-t border-cizgi first:border-t-0">
      <span className={`etiket ${t.etiket}`}>{t.ad}</span>
      <span className="text-xs text-soluk tabular-nums">{[gunGoster ? gunYaz(e.tarih) : null, e.saat].filter(Boolean).join(" · ")}</span>
      <span className={`text-sm font-semibold ${tamam ? "line-through text-soluk" : ""}`}>{e.baslik}</span>
      {e.ogrenci && (e.yol ? <Link href={e.yol} className="text-sm">{e.ogrenci}</Link> : <span className="text-sm">{e.ogrenci}</span>)}
      {e.hatirlatma && <span className="ml-auto"><HatirlatmaIslemleri id={e.hatirlatma.id} tamam={!!tamam} baslik={e.baslik} /></span>}
    </li>
  );
}

