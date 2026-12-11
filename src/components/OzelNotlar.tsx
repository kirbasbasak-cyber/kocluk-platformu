"use client";

import { useEffect, useState, useTransition } from "react";
import { ozelNotEkle, ozelNotGuncelle, ozelNotSil } from "@/app/ogrenciler/[id]/gorusmeler/actions";
import { YINELEME, anahtarTuret, coz, rastgeleTuz, sifrele } from "@/lib/sifre";
import { tarihSaatYaz, type OzelNot } from "@/lib/gorusme";

type Dogrulama = Pick<OzelNot, "ciphertext" | "iv" | "salt" | "kdf_iterations"> | null;
type Acik = { anahtar: CryptoKey; tuz: string; yineleme: number; sifre: string };

/**
 * Şifreli özel notlar. Not şifresi yalnızca bu sayfa açıkken bellekte tutulur;
 * sayfadan çıkınca veya "Kilitle"ye basınca unutulur.
 */
export default function OzelNotlar({ ogrenciId, notlar, dogrulama }: { ogrenciId: string; notlar: OzelNot[]; dogrulama: Dogrulama }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const [cozulmus, setCozulmus] = useState<Record<string, string | null>>({});
  const [hata, setHata] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [yeni, setYeni] = useState("");
  const [duzenId, setDuzenId] = useState<string | null>(null);
  const [duzenMetin, setDuzenMetin] = useState("");
  const [bekliyor, baslat] = useTransition();
  const [aciliyor, setAciliyor] = useState(false);
  const ilkKurulum = !dogrulama;

  // Notlar değiştikçe (ekleme/silme) açık anahtarla çözülür. Farklı tuzlu not için anahtar yeniden türetilir.
  useEffect(() => {
    if (!acik) return;
    let iptal = false;
    (async () => {
      const anahtarlar = new Map<string, CryptoKey>([[`${acik.tuz}:${acik.yineleme}`, acik.anahtar]]);
      const sonuc: Record<string, string | null> = {};
      for (const n of notlar) {
        const k = `${n.salt}:${n.kdf_iterations}`;
        if (!anahtarlar.has(k)) anahtarlar.set(k, await anahtarTuret(acik.sifre, n.salt, n.kdf_iterations));
        try { sonuc[n.id] = await coz(n.ciphertext, n.iv, anahtarlar.get(k)!); } catch { sonuc[n.id] = null; }
      }
      if (!iptal) setCozulmus(sonuc);
    })();
    return () => { iptal = true; };
  }, [acik, notlar]);

  async function ac(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const sifre = String(f.get("sifre") ?? "");
    setHata(""); setMesaj("");
    if (ilkKurulum) {
      if (sifre.length < 10) return setHata("Not şifresi en az 10 karakter olmalı.");
      if (sifre !== String(f.get("sifre2") ?? "")) return setHata("İki şifre aynı değil.");
    }
    setAciliyor(true);
    try {
      const tuz = dogrulama?.salt ?? rastgeleTuz();
      const yineleme = dogrulama?.kdf_iterations ?? YINELEME;
      const anahtar = await anahtarTuret(sifre, tuz, yineleme);
      if (dogrulama) {
        try { await coz(dogrulama.ciphertext, dogrulama.iv, anahtar); } catch { return setHata("Not şifresi yanlış."); }
      }
      setAcik({ anahtar, tuz, yineleme, sifre });
    } finally {
      setAciliyor(false);
    }
  }

  function ekle() {
    if (!acik || !yeni.trim()) return;
    setHata(""); setMesaj("");
    baslat(async () => {
      const { ciphertext, iv } = await sifrele(yeni.trim(), acik.anahtar);
      const r = await ozelNotEkle(ogrenciId, { ciphertext, iv, salt: acik.tuz, kdf_iterations: acik.yineleme });
      if (r.hata) setHata(r.hata); else { setYeni(""); setMesaj(r.tamam ?? ""); }
    });
  }

  function duzenlemeyiKaydet() {
    if (!acik || duzenId == null || !duzenMetin.trim()) return;
    setHata(""); setMesaj("");
    baslat(async () => {
      const { ciphertext, iv } = await sifrele(duzenMetin.trim(), acik.anahtar);
      const r = await ozelNotGuncelle(ogrenciId, duzenId, { ciphertext, iv, salt: acik.tuz, kdf_iterations: acik.yineleme });
      if (r.hata) setHata(r.hata); else { setDuzenId(null); setMesaj(r.tamam ?? ""); }
    });
  }

  return (
    <section className="kart border-cizgi-koyu" aria-labelledby="ozel-baslik">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="ozel-baslik" className="m-0 text-base font-semibold">Özel notlar <span className="font-normal text-soluk text-sm">(şifreli)</span></h2>
        {acik && <button type="button" className="btn" onClick={() => { setAcik(null); setCozulmus({}); setMesaj(""); }}>Kilitle</button>}
      </div>
      <p className="m-0 text-sm text-soluk">
        Psikolojik danışma niteliğindeki notlar akademik kayıtlardan ayrı tutulur. Notlar bu cihazda, yalnızca sizin bildiğiniz
        not şifresiyle şifrelenir; şifre sunucuya gönderilmez. <b className="text-metin">Şifreyi unutursanız bu notlar kimse tarafından açılamaz.</b>
      </p>

      {!acik ? (
        <form onSubmit={ac} className="flex flex-wrap items-end gap-3">
          <label className="alan grow basis-56">{ilkKurulum ? "Yeni not şifresi (en az 10 karakter)" : "Not şifresi"}
            <input className="girdi" type="password" name="sifre" autoComplete={ilkKurulum ? "new-password" : "current-password"} required />
          </label>
          {ilkKurulum && (
            <label className="alan grow basis-56">Not şifresi (tekrar)
              <input className="girdi" type="password" name="sifre2" autoComplete="new-password" required />
            </label>
          )}
          <button className="btn-ana" disabled={aciliyor}>{aciliyor ? "Açılıyor…" : ilkKurulum ? "Şifreyi belirle" : "Notları aç"}</button>
          {ilkKurulum && <p className="m-0 w-full text-xs text-soluk">Bu şifre giriş şifrenizden farklı olmalı ve bütün öğrencilerinizin özel notları için aynıdır. Şifre yöneticinizde saklayın.</p>}
          {!ilkKurulum && <p className="m-0 w-full text-xs text-soluk">{notlar.length} şifreli not.</p>}
        </form>
      ) : (
        <>
          {notlar.length === 0 ? (
            <p className="m-0 text-sm text-soluk">Bu öğrenci için özel not yok.</p>
          ) : (
            <ul className="m-0 p-0 list-none flex flex-col">
              {[...notlar].reverse().map((n) => (
                <li key={n.id} className="border-t border-cizgi first:border-t-0 py-2.5 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-soluk">{tarihSaatYaz(n.created_at, false)}</span>
                    {duzenId !== n.id && (
                      <span className="flex items-center gap-2">
                        {cozulmus[n.id] != null && (
                          <button type="button"
                            className="text-xs text-soluk hover:text-lacivert bg-transparent border-0 cursor-pointer min-h-9 px-1"
                            onClick={() => { setDuzenId(n.id); setDuzenMetin(cozulmus[n.id] ?? ""); setHata(""); setMesaj(""); }}>Düzenle</button>
                        )}
                        <button type="button" aria-label="Özel notu sil"
                          className="text-xs text-soluk hover:text-hata bg-transparent border-0 cursor-pointer min-h-9 px-1"
                          onClick={() => {
                            if (!confirm("Bu özel not silinsin mi? Geri alınamaz.")) return;
                            baslat(async () => { const r = await ozelNotSil(ogrenciId, n.id); if (r.hata) setHata(r.hata); });
                          }}>Sil</button>
                      </span>
                    )}
                  </div>
                  {duzenId === n.id ? (
                    <div className="flex flex-col gap-2">
                      <textarea className="girdi py-2 min-h-24 text-sm" value={duzenMetin} maxLength={3000} onChange={(e) => setDuzenMetin(e.target.value)} />
                      <div className="flex flex-wrap items-center gap-2">
                        <button type="button" className="btn-ana" disabled={bekliyor || !duzenMetin.trim()} onClick={duzenlemeyiKaydet}>{bekliyor ? "Kaydediliyor…" : "Güncelle"}</button>
                        <button type="button" className="btn" disabled={bekliyor} onClick={() => setDuzenId(null)}>Vazgeç</button>
                      </div>
                    </div>
                  ) : n.id in cozulmus
                    ? (cozulmus[n.id] == null
                      ? <p className="m-0 text-sm text-hata">Bu not başka bir şifreyle yazılmış, açılamadı.</p>
                      : <p className="m-0 text-sm whitespace-pre-wrap">{cozulmus[n.id]}</p>)
                    : <p className="m-0 text-sm text-soluk">Çözülüyor…</p>}
                </li>
              ))}
            </ul>
          )}
          <label className="alan">Yeni özel not
            <textarea className="girdi py-2 min-h-24" value={yeni} maxLength={3000} onChange={(e) => setYeni(e.target.value)} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn-ana" disabled={bekliyor || !yeni.trim()} onClick={ekle}>{bekliyor ? "Kaydediliyor…" : "Şifrele ve kaydet"}</button>
            {mesaj && !bekliyor && <p role="status" className="m-0 text-sm font-semibold text-iyi">{mesaj}</p>}
          </div>
        </>
      )}
      {hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{hata}</p>}
    </section>
  );
}
