import { netYaz } from "@/lib/deneme";

type Nokta = { etiket: string; ad: string; net: number };

/** Toplam net gelişimi: tek seri (lacivert), noktalarda değer, hedef kesikli çizgi. */
export default function NetGrafigi(p: { baslik: string; noktalar: Nokta[]; hedef: number | null; enFazla: number }) {
  // Telefonda dar, masaüstünde geniş çizim: yazı boyutu her ikisinde de okunur kalır.
  return (
    <>
      <div className="md:hidden"><Cizim {...p} G={360} enCokEtiket={4} /></div>
      <div className="hidden md:block"><Cizim {...p} G={640} enCokEtiket={8} /></div>
    </>
  );
}

function Cizim({ baslik, noktalar, hedef, enFazla, G, enCokEtiket }: {
  baslik: string; noktalar: Nokta[]; hedef: number | null; enFazla: number; G: number; enCokEtiket: number;
}) {
  const Y = 220, sol = 36, sag = 24, ust = 24, alt = 34;
  const ustSinir = Math.max(...noktalar.map((n) => n.net), hedef ?? 0, 1);
  // Y ekseni: 0'dan başlar, üst sınır 10'un katına yuvarlanır (en fazla soru sayısı).
  const tepe = Math.min(enFazla, Math.ceil((ustSinir * 1.1) / 10) * 10) || 10;
  const x = (i: number) => sol + (noktalar.length === 1 ? (G - sol - sag) / 2 : (i * (G - sol - sag)) / (noktalar.length - 1));
  const y = (v: number) => ust + (1 - Math.max(0, v) / tepe) * (Y - ust - alt);
  const cizgiler = [0, tepe / 2, tepe];
  const yol = noktalar.map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(n.net).toFixed(1)}`).join(" ");
  const etiketAdim = Math.ceil(noktalar.length / enCokEtiket);

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${G} ${Y}`} className="w-full h-auto" role="img"
        aria-label={`${baslik}: ${noktalar.map((n) => `${n.etiket} ${netYaz(n.net)}`).join(", ")}${hedef != null ? `. Hedef ${netYaz(hedef)}` : ""}`}>
        {cizgiler.map((v) => (
          <g key={v}>
            <line x1={sol} x2={G - sag} y1={y(v)} y2={y(v)} stroke="#E1E6EE" strokeWidth={1} />
            <text x={sol - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill="#5B6778">{netYaz(v)}</text>
          </g>
        ))}
        {hedef != null && hedef <= tepe && (
          <g>
            <line x1={sol} x2={G - sag} y1={y(hedef)} y2={y(hedef)} stroke="#5B6778" strokeWidth={1.5} strokeDasharray="5 4" />
            <text x={G - sag} y={y(hedef) - 6} textAnchor="end" fontSize={11} fontWeight={600} fill="#5B6778">Hedef {netYaz(hedef)}</text>
          </g>
        )}
        <path d={yol} fill="none" stroke="#13294B" strokeWidth={2} strokeLinejoin="round" />
        {noktalar.map((n, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(n.net)} r={4} fill="#13294B" stroke="#fff" strokeWidth={1.5}>
              <title>{`${n.ad} · ${n.etiket}: ${netYaz(n.net)} net`}</title>
            </circle>
            <text x={x(i)} y={y(n.net) - 9} textAnchor="middle" fontSize={11} fontWeight={600} fill="#0F1B2D">{netYaz(n.net)}</text>
            {((i % etiketAdim === 0 && noktalar.length - 1 - i >= etiketAdim / 2) || i === noktalar.length - 1) && (
              <text x={x(i)} y={Y - 12} textAnchor="middle" fontSize={11} fill="#5B6778">{n.etiket}</text>
            )}
          </g>
        ))}
      </svg>
    </figure>
  );
}
