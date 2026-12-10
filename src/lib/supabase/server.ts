import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Sunucu bileşenleri ve server action'lar için Supabase istemcisi (oturum çerezleriyle). */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Sunucu bileşeninden çağrıldığında çerez yazılamaz; oturumu middleware yeniler.
        }
      },
    },
  });
}
