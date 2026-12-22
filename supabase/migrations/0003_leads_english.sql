-- Two new modules:
-- 1. Consulting ("Tư vấn"): people who asked about a programme, before they
--    become customers. Replaces the sheet "Quản lý tư vấn khách hàng".
-- 2. English classes: the four classes a customer goes through (basic, IELTS,
--    speaking with a Vietnamese teacher, speaking with a foreign teacher).

-- ---------- consulting ----------

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles (id),
  consulted_on date not null default current_date,
  name text not null,
  phone text not null default '',
  gender text not null default '',
  source text not null default '',
  education text not null default '',
  english_level text not null default '',
  program text not null default '',
  field text not null default '',
  status text not null default 'follow_up' check (status in ('won', 'follow_up', 'dropped')),
  note text not null default '',
  follow_up text not null default '',
  created_at timestamptz not null default now()
);
create index leads_staff_idx on public.leads (staff_id);
create index leads_date_idx on public.leads (consulted_on);

alter table public.leads enable row level security;

-- Same rule as customers: staff work on their own rows, managers on all of them,
-- and only managers delete.
create policy leads_read on public.leads for select to authenticated
  using (public.is_manager() or (public.app_role() is not null and staff_id = (select auth.uid())));
create policy leads_insert on public.leads for insert to authenticated
  with check (public.is_manager() or (public.app_role() is not null and staff_id = (select auth.uid())));
create policy leads_update on public.leads for update to authenticated
  using (public.is_manager() or (public.app_role() is not null and staff_id = (select auth.uid())))
  with check (public.is_manager() or (public.app_role() is not null and staff_id = (select auth.uid())));
create policy leads_delete on public.leads for delete to authenticated
  using (public.is_manager());

-- new tables start with Supabase's default grants: take them back first
revoke all on public.leads from anon, authenticated;
grant select, insert, update, delete on public.leads to authenticated;

-- ---------- English classes ----------

-- One row per customer who studies English; created the first time something is saved.
create table public.english_classes (
  customer_id uuid primary key references public.customers (id) on delete cascade,
  tuition_paid boolean not null default false,

  basic_start date,
  basic_end date,
  basic_teacher text not null default '',
  basic_result text not null default '',
  basic_review text not null default '',

  ielts_start date,
  ielts_end date,
  ielts_class text not null default '',
  ielts_teacher text not null default '',
  ielts_review text not null default '',
  ielts_exam_date date,
  ielts_score numeric(2, 1) check (ielts_score between 0 and 9),
  ielts_listening numeric(2, 1) check (ielts_listening between 0 and 9),
  ielts_speaking numeric(2, 1) check (ielts_speaking between 0 and 9),
  ielts_reading numeric(2, 1) check (ielts_reading between 0 and 9),
  ielts_writing numeric(2, 1) check (ielts_writing between 0 and 9),
  ielts_result text not null default '',

  vn_start date,
  vn_end date,
  vn_type text not null default '',
  vn_teacher text not null default '',
  vn_review text not null default '',
  vn_note text not null default '',

  foreign_start date,
  foreign_end date,
  foreign_teacher text not null default '',
  foreign_review text not null default '',
  foreign_note text not null default '',

  updated_at timestamptz not null default now()
);

-- The English tab is open to every account, but staff cannot read other
-- people's customers. This hands out just the few fields the tab needs.
create function public.english_roster()
returns table (id uuid, code text, name text, sector text, staff_id uuid, english_date date, english_level text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.code, c.name, c.sector, c.staff_id, c.english_date, c.english_level
  from public.customers c
  where c.english_date is not null
    and c.status not in ('cancelled', 'visa_failed')
    and public.app_role() is not null
$$;

-- An account whose name is entered as a teacher of this student may fill in
-- the class details. Being stable, it reads the row as it was before the
-- update, so a teacher cannot use an update to reach another student's row.
create function public.teaches_english(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.english_classes e
    join public.profiles p on p.id = (select auth.uid())
    where e.customer_id = cid and p.active
      and p.name in (e.basic_teacher, e.ielts_teacher, e.vn_teacher, e.foreign_teacher)
  )
$$;

revoke execute on function public.english_roster(), public.teaches_english(uuid) from public, anon;
grant execute on function public.english_roster(), public.teaches_english(uuid) to authenticated;

alter table public.english_classes enable row level security;

create policy english_read on public.english_classes for select to authenticated
  using (public.app_role() is not null);
create policy english_insert on public.english_classes for insert to authenticated
  with check (public.can_edit_customer(customer_id));
create policy english_update on public.english_classes for update to authenticated
  using (public.can_edit_customer(customer_id) or public.teaches_english(customer_id))
  with check (public.can_edit_customer(customer_id) or public.teaches_english(customer_id));

revoke all on public.english_classes from anon, authenticated;
grant select, insert, update on public.english_classes to authenticated;
