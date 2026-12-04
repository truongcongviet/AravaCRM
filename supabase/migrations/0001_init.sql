-- ARAVA CRM: tables, permissions and helper functions.
-- Roles: managers see and edit everything, including money.
--        staff work on their own customers only and never see fees.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null unique,
  email text not null unique,
  phone text unique,
  role text not null default 'staff' check (role in ('manager', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  sector text not null check (sector in ('Chăn nuôi', 'Trồng trọt')),
  staff_id uuid not null references public.profiles (id),
  status text not null default 'preparing' check (
    status in ('preparing', 'sstf', 'awaiting_visa', 'visa', 'interning', 'finished', 'cancelled', 'visa_failed')
  ),
  source text not null default '',
  english_level text not null default '',
  gender text not null default '',
  dob date,
  zalo text not null default '',
  email text not null default '',
  address text not null default '',
  cccd text not null default '',
  education text not null default '',
  major text not null default '',
  vb2_date date,
  vb2_school text not null default '',
  english_date date,
  program_date date,
  expected_ready_date date,
  farm_search_date date,
  partner text not null default '',
  farm_date date,
  farm_type text not null default '',
  contract_date date,
  contract_no text not null default '',
  visa_start_date date,
  departure_date date,
  note text not null default '',
  wanted_farm_type text not null default '',
  wanted_detail text not null default '',
  created_at timestamptz not null default now()
);
create index customers_staff_idx on public.customers (staff_id);
create index customers_status_idx on public.customers (status);

create table public.status_history (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  date date not null default current_date,
  from_status text,
  to_status text not null,
  by_id uuid references public.profiles (id),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index status_history_customer_idx on public.status_history (customer_id);

create table public.care_logs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  date date not null,
  method text not null default '',
  content text not null default '',
  staff_id uuid references public.profiles (id),
  -- 1–5 when the log completes a scheduled session, null for an extra contact
  session smallint check (session between 1 and 5),
  created_at timestamptz not null default now()
);
create index care_logs_customer_idx on public.care_logs (customer_id);
create unique index care_logs_one_per_session on public.care_logs (customer_id, session) where session is not null;

create table public.sstf_tasks (
  customer_id uuid not null references public.customers (id) on delete cascade,
  idx smallint not null check (idx between 0 and 2),
  assignee_id uuid references public.profiles (id),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  done_date date,
  -- only used by task 2 (arrange the farm-English class)
  class_shift text not null default '',
  class_start date,
  primary key (customer_id, idx)
);
create index sstf_tasks_assignee_idx on public.sstf_tasks (assignee_id);

-- Fee settings live apart from customers so that staff cannot read them.
create table public.customer_fees (
  customer_id uuid primary key references public.customers (id) on delete cascade,
  fee_override bigint check (fee_override > 0),
  collection text not null default '' check (collection in ('', 'reminded', 'deferred')),
  promised_date date
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  date date not null,
  amount bigint not null check (amount > 0),
  invoice_no text not null default '',
  invoice_date date,
  note text not null default '',
  by_id uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index payments_customer_idx on public.payments (customer_id);

-- ---------- helper functions (security definer: they read past RLS) ----------

-- Role of the signed-in user, or null when the account is missing or disabled.
create function public.app_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and active
$$;

create function public.is_manager() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() = 'manager', false)
$$;

-- Staff may open a customer who is waiting for a farm when one of the SSTF tasks is theirs.
create function public.has_sstf_task(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.sstf_tasks t
    join public.customers c on c.id = t.customer_id
    where t.customer_id = cid and t.assignee_id = (select auth.uid()) and c.status = 'sstf'
  ) and public.app_role() is not null
$$;

create function public.can_edit_customer(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_manager() or (
    public.app_role() is not null
    and exists (select 1 from public.customers c where c.id = cid and c.staff_id = (select auth.uid()))
  )
$$;

create function public.can_view_customer(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_edit_customer(cid) or public.has_sstf_task(cid)
$$;

-- Next customer code: C/T + month + year of registration + a number that
-- restarts every year and runs separately for each sector. Staff cannot see
-- other people's customers, so the number has to be worked out here.
create function public.next_customer_code(p_sector text, p_date date) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  prefix text := case when p_sector = 'Trồng trọt' then 'T' else 'C' end;
  yy text := to_char(p_date, 'YY');
  seq int;
begin
  if public.app_role() is null then
    raise exception 'not allowed';
  end if;
  select coalesce(max(right(code, 3)::int), 0) + 1 into seq
  from public.customers
  where code ~ ('^' || prefix || '[0-9]{2}' || yy || '[0-9]{3}$');
  return prefix || to_char(p_date, 'MM') || yy || lpad(seq::text, 3, '0');
end
$$;

revoke execute on function public.app_role(), public.is_manager(), public.has_sstf_task(uuid),
  public.can_edit_customer(uuid), public.can_view_customer(uuid), public.next_customer_code(text, date)
  from public, anon;
grant execute on function public.app_role(), public.is_manager(), public.has_sstf_task(uuid),
  public.can_edit_customer(uuid), public.can_view_customer(uuid), public.next_customer_code(text, date)
  to authenticated;

-- ---------- row level security ----------

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.status_history enable row level security;
alter table public.care_logs enable row level security;
alter table public.sstf_tasks enable row level security;
alter table public.customer_fees enable row level security;
alter table public.payments enable row level security;

-- Accounts are created and changed only through the server (secret key).
create policy profiles_read on public.profiles for select to authenticated
  using (public.app_role() is not null);

create policy customers_read on public.customers for select to authenticated
  using (public.is_manager() or (public.app_role() is not null and staff_id = (select auth.uid())) or public.has_sstf_task(id));
create policy customers_insert on public.customers for insert to authenticated
  with check (public.is_manager() or (public.app_role() is not null and staff_id = (select auth.uid())));
create policy customers_update on public.customers for update to authenticated
  using (public.is_manager() or (public.app_role() is not null and staff_id = (select auth.uid())))
  with check (public.is_manager() or (public.app_role() is not null and staff_id = (select auth.uid())));
create policy customers_delete on public.customers for delete to authenticated
  using (public.is_manager());

create policy history_read on public.status_history for select to authenticated
  using (public.can_view_customer(customer_id));
create policy history_insert on public.status_history for insert to authenticated
  with check (public.can_edit_customer(customer_id));

create policy care_read on public.care_logs for select to authenticated
  using (public.can_view_customer(customer_id));
create policy care_insert on public.care_logs for insert to authenticated
  with check (public.can_edit_customer(customer_id));
create policy care_delete on public.care_logs for delete to authenticated
  using (public.can_edit_customer(customer_id));

create policy tasks_read on public.sstf_tasks for select to authenticated
  using (public.can_view_customer(customer_id));
create policy tasks_insert on public.sstf_tasks for insert to authenticated
  with check (public.can_edit_customer(customer_id));
-- the person a task is assigned to may update it, but not hand it to someone else
create policy tasks_update on public.sstf_tasks for update to authenticated
  using (public.can_edit_customer(customer_id) or (public.has_sstf_task(customer_id) and assignee_id = (select auth.uid())))
  with check (public.can_edit_customer(customer_id) or assignee_id = (select auth.uid()));

create policy fees_all on public.customer_fees for all to authenticated
  using (public.is_manager()) with check (public.is_manager());
create policy payments_all on public.payments for all to authenticated
  using (public.is_manager()) with check (public.is_manager());

-- anon gets nothing; signed-in users get table access that RLS then narrows
revoke all on all tables in schema public from anon;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.customers, public.care_logs, public.sstf_tasks,
  public.customer_fees, public.payments to authenticated;
grant select, insert on public.status_history to authenticated;
