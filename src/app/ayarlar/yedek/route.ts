import { createClient } from "@/lib/supabase/server";
import { tabloyuOku, YEDEK_TABLOLARI } from "@/lib/yedek";

export const dynamic = "force-dynamic";

/** Koçun bütün kayıtlarını tek bir JSON dosyası olarak indirir. Özel notlar şifreli haliyle kalır. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Giriş yapmanız gerekiyor.", { status: 401 });

  try {
    const { data: koc, error } = await supabase.from("coaches").select("*").eq("id", user.id).single();
    if (error) throw new Error(error.message);
    const tablolar: Record<string, Record<string, unknown>[]> = {};
    for (const t of YEDEK_TABLOLARI) tablolar[t] = await tabloyuOku(supabase, t, user.id);

    const simdi = new Date();
    const yedek = {
      bicim: "kocluk-platformu-yedek",
      surum: 1,
      olusturulma: simdi.toISOString(),
      not: "Özel notlar (private_notes) şifreli haliyle saklanır; açmak için not şifreniz gerekir.",
      koc,
      tablolar,
    };
    const { error: gHata } = await supabase.from("coaches").update({ last_backup_at: simdi.toISOString() }).eq("id", user.id);
    if (gHata) throw new Error(gHata.message);

    const gun = simdi.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
    return new Response(JSON.stringify(yedek, null, 1), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="kocluk-yedek-${gun}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("Yedek alınamadı", e);
    return new Response("Yedek alınamadı. Lütfen tekrar deneyin.", { status: 500 });
  }
}
