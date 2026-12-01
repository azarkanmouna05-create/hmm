-- hmm. migration 007: a fresh demo for every phone in the room.
-- Classmates' demo buttons create accounts that belong to THEIR phone (a "sandbox"):
--   demo.student.<sandbox>@aui.ma     a fresh student (Learning Snapshot first), in the 3 demo courses
--   demo.returning.<sandbox>@aui.ma   a returning student with a few weeks of history (like Ines)
--   demo.professor.<sandbox>@aui.ma   a professor who teaches the demo courses
--   demo.admin.<sandbox>@aui.ma       an admin with the phone's OWN copy of the rules
-- Everything stays inside the phone's sandbox:
--   * rules an admin copy saves apply only to the accounts of that phone (its student sees "Turned off by your university");
--   * tasks and invites a copy publishes reach only that phone's accounts;
--   * admin copies can never change the real rules, courses, teachers or data: my_role() reports them as
--     'admin_copy', so every existing admin-only check refuses them. Only the dashboard and their own rules open up;
--   * "Start the demo over" (presenter only) leaves sandboxes alone.
-- Sessions in sandboxes still count in the demo class insights (as sample data), so the professor view fills up live.
-- Safe to run more than once. Run after 006.

alter table public.user_roles add column if not exists clone boolean not null default false;
alter table public.user_roles add column if not exists sandbox text;

create or replace function public.is_clone() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select clone from public.user_roles where user_id = auth.uid()), false);
$$;
create or replace function public.my_sandbox() returns text
language sql stable security definer set search_path = public as $$
  select sandbox from public.user_roles where user_id = auth.uid() and clone;
