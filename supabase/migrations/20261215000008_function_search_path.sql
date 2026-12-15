-- Phase 5 (final): pin the search_path of the helper functions so they can never resolve names
-- from another schema (clears the "function_search_path_mutable" security advisor warnings).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('set_updated_at','guard_profile_update','set_slug_from_name','generate_order_number','slugify','display_name','category_counts')
  loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
  end loop;
end $$;
