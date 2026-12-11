-- Supabase hesabı önce oluşturup rolü (app_metadata) sonra yazar; bu yüzden yeni kullanıcı tetikleyicisi
-- öğrenciye de koç satırı açabiliyor. Rol "ogrenci" olunca, verisi olmayan koç satırı silinir.
create or replace function public.ogrenci_rolu_atandi() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'ogrenci' then
    delete from public.coaches c where c.id = new.id
      and not exists (select 1 from public.students s where s.coach_id = c.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_role_ogrenci
  after insert or update of raw_app_meta_data on auth.users
  for each row execute function public.ogrenci_rolu_atandi();
