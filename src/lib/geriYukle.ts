/** Yedek dosyasından geri yükleme: doğrulama ve yabancı anahtar sırasına göre yükleme. */
import type { createClient } from "@/lib/supabase/server";

type Istemci = Awaited<ReturnType<typeof createClient>>;
type Satir = Record<string, unknown>;

/**
 * Geri yükleme sırası yabancı anahtarlara göre: önce müfredat (exam_tracks → sections →
 * subjects → topics), sonra öğrenci, sonra öğrenciye bağlı kayıtlar; çocuk tablolar
 * (plan_tasks, exam_results, payments) ebeveynlerinden sonra gelir.
 */
export const GERI_YUKLEME_SIRASI = [
  "exam_tracks", "sections", "subjects", "topics",
  "students",
  "guardians", "consents", "student_topics", "study_logs",
  "weekly_plans", "plan_tasks",
  "weekly_reviews",
  "exams", "exam_results",
  "meetings", "private_notes", "goals",
  "packages", "payments",
  "tasks",
] as const;

export type YedekDosyasi = {
  bicim?: string;
  surum?: number;
  olusturulma?: string;
  koc?: { id?: string; full_name?: string } | null;
  tablolar?: Record<string, Satir[]>;
};

/** Dosya metnini çözer ve biçimini doğrular. Hata varsa { hata } döner. */
export function yedegiCoz(metin: string): { yedek?: YedekDosyasi; hata?: string } {
  let veri: YedekDosyasi;
  try {
    veri = JSON.parse(metin);
  } catch {
    return { hata: "Dosya okunamadı. Geçerli bir yedek dosyası (.json) seçin." };
  }
  if (!veri || typeof veri !== "object" || veri.bicim !== "kocluk-platformu-yedek") {
    return { hata: "Bu dosya bu platformun yedeği değil." };
  }
  if (veri.surum !== 1) {
    return { hata: `Bu yedeğin sürümü (${veri.surum ?? "?"}) desteklenmiyor.` };
  }
  if (!veri.tablolar || typeof veri.tablolar !== "object") {
    return { hata: "Yedek dosyası bozuk görünüyor (kayıtlar bulunamadı)." };
  }
  return { yedek: veri };
}

/** Yedekteki toplam kayıt sayısı (önizleme için). */
export function kayitSayisi(yedek: YedekDosyasi): number {
  return Object.values(yedek.tablolar ?? {}).reduce(
    (t, r) => t + (Array.isArray(r) ? r.length : 0),
    0,
  );
}

/** Satırları geri yüklemeye hazırlar: coach_id zorlanır, students'tan user_id çıkarılır. */
function satirlariHazirla(tablo: string, satirlar: Satir[], kocId: string): Satir[] {
  return satirlar.map((s) => {
    const yeni: Satir = { ...s, coach_id: kocId };
    // Öğrenci hesabı bağlantısı yalnızca davet ile kurulur; yedekten geri yüklenmez.
    if (tablo === "students") delete yeni.user_id;
    return yeni;
  });
}

const PARCA = 500;

/**
 * Yedeği mevcut koç hesabına geri yükler. Upsert: aynı id güncellenir, eksik olan eklenir;
 * yedekten sonra eklenen kayıtlar silinmez. Bir tabloda hata olursa orada durur ve
 * o ana kadar yüklenen kayıt sayısını döner.
 */
export async function yedegiGeriYukle(
  supabase: Istemci,
  kocId: string,
  yedek: YedekDosyasi,
): Promise<{ toplam: number; hata?: string; kalanTablo?: string }> {
  let toplam = 0;
  const tablolar = yedek.tablolar ?? {};

  for (const tablo of GERI_YUKLEME_SIRASI) {
    const ham = tablolar[tablo];
    if (!Array.isArray(ham) || ham.length === 0) continue;
    const satirlar = satirlariHazirla(tablo, ham, kocId);
    for (let b = 0; b < satirlar.length; b += PARCA) {
      const parca = satirlar.slice(b, b + PARCA);
      const { error } = await supabase.from(tablo).upsert(parca, { onConflict: "id" });
      if (error) return { toplam, hata: error.message, kalanTablo: tablo };
      toplam += parca.length;
    }
  }
  return { toplam };
}
