-- Takvim hatırlatmaları (tasks tablosu): tür, saat, kurallar ve dizin.

alter table public.tasks add column kind text not null default 'hatirlatma' check (kind in ('hatirlatma', 'sinav'));
alter table public.tasks add column due_time time;
alter table public.tasks add constraint tasks_title_check check (length(trim(title)) between 1 and 200);
alter table public.tasks alter column due_on set not null;
create index tasks_coach_due_idx on public.tasks (coach_id, due_on);
