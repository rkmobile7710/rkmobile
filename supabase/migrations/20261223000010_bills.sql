-- Shop bills. bill_no comes from the database. Admin only; saved bills cannot be changed.
create table public.bills (
  id         uuid primary key default gen_random_uuid(),
  bill_no    bigint generated always as identity unique,
  order_id   uuid unique references public.orders(id) on delete set null,
  data       jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.bills enable row level security;
revoke all on public.bills from anon, authenticated;
grant select, insert on public.bills to authenticated;
create policy bills_admin_select on public.bills for select to authenticated using (public.is_admin());
create policy bills_admin_insert on public.bills for insert to authenticated with check (public.is_admin());
