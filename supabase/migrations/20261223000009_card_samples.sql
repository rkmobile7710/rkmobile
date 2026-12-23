-- Wedding card samples. card_no is given by the database and never reused.
create table public.card_samples (
  id         uuid primary key default gen_random_uuid(),
  card_no    bigint generated always as identity unique,
  image_path text not null,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.card_samples enable row level security;
revoke all on public.card_samples from anon, authenticated;
grant select on public.card_samples to anon, authenticated;
grant insert, update, delete on public.card_samples to authenticated;

create policy card_samples_select on public.card_samples
  for select to anon, authenticated using (is_visible or public.is_admin());
create policy card_samples_admin on public.card_samples
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-samples', 'card-samples', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "admin manages card samples" on storage.objects
  for all to authenticated
  using      (bucket_id = 'card-samples' and public.is_admin())
  with check (bucket_id = 'card-samples' and public.is_admin());
