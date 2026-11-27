create table public.ct_linked_handles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  handles jsonb not null default '{}'::jsonb check (
    jsonb_typeof(handles) = 'object' and octet_length(handles::text) <= 1000
    and handles - array['leetcode','codeforces','codechef','github'] = '{}'::jsonb
    and (not handles ? 'leetcode' or (jsonb_typeof(handles->'leetcode') = 'string' and handles->>'leetcode' ~ '^[a-zA-Z0-9_.-]{1,40}$'))
    and (not handles ? 'codeforces' or (jsonb_typeof(handles->'codeforces') = 'string' and handles->>'codeforces' ~ '^[a-zA-Z0-9_.-]{1,40}$'))
    and (not handles ? 'codechef' or (jsonb_typeof(handles->'codechef') = 'string' and handles->>'codechef' ~ '^[a-zA-Z0-9_.-]{1,40}$'))
    and (not handles ? 'github' or (jsonb_typeof(handles->'github') = 'string' and handles->>'github' ~ '^[a-zA-Z0-9_.-]{1,40}$'))
  )
);
alter table public.ct_linked_handles enable row level security;
revoke all on public.ct_linked_handles from anon, authenticated;
grant select, insert, update, delete on public.ct_linked_handles to authenticated;
create policy ct_linked_handles_own on public.ct_linked_handles to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.ct_events drop constraint ct_events_sheet_check;
alter table public.ct_events add constraint ct_events_sheet_check
  check (sheet in ('', 'arrays', 'search', 'trees', 'graphs', 'greedy', 'dp', 'strings', 'lists'));
