"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  { href: "/", etiket: "Ana ekran" },
  { href: "/ogrenciler", etiket: "Öğrenciler" },
];
// Henüz yapılmamış modüller: tıklanamaz, "yakında" olarak gösterilir.
const YAKINDA = ["Deneme merkezi", "Takvim", "Finans", "Ayarlar"];

export default function YanMenu({ cikis }: { cikis: () => Promise<void> }) {
  const yol = usePathname();
  return (
    <nav aria-label="Ana menü" className="flex flex-col gap-5 p-4 text-white">
      <div className="flex items-center gap-2.5 px-2">
        <div className="w-9 h-9 rounded-lg bg-white text-lacivert flex items-center justify-center font-bold text-sm">BK</div>
        <div className="flex flex-col leading-tight">
          <span className="font-bold text-[15px]">Başak Kırbaş</span>
          <span className="text-xs text-[#B9C6DD]">Eğitim Koçluğu</span>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        {MENU.map((m) => {
          const aktif = m.href === "/" ? yol === "/" : yol.startsWith(m.href);
          return (
            <Link key={m.href} href={m.href} aria-current={aktif ? "page" : undefined}
              className={`flex items-center min-h-11 px-3 rounded-lg text-[15px] text-white no-underline ${aktif ? "bg-lacivert-2 font-semibold" : "hover:bg-white/10"}`}>
              {m.etiket}
            </Link>
          );
        })}
        {YAKINDA.map((e) => (
          <span key={e} className="flex items-center justify-between min-h-10 px-3 text-[15px] text-[#93A4C3]">
            {e}<span className="text-[11px]">yakında</span>
          </span>
        ))}
      </div>
      <form action={cikis} className="px-1">
        <button className="text-sm text-[#B9C6DD] hover:text-white bg-transparent border-0 cursor-pointer min-h-10 px-2">Çıkış yap</button>
      </form>
    </nav>
  );
}