$$;
create or replace function public.sandbox_of(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select sandbox from public.user_roles where user_id = p_user and clone;
$$;
-- A row someone created is visible to me unless it came from ANOTHER phone's sandbox.
create or replace function public.visible_creator(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_user is null or p_user = auth.uid() or public.sandbox_of(p_user) is null
      or public.sandbox_of(p_user) = public.my_sandbox();
$$;

-- Admin copies are 'admin_copy', never 'admin'.
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select case when clone and role = 'admin' then 'admin_copy' else role end from public.user_roles where user_id = auth.uid();
$$;
create or replace function public.my_account() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('role', role, 'demo', demo, 'clone', clone) from public.user_roles where user_id = auth.uid();
$$;
grant execute on function public.my_account() to authenticated;

-- Sign-up: recognise sandbox addresses before the usual role lookup.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare a public.role_assignments; dom text := lower(split_part(new.email, '@', 2)); ok boolean;
        m text[] := regexp_match(lower(new.email), '^demo\.(student|returning|professor|admin)\.([a-z0-9]{8,32})@aui\.ma$');
        r text;
begin
  if m is not null then
    r := case m[1] when 'professor' then 'professor' when 'admin' then 'admin' else 'student' end;
    insert into public.user_roles (user_id, role, demo, clone, sandbox) values (new.id, r, true, true, m[2])
    on conflict (user_id) do nothing;
    perform public.setup_demo_account(new.id, r);
    if m[1] = 'returning' then perform public.seed_returning_student(new.id); end if;
    return new;
  end if;
  select * into a from public.role_assignments where email = lower(new.email);
  select dom = any(allowed_domains) into ok from public.policy where id = 1;
  if a.email is null and not coalesce(ok, false) then
    raise exception 'hmm: please use your university email' using errcode = 'P0001';
  end if;
  insert into public.user_roles (user_id, role, demo)
  values (new.id, coalesce(a.role, 'student'), coalesce(a.demo, false))
  on conflict (user_id) do nothing;
  if coalesce(a.demo, false) then perform public.setup_demo_account(new.id, a.role); end if;
  insert into public.teaching (user_id, course_code)
    select new.id, course_code from public.teaching_pending where email = lower(new.email) on conflict do nothing;
  delete from public.teaching_pending where email = lower(new.email);
  return new;
end $$;

-- ───────── the phone's own copy of the rules ─────────
create table if not exists public.sandbox_policy (
  sandbox text primary key,
  chars jsonb not null, max_hints int not null, min_group int not null, retention text not null,
  challenge_min text not null, challenge_max text not null, langs text[] not null,
  updated_at timestamptz not null default now());
alter table public.sandbox_policy enable row level security;   -- no direct access; only the two functions below

-- The rules that apply to me: my phone's copy (made from the real rules on first use) or the real rules.
create or replace function public.my_policy() returns jsonb
language plpgsql security definer set search_path = public as $$
declare sb text := public.my_sandbox(); out jsonb;
begin
  if sb is null then select to_jsonb(p) into out from public.policy p where id = 1; return out; end if;
  insert into public.sandbox_policy (sandbox, chars, max_hints, min_group, retention, challenge_min, challenge_max, langs)
    select sb, chars, max_hints, min_group, retention, challenge_min, challenge_max, langs from public.policy where id = 1
  on conflict (sandbox) do nothing;
  select to_jsonb(s) - 'sandbox' into out from public.sandbox_policy s where sandbox = sb;
  return out;
end $$;
grant execute on function public.my_policy() to authenticated;

-- Only an admin copy, only its own phone's rules, only sane values.
create or replace function public.update_my_policy(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare sb text := public.my_sandbox(); lv text[] := array['Gentle','Balanced','Tough'];
begin
  if sb is null or public.my_role() <> 'admin_copy' then raise exception 'not allowed'; end if;
  perform public.my_policy();
  update public.sandbox_policy set
    chars = case when jsonb_typeof(p->'chars') = 'object' then p->'chars' else chars end,
    max_hints = least(greatest(coalesce((p->>'max_hints')::int, max_hints), 0), 10),
    min_group = least(greatest(coalesce((p->>'min_group')::int, min_group), 3), 50),
    retention = left(coalesce(p->>'retention', retention), 40),
    challenge_min = case when p->>'challenge_min' = any(lv) then p->>'challenge_min' else challenge_min end,
    challenge_max = case when p->>'challenge_max' = any(lv) then p->>'challenge_max' else challenge_max end,
    langs = case when jsonb_typeof(p->'langs') = 'array' and jsonb_array_length(p->'langs') > 0
                 then array(select left(x, 20) from jsonb_array_elements_text(p->'langs') x limit 6) else langs end,
    updated_at = now()
  where sandbox = sb;
end $$;
grant execute on function public.update_my_policy(jsonb) to authenticated;

-- Admin copies see the demo courses and the (demo) dashboard; everything else stays admin-only.
create or replace function public.my_courses() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'code', c.code, 'name', c.name, 'demo', c.demo,
      'students', (select count(*) from public.enrollments e where e.course_code = c.code),
      'join_code', case when public.my_role() in ('professor','admin','admin_copy') then c.join_code end
    ) order by c.code), '[]'::jsonb)
  from public.courses c
  where (public.my_role() = 'student' and exists (select 1 from public.enrollments e where e.course_code = c.code and e.user_id = auth.uid()))
     or (public.my_role() = 'professor' and exists (select 1 from public.teaching t where t.course_code = c.code and t.user_id = auth.uid()))
     or public.my_role() = 'admin'
     or (public.my_role() = 'admin_copy' and c.demo);
$$;
grant execute on function public.my_courses() to authenticated;

