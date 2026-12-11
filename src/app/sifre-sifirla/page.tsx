import EpostaFormu from "./EpostaFormu";
import YeniSifreFormu from "./YeniSifreFormu";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Şifre sıfırlama" };

export default async function SifreSifirla({ searchParams }: { searchParams: Promise<{ adim?: string; hata?: string }> }) {
  const { adim, hata } = await searchParams;
  const yeni = adim === "yeni";
  let oturumVar = false;
  if (yeni) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    oturumVar = !!user;
  }
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-lacivert">
      <div className="kart w-full max-w-sm gap-4 p-7">
        <div>
          <p className="text-sm text-soluk m-0">Başak Kırbaş · Eğitim Koçluğu</p>
          <h1 className="text-2xl font-bold m-0 mt-1">{yeni && oturumVar ? "Yeni şifre belirle" : "Şifreni mi unuttun?"}</h1>
        </div>
        {yeni && oturumVar ? (
          <>
            <p className="m-0 text-sm text-soluk">En az 10 karakterli yeni bir şifre belirle.</p>
            <YeniSifreFormu />
          </>
        ) : (
          <>
            {(hata || yeni) && <p role="alert" className="m-0 text-sm font-semibold text-hata">Bağlantının süresi dolmuş veya daha önce kullanılmış. Aşağıdan yeniden iste. Bağlantıyı, isteği yaptığın aynı cihaz ve tarayıcıda aç.</p>}
            <p className="m-0 text-sm text-soluk">E-posta adresini yaz; şifre belirleme bağlantısı gönderelim. Bağlantı yalnızca isteği yaptığın cihaz ve tarayıcıda çalışır.</p>
            <EpostaFormu />
          </>
        )}
      </div>
    </main>
  );
}
