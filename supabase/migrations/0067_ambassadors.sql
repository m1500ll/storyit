-- Ambassador programme (Dec 2026): people sign up from a public page (ads) and get a partner link at once.
-- 30 % of the first payment of each customer they bring (commission_rate 0.30, see record_affiliate_payment).
alter table public.affiliates add column if not exists kind text not null default 'partner' check (kind in ('partner', 'ambassador'));
alter table public.affiliates add column if not exists email text;
alter table public.affiliates add column if not exists tiktok text;
alter table public.affiliates add column if not exists availability text;
create unique index if not exists affiliates_ambassador_email on public.affiliates (lower(email)) where kind = 'ambassador';
