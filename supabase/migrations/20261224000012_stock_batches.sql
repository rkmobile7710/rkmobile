-- Purchases: every new lot of stock keeps its own cost and selling price. Admin only.
create table public.stock_batches (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  qty         integer not null check (qty > 0),
  cost_price  numeric(10,2) not null check (cost_price >= 0),
  sell_price  numeric(10,2) not null check (sell_price > 0),
  added_stock boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table public.stock_batches enable row level security;
revoke all on public.stock_batches from anon, authenticated;
grant select on public.stock_batches to authenticated;
create policy stock_batches_admin on public.stock_batches for select to authenticated using (public.is_admin());

create function public.admin_add_batch(p_product uuid, p_qty int, p_cost numeric, p_sell numeric, p_add boolean, p_update_price boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  insert into public.stock_batches (product_id, qty, cost_price, sell_price, added_stock)
    values (p_product, p_qty, p_cost, p_sell, p_add);
  update public.products set
    stock = stock + case when p_add then p_qty else 0 end,
    price = case when p_update_price then p_sell else price end,
    mrp   = case when p_update_price then greatest(mrp, p_sell) else mrp end
  where id = p_product;
end $$;

-- Undo a wrong entry, including the stock it added.
create function public.admin_delete_batch(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare b public.stock_batches;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  delete from public.stock_batches where id = p_id returning * into b;
  if b.added_stock then
    update public.products set stock = stock - b.qty where id = b.product_id and stock >= b.qty;
    if not found then raise exception 'Some of this stock is already sold, so the entry cannot be deleted'; end if;
  end if;
end $$;
revoke all on function public.admin_add_batch(uuid,int,numeric,numeric,boolean,boolean), public.admin_delete_batch(uuid) from public, anon;
grant execute on function public.admin_add_batch(uuid,int,numeric,numeric,boolean,boolean), public.admin_delete_batch(uuid) to authenticated;
