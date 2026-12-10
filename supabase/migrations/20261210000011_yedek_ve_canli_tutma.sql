-- Ücretsiz planda: koçun son yedek tarihi ve projeyi uyku moduna geçmekten koruyan günlük yoklama.

alter table public.coaches add column last_backup_at timestamptz;

-- GitHub Actions her gün bu işlevi çağırır; veritabanında gerçek bir sorgu çalışmış olur.
-- Hiçbir veri döndürmez, hiçbir tabloya dokunmaz.
create or replace function public.canli_tut() returns boolean
language sql stable security invoker set search_path = public as $$ select true $$;

revoke all on function public.canli_tut() from public;
grant execute on function public.canli_tut() to anon, authenticated;
