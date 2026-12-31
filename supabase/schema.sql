-- Neighbor reports for BuildingPulse. Run once in the Supabase SQL editor.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  housenumber text not null,
  street text not null,
  borough text not null,
  category text not null,
  title text not null check (char_length(title) between 1 and 80),
  description text check (char_length(description) <= 1000),
  -- new: shows the category, plus the title if it is a ready-made one
  -- approved: shows everything
  -- hidden: shows nothing
  status text not null default 'new' check (status in ('new', 'approved', 'hidden')),
  sender text not null
);

create index reports_building on public.reports (borough, street, housenumber, created_at desc);
create index reports_sender on public.reports (sender, created_at desc);

-- No policies on purpose: only the site's server, with the secret key, can read or write.
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant select, insert, update, delete on public.reports to service_role;
