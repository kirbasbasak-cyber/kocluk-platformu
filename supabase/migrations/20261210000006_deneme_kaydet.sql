-- Bir denemeyi ders sonuçlarıyla birlikte tek işlemde kaydeder.
-- Hata olursa (ör. soru sayısı aşılırsa) hiçbir şey kaydedilmez.
-- security invoker: RLS kuralları çağıran koç için geçerli kalır.
create or replace function public.deneme_kaydet(
  p_student_id uuid,
  p_section_id uuid,
  p_name text,
  p_publisher text,
  p_taken_on date,
  p_score numeric,
  p_rank int,
  p_results jsonb -- [{"subject_id": "...", "correct": 0, "wrong": 0}]
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_exam uuid;
  r jsonb;
begin
  if p_results is null or jsonb_array_length(p_results) = 0 then
    raise exception 'En az bir dersin sonucunu girin.';
  end if;
  insert into exams (student_id, section_id, name, publisher, taken_on, score, rank)
  values (p_student_id, p_section_id, p_name, nullif(trim(p_publisher), ''), p_taken_on, p_score, p_rank)
  returning id into v_exam;
  for r in select * from jsonb_array_elements(p_results) loop
    if not exists (select 1 from subjects where id = (r->>'subject_id')::uuid and section_id = p_section_id) then
      raise exception 'Ders bu oturuma ait değil.';
    end if;
    insert into exam_results (exam_id, subject_id, correct, wrong)
    values (v_exam, (r->>'subject_id')::uuid, (r->>'correct')::int, (r->>'wrong')::int);
  end loop;
  return v_exam;
end $$;

revoke all on function public.deneme_kaydet(uuid, uuid, text, text, date, numeric, int, jsonb) from public, anon;
grant execute on function public.deneme_kaydet(uuid, uuid, text, text, date, numeric, int, jsonb) to authenticated;
