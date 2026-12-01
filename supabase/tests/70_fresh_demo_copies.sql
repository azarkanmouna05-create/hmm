\set ON_ERROR_STOP 0
create function pg_temp.act(uid text) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claim.role','authenticated',false) $$;
\echo '== phone A (sandbox aaaa1111) and phone B (bbbb2222) sign up their demo accounts'
insert into auth.users(id,email) values
  ('a0000000-0000-4000-8000-00000000000a','demo.student.aaaa1111@aui.ma'),
  ('a0000000-0000-4000-8000-00000000000b','demo.returning.aaaa1111@aui.ma'),
  ('a0000000-0000-4000-8000-00000000000c','demo.professor.aaaa1111@aui.ma'),
  ('a0000000-0000-4000-8000-00000000000d','demo.admin.aaaa1111@aui.ma'),
  ('b0000000-0000-4000-8000-00000000000a','demo.student.bbbb2222@aui.ma');
\echo '   (expect: roles student/student/professor/admin, all demo+clone, sandbox set, 3 courses / 3 teaching, returning has 4 history)'
select u.email, r.role, r.demo, r.clone, r.sandbox,
  (select count(*) from public.enrollments e where e.user_id = r.user_id) enrolled,
  (select count(*) from public.teaching t where t.user_id = r.user_id) teaching,
  (select jsonb_array_length(p.data->'history') from public.profiles p where p.user_id = r.user_id) history
from public.user_roles r join auth.users u on u.id = r.user_id where r.clone order by u.email;
\echo '== a look-alike address is not a demo account (expect student, clone false)'
insert into auth.users(id,email) values ('c0000000-0000-4000-8000-000000000001','demo.admin.short@aui.ma');
select role, clone from public.user_roles where user_id = 'c0000000-0000-4000-8000-000000000001';

set role authenticated;
\echo '== admin copy: my_role is admin_copy, sees the 3 demo courses and the dashboard'
select pg_temp.act('a0000000-0000-4000-8000-00000000000d');
select public.my_role(), jsonb_array_length(public.my_courses()) courses, (public.campus_stats() is not null) dashboard, public.my_account();
\echo '== admin copy CANNOT touch the real rules, courses, teachers, data or the demo (expect 5 refusals, 0 rows updated)'
update public.policy set max_hints = 9 where id = 1;
select public.create_course('HACK 101','Hack');
select public.assign_teacher('x@aui.ma','MATH 1101');
select public.apply_retention();
select public.reset_demo();
\echo '== admin copy turns the Rival OFF for ECON and sets 2 hints, in its own rules'
select public.update_my_policy('{"chars":{"MATH 1101":{"socrates":true,"talmid":true,"rival":false},"ECON 2301":{"socrates":true,"talmid":true,"rival":false},"SAD 3301":{"socrates":true,"talmid":true,"rival":true}},"max_hints":2}');
\echo '== who sees which rules (expect: phone A student rival=false/2 · phone B student rival=true/4 · Mouna rival=true/4)'
select pg_temp.act('a0000000-0000-4000-8000-00000000000a'); select 'phone A student' who, public.my_policy()->'chars'->'ECON 2301'->>'rival' econ_rival, public.my_policy()->>'max_hints' max_hints;
select pg_temp.act('b0000000-0000-4000-8000-00000000000a'); select 'phone B student' who, public.my_policy()->'chars'->'ECON 2301'->>'rival' econ_rival, public.my_policy()->>'max_hints' max_hints;
select pg_temp.act('11111111-1111-1111-1111-111111111111'); select 'Mouna (presenter)' who, public.my_policy()->'chars'->'ECON 2301'->>'rival' econ_rival, public.my_policy()->>'max_hints' max_hints;
\echo '== a student copy cannot edit rules (expect: not allowed)'
select pg_temp.act('a0000000-0000-4000-8000-00000000000a'); select public.update_my_policy('{"max_hints":9}');
\echo '== phone A professor publishes a task + reminder (expect: phone A student 1/1 · phone B student 0/0 · Mouna 0/0)'
select pg_temp.act('a0000000-0000-4000-8000-00000000000c');
insert into public.tasks(course,kind,topic) values ('ECON 2301','concept','phone A task');
insert into public.invites(course,kind,topic) values ('ECON 2301','reminder','phone A reminder');
select pg_temp.act('a0000000-0000-4000-8000-00000000000a'); select 'phone A student' who, (select count(*) from public.tasks where topic='phone A task') t, (select count(*) from public.invites where topic='phone A reminder') i;
select pg_temp.act('b0000000-0000-4000-8000-00000000000a'); select 'phone B student' who, (select count(*) from public.tasks where topic='phone A task') t, (select count(*) from public.invites where topic='phone A reminder') i;
select pg_temp.act('11111111-1111-1111-1111-111111111111'); select 'Mouna' who, (select count(*) from public.tasks where topic='phone A task') t, (select count(*) from public.invites where topic='phone A reminder') i;
\echo '== the presenter professor still reaches every phone (expect 1)'
select pg_temp.act('22222222-2222-2222-2222-222222222222'); insert into public.tasks(course,kind,topic) values ('ECON 2301','concept','presenter task');
select pg_temp.act('b0000000-0000-4000-8000-00000000000a'); select count(*) presenter_task_seen from public.tasks where topic='presenter task';
\echo '== phone A student does its Snapshot; presenter restarts the demo (expect: Yasmine kept, Mouna {}, phone A task + rules kept, real rules default)'
select pg_temp.act('a0000000-0000-4000-8000-00000000000a');
insert into public.profiles(user_id, data) values ('a0000000-0000-4000-8000-00000000000a', '{"name":"Yasmine","snap":{"stuck":"freeze"}}') on conflict (user_id) do update set data = excluded.data;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
insert into public.profiles(user_id, data) values ('11111111-1111-1111-1111-111111111111', '{"name":"Mouna","snap":{"stuck":"hint"}}') on conflict (user_id) do update set data = excluded.data;
select pg_temp.act('33333333-3333-3333-3333-333333333333'); select public.my_role() presenter_role; select public.reset_demo();
reset role;
select (select data->>'name' from public.profiles where user_id='a0000000-0000-4000-8000-00000000000a') phone_a_name,
       (select data::text from public.profiles where user_id='11111111-1111-1111-1111-111111111111') mouna_after,
       (select count(*) from public.tasks where topic='phone A task') phone_a_task,
       (select max_hints from public.sandbox_policy where sandbox='aaaa1111') phone_a_hints,
       (select max_hints from public.policy where id=1) real_hints;
