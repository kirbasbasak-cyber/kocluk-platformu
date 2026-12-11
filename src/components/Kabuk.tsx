"use client";

import { usePathname } from "next/navigation";
import YanMenu from "@/components/YanMenu";
import OgrenciMenu from "@/components/OgrenciMenu";
import { cikisYap } from "@/app/giris/actions";

// Koç sayfalarında yan menü, öğrenci panelinde üst menü; giriş ve şifre sayfalarında menü yok.
export default function Kabuk({ children }: { children: React.ReactNode }) {
  const yol = usePathname();
  if (["/giris", "/davet", "/sifre-belirle"].some((p) => yol.startsWith(p))) return <>{children}</>;
  if (yol === "/ben" || yol.startsWith("/ben/")) {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="bg-lacivert"><OgrenciMenu cikis={cikisYap} /></header>
        <main className="w-full max-w-5xl mx-auto grow min-w-0 px-4 py-6 md:px-8 flex flex-col gap-5">{children}</main>
      </div>
    );
  }
  return (
    <div className="flex flex-col md:flex-row min-h-screen">
      <aside className="bg-lacivert md:w-[240px] md:shrink-0">
        <YanMenu cikis={cikisYap} />
      </aside>
      <main className="grow min-w-0 px-4 py-6 md:px-8 md:py-7 flex flex-col gap-5">{children}</main>
    </div>
  );
}
