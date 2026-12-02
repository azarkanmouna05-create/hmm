-- hmm. migration 010: the demo admin can run the demo, but cannot give anyone a real role.
-- Why: the demo admin's password is shared for the class presentation. Before this file, anyone signed in as the
-- demo admin could add any email to role_assignments (as professor or admin) or make a real student a professor.
-- After it:
--   · only a NON-demo admin can read or change role_assignments directly;
--   · assign_teacher, called by the demo admin, marks the assignment as demo (the account sees sample data only)
--     and refuses to touch an account that already exists and is not a demo account.
-- The demo admin can still change the campus rules (the Rules screen is part of the demo); "Start the demo over"
-- puts them back. Safe to run twice.

drop policy if exists "admins manage role assignments" on public.role_assignments;
create policy "admins manage role assignments" on public.role_assignments for all
  using (public.my_role() = 'admin' and not public.is_demo())
  with check (public.my_role() = 'admin' and not public.is_demo());

create or replace function public.assign_teacher(p_email text, p_course text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid; e text := lower(trim(p_email)); demo_caller boolean := public.is_demo(); target_demo boolean;
begin
  if public.my_role() <> 'admin' then raise exception 'not allowed'; end if;
  if not exists (select 1 from public.courses where code = p_course) then raise exception 'hmm: no such course'; end if;
  select id into uid from auth.users where lower(email) = e;
  if demo_caller then
    if uid is not null then
      select demo into target_demo from public.user_roles where user_id = uid;
      if not coalesce(target_demo, false) then raise exception 'hmm: the demo admin can only assign demo accounts'; end if;
    end if;
    if exists (select 1 from public.role_assignments where email = e and not demo) then
      raise exception 'hmm: the demo admin can only assign demo accounts';
    end if;
  end if;
  insert into public.role_assignments (email, role, demo) values (e, 'professor', demo_caller)
    on conflict (email) do update set role = 'professor' where public.role_assignments.role <> 'admin';
  if uid is null then
    insert into public.teaching_pending values (e, p_course) on conflict do nothing;
    return 'pending';
  end if;
  update public.user_roles set role = 'professor' where user_id = uid and role = 'student';
  insert into public.teaching values (uid, p_course) on conflict do nothing;
  return 'assigned';
end $$;
grant execute on function public.assign_teacher(text, text) to authenticated;
