-- Uygulamanın tablolara erişim yetkileri.
-- Supabase projesi "Grant API access automatically" kapalı açıldı; bu yüzden
-- yetkiler burada tek tek verilir. Giriş yapmamış ziyaretçiye (anon) hiçbir
-- yetki verilmez. Giriş yapan koç ise RLS kuralları sayesinde yalnızca kendi
-- kayıtlarını görür.

grant usage on schema public to authenticated;
revoke all on all tables in schema public from anon;

-- Koç profili: okuma ve güncelleme (satır, kayıt olunca otomatik oluşur).
grant select, update on public.coaches to authenticated;

-- İşlem kaydı: yalnızca okunur, yazma tetikleyicilerle yapılır.
grant select on public.audit_log to authenticated;

-- Müfredat: okunur.
grant select on public.exam_tracks, public.sections, public.subjects, public.topics to authenticated;

-- Öğrenci: silinmez, arşivlenir.
grant select, insert, update on public.students to authenticated;

-- Öğrenciye bağlı kayıtlar.
grant select, insert, update, delete on
  public.guardians, public.consents, public.student_topics, public.study_logs,
  public.weekly_plans, public.plan_tasks, public.weekly_reviews, public.exams,
  public.exam_results, public.meetings, public.private_notes, public.goals,
  public.packages, public.payments, public.tasks
to authenticated;
