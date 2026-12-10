-- Ödeme takibi: paket ve taksitleri tek işlemde oluşturma, ödeme kuralları.

alter table public.packages
  add constraint packages_ad check (length(trim(name)) between 1 and 120);

alter table public.payments
  -- Ödeme tarihi ve ödenen tutar birlikte girilir ya da ikisi de boştur.
  add constraint payments_odeme_birlikte check ((paid_on is null) = (paid_amount is null)),
  add constraint payments_yontem check (method is null or method in ('nakit', 'havale', 'kart', 'diger')),
  add column note text check (note is null or length(note) <= 300);

create index payments_package_idx on public.payments (package_id, installment_no);
create index payments_due_idx on public.payments (coach_id, due_on);

-- Paketi ve taksitlerini birlikte kaydeder. Taksit tutarlarının toplamı paket ücretine eşit olmalı.
create or replace function public.paket_olustur(
  p_student_id uuid,
  p_name text,
  p_starts_on date,
  p_ends_on date,
  p_total numeric,
  p_due_dates date[],
  p_amounts numeric[]
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_paket uuid;
  n int := coalesce(array_length(p_due_dates, 1), 0);
begin
  if n = 0 or n <> coalesce(array_length(p_amounts, 1), 0) then
    raise exception 'Taksit bilgisi eksik.';
  end if;
  if n > 36 then
    raise exception 'En fazla 36 taksit olabilir.';
  end if;
  if (select sum(a) from unnest(p_amounts) a) <> p_total then
    raise exception 'Taksitlerin toplamı paket ücretine eşit olmalı.';
  end if;
  insert into packages (student_id, name, starts_on, ends_on, total_amount, installment_count)
  values (p_student_id, trim(p_name), p_starts_on, p_ends_on, p_total, n)
  returning id into v_paket;
  for i in 1..n loop
    insert into payments (package_id, installment_no, due_on, amount)
    values (v_paket, i, p_due_dates[i], p_amounts[i]);
  end loop;
  return v_paket;
end $$;

revoke all on function public.paket_olustur(uuid, text, date, date, numeric, date[], numeric[]) from public, anon;
grant execute on function public.paket_olustur(uuid, text, date, date, numeric, date[], numeric[]) to authenticated;
