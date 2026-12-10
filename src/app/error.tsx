"use client";

export default function Hata({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="kart items-start">
      <h1 className="m-0 text-lg font-semibold">Veriler yüklenemedi</h1>
      <p className="m-0 text-sm text-soluk">Bağlantıda veya veritabanında bir sorun oluştu. Bilgileriniz kaybolmadı. Biraz sonra yeniden deneyin.</p>
      <button className="btn" onClick={reset}>Yeniden dene</button>
    </section>
  );
}
