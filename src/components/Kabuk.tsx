"use client";

import { usePathname } from "next/navigation";
import YanMenu from "@/components/YanMenu";
import { cikisYap } from "@/app/giris/actions";

// Giriş sayfası dışındaki bütün sayfalarda menü ve içerik alanı.
export default function Kabuk({ children }: { children: React.ReactNode }) {
  const yol = usePathname();
  if (yol.startsWith("/giris")) return <>{children}</>;
  return (
    <div className="flex flex-col md:flex-row min-h-screen">
      <aside className="bg-lacivert md:w-[240px] md:shrink-0">
        <YanMenu cikis={cikisYap} />
      </aside>
      <main className="grow min-w-0 px-4 py-6 md:px-8 md:py-7 flex flex-col gap-5">{children}</main>
    </div>
  );
}
