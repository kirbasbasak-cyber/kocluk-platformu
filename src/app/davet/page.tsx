import Link from "next/link";
import DavetFormu from "./DavetFormu";

export const metadata = { title: "Şifre belirle" };

export default async function Davet({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-lacivert">
      <div className="kart w-full max-w-sm gap-4 p-7">
        <div>
          <p className="text-sm text-soluk m-0">Başak Kırbaş · Eğitim Koçluğu</p>
          <h1 className="text-2xl font-bold m-0 mt-1">Şifreni belirle</h1>
        </div>
        {t ? (
          <>
            <p className="m-0 text-sm text-soluk">Bundan sonra e-posta adresin ve bu şifreyle giriş yapacaksın. Şifren en az 10 karakter olsun; kimseyle paylaşma.</p>
            <DavetFormu t={t} />
          </>
        ) : (
          <p className="m-0 text-sm">Bağlantı eksik. Koçundan gelen bağlantıyı tam olarak aç.</p>
        )}
        <Link className="text-sm" href="/giris">Şifreni daha önce belirlediysen giriş yap</Link>
      </div>
    </main>
  );
}
