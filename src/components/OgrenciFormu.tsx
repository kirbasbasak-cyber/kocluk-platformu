"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { ogrenciKaydet, type FormDurumu } from "@/app/ogrenciler/actions";
import { ALANLAR, GORUSME_SIKLIGI, SINAV_ALANLARI, SINIFLAR, type Ogrenci } from "@/lib/tanimlar";

type Sinav = { id: string; code: string; name: string };
type Veli = { full_name: string; relation: string | null; phone: string | null; email: string | null } | null;

export default function OgrenciFormu({ sinavlar, ogrenci, veli, onaylar, bugun }: {
  sinavlar: Sinav[]; ogrenci?: Ogrenci; veli?: Veli; onaylar?: string[]; bugun: string;
}) {
  const [durum, gonder, bekliyor] = useActionState<FormDurumu, FormData>(ogrenciKaydet, {});
  const [sinavId, setSinavId] = useState(ogrenci?.exam_track_id ?? sinavlar[0]?.id ?? "");
  const sinavKodu = sinavlar.find((s) => s.id === sinavId)?.code ?? "";
  const alanlar = SINAV_ALANLARI[sinavKodu];
  const o = ogrenci;

  return (
    <form onSubmit={(e) => { e.preventDefault(); const veri = new FormData(e.currentTarget); startTransition(() => gonder(veri)); }} className="flex flex-col gap-5">
      {o && <input type="hidden" name="id" value={o.id} />}

      <section className="kart">
        <h2 className="m-0 text-base font-semibold">Kişisel bilgiler</h2>
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          <label className="alan">Ad soyad *<input className="girdi" name="full_name" required defaultValue={o?.full_name} /></label>
          <label className="alan">Telefon<input className="girdi" name="phone" type="tel" defaultValue={o?.phone ?? ""} /></label>
          <label className="alan">E-posta<input className="girdi" name="email" type="email" defaultValue={o?.email ?? ""} /></label>
          <label className="alan">Sınıf / düzey
            <select key={o ? "kayitli" : sinavKodu} className="girdi" name="grade" defaultValue={o?.grade ?? (sinavKodu === "KPSS" || sinavKodu === "AGS" ? "Mezun" : sinavKodu === "LGS" ? "8. sınıf" : "12. sınıf")}>
              {SINIFLAR.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="kart">
        <h2 className="m-0 text-base font-semibold">Sınav ve hedef</h2>
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          <label className="alan">Sınav türü *
            <select className="girdi" name="exam_track_id" value={sinavId} onChange={(e) => setSinavId(e.target.value)}>
              {sinavlar.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          {alanlar && (
            <label className="alan">{alanlar.etiket} *
              <select key={sinavId} className="girdi" name="field" required
                defaultValue={o?.field && alanlar.secenekler.includes(o.field) ? o.field : ""}>
                <option value="" disabled>Seçin</option>
                {alanlar.secenekler.map((k) => <option key={k} value={k}>{ALANLAR[k]}</option>)}
              </select>
            </label>
          )}
          <label className="alan">Hedef bölüm / meslek<input className="girdi" name="target_program" defaultValue={o?.target_program ?? ""} placeholder="Örn. Hukuk" /></label>
          <label className="alan">Hedef üniversite<input className="girdi" name="target_university" defaultValue={o?.target_university ?? ""} /></label>
          <label className="alan">Hedef sıralama<input className="girdi" name="target_rank" inputMode="numeric" defaultValue={o?.target_rank ?? ""} placeholder="Örn. 30000" /></label>
          <label className="alan">Hedef puan<input className="girdi" name="target_score" inputMode="decimal" defaultValue={o?.target_score ?? ""} /></label>
        </div>
        <p className="m-0 text-xs text-soluk">Tanımlı sınavlar: YKS 2027, KPSS 2028 (GY-GK ve A Grubu) MEB-AGS 2027 (AGS ve ÖABT) ve LGS 2027. Yabancı dil öğretmenliği adayları için ÖABT yerine YDS kullanıldığından “Yalnızca AGS” seçin.</p>
      </section>

      <section className="kart">
        <h2 className="m-0 text-base font-semibold">Koçluk</h2>
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          <label className="alan">Koçluk başlangıcı<input className="girdi" name="start_date" type="date" defaultValue={o?.start_date ?? bugun} /></label>
          <label className="alan">Görüşme sıklığı
            <select className="girdi" name="meeting_frequency" defaultValue={o?.meeting_frequency ?? "Haftada 1"}>
              {GORUSME_SIKLIGI.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>
        <label className="alan">Özel takip notları<textarea className="girdi py-2 min-h-24" name="notes" defaultValue={o?.notes ?? ""} /></label>
        <p className="m-0 text-xs text-soluk">Koçluk paketi ve ödeme planı, öğrencinin Ödeme Geçmişi sekmesinden eklenir.</p>
      </section>

      <section className="kart">
        <h2 className="m-0 text-base font-semibold">Veli iletişim bilgileri</h2>
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          <label className="alan">Veli adı soyadı<input className="girdi" name="guardian_name" defaultValue={veli?.full_name ?? ""} /></label>
          <label className="alan">Yakınlık<input className="girdi" name="guardian_relation" defaultValue={veli?.relation ?? ""} placeholder="Anne, baba…" /></label>
          <label className="alan">Veli telefonu<input className="girdi" name="guardian_phone" type="tel" defaultValue={veli?.phone ?? ""} /></label>
          <label className="alan">Veli e-postası<input className="girdi" name="guardian_email" type="email" defaultValue={veli?.email ?? ""} /></label>
        </div>
      </section>

      <section className="kart">
        <h2 className="m-0 text-base font-semibold">KVKK onayları</h2>
        {(["aydinlatma", "veli_acik_riza"] as const).map((k) => {
          const var_ = onaylar?.includes(k);
          return (
            <label key={k} className="flex gap-2.5 items-start text-sm leading-snug">
              <input type="checkbox" name={"consent_" + k} defaultChecked={var_} disabled={var_} className="w-[18px] h-[18px] mt-0.5 accent-lacivert" />
              <span>{k === "aydinlatma" ? "Aydınlatma metni verildi" : "Velinin açık rızası alındı (18 yaşından küçük öğrenciler için)"}{var_ && <b className="text-iyi"> · kayıtlı</b>}</span>
            </label>
          );
        })}
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          <label className="alan">Onay tarihi<input className="girdi" name="consent_date" type="date" defaultValue={bugun} /></label>
          <label className="alan">Onaylayan kişi<input className="girdi" name="consent_by" placeholder="Veli veya öğrenci adı" /></label>
        </div>
        <p className="m-0 text-xs text-soluk">İmzalı belge yükleme, fotoğraf yüklemeyle birlikte bir sonraki teslimde eklenecek.</p>
      </section>

      {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
      <div className="flex gap-2 flex-wrap">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</button>
        <Link className="btn" href={o ? `/ogrenciler/${o.id}` : "/ogrenciler"}>Vazgeç</Link>
      </div>
    </form>
  );
}
