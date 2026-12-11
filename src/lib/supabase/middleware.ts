import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ACIK_YOLLAR, OGRENCI_ANA, OGRENCI_ROLU, OGRENCI_YOLLARI, yolEslesir } from "@/lib/ogrenciGirisi";

/** Her istekte oturumu yeniler; giriş yapılmamışsa giriş sayfasına yönlendirir. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const yol = request.nextUrl.pathname;
  const git = (hedef: string) => {
    const url = request.nextUrl.clone();
    url.pathname = hedef;
    url.search = "";
    return NextResponse.redirect(url);
  };
  if (!user) return yolEslesir(yol, ACIK_YOLLAR) ? response : git("/giris");
  if (yol.startsWith("/davet") || yol.startsWith("/sifre-sifirla")) return response;

  // Öğrenci yalnızca kendi paneline girer; koç öğrenci paneline girmez.
  const ogrenci = user.app_metadata?.role === OGRENCI_ROLU;
  if (ogrenci && !yolEslesir(yol, OGRENCI_YOLLARI)) return git(OGRENCI_ANA);
  if (!ogrenci && yolEslesir(yol, OGRENCI_YOLLARI)) return git("/");
  if (yol === "/giris") return git(ogrenci ? OGRENCI_ANA : "/");
  return response;
}
