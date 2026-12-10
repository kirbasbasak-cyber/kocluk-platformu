import YanMenu from "@/components/YanMenu";
import { cikisYap } from "@/app/giris/actions";

export default function PanelDuzeni({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap min-h-screen">
      <aside className="bg-lacivert grow basis-[220px] md:max-w-[240px]">
        <YanMenu cikis={cikisYap} />
      </aside>
      <main className="grow-[999] basis-[560px] min-w-0 px-4 py-6 md:px-8 md:py-7 flex flex-col gap-5">{children}</main>
    </div>
  );
}
