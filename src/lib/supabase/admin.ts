import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Yönetici bağlantısı: yalnızca sunucuda, yalnızca öğrenci hesabı açma/kapatma için.
 * Anahtar Cloudflare'de gizli değişkendir; tarayıcıya hiçbir zaman gönderilmez.
 * RLS'i aşar: çağıran işlem, öğrencinin giriş yapan koça ait olduğunu önce koçun kendi oturumuyla doğrulamalıdır.
 */
export function yoneticiBaglantisi() {
  const anahtar = process.env.SUPABASE_SECRET_KEY;
  if (!anahtar) throw new Error("Sunucu yapılandırması eksik (öğrenci girişi kullanılamıyor).");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, anahtar, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
