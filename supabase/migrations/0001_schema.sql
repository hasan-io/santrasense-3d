-- SantraSense schema, isolated in the `santra` schema so it never collides
-- with the other app that already uses the `public` schema in this project.
create schema if not exists santra;
grant usage on schema santra to anon, authenticated;

create table if not exists santra.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  account_role text not null default 'grower' check (account_role in ('grower','field_worker')),
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists santra.farms (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  grower text,
  district text,
  coords text,
  lat double precision,
  lon double precision,
  temp numeric,
  season_default text,
  soil_kind text,
  tree_count integer not null,
  columns integer not null,
  rows integer not null,
  spacing_x numeric,
  spacing_z numeric,
  slope numeric,
  default_weather text,
  humidity numeric,
  created_at timestamptz not null default now()
);

create table if not exists santra.zones (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references santra.farms(id) on delete cascade,
  zone char(1) not null check (zone in ('A','B','C','D')),
  soil_moisture numeric not null default 0,
  threshold numeric not null default 20,
  updated_at timestamptz not null default now(),
  unique (farm_id, zone)
);

create table if not exists santra.trees (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references santra.farms(id) on delete cascade,
  zone char(1) not null,
  row integer not null,
  col integer not null,
  state text not null default 'healthy' check (state in ('healthy','stress','disease')),
  ndvi numeric,
  moisture numeric,
  confidence numeric,
  pest text,
  pest_count integer,
  updated_at timestamptz not null default now(),
  unique (farm_id, zone, row, col)
);

create table if not exists santra.scans (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references santra.farms(id) on delete cascade,
  created_by uuid references auth.users(id),
  report_id text,
  health_score numeric,
  created_at timestamptz not null default now()
);

create table if not exists santra.detections (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid references santra.scans(id) on delete cascade,
  farm_id uuid not null references santra.farms(id) on delete cascade,
  tree_id uuid references santra.trees(id) on delete set null,
  class text not null,
  confidence numeric not null,
  image_path text,
  bbox jsonb,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists santra.alerts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references santra.farms(id) on delete cascade,
  detection_id uuid references santra.detections(id) on delete set null,
  priority text not null check (priority in ('urgent','moderate','info')),
  title text not null,
  description text,
  status text not null default 'open' check (status in ('open','acknowledged','resolved')),
  created_at timestamptz not null default now()
);

create table if not exists santra.spray_actions (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references santra.farms(id) on delete cascade,
  scan_id uuid references santra.scans(id),
  created_by uuid references auth.users(id),
  target_tree_ids jsonb not null default '[]',
  chemical text,
  volume_ml numeric,
  saved_ml numeric,
  status text not null default 'approved' check (status in ('approved','executed','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists santra.irrigation_actions (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references santra.farms(id) on delete cascade,
  zone char(1) not null,
  created_by uuid references auth.users(id),
  duration_min integer,
  status text not null default 'executed' check (status in ('scheduled','executed','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists santra.flight_schedules (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references santra.farms(id) on delete cascade,
  created_by uuid references auth.users(id),
  day text,
  time text,
  flight_type text,
  repeat text,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_at timestamptz not null default now()
);

-- Role helper (SECURITY DEFINER avoids recursive RLS on profiles).
create or replace function santra.user_role() returns text
language sql stable security definer set search_path = santra as $$
  select account_role from santra.profiles where id = auth.uid();
$$;

-- Row Level Security
alter table santra.profiles enable row level security;
create policy "profiles_select" on santra.profiles for select to authenticated using (true);
create policy "profiles_insert_own" on santra.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_own" on santra.profiles for update to authenticated using (id = auth.uid());

alter table santra.farms enable row level security;
create policy "farms_select" on santra.farms for select to authenticated using (true);
create policy "farms_all_grower" on santra.farms for all to authenticated using (santra.user_role() = 'grower') with check (santra.user_role() = 'grower');

alter table santra.zones enable row level security;
create policy "zones_select" on santra.zones for select to authenticated using (true);
create policy "zones_all_staff" on santra.zones for all to authenticated using (santra.user_role() in ('grower','field_worker')) with check (santra.user_role() in ('grower','field_worker'));

alter table santra.trees enable row level security;
create policy "trees_select" on santra.trees for select to authenticated using (true);
create policy "trees_all_staff" on santra.trees for all to authenticated using (santra.user_role() in ('grower','field_worker')) with check (santra.user_role() in ('grower','field_worker'));

alter table santra.scans enable row level security;
create policy "scans_select" on santra.scans for select to authenticated using (true);
create policy "scans_insert" on santra.scans for insert to authenticated with check (true);
create policy "scans_update_staff" on santra.scans for update to authenticated using (santra.user_role() in ('grower','field_worker'));

alter table santra.detections enable row level security;
create policy "detections_select" on santra.detections for select to authenticated using (true);
create policy "detections_insert" on santra.detections for insert to authenticated with check (true);
create policy "detections_update_staff" on santra.detections for update to authenticated using (santra.user_role() in ('grower','field_worker'));

alter table santra.alerts enable row level security;
create policy "alerts_select" on santra.alerts for select to authenticated using (true);
create policy "alerts_insert" on santra.alerts for insert to authenticated with check (true);
create policy "alerts_update_staff" on santra.alerts for update to authenticated using (santra.user_role() in ('grower','field_worker'));

alter table santra.spray_actions enable row level security;
create policy "spray_select" on santra.spray_actions for select to authenticated using (true);
create policy "spray_insert" on santra.spray_actions for insert to authenticated with check (true);
create policy "spray_update_staff" on santra.spray_actions for update to authenticated using (santra.user_role() in ('grower','field_worker')) with check (santra.user_role() in ('grower','field_worker'));

alter table santra.irrigation_actions enable row level security;
create policy "irrigation_select" on santra.irrigation_actions for select to authenticated using (true);
create policy "irrigation_insert" on santra.irrigation_actions for insert to authenticated with check (true);
create policy "irrigation_update_staff" on santra.irrigation_actions for update to authenticated using (santra.user_role() in ('grower','field_worker')) with check (santra.user_role() in ('grower','field_worker'));

alter table santra.flight_schedules enable row level security;
create policy "flights_select" on santra.flight_schedules for select to authenticated using (true);
create policy "flights_insert" on santra.flight_schedules for insert to authenticated with check (true);
create policy "flights_update_staff" on santra.flight_schedules for update to authenticated using (santra.user_role() in ('grower','field_worker')) with check (santra.user_role() in ('grower','field_worker'));

grant all on all tables in schema santra to anon, authenticated;
grant all on all sequences in schema santra to anon, authenticated;
grant execute on function santra.user_role() to anon, authenticated;

-- Auto-create a SantraSense profile (role: grower) when a user signs up.
create or replace function santra.handle_new_user()
returns trigger language plpgsql security definer set search_path = santra as $$
begin
  insert into santra.profiles (id, account_role, full_name)
  values (new.id, 'grower', coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists santra_on_auth_user_created on auth.users;
create trigger santra_on_auth_user_created
  after insert on auth.users
  for each row execute function santra.handle_new_user();
