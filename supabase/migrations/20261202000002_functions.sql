-- Moonhaven: server functions for the weekly crew board and for recording actions.
-- NOT APPLIED. Review before running against any database (see supabase/README.md).

-- ---------- record_action: the only way points get in ----------
-- Checks:
--   * the caller is signed in;
--   * the kind is known and the points come from the server table below, not the client;
--   * the client time is plausible (not in the future, not older than 10 minutes);
--   * actions are not faster than a person can play (min seconds between same kind);
--   * at most 600 points per rolling hour per player.
create or replace function public.record_action(p_kind text, p_client_at timestamptz)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  pts int;
  min_gap interval;
  last_at timestamptz;
  hour_pts int;
  contract uuid;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  -- Points per kind live here, on the server.
  select v.pts, v.gap into pts, min_gap
  from (values
    ('order', 10, interval '5 seconds'),
    ('crate', 15, interval '5 seconds'),
    ('rover', 20, interval '20 minutes'),
    ('goal', 15, interval '10 seconds'),
    ('mishap', 5, interval '3 minutes')
  ) as v(kind, pts, gap)
  where v.kind = p_kind;
  if pts is null then
    raise exception 'unknown action' using errcode = '22023';
  end if;

  -- Time sanity: client time within the last 10 minutes and not in the future.
  if p_client_at > now() + interval '30 seconds' or p_client_at < now() - interval '10 minutes' then
    return 0;
  end if;

  -- Plausible pace for this kind.
  select max(created_at) into last_at from public.score_events where user_id = uid and kind = p_kind;
  if last_at is not null and now() - last_at < min_gap then
    return 0;
  end if;

  -- Cap: 600 points per rolling hour.
  select coalesce(sum(points), 0) into hour_pts
  from public.score_events
  where user_id = uid and created_at > now() - interval '1 hour';
  if hour_pts >= 600 then
    return 0;
  end if;
  pts := least(pts, 600 - hour_pts);

  insert into public.score_events (user_id, kind, points, client_at) values (uid, p_kind, pts, p_client_at);

  -- Add to this week's crew contracts the player belongs to.
  for contract in
    select c.id
    from public.crew_contracts c
    join public.crew_members m on m.crew_id = c.crew_id and m.user_id = uid
    where c.week_start = date_trunc('week', now() at time zone 'utc')::date
  loop
    insert into public.contract_progress (contract_id, user_id, points, updated_at)
    values (contract, uid, pts, now())
    on conflict (contract_id, user_id)
    do update set points = public.contract_progress.points + excluded.points, updated_at = now();
  end loop;

  return pts;
end;
$$;
revoke all on function public.record_action(text, timestamptz) from public;
grant execute on function public.record_action(text, timestamptz) to authenticated;

-- ---------- crew_week_board: this week's points for one crew ----------
create or replace function public.crew_week_board(p_crew uuid)
returns table (user_id uuid, points bigint)
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id, coalesce(sum(e.points), 0) as points
  from public.crew_members m
  left join public.score_events e
    on e.user_id = m.user_id
   and e.created_at >= date_trunc('week', now() at time zone 'utc') at time zone 'utc'
  where m.crew_id = p_crew
    and public.in_crew(p_crew, auth.uid())
  group by m.user_id
  order by points desc;
$$;
revoke all on function public.crew_week_board(uuid) from public;
grant execute on function public.crew_week_board(uuid) to authenticated;

create index if not exists score_events_kind_idx on public.score_events (user_id, kind, created_at desc);
create index if not exists score_events_week_idx on public.score_events (created_at);
