import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Koçun gönderdiği tek kullanımlık bağlantı: doğrulanırsa oturum açılır ve şifre belirleme sayfasına gidilir. */
export async function GET(request: NextRequest) {
  const t = request.nextUrl.searchParams.get("t");
  const url = request.nextUrl.clone();
  url.search = "";
  if (t) {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
    const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: t });
    if (!error) {
      url.pathname = "/sifre-belirle";
      return NextResponse.redirect(url);
    }
  }
  url.pathname = "/giris";
  url.searchParams.set("davet", "gecersiz");
  return NextResponse.redirect(url);
}
