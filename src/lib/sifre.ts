/**
 * Özel notların tarayıcıda şifrelenmesi (Web Crypto).
 * Anahtar, koçun not şifresinden PBKDF2-SHA256 ile türetilir; AES-GCM ile şifrelenir.
 * Şifre ve anahtar sunucuya gönderilmez; sunucu yalnızca şifreli metni saklar.
 */

export const YINELEME = 600_000;

const b64 = (b: ArrayBuffer | Uint8Array) => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = "";
  for (const x of u) s += String.fromCharCode(x);
  return btoa(s);
};
const b64Coz = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const rastgeleTuz = () => b64(crypto.getRandomValues(new Uint8Array(16)));

export async function anahtarTuret(sifre: string, tuz: string, yineleme: number): Promise<CryptoKey> {
  const ham = await crypto.subtle.importKey("raw", new TextEncoder().encode(sifre), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: b64Coz(tuz), iterations: yineleme },
    ham, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

export async function sifrele(metin: string, anahtar: CryptoKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const veri = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, anahtar, new TextEncoder().encode(metin));
  return { ciphertext: b64(veri), iv: b64(iv) };
}

/** Yanlış anahtarla (yanlış şifre) hata fırlatır: AES-GCM doğrulaması geçmez. */
export async function coz(ciphertext: string, iv: string, anahtar: CryptoKey): Promise<string> {
  const duz = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64Coz(iv) }, anahtar, b64Coz(ciphertext));
  return new TextDecoder().decode(duz);
}
