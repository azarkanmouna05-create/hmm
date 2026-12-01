-- hmm. migration 007: a fresh demo account for every phone in the room.
-- When classmates tap a demo button, their phone creates its OWN demo account instead of sharing Mouna's:
--   demo.student.<random>@aui.ma    → a fresh student (Learning Snapshot first), in the 3 demo courses
--   demo.returning.<random>@aui.ma  → a returning student with a few weeks of history (like Ines)
--   demo.professor.<random>@aui.ma  → a demo professor who teaches the demo courses
-- These "copies" are demo accounts (they see demo data), but nothing they do reaches anyone else:
--   * tasks and invites a copy creates are visible only to that copy;
--   * "Start the demo over" (reset_demo) leaves copies alone, and copies can never run it;
--   * there are no admin copies (admin rules apply to the whole app); Admin stays with the presenter.
-- Their sessions still count in the demo class insights (as sample data), so the professor view fills up live.
-- Safe to run more than once. Run after 006.

alter table public.user_roles add column if not exists clone boolean not null default false;

create or replace function public.is_clone() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select clone from public.user_roles where user_id = auth.uid()), false);
$$;

create or replace function public.is_clone_user(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select clone from public.user_roles where user_id = p_user), false);
$$;

-- Sign-up: recognise copy addresses before the usual role lookup.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare a public.role_assignments; dom text := lower(split_part(new.email, '@', 2)); ok boolean;
        kind text := substring(lower(new.email) from '^demo\.(student|returning|professor)\.[a-z0-9]{8,32}@aui\.ma$');
begin
  if kind is not null then
    insert into public.user_roles (user_id, role, demo, clone)
    values (new.id, case when kind = 'professor' then 'professor' else 'student' end, true, true)
    on conflict (user_id) do nothing;
    perform public.setup_demo_account(new.id, case when kind = 'professor' then 'professor' else 'student' end);
    if kind = 'returning' then perform public.seed_returning_student(new.id); end if;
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

-- Tasks a copy publishes: only that copy sees them.
drop policy if exists "course members read tasks" on public.tasks;
create policy "course members read tasks" on public.tasks for select using (
  (created_by is null or created_by = auth.uid() or not public.is_clone_user(created_by))
  and (public.my_role() = 'admin'
    or exists (select 1 from public.enrollments e where e.user_id = auth.uid() and e.course_code = tasks.course)
    or exists (select 1 from public.teaching t where t.user_id = auth.uid() and t.course_code = tasks.course)));

-- Invites and reminders a copy sends: only that copy sees them.
drop policy if exists "course members read invites" on public.invites;
create policy "course members read invites" on public.invites for select using (
  (created_by is null or created_by = auth.uid() or not public.is_clone_user(created_by))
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
