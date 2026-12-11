"use client";

import { useState, useTransition } from "react";
import { davetBaglantisiOlustur, ogrenciGirisiniKapat, type DavetSonucu } from "@/app/ogrenciler/[id]/giris/actions";

export default function OgrenciGirisKarti({ ogrenciId, ad, durum, hesapEposta, sonGiris, rizaGerekli, arsivde }: {
  ogrenciId: string; ad: string;
  durum: "kapali" | "bekliyor" | "aktif";
  hesapEposta: string | null; sonGiris: string | null;
  /** Veli rızası da öğrenci rızası da kayıtlı değilse true. */
  rizaGerekli: boolean; arsivde: boolean;
}) {
  const [bekliyor, baslat] = useTransition();
  const [sonuc, setSonuc] = useState<DavetSonucu>({});
  const [riza, setRiza] = useState(false);
  const [kopyalandi, setKopyalandi] = useState(false);

  const olustur = () => {
    setKopyalandi(false);
    baslat(async () => setSonuc(await davetBaglantisiOlustur(ogrenciId, riza)));
  };
  const kapat = () => {
    if (!confirm(`${ad} için giriş kapatılsın mı? Öğrencinin girdiği kayıtlar silinmez.`)) return;
    baslat(async () => setSonuc(await ogrenciGirisiniKapat(ogrenciId)));
  };
  const mesaj = sonuc.baglanti
    ? `Merhaba ${ad}, koçluk platformuna giriş için şifreni bu bağlantıdan belirle (24 saat geçerli, tek kullanımlık): ${sonuc.baglanti}`
    : "";

  return (
    <section className="kart" aria-labelledby="giris-baslik">
      <h2 id="giris-baslik" className="m-0 text-base font-semibold">Öğrenci girişi</h2>
      <p className="m-0 text-sm">
        {durum === "kapali" && "Kapalı. Öğrenci siteye giremiyor."}
        {durum === "bekliyor" && <>Davet oluşturuldu, öğrenci henüz şifresini belirlemedi.{hesapEposta && <> Hesap: <b>{hesapEposta}</b></>}</>}
        {durum === "aktif" && <>Açık.{hesapEposta && <> Hesap: <b>{hesapEposta}</b></>}{sonGiris && <> · son giriş {sonGiris}</>}</>}
      </p>
      <p className="m-0 text-xs text-soluk">
        Öğrenci yalnızca kendi haftalık programını, çalışma kayıtlarını, denemelerini ve hedeflerini görür; görevlerini işaretler, çalışma ve deneme girer.
        Görüşme notlarınızı, özel notları, ödemeleri, veli bilgilerini ve diğer öğrencileri göremez.
      </p>

      {!arsivde && (
        <>
          {rizaGerekli && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="w-[18px] h-[18px] mt-0.5 accent-lacivert" checked={riza} onChange={(e) => setRiza(e.target.checked)} />
              <span>Öğrenci 18 yaşında veya büyük ve açık rızası alındı. (18 yaşından küçükse önce Düzenle&apos;den velinin açık rızasını kaydedin.)</span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ana" disabled={bekliyor} onClick={olustur}>
              {bekliyor ? "Hazırlanıyor…" : durum === "kapali" ? "Giriş aç ve davet bağlantısı oluştur" : "Yeni şifre belirleme bağlantısı oluştur"}
            </button>
            {durum !== "kapali" && <button type="button" className="btn" disabled={bekliyor} onClick={kapat}>Girişi kapat</button>}
          </div>
        </>
      )}

      {sonuc.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{sonuc.hata}</p>}
      {sonuc.tamam && <p role="status" className="m-0 text-sm font-semibold text-iyi">{sonuc.tamam}</p>}
      {sonuc.baglanti && (
        <div className="flex flex-col gap-2 rounded-lg bg-zemin p-3">
          <label className="alan text-xs">Bağlantı (24 saat geçerli, tek kullanımlık)
            <input className="girdi text-xs" readOnly value={sonuc.baglanti} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={async () => { await navigator.clipboard.writeText(mesaj); setKopyalandi(true); }}>
              {kopyalandi ? "Kopyalandı" : "Mesajı kopyala"}
            </button>
            <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(mesaj)}`} target="_blank" rel="noopener noreferrer">WhatsApp ile gönder</a>
          </div>
          <p className="m-0 text-xs text-soluk">Bağlantıyı yalnızca öğrenciye gönderin: bağlantıyı açan kişi bu hesabın şifresini belirler. Süresi dolarsa yeni bağlantı oluşturun.</p>
        </div>
      )}
    </section>
  );
}
