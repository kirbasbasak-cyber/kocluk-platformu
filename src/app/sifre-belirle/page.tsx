import SifreFormu from "./SifreFormu";

export const metadata = { title: "Şifre belirle" };

export default function SifreBelirle() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="kart w-full max-w-sm">
        <h1 className="m-0 text-xl font-bold">Şifreni belirle</h1>
        <p className="m-0 text-sm text-soluk">Bundan sonra e-posta adresin ve bu şifreyle giriş yapacaksın. Şifren en az 10 karakter olmalı; kimseyle paylaşma.</p>
        <SifreFormu />
      </div>
    </main>
  );
}
