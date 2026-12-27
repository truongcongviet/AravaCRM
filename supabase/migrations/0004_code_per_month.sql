-- Customer codes now count per month: C0127001 is the first Chăn nuôi customer
-- registered in January 2027, C0227001 the first one in February 2027. Before
-- this the number ran through the whole year. Codes already given out stay as
-- they are; a month that already has codes continues after its highest number.

create or replace function public.next_customer_code(p_sector text, p_date date) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  prefix text := case when p_sector = 'Trồng trọt' then 'T' else 'C' end;
  mmyy text := to_char(p_date, 'MMYY');
  seq int;
begin
  if public.app_role() is null then
    raise exception 'not allowed';
  end if;
  select coalesce(max(right(code, 3)::int), 0) + 1 into seq
  from public.customers
  where code ~ ('^' || prefix || mmyy || '[0-9]{3}$');
  return prefix || mmyy || lpad(seq::text, 3, '0');
end
$$;
