-- Changes requested after the first review:
-- farm name and editable visa end date, progress notes while looking for a
-- farm, four more care sessions for customers in Denmark, and the staff
-- member who looks after customers once they are there.

alter table public.customers
  add column farm_name text not null default '',
  add column farm_search_note text not null default '',
  -- null = visa start + 18 months
  add column visa_end_date date;

-- The person who makes the care calls to customers interning in Denmark.
alter table public.profiles add column denmark_care boolean not null default false;
update public.profiles set denmark_care = true where name = 'Nhựt';

-- Sessions 6–8: 1 day, 1 month and 2 months after departure (Denmark carer).
-- Session 9: 450 days after departure (future plans).
alter table public.care_logs drop constraint care_logs_session_check;
alter table public.care_logs add constraint care_logs_session_check check (session between 1 and 9);

create function public.has_denmark_care(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.customers c
    join public.profiles p on p.id = (select auth.uid())
    where c.id = cid and c.status = 'interning' and p.denmark_care and p.active
  )
$$;
revoke execute on function public.has_denmark_care(uuid) from public, anon;
grant execute on function public.has_denmark_care(uuid) to authenticated;

create or replace function public.can_view_customer(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_edit_customer(cid) or public.has_sstf_task(cid) or public.has_denmark_care(cid)
$$;

drop policy customers_read on public.customers;
create policy customers_read on public.customers for select to authenticated
  using (
    public.is_manager()
    or (public.app_role() is not null and staff_id = (select auth.uid()))
    or public.has_sstf_task(id)
    or public.has_denmark_care(id)
  );

-- The Denmark carer may record (and take back) their own three sessions and nothing else.
drop policy care_insert on public.care_logs;
create policy care_insert on public.care_logs for insert to authenticated
  with check (
    public.can_edit_customer(customer_id)
    or (public.has_denmark_care(customer_id) and session between 6 and 8 and staff_id = (select auth.uid()))
  );
drop policy care_delete on public.care_logs;
create policy care_delete on public.care_logs for delete to authenticated
  using (
    public.can_edit_customer(customer_id)
    or (public.has_denmark_care(customer_id) and session between 6 and 8 and staff_id = (select auth.uid()))
  );
