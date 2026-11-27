create table public.ct_colleges (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) between 2 and 120),
  campus text not null default '' check (length(campus) <= 100)
);
create unique index ct_college_name on public.ct_colleges (lower(trim(name)), lower(trim(campus)));

create table public.ct_college_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  campus text not null default '' check (length(campus) <= 100)
);
create unique index ct_request_name on public.ct_college_requests (user_id, lower(trim(name)), lower(trim(campus)));

create table public.ct_members (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  college_id bigint not null references public.ct_colleges,
  display_name text not null check (length(trim(display_name)) between 1 and 60),
  branch text not null default '' check (length(branch) <= 60),
  graduation_year integer check (graduation_year between 2000 and 2100),
  show_directory boolean not null default false,
  show_scores boolean not null default false
);
create index ct_members_college_idx on public.ct_members (college_id);

create table public.ct_learning (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  progress jsonb not null default '{}' check (jsonb_typeof(progress) = 'object' and octet_length(progress::text) <= 200000)
);

create table public.ct_scores (
  user_id uuid primary key references auth.users on delete cascade,
  synced_at timestamptz not null default now(),
  scores jsonb not null default '{}'
);

create table public.ct_organizers (
  college_id bigint not null references public.ct_colleges,
  user_id uuid not null references auth.users on delete cascade,
  primary key (college_id, user_id)
);

create table public.ct_events (
  id bigint generated always as identity primary key,
  college_id bigint not null references public.ct_colleges,
  created_by uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('group', 'challenge', 'contest')),
  title text not null check (length(trim(title)) between 1 and 140),
  details text not null default '' check (length(details) <= 400),
  contest_key text check (length(contest_key) <= 120),
  ends_at timestamptz,
  goal integer check (goal between 1 and 100000),
  team_goal boolean not null default false,
  sheet text not null default '' check (length(sheet) <= 40),
  created_at timestamptz not null default now(),
  check ((kind = 'contest') = (contest_key is not null)),
  check (kind <> 'challenge' or (goal is not null and ends_at is not null and ends_at > created_at)),
  check (sheet in ('', 'arrays', 'search', 'trees', 'graphs', 'greedy', 'dp'))
);
create unique index ct_single_contest on public.ct_events (college_id, contest_key) where contest_key is not null;
create index ct_events_college_idx on public.ct_events (college_id);

