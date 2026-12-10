import { kisaTarih } from "@/lib/hafta";
import { degerYaz, type Metrik, type Nokta } from "@/lib/hedef";

/** Hedefin zaman içindeki değeri: tek seri, hedef kesikli çizgi. Sıralamada eksen ters çevrilir (yukarı = iyi). */
export default function HedefGrafigi({ seri, hedef, metrik, baslik }: { seri: Nokta[]; hedef: number; metrik: Metrik; baslik: string }) {
  const G = 300, Y = 100, sol = 6, sag = 46, ust = 16, alt = 22;
  const degerler = [...seri.map((n) => n.deger), hedef];
  let enAz = Math.min(...degerler), enCok = Math.max(...degerler);
  if (metrik !== "siralama") enAz = Math.min(0, enAz);
  if (enCok === enAz) enCok = enAz + 1;
  const ters = metrik === "siralama";
  const x = (i: number) => sol + (seri.length === 1 ? (G - sol - sag) / 2 : (i * (G - sol - sag)) / (seri.length - 1));
  const y = (v: number) => {
    const o = (v - enAz) / (enCok - enAz);
    return ust + (ters ? o : 1 - o) * (Y - ust - alt);
  };
  const yol = seri.map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(n.deger).toFixed(1)}`).join(" ");
  const son = seri.at(-1)!;
  // Son değerin yazısı hedef çizgisine çok yakınsa noktanın altına yazılır.
  const yakin = Math.abs(y(son.deger) - y(hedef)) < 16;
  const etiketY = yakin ? y(son.deger) + 16 : y(son.deger) - 8;
  return (
    <svg viewBox={`0 0 ${G} ${Y}`} className="w-full h-auto" role="img"
      aria-label={`${baslik}: ${seri.map((n) => `${kisaTarih(n.etiket)} ${degerYaz(metrik, n.deger)}`).join(", ")}. Hedef ${degerYaz(metrik, hedef)}`}>
      <line x1={sol} x2={G - sag} y1={Y - alt} y2={Y - alt} stroke="#E1E6EE" />
      <line x1={sol} x2={G - sag} y1={y(hedef)} y2={y(hedef)} stroke="#5B6778" strokeWidth={1.25} strokeDasharray="4 3" />
      <text x={G - sag + 4} y={y(hedef) + 4} fontSize={11} fontWeight={600} fill="#5B6778">Hedef</text>
      <path d={yol} fill="none" stroke="#13294B" strokeWidth={2} strokeLinejoin="round" />
      {seri.map((n, i) => <circle key={i} cx={x(i)} cy={y(n.deger)} r={i === seri.length - 1 ? 3.5 : 2.5} fill="#13294B" />)}
      <text x={x(seri.length - 1)} y={Math.min(etiketY, Y - alt - 4)} textAnchor="end" fontSize={12} fontWeight={700} fill="#0F1B2D">{degerYaz(metrik, son.deger)}</text>
      <text x={sol} y={Y - 5} fontSize={11} fill="#5B6778">{kisaTarih(seri[0].etiket)}</text>
      <text x={G - sag} y={Y - 5} textAnchor="end" fontSize={11} fill="#5B6778">{kisaTarih(son.etiket)}</text>
    </svg>
  );
}
