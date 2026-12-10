-- Hedefler: net hedefi bir oturuma bağlı olmalı; ders seçildiyse oturum da seçilmeli.
-- Başlık ve değer sınırları.
alter table public.goals
  add constraint goals_net_oturum check (metric <> 'net' or section_id is not null),
  add constraint goals_ders_oturum check (subject_id is null or section_id is not null),
  add constraint goals_baslik check (length(trim(title)) between 1 and 160),
  add constraint goals_degerler check (start_value >= 0 and target_value >= 0);
