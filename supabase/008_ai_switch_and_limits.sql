-- 008 · AI switch and per-student daily limit (FR-16). Safe to run more than once.
--  1. policy.ai_enabled: the admin can switch the AI off for the whole campus (kill switch).
--  2. policy.daily_ai_limit: how many AI replies one student may get per day (0 = no limit).
--  3. ai_usage: one row per student per day, counted by use_ai_call(); staff and admins are not limited.
--  Until this file runs, the app keeps working: the server treats a missing column or function as "AI on, no limit".

alter table public.policy add column if not exists ai_enabled boolean not null default true;
alter table public.policy add column if not exists daily_ai_limit int not null default 150;
do $$ begin
  alter table public.policy add constraint policy_daily_ai_limit_range check (daily_ai_limit between 0 and 2000);
exception when duplicate_object then null; end $$;

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  calls int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
drop policy if exists "own ai usage" on public.ai_usage;
create policy "own ai usage" on public.ai_usage for select using (auth.uid() = user_id);

-- Called by the server before every AI reply, as the signed-in user.
-- Returns {ok, reason, calls, limit}. reason: 'off' (switched off) or 'limit' (daily limit reached).
create or replace function public.use_ai_call() returns json
language plpgsql security definer set search_path = public as $$
declare on_ boolean; lim int; n int; r text;
begin
  if auth.uid() is null then return json_build_object('ok', false, 'reason', 'signin'); end if;
  select ai_enabled, daily_ai_limit into on_, lim from public.policy where id = 1;
  if coalesce(on_, true) = false then return json_build_object('ok', false, 'reason', 'off'); end if;
  r := public.my_role();
  if r in ('professor', 'admin') or coalesce(lim, 0) = 0 then return json_build_object('ok', true, 'calls', 0, 'limit', 0); end if;
  select calls into n from public.ai_usage where user_id = auth.uid() and day = current_date;
  if coalesce(n, 0) >= lim then return json_build_object('ok', false, 'reason', 'limit', 'calls', n, 'limit', lim); end if;
  insert into public.ai_usage(user_id, day, calls) values (auth.uid(), current_date, 1)
    on conflict (user_id, day) do update set calls = public.ai_usage.calls + 1
    returning calls into n;
  return json_build_object('ok', true, 'calls', n, 'limit', lim);
end $$;
grant execute on function public.use_ai_call() to authenticated;

-- Usage for the admin dashboard: today's AI replies across campus (counts only, no names).
create or replace function public.ai_usage_today() returns json
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'not allowed'; end if;
  return json_build_object('calls', coalesce((select sum(calls) from public.ai_usage where day = current_date), 0),
                           'students', (select count(*) from public.ai_usage where day = current_date));
end $$;
grant execute on function public.ai_usage_today() to authenticated;

-- Retention also clears old usage counters.
create or replace function public.apply_retention() returns int
language plpgsql security definer set search_path = public as $$
declare keep interval; n int;
begin
  if public.my_role() <> 'admin' then raise exception 'not allowed'; end if;
  select case retention when '30 days' then interval '30 days' when '1 semester' then interval '120 days'
                        when '1 year' then interval '365 days' else interval '120 days' end into keep from public.policy where id = 1;
  delete from public.private_sessions where updated_at < now() - keep;
  get diagnostics n = row_count;
  delete from public.session_aggregates where created_at < now() - keep and not sample;
  delete from public.ai_usage where day < current_date - keep;
  return n;
end $$;
grant execute on function public.apply_retention() to authenticated;
