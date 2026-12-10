"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { gorusmeKaydet, type IslemSonucu } from "@/app/ogrenciler/[id]/gorusmeler/actions";
import { trParcala, type Gorusme } from "@/lib/gorusme";

export default function GorusmeFormu({ ogrenciId, duzenlenen, bugun, iptalAdresi }: {
  ogrenciId: string; duzenlenen: Gorusme | null; bugun: string; iptalAdresi: string;
}) {
  const [durum, gonder, bekliyor] = useActionState<IslemSonucu, FormData>(gorusmeKaydet.bind(null, ogrenciId), {});
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  // Kayıttan sonra: yeni görüşmede form temizlenir, düzenlemede düzenleme kipinden çıkılır.
  useEffect(() => {
    if (!durum.tamam) return;
    if (duzenlenen) router.replace(iptalAdresi, { scroll: false });
    else formRef.current?.reset();
  }, [durum, duzenlenen, iptalAdresi, router]);
  const b = duzenlenen ? trParcala(duzenlenen.starts_at) : { tarih: bugun, saat: "" };
  const s = duzenlenen?.next_meeting_at ? trParcala(duzenlenen.next_meeting_at) : { tarih: "", saat: "" };

  return (
    <form
      id="gorusme-formu"
      key={duzenlenen?.id ?? "yeni"}
      ref={formRef}
      onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); startTransition(() => gonder(v)); }}
      className="kart scroll-mt-4"
      aria-labelledby="gorusme-form-baslik"
    >
      <h2 id="gorusme-form-baslik" className="m-0 text-base font-semibold">{duzenlenen ? "Görüşmeyi düzenle" : "Görüşme ekle"}</h2>
      {duzenlenen && <input type="hidden" name="id" value={duzenlenen.id} />}
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
        <label className="alan">Tarih *
          <input className="girdi" type="date" name="tarih" defaultValue={b.tarih} required />
        </label>
        <label className="alan">Saat *
          <input className="girdi" type="time" name="saat" defaultValue={b.saat} required />
        </label>
        <label className="alan">Süre (dakika) *
          <input className="girdi" type="number" name="duration_minutes" min={5} max={600} step={5} defaultValue={duzenlenen?.duration_minutes ?? 45} required inputMode="numeric" />
        </label>
      </div>
      <label className="alan">Görüşme konusu
        <input className="girdi" name="topic" maxLength={200} defaultValue={duzenlenen?.topic ?? ""} placeholder="ör. Deneme sonrası değerlendirme" />
      </label>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
        <label className="alan">Öğrencinin gündemi
          <textarea className="girdi py-2 min-h-24" name="student_agenda" maxLength={4000} defaultValue={duzenlenen?.student_agenda ?? ""} />
        </label>
        <label className="alan">Akademik değerlendirme
          <textarea className="girdi py-2 min-h-24" name="academic_review" maxLength={4000} defaultValue={duzenlenen?.academic_review ?? ""} />
        </label>
        <label className="alan">Alınan kararlar
          <textarea className="girdi py-2 min-h-24" name="decisions" maxLength={4000} defaultValue={duzenlenen?.decisions ?? ""} />
        </label>
      </div>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(140px,1fr))] max-w-md">
        <label className="alan">Sonraki görüşme
          <input className="girdi" type="date" name="sonraki_tarih" defaultValue={s.tarih} />
        </label>
        <label className="alan">Saati
          <input className="girdi" type="time" name="sonraki_saat" defaultValue={s.saat} />
        </label>
      </div>
      <p className="m-0 text-xs text-soluk">Psikolojik danışma niteliğindeki notları buraya değil, aşağıdaki şifreli özel notlara yazın.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ana" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : duzenlenen ? "Değişiklikleri kaydet" : "Kaydet"}</button>
        {duzenlenen && <Link className="btn" href={iptalAdresi}>Vazgeç</Link>}
        {durum.hata && <p role="alert" className="m-0 text-sm font-semibold text-hata">{durum.hata}</p>}
        {durum.tamam && !bekliyor && <p role="status" className="m-0 text-sm font-semibold text-iyi">{durum.tamam}</p>}
      </div>
    </form>
  );
}
