import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** E-postadaki bağlantı buraya döner (?code=...). Kodu oturuma çevirir, yeni şifre adımına geçer. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const url = request.nextUrl.clone();
  url.pathname = "/sifre-sifirla";
  url.search = "";
  if (code) {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      url.searchParams.set("adim", "yeni");
      return NextResponse.redirect(url);
    }
  }
  url.searchParams.set("hata", "1");
  return NextResponse.redirect(url);
}
