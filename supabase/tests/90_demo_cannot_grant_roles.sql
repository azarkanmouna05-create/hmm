\set ON_ERROR_STOP 0
create function pg_temp.act(uid text) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claim.role','authenticated',false) $$;
-- setup (as postgres): a demo admin, a real student, a real admin
insert into public.role_assignments (email, role, demo) values ('demo.admin.t@aui.ma','admin',true), ('real.admin.t@aui.ma','admin',false) on conflict (email) do nothing;
insert into auth.users (id, email) values
  ('99999999-0000-4000-8000-000000000001','demo.admin.t@aui.ma'),
  ('99999999-0000-4000-8000-000000000002','real.student.t@aui.ma'),
  ('99999999-0000-4000-8000-000000000003','real.admin.t@aui.ma');
set role authenticated;
\echo '== demo admin adds an email as admin directly (expect ERROR: row-level security)'
select pg_temp.act('99999999-0000-4000-8000-000000000001');
insert into public.role_assignments (email, role) values ('attacker@aui.ma','admin');
\echo '== demo admin reads the role list (expect 0)'
select count(*) from public.role_assignments;
\echo '== demo admin makes a real student a professor (expect ERROR: demo accounts only)'
select public.assign_teacher('real.student.t@aui.ma','MATH 1101');
\echo '== demo admin assigns a new email (expect pending; the row is marked demo = t)'
select public.assign_teacher('new.prof.t@aui.ma','MATH 1101');
reset role; select demo from public.role_assignments where email = 'new.prof.t@aui.ma'; set role authenticated;
\echo '== real admin reads the role list (expect more than 0) and assigns the real student (expect assigned)'
select pg_temp.act('99999999-0000-4000-8000-000000000003');
select count(*) > 0 from public.role_assignments;
select public.assign_teacher('real.student.t@aui.ma','MATH 1101');
reset role;
