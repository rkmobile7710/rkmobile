create table public.sales (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  qty integer not null check (qty > 0),
  cost_price numeric not null check (cost_price >= 0),
  sell_price numeric not null check (sell_price > 0),
  profit numeric generated always as ((sell_price - cost_price) * qty) stored,
  bill_id uuid references public.bills(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.sales enable row level security;
revoke all on public.sales from anon, authenticated;
grant select on public.sales to authenticated;
create policy sales_admin_select on public.sales for select to authenticated using (public.is_admin());

create or replace function public.admin_sell(
  p_product uuid, p_qty integer, p_cost numeric, p_sell numeric,
  p_name text default '', p_mobile text default '', p_imei text default '')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_name text; v_bill public.bills;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_qty is null or p_qty < 1 or p_cost is null or p_cost < 0 or p_sell is null or p_sell <= 0 then
    raise exception 'Quantity aur rate sahi bharein';
  end if;
  update public.products set stock = stock - p_qty, sold_count = sold_count + p_qty
    where id = p_product and stock >= p_qty returning name into v_name;
  if not found then raise exception 'Itna stock nahi hai'; end if;
  insert into public.bills (data) values (jsonb_build_object(
    'name', coalesce(nullif(left(trim(p_name), 48), ''), 'Cash customer'), 'mobile', p_mobile, 'address', '', 'model', '', 'imei', p_imei,
    'advance', p_qty * p_sell,
    'items', jsonb_build_array(jsonb_build_object('name', left(v_name, 42), 'qty', p_qty, 'rate', p_sell))))
    returning * into v_bill;
  insert into public.sales (product_id, product_name, qty, cost_price, sell_price, bill_id)
    values (p_product, v_name, p_qty, p_cost, p_sell, v_bill.id);
  return to_jsonb(v_bill) || jsonb_build_object('profit', (p_sell - p_cost) * p_qty);
end $$;
revoke execute on function public.admin_sell(uuid,integer,numeric,numeric,text,text,text) from public, anon;
grant execute on function public.admin_sell(uuid,integer,numeric,numeric,text,text,text) to authenticated;
