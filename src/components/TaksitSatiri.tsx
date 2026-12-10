"use client";

import { startTransition, useActionState, useEffect, useState, useTransition } from "react";
import { odemeGeriAl, odemeKaydet, taksitDuzenle, type IslemSonucu } from "@/app/ogrenciler/[id]/odemeler/actions";
import { DURUMLAR, YONTEMLER, kalanTutar, para, taksitDurumu, type Taksit } from "@/lib/odeme";
import { tarih } from "@/lib/tanimlar";

const tutarYaz = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

export default function TaksitSatiri({ ogrenciId, t, bugun }: { ogrenciId: string; t: Taksit; bugun: string }) {
  const [acik, setAcik] = useState<"ode" | "duzenle" | null>(null);
  const [odeDurum, ode, odeniyor] = useActionState<IslemSonucu, FormData>(odemeKaydet.bind(null, ogrenciId, t.id), {});
  const [duzDurum, duzenle, duzenleniyor] = useActionState<IslemSonucu, FormData>(taksitDuzenle.bind(null, ogrenciId, t.id), {});
  const [geriAliniyor, baslat] = useTransition();
  useEffect(() => { if (odeDurum.tamam || duzDurum.tamam) setAcik(null); }, [odeDurum, duzDurum]);

  const durum = taksitDurumu(t, bugun);
  const kalan = kalanTutar(t);
  const gonder = (islem: (f: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => islem(v));
  };
  const dugme = "text-xs font-semibold text-lacivert bg-transparent border-0 cursor-pointer min-h-9 px-1 disabled:opacity-50";

  return (
    <li className="border-t border-cizgi first:border-t-0 py-2.5 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="w-6 text-xs text-soluk tabular-nums">{t.installment_no}.</span>
        <div className="grow min-w-40">
          <b className="text-sm tabular-nums">{para(Number(t.amount))}</b>
          <span className="block text-xs text-soluk">Vade: {tarih(t.due_on)}</span>
        </div>
        <span className={`etiket ${DURUMLAR[durum].sinif}`}>{DURUMLAR[durum].ad}</span>
        {t.paid_on && (
          <span className="text-xs text-soluk basis-full sm:basis-auto">
            {para(Number(t.paid_amount))} ödendi · {tarih(t.paid_on)}{t.method ? ` · ${YONTEMLER[t.method]}` : ""}{kalan > 0 ? ` · kalan ${para(kalan)}` : ""}
          </span>
        )}
        <div className="flex gap-1 ml-auto">
          {kalan > 0 && <button type="button" className={dugme} aria-expanded={acik === "ode"} onClick={() => setAcik(acik === "ode" ? null : "ode")}>Ödeme gir</button>}
          {t.paid_on && (
            <button type="button" className={dugme} disabled={geriAliniyor}
              onClick={() => { if (confirm("Bu taksitin ödeme kaydı silinsin mi?")) baslat(async () => { const r = await odemeGeriAl(ogrenciId, t.id); if (r.hata) alert(r.hata); }); }}>
              Ödemeyi geri al
            </button>
          )}
          <button type="button" className={dugme} aria-expanded={acik === "duzenle"} onClick={() => setAcik(acik === "duzenle" ? null : "duzenle")}>Düzenle</button>
        </div>
      </div>
      {acik === "ode" && (
        <form onSubmit={gonder(ode)} className="rounded-lg bg-zemin p-3 grid gap-2 grid-cols-2 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto] items-end" aria-label={`${t.installment_no}. taksit ödemesi`}>
          <label className="alan text-xs">Tarih
            <input className="girdi" type="date" name="paid_on" defaultValue={bugun} max={bugun} required />
          </label>
          <label className="alan text-xs">Tutar (TL)
            <input className="girdi" name="paid_amount" inputMode="decimal" defaultValue={tutarYaz(kalan)} required />
          </label>
          <label className="alan text-xs">Yöntem
            <select className="girdi" name="method" defaultValue="havale">
              {Object.entries(YONTEMLER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="alan text-xs">Not
            <input className="girdi" name="note" maxLength={300} />
          </label>
          <button className="btn col-span-2 sm:col-span-1" disabled={odeniyor}>{odeniyor ? "…" : "Kaydet"}</button>
          {odeDurum.hata && <p role="alert" className="m-0 col-span-full text-xs font-semibold text-hata">{odeDurum.hata}</p>}
        </form>
      )}
      {acik === "duzenle" && (
        <form onSubmit={gonder(duzenle)} className="rounded-lg bg-zemin p-3 grid gap-2 grid-cols-2 sm:grid-cols-[repeat(2,minmax(0,12rem))_auto] items-end" aria-label={`${t.installment_no}. taksiti düzenle`}>
          <label className="alan text-xs">Vade
            <input className="girdi" type="date" name="due_on" defaultValue={t.due_on} required />
          </label>
          <label className="alan text-xs">Tutar (TL)
            <input className="girdi" name="amount" inputMode="decimal" defaultValue={tutarYaz(Number(t.amount))} required />
          </label>
          <button className="btn col-span-2 sm:col-span-1" disabled={duzenleniyor}>{duzenleniyor ? "…" : "Kaydet"}</button>
          <p className="m-0 col-span-full text-xs text-soluk">Tutarı değiştirirseniz paketin toplam ücreti de buna göre güncellenir.</p>
          {duzDurum.hata && <p role="alert" className="m-0 col-span-full text-xs font-semibold text-hata">{duzDurum.hata}</p>}
        </form>
      )}
    </li>
  );
}
