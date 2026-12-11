-- Bir denemeyi ve ders sonuçlarını tek işlemde günceller.
-- Oturum (section) ve öğrenci değişmez; sonuçlar silinip yeniden yazılır.
-- Hata olursa (ör. ders oturuma ait değilse) hiçbir şey değişmez.
-- security invoker: RLS kuralları çağıran koç için geçerli kalır.
create or replace function public.deneme_guncelle(
  p_exam_id uuid,
  p_name text,
  p_publisher text,
  p_taken_on date,
  p_score numeric,
  p_rank int,
  p_results jsonb -- [{"subject_id": "...", "correct": 0, "wrong": 0}]
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_section uuid;
  r jsonb;
begin
  if p_results is null or jsonb_array_length(p_results) = 0 then
    raise exception 'En az bir dersin sonucunu girin.';
  end if;
  -- Denemenin oturumu; satır RLS ile görünmüyorsa güncelleme de yapılamaz.
  select section_id into v_section from exams where id = p_exam_id;
  if v_section is null then
    raise exception 'Deneme bulunamadı.';
  end if;

  update exams
    set name = p_name, publisher = nullif(trim(p_publisher), ''), taken_on = p_taken_on,
        score = p_score, rank = p_rank
    where id = p_exam_id;

  delete from exam_results where exam_id = p_exam_id;
  for r in select * from jsonb_array_elements(p_results) loop
    if not exists (select 1 from subjects where id = (r->>'subject_id')::uuid and section_id = v_section) then
      raise exception 'Ders bu oturuma ait değil.';
    end if;
    insert into exam_results (exam_id, subject_id, correct, wrong)
    values (p_exam_id, (r->>'subject_id')::uuid, (r->>'correct')::int, (r->>'wrong')::int);
  end loop;
  return p_exam_id;
end $$;

revoke all on function public.deneme_guncelle(uuid, text, text, date, numeric, int, jsonb) from public, anon;
grant execute on function public.deneme_guncelle(uuid, text, text, date, numeric, int, jsonb) to authenticated;