create table public.ct_event_members (
  event_id bigint not null references public.ct_events on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  share_name boolean not null default false,
  sheet_progress integer check (sheet_progress between 0 and 100),
  joined_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

alter table public.ct_colleges enable row level security;
alter table public.ct_college_requests enable row level security;
alter table public.ct_members enable row level security;
alter table public.ct_learning enable row level security;
alter table public.ct_scores enable row level security;
alter table public.ct_organizers enable row level security;
alter table public.ct_events enable row level security;
alter table public.ct_event_members enable row level security;

revoke all on public.ct_colleges, public.ct_college_requests, public.ct_members, public.ct_learning,
  public.ct_scores, public.ct_organizers, public.ct_events, public.ct_event_members from anon, authenticated;
grant select on public.ct_colleges, public.ct_scores, public.ct_organizers to authenticated;
grant select, insert on public.ct_college_requests, public.ct_events to authenticated;
grant select, insert, update, delete on public.ct_members, public.ct_learning to authenticated;
grant select, delete, insert (event_id, user_id, share_name), update (share_name, sheet_progress) on public.ct_event_members to authenticated;
grant all on public.ct_scores to service_role;
grant select on public.ct_members to service_role;
grant usage on sequence public.ct_college_requests_id_seq, public.ct_events_id_seq to authenticated;

create policy ct_colleges_read on public.ct_colleges for select to authenticated using (true);
create policy ct_requests_own on public.ct_college_requests to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ct_members_own on public.ct_members to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ct_learning_own on public.ct_learning to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ct_scores_own on public.ct_scores for select to authenticated using (user_id = (select auth.uid()));
create policy ct_organizer_own on public.ct_organizers for select to authenticated using (user_id = (select auth.uid()));
create policy ct_events_campus on public.ct_events for select to authenticated
  using (college_id = (select college_id from public.ct_members where user_id = (select auth.uid())));
create policy ct_events_create on public.ct_events for insert to authenticated with check (
  created_by = (select auth.uid())
  and college_id = (select college_id from public.ct_members where user_id = (select auth.uid()))
  and (kind <> 'challenge' or exists (
    select 1 from public.ct_organizers o where o.college_id = ct_events.college_id and o.user_id = (select auth.uid())
  ))
);
create policy ct_event_members_own on public.ct_event_members to authenticated
  using (user_id = (select auth.uid())) with check (
    user_id = (select auth.uid()) and exists (select 1 from public.ct_events e where e.id = event_id)
  );
create policy ct_event_members_open on public.ct_event_members as restrictive for insert to authenticated
  with check (exists (
    select 1 from public.ct_events e where e.id = event_id and (e.ends_at is null or e.ends_at >= now())
  )
  );

create function public.ct_clear_campus_activities()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.ct_event_members where user_id = old.user_id;
    return old;
  end if;
  if old.college_id <> new.college_id then
    delete from public.ct_event_members where user_id = old.user_id;
  end if;
  return new;
end;
$$;
revoke all on function public.ct_clear_campus_activities() from public;
create trigger ct_clear_campus_activities after delete or update of college_id on public.ct_members
for each row execute function public.ct_clear_campus_activities();

create function public.ct_save_scores(account_id uuid, latest jsonb)
returns void language sql set search_path = '' as $$
  insert into public.ct_scores as existing (user_id, scores) values (account_id, latest)
  on conflict (user_id) do update
  set synced_at = now(), scores = excluded.scores || jsonb_build_object(
    'solves', (
      select coalesce(jsonb_agg(jsonb_build_object('key', solved.key, 'day', solved.day)), '[]'::jsonb)
      from (
        select recorded.key, min(recorded.day) as day
        from (
          select p.key, p.day from jsonb_to_recordset(coalesce(existing.scores->'solves','[]')) as p(key text, day text)
          where existing.scores->'profileHandles'->>split_part(p.key, ':', 1)
            = excluded.scores->'profileHandles'->>split_part(p.key, ':', 1)
          union all
          select p.key, p.day from jsonb_to_recordset(coalesce(excluded.scores->'solves','[]')) as p(key text, day text)
        ) recorded group by recorded.key
        having min(recorded.day)::date >= current_date - 120
      ) solved
    )
  );
$$;
revoke all on function public.ct_save_scores(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.ct_save_scores(uuid, jsonb) to service_role;

create function public.ct_score_windows(scores jsonb)
returns jsonb language sql stable set search_path = '' as $$
  with bounds as (
    select (now() at time zone 'UTC')::date today,
      date_trunc('month', now() at time zone 'UTC')::date month_start
  ), solves as (
    select count(*) filter (where date between today - 6 and today) as week_count,
      count(*) filter (where date between month_start and today) as month_count
    from bounds cross join lateral jsonb_to_recordset(coalesce(scores->'solves', '[]')) as p(day text)
    cross join lateral (select p.day::date date) key
  ), days as (
    select count(*) filter (where date between today - 6 and today) as week_count,
      count(*) filter (where date between month_start and today) as month_count
    from bounds cross join lateral jsonb_array_elements_text(coalesce(scores->'activeDays', '[]')) as p(day)
    cross join lateral (select p.day::date date) key
  ), contests as (
    select count(*) filter (where date between today - 6 and today) as week_count,
      count(*) filter (where date between month_start and today) as month_count
    from bounds cross join lateral jsonb_each(coalesce(scores->'contestResults', '{}')) as p(id, entry)
    cross join lateral (select (p.entry->>'day')::date date) key
  )
  select jsonb_build_object(
    'weekSolves', solves.week_count, 'monthSolves', solves.month_count,
    'weekDays', days.week_count, 'monthDays', days.month_count,
    'weekContests', contests.week_count, 'monthContests', contests.month_count,
    'ratings', scores->'ratings') from solves, days, contests;
$$;
revoke all on function public.ct_score_windows(jsonb) from public;

create function public.ct_campus_snapshot()
returns jsonb language sql stable security definer set search_path = '' as $$
  with campus as (
    select college_id from public.ct_members where user_id = auth.uid()
  ), roster as (
    select m.*, s.synced_at, s.scores as raw_scores
    from public.ct_members m join campus using (college_id) left join public.ct_scores s using (user_id)
  ), participation as (
    select e.id, e.title, e.kind, e.goal, e.contest_key, r.user_id, r.display_name,
      r.branch, r.graduation_year, em.share_name, em.sheet_progress, r.raw_scores, counted.solves
    from public.ct_events e join campus using (college_id)
    left join public.ct_event_members em on em.event_id = e.id
    left join roster r on r.user_id = em.user_id
    left join lateral (
      select count(*) as solves from jsonb_array_elements(coalesce(r.raw_scores->'solves','[]')) p
      where (p->>'day')::date between (e.created_at at time zone 'UTC')::date and (e.ends_at at time zone 'UTC')::date
        and (p->>'day')::date >= (em.joined_at at time zone 'UTC')::date
    ) counted on e.kind = 'challenge'
  ), event_data as (
    select id, count(user_id) as total,
      coalesce(jsonb_agg(jsonb_build_object('name', display_name, 'result', raw_scores->'contestResults'->contest_key))
        filter (where share_name and user_id is not null), '[]'::jsonb) as attendees,
      coalesce(sum(sheet_progress) filter (where user_id is not null),0) as sheet_progress,
      count(sheet_progress) filter (where user_id is not null) as contributors,
      coalesce(sum(solves), 0) as solves,
      count(*) filter (where solves >= goal) as completed
    from participation group by id
  ), cohorts as (
    select title, branch, graduation_year as year, count(*) as joined,
      count(*) filter (where solves >= goal) as completed
    from participation
    where kind = 'challenge' and user_id is not null
      and exists (select 1 from public.ct_organizers o join campus using (college_id) where o.user_id = auth.uid())
    group by id, title, branch, graduation_year
  ), competition as (
    select c.id, c.name, c.campus, count(m.user_id) as members,
      count(*) filter (where (totals->>'weekDays')::int > 0) as active,
      coalesce(sum((totals->>'weekSolves')::int), 0) as solves
    from public.ct_colleges c
    join public.ct_members m on m.college_id = c.id and m.show_scores
    left join public.ct_scores s on s.user_id = m.user_id
    cross join lateral public.ct_score_windows(s.scores) totals
    group by c.id having count(m.user_id) >= 3
  )
  select jsonb_build_object(
    'roster', coalesce((select jsonb_agg(jsonb_build_object(
      'name', display_name, 'branch', branch, 'year', graduation_year, 'directory', show_directory,
      'scores', case when show_scores and raw_scores is not null then public.ct_score_windows(raw_scores) end,
      'syncedAt', case when show_scores then synced_at end
    )) from roster where show_directory or show_scores), '[]'::jsonb),
    'members', (select count(*) from roster),
    'events', coalesce((select jsonb_agg(to_jsonb(event_data)) from event_data),'[]'::jsonb),
    'cohorts', coalesce((select jsonb_agg(to_jsonb(cohorts)) from cohorts),'[]'::jsonb),
    'competition', coalesce((select jsonb_agg(to_jsonb(competition)) from competition),'[]'::jsonb)
  ) where auth.uid() is not null;
$$;
revoke all on function public.ct_campus_snapshot() from public;
grant execute on function public.ct_campus_snapshot() to authenticated;

insert into public.ct_colleges (name, campus) values
  ('Indian Institute of Technology Bombay','Mumbai'),
  ('Indian Institute of Technology Delhi','New Delhi'),
  ('National Institute of Technology Tiruchirappalli','Tiruchirappalli'),
  ('Birla Institute of Technology and Science','Pilani'),
  ('Birla Institute of Technology and Science','Goa'),
  ('Birla Institute of Technology and Science','Hyderabad'),
  ('Vellore Institute of Technology','Vellore'),
  ('Manipal Institute of Technology','Manipal'),
  ('SRM Institute of Science and Technology','Kattankulathur'),
  ('Delhi Technological University','New Delhi')
on conflict do nothing;
