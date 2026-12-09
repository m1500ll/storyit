-- Where each customer came from (ad links ?utm_source=facebook&utm_content=pubA, fbclid, ttclid, gclid or the referring
-- site): remembered in the browser on arrival, attached once to the account just after sign-up (set_attribution).
alter table public.profiles add column if not exists attribution jsonb;

create or replace function public.set_attribution(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); created timestamptz;
begin
  if uid is null then return 'not_signed_in'; end if;
  select u.created_at into created from auth.users u where u.id = uid;
  -- only for a new account (older accounts were not brought by today's link), and only once
  if created is null or created < now() - interval '3 days' then return 'too_old'; end if;
  update public.profiles set attribution = jsonb_strip_nulls(jsonb_build_object(
      'source',   nullif(left(lower(coalesce(p->>'source', '')), 40), ''),
      'medium',   nullif(left(lower(coalesce(p->>'medium', '')), 40), ''),
      'campaign', nullif(left(coalesce(p->>'campaign', ''), 80), ''),
      'content',  nullif(left(coalesce(p->>'content', ''), 80), ''),
      'ref',      nullif(left(lower(coalesce(p->>'ref', '')), 80), ''),
      'landing',  nullif(left(coalesce(p->>'landing', ''), 120), ''),
      'at',       nullif(left(coalesce(p->>'at', ''), 30), '')))
    where id = uid and attribution is null;
  return 'ok';
end $$;
revoke all on function public.set_attribution(jsonb) from public, anon;
grant execute on function public.set_attribution(jsonb) to authenticated;
