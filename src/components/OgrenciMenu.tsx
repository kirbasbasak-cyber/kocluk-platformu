"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  { href: "/ben", etiket: "Program" },
  { href: "/ben/calisma", etiket: "Çalışma" },
  { href: "/ben/denemeler", etiket: "Deneme" },
  { href: "/ben/hedefler", etiket: "Hedef" },
];

export default function OgrenciMenu({ cikis }: { cikis: () => Promise<void> }) {
  const yol = usePathname();
  return (
    <nav aria-label="Öğrenci menüsü" className="max-w-5xl mx-auto flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 text-white">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-lg bg-white text-lacivert flex items-center justify-center font-bold text-sm">BK</div>
        <span className="font-bold text-[15px] leading-tight">Başak Kırbaş<span className="hidden sm:inline font-normal text-[#B9C6DD]"> · Eğitim Koçluğu</span></span>
      </div>
      <form action={cikis} className="ml-auto sm:order-last">
        <button className="text-sm text-[#B9C6DD] hover:text-white bg-transparent border-0 cursor-pointer min-h-10 px-2">Çıkış yap</button>
      </form>
      <div className="flex gap-1 order-last w-full overflow-x-auto sm:order-none sm:w-auto sm:ml-4">
        {MENU.map((m) => {
          const aktif = m.href === "/ben" ? yol === "/ben" : yol.startsWith(m.href);
          return (
            <Link key={m.href} href={m.href} aria-current={aktif ? "page" : undefined}
              className={`flex items-center whitespace-nowrap min-h-10 px-3 rounded-lg text-[15px] text-white no-underline ${aktif ? "bg-lacivert-2 font-semibold" : "hover:bg-white/10"}`}>
              {m.etiket}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
