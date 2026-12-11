import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfilBaslik, { Bilgi } from "@/components/ProfilBaslik";
import { sayi, tarih, type Ogrenci } from "@/lib/tanimlar";
import OgrenciGirisKarti from "@/components/OgrenciGirisKarti";
import { yoneticiBaglantisi } from "@/lib/supabase/admin";

/** Öğrenci hesabının durumu (yönetici bağlantısıyla; yalnızca koçun kendi öğrencisi için çağrılır). */
async function girisDurumu(userId: string | null) {
  if (!userId) return { durum: "kapali" as const, eposta: null, sonGiris: null };
  try {
    const { data } = await yoneticiBaglantisi().auth.admin.getUserById(userId);
    const u = data.user;
    if (!u) return { durum: "kapali" as const, eposta: null, sonGiris: null };
    const sonGiris = u.last_sign_in_at
      ? new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(u.last_sign_in_at))
      : null;
    // Şifre belirleme bağlantısı açılınca da oturum açılır; şifre belirlenmişse hesap aktiftir.
    const aktif = !!u.user_metadata?.sifre_belirlendi;
    return { durum: aktif ? ("aktif" as const) : ("bekliyor" as const), eposta: u.email ?? null, sonGiris };
  } catch {
    return { durum: "bekliyor" as const, eposta: null, sonGiris: null };
  }
}

export default async function OgrenciProfili({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data, error }, { data: veliler }, { data: onaylar }, { data: denemeler, error: dHata }] = await Promise.all([
    supabase.from("students").select("*, exam_tracks(code, name)").eq("id", id).maybeSingle(),
    supabase.from("guardians").select("full_name, relation, phone, email").eq("student_id", id),
    supabase.from("consents").select("kind, given_at, given_by").eq("student_id", id),
    supabase.from("exams").select("section_id, taken_on, sections(code, sort), exam_results!exam_results_exam_id_fkey(net)")
      .eq("student_id", id).order("taken_on", { ascending: false }).order("created_at", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);
  if (dHata) throw new Error(dHata.message);
  // Her oturumun en son denemesinin toplam neti.
  type D = { section_id: string; sections: { code: string; sort: number } | null; exam_results: { net: number }[] };
  const sonlar = new Map<string, { kod: string; sira: number; net: number }>();
  for (const d of (denemeler ?? []) as unknown as D[]) {
    if (sonlar.has(d.section_id) || !d.sections) continue;
    sonlar.set(d.section_id, { kod: d.sections.code, sira: d.sections.sort, net: d.exam_results.reduce((t, r) => t + Number(r.net), 0) });
  }
  const sonNetler = [...sonlar.values()].sort((a, b) => a.sira - b.sira);
  if (!data) notFound();
  const o = data as Ogrenci;
  const onay = (k: string) => onaylar?.find((x) => x.kind === k);
  const giris = await girisDurumu((data as { user_id?: string | null }).user_id ?? null);

  return (
    <>
      <ProfilBaslik o={o} aktif="Genel Bakış" sonNetler={sonNetler} />

      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
        <section className="kart">
          <h2 className="m-0 text-base font-semibold">İletişim</h2>
          <Bilgi etiket="Telefon" deger={o.phone ?? "—"} />
          <Bilgi etiket="E-posta" deger={o.email ?? "—"} />
          <Bilgi etiket="Hedef üniversite" deger={o.target_university ?? "—"} />
          <Bilgi etiket="Hedef puan" deger={sayi(o.target_score)} />
        </section>
        <section className="kart">
          <h2 className="m-0 text-base font-semibold">Veli</h2>
          {veliler?.length ? veliler.map((v) => (
            <div key={v.full_name} className="flex flex-col gap-2">
              <Bilgi etiket={v.relation ?? "Veli"} deger={v.full_name} />
              <Bilgi etiket="Telefon" deger={v.phone ?? "—"} />
              <Bilgi etiket="E-posta" deger={v.email ?? "—"} />
            </div>
          )) : <p className="m-0 text-sm text-soluk">Veli bilgisi girilmemiş.</p>}
        </section>
        <section className="kart">
          <h2 className="m-0 text-base font-semibold">KVKK onayları</h2>
          {[["aydinlatma", "Aydınlatma metni"], ["veli_acik_riza", "Veli açık rızası"], ...(onay("ogrenci_acik_riza") ? [["ogrenci_acik_riza", "Öğrenci açık rızası (18+)"]] : [])].map(([k, ad]) => {
            const x = onay(k);
            return <Bilgi key={k} etiket={ad} deger={x ? <span className="text-iyi">{tarih(x.given_at)} · {x.given_by}</span> : <span className="text-dikkat">Eksik</span>} />;
          })}
        </section>
      </div>

      {o.notes && (
        <section className="kart">
          <h2 className="m-0 text-base font-semibold">Özel takip notları</h2>
          <p className="m-0 text-sm whitespace-pre-wrap leading-relaxed">{o.notes}</p>
        </section>
      )}
      <OgrenciGirisKarti
        ogrenciId={o.id} ad={o.full_name} durum={giris.durum} hesapEposta={giris.eposta} sonGiris={giris.sonGiris}
        rizaGerekli={!onay("veli_acik_riza") && !onay("ogrenci_acik_riza")} arsivde={!!o.archived_at}
      />
    </>
  );
}
