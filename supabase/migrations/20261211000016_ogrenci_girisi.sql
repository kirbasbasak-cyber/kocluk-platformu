-- Öğrenci girişi.
-- Öğrenci hesabı koç hesabı değildir: koç satırı açılmaz, koç tablolarına erişemez.
-- Öğrenci yalnızca kendi programını, çalışma kayıtlarını, denemelerini, hedeflerini
-- ve konu durumlarını görür; görüşmeler, özel notlar, ödemeler, veli/onay bilgileri,
-- haftalık değerlendirmeler ve koçun öğrenci kartındaki notları kapalıdır.

alter table public.students add column user_id uuid unique references auth.users (id) on delete set null;
alter table public.study_logs add column created_by uuid default auth.uid();
alter table public.exams add column created_by uuid default auth.uid();

-- Öğrenci hesabı (app_metadata.role = 'ogrenci') için koç satırı açılmaz.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'ogrenci' then
    return new;
  end if;
  insert into public.coaches (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

-- Giriş yapan kişi öğrenciyse kendi öğrenci kaydının kimliği; değilse null.
create or replace function public.ogrenci_kimligi() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.students where user_id = auth.uid() and archived_at is null
$$;
revoke all on function public.ogrenci_kimligi() from public, anon;
grant execute on function public.ogrenci_kimligi() to authenticated;

-- Öğrencinin kendi profili: koçun notları, telefon, veli bilgisi yok.
create or replace function public.ogrenci_profilim()
returns table (id uuid, full_name text, grade text, exam_track_id uuid, field text,
  target_program text, target_university text, target_rank int, archived_at timestamptz, koc text)
language sql stable security definer set search_path = public as $$
  select s.id, s.full_name, s.grade, s.exam_track_id, s.field, s.target_program, s.target_university,
    s.target_rank, s.archived_at, coalesce(nullif(c.brand_name, ''), c.full_name)
  from public.students s join public.coaches c on c.id = s.coach_id
  where s.id = public.ogrenci_kimligi()
$$;
revoke all on function public.ogrenci_profilim() from public, anon;
grant execute on function public.ogrenci_profilim() to authenticated;

-- Öğrenci hesabını yalnızca sunucu (service_role) bağlar; koç yalnızca bağlantıyı kaldırabilir.
create or replace function public.ogrenci_hesabi_koruma() returns trigger
language plpgsql as $$
begin
  if new.user_id is not null and new.user_id is distinct from (case when tg_op = 'UPDATE' then old.user_id end)
     and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Öğrenci hesabı yalnızca davet ile bağlanabilir.';
  end if;
  return new;
end $$;
create trigger students_hesap_koruma before insert or update of user_id on public.students
  for each row execute function public.ogrenci_hesabi_koruma();

-- Öğrencinin eklediği kayıtlarda koç ve ekleyen kendiliğinden atanır.
create or replace function public.ogrenci_sahip_ata() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.ogrenci_kimligi() is null then
    return new;
  end if;
  if tg_table_name = 'exam_results' then
    select coach_id into new.coach_id from public.exams where id = new.exam_id;
  else
    select coach_id into new.coach_id from public.students where id = new.student_id;
    new.created_by := auth.uid();
  end if;
  return new;
end $$;
create trigger study_logs_ogrenci_sahip before insert on public.study_logs
  for each row execute function public.ogrenci_sahip_ata();
create trigger exams_ogrenci_sahip before insert on public.exams
  for each row execute function public.ogrenci_sahip_ata();
create trigger exam_results_ogrenci_sahip before insert on public.exam_results
  for each row execute function public.ogrenci_sahip_ata();

-- Öğrenci görevde yalnızca durumu ve gerçekleşen süre/soruyu değiştirebilir.
create or replace function public.ogrenci_gorev_koruma() returns trigger
language plpgsql as $$
begin
  if public.ogrenci_kimligi() is not null and
     (new.plan_id, new.coach_id, new.day_index, new.subject_id, new.topic_id, new.description,
      new.target_questions, new.target_minutes, new.is_review, new.sort)
     is distinct from
     (old.plan_id, old.coach_id, old.day_index, old.subject_id, old.topic_id, old.description,
      old.target_questions, old.target_minutes, old.is_review, old.sort) then
    raise exception 'Öğrenci yalnızca görevin durumunu değiştirebilir.';
  end if;
  return new;
end $$;
create trigger plan_tasks_ogrenci_koruma before update on public.plan_tasks
  for each row execute function public.ogrenci_gorev_koruma();

-- Öğrenci kuralları (koç kurallarına ek; koç verisine dokunmaz).
create policy "öğrenci: okuma" on public.weekly_plans for select using (student_id = (select public.ogrenci_kimligi()));
create policy "öğrenci: okuma" on public.plan_tasks for select
  using (plan_id in (select id from public.weekly_plans where student_id = (select public.ogrenci_kimligi())));
create policy "öğrenci: durum" on public.plan_tasks for update
  using (plan_id in (select id from public.weekly_plans where student_id = (select public.ogrenci_kimligi())))
  with check (plan_id in (select id from public.weekly_plans where student_id = (select public.ogrenci_kimligi())));
create policy "öğrenci: okuma" on public.study_logs for select using (student_id = (select public.ogrenci_kimligi()));
create policy "öğrenci: ekleme" on public.study_logs for insert
  with check (student_id = (select public.ogrenci_kimligi()) and created_by = auth.uid());
create policy "öğrenci: kendi eklediğini silme" on public.study_logs for delete
  using (student_id = (select public.ogrenci_kimligi()) and created_by = auth.uid());
create policy "öğrenci: okuma" on public.exams for select using (student_id = (select public.ogrenci_kimligi()));
create policy "öğrenci: ekleme" on public.exams for insert
  with check (student_id = (select public.ogrenci_kimligi()) and created_by = auth.uid());
create policy "öğrenci: kendi eklediğini silme" on public.exams for delete
  using (student_id = (select public.ogrenci_kimligi()) and created_by = auth.uid());
create policy "öğrenci: okuma" on public.exam_results for select
  using (exam_id in (select id from public.exams where student_id = (select public.ogrenci_kimligi())));
create policy "öğrenci: ekleme" on public.exam_results for insert
  with check (exam_id in (select id from public.exams where student_id = (select public.ogrenci_kimligi()) and created_by = auth.uid()));
create policy "öğrenci: okuma" on public.goals for select using (student_id = (select public.ogrenci_kimligi()));
create policy "öğrenci: okuma" on public.student_topics for select using (student_id = (select public.ogrenci_kimligi()));

create index students_user_idx on public.students (user_id);
