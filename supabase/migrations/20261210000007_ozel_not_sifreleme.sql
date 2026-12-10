-- Özel notlar tarayıcıda, koçun "not şifresi"nden türetilen anahtarla şifrelenir
-- (PBKDF2-SHA256 + AES-GCM). Sunucu yalnızca şifreli metni görür; şifre ve
-- anahtar hiçbir zaman sunucuya gönderilmez.
-- Her not kendi tuzunu (salt) ve tekrar sayısını taşır.
alter table public.private_notes
  add column salt text not null,
  add column kdf_iterations int not null default 600000 check (kdf_iterations >= 100000),
  add constraint private_notes_boyut check (
    length(ciphertext) between 1 and 20000 and length(iv) between 8 and 64 and length(salt) between 8 and 64
  );
