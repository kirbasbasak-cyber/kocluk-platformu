-- Sunucunun yönetici anahtarı (service_role) yalnızca öğrenci hesabını bağlayıp çözebilir:
-- students tablosunda yalnızca id ile bulup user_id sütununu güncelleyebilir. Başka tabloya yetkisi yok.
grant select (id, user_id) on public.students to service_role;
grant update (user_id) on public.students to service_role;
