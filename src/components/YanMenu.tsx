"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  { href: "/", etiket: "Ana ekran" },
  { href: "/ogrenciler", etiket: "Öğrenciler" },
  { href: "/denemeler", etiket: "Deneme merkezi" },
  { href: "/takvim", etiket: "Takvim" },
  { href: "/finans", etiket: "Finans" },
  { href: "/ayarlar", etiket: "Ayarlar" },
];
// Henüz yapılmamış modüller: tıklanamaz, "yakında" olarak gösterilir.
const YAKINDA: string[] = [];

export default function YanMenu({ cikis }: { cikis: () => Promise<void> }) {
  const yol = usePathname();
  return (
    <nav aria-label="Ana menü" className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 text-white md:flex-col md:flex-nowrap md:items-stretch md:gap-5 md:p-4">
      <div className="flex items-center gap-2.5 md:px-2">
        <div className="w-9 h-9 rounded-lg bg-white text-lacivert flex items-center justify-center font-bold text-sm">BK</div>
        <div className="flex flex-col leading-tight">
          <span className="font-bold text-[15px]">Başak Kırbaş</span>
          <span className="text-xs text-[#B9C6DD] hidden md:inline">Eğitim Koçluğu</span>
        </div>
      </div>
      <div className="flex gap-1 order-last w-full overflow-x-auto md:order-none md:flex-col">
        {MENU.map((m) => {
          const aktif = m.href === "/" ? yol === "/" : yol.startsWith(m.href);
          return (
            <Link key={m.href} href={m.href} aria-current={aktif ? "page" : undefined}
              className={`flex items-center whitespace-nowrap min-h-10 md:min-h-11 px-3 rounded-lg text-[15px] text-white no-underline ${aktif ? "bg-lacivert-2 font-semibold" : "hover:bg-white/10"}`}>
              {m.etiket}
            </Link>
          );
        })}
        {YAKINDA.map((e) => (
          <span key={e} className="hidden md:flex items-center justify-between min-h-10 px-3 text-[15px] text-[#93A4C3]">
            {e}<span className="text-[11px]">yakında</span>
          </span>
        ))}
      </div>
      <form action={cikis} className="ml-auto md:ml-0 md:px-1">
        <button className="text-sm text-[#B9C6DD] hover:text-white bg-transparent border-0 cursor-pointer min-h-10 px-2">Çıkış yap</button>
      </form>
    </nav>
  );
}