create or replace function public.campus_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  with s as (select * from public.session_aggregates),
       avg_rate as (select coalesce(sum(answer_req)::numeric / nullif(count(*), 0), 0) r from s)
  select case when public.my_role() not in ('admin','admin_copy') then null else jsonb_build_object(
    'students', (select count(*) from public.user_roles where role = 'student'),
    'professors', (select count(*) from public.user_roles where role = 'professor'),
    'active_week', (select count(distinct anon_id) from s where created_at > now() - interval '7 days'),
    'sessions_total', (select count(*) from s),
    'sessions_week', (select count(*) from s where created_at > now() - interval '7 days'),
    'sample_rows', (select count(*) from s where sample),
    'avg_conf', (select round(avg(conf)::numeric, 1) from s),
    'avg_hints', (select round(avg(hints)::numeric, 1) from s),
    'answer_requests', (select coalesce(sum(answer_req), 0) from s),
    'by_char', (select coalesce(jsonb_object_agg(char, n), '{}') from (select char, count(*) n from s group by char) a),
    'by_level', (select coalesce(jsonb_object_agg(level, n), '{}') from (select level, count(*) n from s where level is not null group by level) b),
    'by_course', (select coalesce(jsonb_agg(jsonb_build_object('course', c.code, 'name', c.name, 'demo', c.demo,
        'students', (select count(*) from public.enrollments e where e.course_code = c.code),
        'sessions', (select count(*) from s where s.course = c.code),
        'answer_requests', (select coalesce(sum(answer_req), 0) from s where s.course = c.code),
        'avg_conf', (select round(avg(conf)::numeric, 1) from s where s.course = c.code)) order by c.code), '[]')
      from public.courses c),
    -- integrity alert: ≥10 sessions and an answer-request rate at least 1.5× the campus average
    'alerts', (select coalesce(jsonb_agg(jsonb_build_object('course', x.course, 'rate', round(x.rate, 2), 'campus', round((select r from avg_rate), 2))), '[]')
      from (select course, sum(answer_req)::numeric / count(*) rate from s group by course having count(*) >= 10) x
      where x.rate >= 1.5 * (select r from avg_rate) and (select r from avg_rate) > 0)
  ) end;
$$;
grant execute on function public.campus_stats() to authenticated;

-- Tasks and invites from a sandbox reach only that phone's accounts.
drop policy if exists "course members read tasks" on public.tasks;
create policy "course members read tasks" on public.tasks for select using (
  public.visible_creator(created_by)
  and (public.my_role() = 'admin'
    or exists (select 1 from public.enrollments e where e.user_id = auth.uid() and e.course_code = tasks.course)
    or exists (select 1 from public.teaching t where t.user_id = auth.uid() and t.course_code = tasks.course)));
drop policy if exists "course members read invites" on public.invites;
create policy "course members read invites" on public.invites for select using (
  public.visible_creator(created_by)
  and (exists (select 1 from public.enrollments e where e.user_id = auth.uid() and e.course_code = invites.course)
    or exists (select 1 from public.teaching t where t.user_id = auth.uid() and t.course_code = invites.course)
    or public.my_role() = 'admin'));

-- "Start the demo over": only the presenter's demo admin; copies keep their own progress.
create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = public as $$
declare u record;
begin
  if not (public.my_role() = 'admin' and public.is_demo() and not public.is_clone()) then raise exception 'only the demo admin can reset the demo'; end if;
  update public.policy set chars = '{"MATH 1101":{"socrates":true,"talmid":true,"rival":false},"ECON 2301":{"socrates":true,"talmid":true,"rival":true},"SAD 3301":{"socrates":true,"talmid":true,"rival":true}}',
    max_hints = 4, min_group = 5, retention = '1 semester', challenge_min = 'Gentle', challenge_max = 'Tough',
    langs = array['English','Français','Darija','العربية'], updated_at = now() where id = 1;
  delete from public.tasks where not sample and created_by in (select user_id from public.user_roles where demo and not clone);
  delete from public.plans where user_id in (select user_id from public.user_roles where demo and not clone);
  delete from public.invites where created_by in (select user_id from public.user_roles where demo and not clone);
  for u in select r.user_id, lower(a.email) email from public.user_roles r join auth.users a on a.id = r.user_id
           where r.demo and not r.clone and r.role = 'student' loop
    delete from public.private_sessions where user_id = u.user_id;
    if u.email = 'ines.demo@aui.ma' then perform public.seed_returning_student(u.user_id);
    else update public.profiles set data = '{}'::jsonb where user_id = u.user_id; end if;
  end loop;
  perform public.seed_sample_data();
  insert into public.invites (course, topic, "when", created_by)
    select 'MATH 1101', 'Help session · MATH 1101', 'Thu 4pm · Building 8, room 104', r.user_id
    from public.user_roles r where r.demo and not r.clone and r.role = 'professor' limit 1;
end $$;
grant execute on function public.reset_demo() to authenticated;
