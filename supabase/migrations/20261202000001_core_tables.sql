-- Moonhaven: core tables for saves, snapshots, visits, postcards and scores.
-- NOT APPLIED. Review before running against any database (see supabase/README.md).
--
-- Every table has row level security. Players can only read and write their own rows,
-- except where a friend may read (snapshots) or insert a small, checked action
-- (visit_actions, postcards). Score points are written only by the server function
-- in the next migration, never directly by players.

create extension if not exists pgcrypto;

-- ---------- Friends (who can see whom) ----------
create table if not exists public.friendships (
  user_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
alter table public.friendships enable row level security;
create index if not exists friendships_friend_idx on public.friendships (friend_id);

create policy "friendships: read my own" on public.friendships
  for select to authenticated using (user_id = auth.uid() or friend_id = auth.uid());
create policy "friendships: add my own" on public.friendships
  for insert to authenticated with check (user_id = auth.uid());
create policy "friendships: remove my own" on public.friendships
  for delete to authenticated using (user_id = auth.uid());

-- Two-way friendship check used by the policies below.
create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.friendships f where f.user_id = a and f.friend_id = b)
     and exists (select 1 from public.friendships f where f.user_id = b and f.friend_id = a);
$$;
revoke all on function public.are_friends(uuid, uuid) from public;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- ---------- Saves: one cloud save per player ----------
create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  schema_version int not null check (schema_version between 1 and 1000),
  data jsonb not null check (pg_column_size(data) < 512000),
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;

create policy "saves: read my own" on public.saves
  for select to authenticated using (user_id = auth.uid());
create policy "saves: insert my own" on public.saves
  for insert to authenticated with check (user_id = auth.uid());
create policy "saves: update my own" on public.saves
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Colony snapshots: what friends see on a visit ----------
create table if not exists public.colony_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  colony_name text not null check (char_length(colony_name) between 1 and 24),
  level int not null check (level between 1 and 999),
  craters int not null default 0 check (craters between 0 and 999),
  -- Only layout and cosmetics: kind, col, row, width, level per module; keepsake ids.
  layout jsonb not null check (pg_column_size(layout) < 32000),
  keepsakes text[] not null default '{}',
  is_current boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.colony_snapshots enable row level security;
create index if not exists colony_snapshots_user_idx on public.colony_snapshots (user_id, created_at desc);
create unique index if not exists colony_snapshots_one_current on public.colony_snapshots (user_id) where is_current;

create policy "snapshots: read mine or a friend's" on public.colony_snapshots
  for select to authenticated using (user_id = auth.uid() or public.are_friends(auth.uid(), user_id));
create policy "snapshots: write my own" on public.colony_snapshots
  for insert to authenticated with check (user_id = auth.uid());
create policy "snapshots: update my own" on public.colony_snapshots
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "snapshots: delete my own" on public.colony_snapshots
  for delete to authenticated using (user_id = auth.uid());

-- ---------- Visit actions: a friendly wave, once a day per friend ----------
create table if not exists public.visit_actions (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null references auth.users (id) on delete cascade,
  host_id uuid not null references auth.users (id) on delete cascade,
  action text not null check (action in ('wave')),
  day date not null default (now() at time zone 'utc')::date,
  created_at timestamptz not null default now(),
  check (visitor_id <> host_id),
  unique (visitor_id, host_id, action, day)
);
alter table public.visit_actions enable row level security;
create index if not exists visit_actions_host_idx on public.visit_actions (host_id, created_at desc);

create policy "visits: see the ones I made or got" on public.visit_actions
  for select to authenticated using (visitor_id = auth.uid() or host_id = auth.uid());
create policy "visits: wave at a friend" on public.visit_actions
  for insert to authenticated with check (visitor_id = auth.uid() and public.are_friends(auth.uid(), host_id));

-- ---------- Postcards: preset ids only, never free text ----------
create table if not exists public.postcards (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  preset_id text not null check (preset_id in ('hello', 'nice-base', 'thanks-help', 'happy-holidays', 'see-stars')),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
alter table public.postcards enable row level security;
create index if not exists postcards_recipient_idx on public.postcards (recipient_id, created_at desc);
create index if not exists postcards_sender_idx on public.postcards (sender_id, created_at desc);

create policy "postcards: see mine" on public.postcards
  for select to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
create policy "postcards: send to a friend" on public.postcards
  for insert to authenticated with check (sender_id = auth.uid() and public.are_friends(auth.uid(), recipient_id));
create policy "postcards: mark mine as read" on public.postcards
  for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

-- ---------- Crews, weekly contracts and score events ----------
create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 32),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.crew_members (
  crew_id uuid not null references public.crews (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
create index if not exists crew_members_user_idx on public.crew_members (user_id);

create or replace function public.in_crew(c uuid, u uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.crew_members m where m.crew_id = c and m.user_id = u);
$$;
revoke all on function public.in_crew(uuid, uuid) from public;
grant execute on function public.in_crew(uuid, uuid) to authenticated;

create policy "crews: members can read" on public.crews
  for select to authenticated using (public.in_crew(id, auth.uid()) or created_by = auth.uid());
create policy "crews: create" on public.crews
  for insert to authenticated with check (created_by = auth.uid());
create policy "crew members: members can read" on public.crew_members
  for select to authenticated using (public.in_crew(crew_id, auth.uid()));
create policy "crew members: join or leave myself" on public.crew_members
  for insert to authenticated with check (user_id = auth.uid());
create policy "crew members: leave" on public.crew_members
  for delete to authenticated using (user_id = auth.uid());

create table if not exists public.crew_contracts (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null references public.crews (id) on delete cascade,
  week_start date not null,
  goal_points int not null check (goal_points between 1 and 1000000),
  title text not null check (char_length(title) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (crew_id, week_start)
);
alter table public.crew_contracts enable row level security;
create policy "contracts: members can read" on public.crew_contracts
  for select to authenticated using (public.in_crew(crew_id, auth.uid()));
-- Contracts are created by the server (service role), never by players.

create table if not exists public.score_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('order', 'crate', 'rover', 'goal', 'mishap')),
  points int not null check (points between 1 and 100),
  client_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.score_events enable row level security;
create index if not exists score_events_user_time_idx on public.score_events (user_id, created_at desc);
create policy "scores: read my own" on public.score_events
  for select to authenticated using (user_id = auth.uid());
-- No insert policy: points arrive only through public.record_action() (next migration).

create table if not exists public.contract_progress (
  contract_id uuid not null references public.crew_contracts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  points int not null default 0 check (points >= 0),
  updated_at timestamptz not null default now(),
  primary key (contract_id, user_id)
);
alter table public.contract_progress enable row level security;
create index if not exists contract_progress_user_idx on public.contract_progress (user_id);
create policy "progress: crew members can read" on public.contract_progress
  for select to authenticated using (
    exists (select 1 from public.crew_contracts c where c.id = contract_id and public.in_crew(c.crew_id, auth.uid()))
  );
-- No insert or update policy: written only by public.record_action().

-- ---------- Grants ----------
revoke all on all tables in schema public from anon;
grant select, insert, update on public.saves to authenticated;
grant select, insert, update, delete on public.colony_snapshots to authenticated;
grant select, insert, delete on public.friendships to authenticated;
grant select, insert on public.visit_actions to authenticated;
grant select, insert, update (read_at) on public.postcards to authenticated;
grant select, insert on public.crews to authenticated;
grant select, insert, delete on public.crew_members to authenticated;
grant select on public.crew_contracts to authenticated;
grant select on public.score_events to authenticated;
grant select on public.contract_progress to authenticated;
