-- Kişisel eğitim koçluğu platformu: temel şema
-- Her kayıt bir koça (coach_id) bağlıdır. Erişim kuralı (RLS) veritabanındadır:
-- bir koç yalnızca kendi kayıtlarını görür. Kayıtlar silinmez; öğrenci arşivlenir.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Yardımcı fonksiyonlar
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Hesap
-- ---------------------------------------------------------------------------
create table public.coaches (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  brand_name text not null default '',
  time_zone text not null default 'Europe/Istanbul',
  created_at timestamptz not null default now()
);

-- Yeni kullanıcı kaydolduğunda koç satırı otomatik açılır.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.coaches (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.audit_log (
  id bigint generated always as identity primary key,
  coach_id uuid not null references public.coaches (id) on delete cascade,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.write_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_log (coach_id, table_name, record_id, action, old_data, new_data)
  values (
    (rec ->> 'coach_id')::uuid,
    tg_table_name,
    (rec ->> 'id')::uuid,
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- Müfredat (sınav, oturum, ders, konu). coach_id boşsa sistem tanımıdır ve
-- herkes okuyabilir; koç kendi kopyasını oluşturup düzenleyebilir.
-- ---------------------------------------------------------------------------
create table public.exam_tracks (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid references public.coaches (id) on delete cascade,
  code text not null check (code in ('YKS', 'LGS', 'KPSS')),
  name text not null,
  year int not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid references public.coaches (id) on delete cascade,
  exam_track_id uuid not null references public.exam_tracks (id) on delete cascade,
  code text not null,
  name text not null,
  wrong_per_correct numeric not null default 4 check (wrong_per_correct > 0),
  sort int not null default 0
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid references public.coaches (id) on delete cascade,
  section_id uuid not null references public.sections (id) on delete cascade,
  name text not null,
  question_count int not null check (question_count > 0),
  fields text[], -- YKS alanları (SAY, EA, SOZ, DIL); boşsa herkese
  sort int not null default 0
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid references public.coaches (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  name text not null,
  sort int not null default 0
);

-- ---------------------------------------------------------------------------
-- Öğrenci
-- ---------------------------------------------------------------------------
create table public.students (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  photo_path text,
  phone text,
  email text,
  grade text,
  exam_track_id uuid not null references public.exam_tracks (id),
  field text check (field in ('SAY', 'EA', 'SOZ', 'DIL')),
  target_program text,
  target_university text,
  target_score numeric,
  target_rank int check (target_rank > 0),
  start_date date not null default current_date,
  meeting_frequency text,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index students_coach_idx on public.students (coach_id, archived_at);

create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  full_name text not null,
  relation text,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  kind text not null check (kind in ('aydinlatma', 'veli_acik_riza', 'ogrenci_acik_riza')),
  given_at date not null,
  given_by text not null,
  document_path text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Akademik takip
-- ---------------------------------------------------------------------------
create table public.student_topics (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  status text not null default 'baslanmadi'
    check (status in ('baslanmadi', 'calisiliyor', 'tamamlandi', 'tekrar', 'eksik')),
  first_studied_on date,
  question_count int not null default 0 check (question_count >= 0),
  test_score numeric check (test_score between 0 and 100),
  last_review_on date,
  next_review_on date,
  updated_at timestamptz not null default now(),
  unique (student_id, topic_id)
);

create table public.study_logs (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  studied_on date not null,
  subject_id uuid references public.subjects (id),
  topic_id uuid references public.topics (id),
  minutes int not null check (minutes >= 0),
  question_count int not null default 0 check (question_count >= 0),
  correct int not null default 0 check (correct >= 0),
  wrong int not null default 0 check (wrong >= 0),
  blank int not null default 0 check (blank >= 0),
  kind text not null check (kind in ('konu', 'soru', 'tekrar', 'deneme')),
  created_at timestamptz not null default now(),
  check (correct + wrong + blank <= question_count)
);
create index study_logs_student_idx on public.study_logs (student_id, studied_on);

-- ---------------------------------------------------------------------------
-- Haftalık program ve değerlendirme
-- ---------------------------------------------------------------------------
create table public.weekly_plans (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  status text not null default 'taslak' check (status in ('taslak', 'yayinda', 'kapandi')),
  created_at timestamptz not null default now(),
  unique (student_id, week_start)
);

create table public.plan_tasks (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  plan_id uuid not null references public.weekly_plans (id) on delete cascade,
  day_index int not null check (day_index between 0 and 6),
  subject_id uuid references public.subjects (id),
  topic_id uuid references public.topics (id),
  description text not null,
  target_questions int not null default 0 check (target_questions >= 0),
  target_minutes int not null default 0 check (target_minutes >= 0),
  is_review boolean not null default false,
  status text not null default 'planlandi'
    check (status in ('planlandi', 'tamamlandi', 'kismen', 'yapilmadi')),
  actual_questions int check (actual_questions >= 0),
  actual_minutes int check (actual_minutes >= 0),
  sort int not null default 0
);

create table public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  week_start date not null,
  agenda_check text check (agenda_check in ('getirdi', 'getirmedi', 'ogrenci_yok')),
  efficiency int check (efficiency between 1 and 5),
  difficulties text,
  next_week_goals text,
  created_at timestamptz not null default now(),
  unique (student_id, week_start)
);

-- ---------------------------------------------------------------------------
-- Denemeler
-- ---------------------------------------------------------------------------
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  section_id uuid not null references public.sections (id),
  name text not null,
  publisher text,
  taken_on date not null,
  score numeric,
  rank int check (rank > 0),
  created_at timestamptz not null default now()
);
create index exams_student_idx on public.exams (student_id, taken_on);

create table public.exam_results (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  exam_id uuid not null references public.exams (id) on delete cascade,
  subject_id uuid not null references public.subjects (id),
  correct int not null default 0 check (correct >= 0),
  wrong int not null default 0 check (wrong >= 0),
  blank int not null default 0 check (blank >= 0),
  net numeric not null default 0,
  unique (exam_id, subject_id)
);

-- Net, oturumun kuralına göre hesaplanır ve soru sayısı aşılamaz.
create or replace function public.compute_exam_net() returns trigger
language plpgsql as $$
declare
  penalty numeric;
  qcount int;
begin
  select s.wrong_per_correct, sb.question_count into penalty, qcount
  from public.subjects sb join public.sections s on s.id = sb.section_id
  where sb.id = new.subject_id;
  if new.correct + new.wrong > qcount then
    raise exception 'Doğru + yanlış (%), dersin soru sayısını (%) geçemez', new.correct + new.wrong, qcount;
  end if;
  new.blank := qcount - new.correct - new.wrong;
  new.net := new.correct - new.wrong / penalty;
  return new;
end $$;

create trigger exam_results_net
  before insert or update on public.exam_results
  for each row execute function public.compute_exam_net();

-- ---------------------------------------------------------------------------
-- Görüşmeler ve özel notlar
-- ---------------------------------------------------------------------------
create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  starts_at timestamptz not null,
  duration_minutes int not null default 45 check (duration_minutes > 0),
  topic text,
  student_agenda text,
  academic_review text,
  decisions text,
  next_meeting_at timestamptz,
  created_at timestamptz not null default now()
);
create index meetings_student_idx on public.meetings (student_id, starts_at);

-- Özel notlar tarayıcıda koçun şifresinden türetilen anahtarla şifrelenir;
-- sunucu yalnızca şifreli metni görür.
create table public.private_notes (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Hedefler
-- ---------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  term text not null check (term in ('kisa', 'orta', 'uzun')),
  title text not null,
  metric text not null check (metric in ('net', 'puan', 'siralama', 'haftalik_soru', 'gunluk_sure', 'eksik_konu')),
  subject_id uuid references public.subjects (id),
  section_id uuid references public.sections (id),
  start_value numeric not null,
  target_value numeric not null,
  due_on date,
  achieved_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Finans
-- ---------------------------------------------------------------------------
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  name text not null,
  starts_on date not null,
  ends_on date not null,
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  installment_count int not null default 1 check (installment_count > 0),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  package_id uuid not null references public.packages (id) on delete cascade,
  installment_no int not null check (installment_no > 0),
  due_on date not null,
  amount numeric(12, 2) not null check (amount >= 0),
  paid_on date,
  paid_amount numeric(12, 2) check (paid_amount >= 0),
  method text,
  created_at timestamptz not null default now(),
  unique (package_id, installment_no)
);

-- ---------------------------------------------------------------------------
-- Koçun görevleri
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coaches (id) on delete cascade,
  student_id uuid references public.students (id) on delete set null,
  title text not null,
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Tetikleyiciler: güncelleme zamanı ve işlem kaydı
-- ---------------------------------------------------------------------------
create trigger students_updated_at before update on public.students
  for each row execute function public.set_updated_at();
create trigger student_topics_updated_at before update on public.student_topics
  for each row execute function public.set_updated_at();

do $$
declare t text;
begin
  foreach t in array array['students', 'guardians', 'consents', 'student_topics', 'study_logs',
    'weekly_plans', 'plan_tasks', 'weekly_reviews', 'exams', 'exam_results', 'meetings',
    'private_notes', 'goals', 'packages', 'payments']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I
      for each row execute function public.write_audit()', t || '_audit', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Erişim kuralları (RLS)
-- ---------------------------------------------------------------------------
alter table public.coaches enable row level security;
create policy "kendi hesabı" on public.coaches
  for all using (id = auth.uid()) with check (id = auth.uid());

alter table public.audit_log enable row level security;
create policy "kendi işlem kaydı (okuma)" on public.audit_log
  for select using (coach_id = auth.uid());

do $$
declare t text;
begin
  -- Müfredat: sistem tanımları herkese okunur, koçun kendi tanımları yalnızca ona.
  foreach t in array array['exam_tracks', 'sections', 'subjects', 'topics'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "okuma" on public.%I for select using (coach_id is null or coach_id = auth.uid())', t);
    execute format('create policy "kendi tanımı" on public.%I for all using (coach_id = auth.uid()) with check (coach_id = auth.uid())', t);
  end loop;
  -- Koça ait tüm tablolar.
  foreach t in array array['students', 'guardians', 'consents', 'student_topics', 'study_logs',
    'weekly_plans', 'plan_tasks', 'weekly_reviews', 'exams', 'exam_results', 'meetings',
    'private_notes', 'goals', 'packages', 'payments', 'tasks']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "yalnızca kendi kayıtları" on public.%I for all using (coach_id = auth.uid()) with check (coach_id = auth.uid())', t);
  end loop;
end $$;

-- Kayıtlar silinmez: öğrenci ve geçmişi arşivlenir. Silme yalnızca KVKK
-- silme talebi için ayrı bir işlemle yapılacak.
revoke delete on public.students from authenticated;

-- ---------------------------------------------------------------------------
-- Çok koçlu kullanım için ek güvence: bir kayıt yalnızca aynı koçun
-- öğrencisine, planına, denemesine veya paketine bağlanabilir.
-- ---------------------------------------------------------------------------
alter table public.students add constraint students_id_coach_key unique (id, coach_id);
alter table public.weekly_plans add constraint weekly_plans_id_coach_key unique (id, coach_id);
alter table public.exams add constraint exams_id_coach_key unique (id, coach_id);
alter table public.packages add constraint packages_id_coach_key unique (id, coach_id);

do $$
declare t text;
begin
  foreach t in array array['guardians', 'consents', 'student_topics', 'study_logs', 'weekly_plans',
    'weekly_reviews', 'exams', 'meetings', 'private_notes', 'goals', 'packages', 'tasks']
  loop
    execute format('alter table public.%I add constraint %I foreign key (student_id, coach_id)
      references public.students (id, coach_id)', t, t || '_student_coach_fkey');
  end loop;
end $$;

alter table public.plan_tasks add constraint plan_tasks_plan_coach_fkey
  foreign key (plan_id, coach_id) references public.weekly_plans (id, coach_id);
alter table public.exam_results add constraint exam_results_exam_coach_fkey
  foreign key (exam_id, coach_id) references public.exams (id, coach_id);
alter table public.payments add constraint payments_package_coach_fkey
  foreign key (package_id, coach_id) references public.packages (id, coach_id);
