\set ON_ERROR_STOP 0
create function pg_temp.act(uid text) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claim.role','authenticated',false) $$;
\echo '== phone copies sign up (expect: student/demo/clone in 3 courses · returning with 4 history · professor teaching 3)'
insert into auth.users(id,email) values
  ('a0000000-0000-4000-8000-000000000001','demo.student.k3j9x2m1qq@aui.ma'),
  ('a0000000-0000-4000-8000-000000000002','demo.returning.p8w2n5r7zz@aui.ma'),
  ('a0000000-0000-4000-8000-000000000003','demo.professor.t4y6u8i0oo@aui.ma'),
  ('a0000000-0000-4000-8000-000000000004','demo.student.b1c2d3e4ff@aui.ma');
select u.email, r.role, r.demo, r.clone,
  (select count(*) from public.enrollments e where e.user_id = r.user_id) enrolled,
  (select count(*) from public.teaching t where t.user_id = r.user_id) teaching,
  (select jsonb_array_length(p.data->'history') from public.profiles p where p.user_id = r.user_id) history
from public.user_roles r join auth.users u on u.id = r.user_id where r.clone order by u.email;
\echo '== "demo.admin.*" is NOT a copy address (expect role student, clone false)'
insert into auth.users(id,email) values ('a0000000-0000-4000-8000-000000000009','demo.admin.zzzzzzzz11@aui.ma');
select role, clone from public.user_roles where user_id = 'a0000000-0000-4000-8000-000000000009';
set role authenticated;
\echo '== a professor copy publishes a task + sends a reminder (expect: copy sees 1/1, Mouna 0/0, other copy 0/0)'
select pg_temp.act('a0000000-0000-4000-8000-000000000003');
insert into public.tasks(course,kind,topic) values ('ECON 2301','concept','copy scribble');
insert into public.invites(course,kind,topic) values ('ECON 2301','reminder','copy reminder');
select 'prof copy' who, (select count(*) from public.tasks where topic='copy scribble') tasks, (select count(*) from public.invites where topic='copy reminder') invites;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select 'mouna' who, (select count(*) from public.tasks where topic='copy scribble') tasks, (select count(*) from public.invites where topic='copy reminder') invites;
select pg_temp.act('a0000000-0000-4000-8000-000000000001');
select 'student copy' who, (select count(*) from public.tasks where topic='copy scribble') tasks, (select count(*) from public.invites where topic='copy reminder') invites;
\echo '== the presenter demo professor still reaches everyone (expect: student copy sees 1)'
select pg_temp.act('22222222-2222-2222-2222-222222222222'); insert into public.tasks(course,kind,topic) values ('ECON 2301','concept','presenter task');
select pg_temp.act('a0000000-0000-4000-8000-000000000001'); select count(*) presenter_task_seen from public.tasks where topic='presenter task';
\echo '== a student copy fills in its Snapshot, then the presenter restarts the demo (expect: copy keeps its name, Mouna is fresh)'
select pg_temp.act('a0000000-0000-4000-8000-000000000001');
insert into public.profiles(user_id, data) values ('a0000000-0000-4000-8000-000000000001', '{"name":"Yasmine","snap":{"stuck":"freeze"}}') on conflict (user_id) do update set data = excluded.data;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
insert into public.profiles(user_id, data) values ('11111111-1111-1111-1111-111111111111', '{"name":"Mouna","snap":{"stuck":"hint"}}') on conflict (user_id) do update set data = excluded.data;
select pg_temp.act('33333333-3333-3333-3333-333333333333'); select public.reset_demo();
reset role;
select (select data->>'name' from public.profiles where user_id='a0000000-0000-4000-8000-000000000001') copy_name,
       (select data::text from public.profiles where user_id='11111111-1111-1111-1111-111111111111') mouna_after,
       (select count(*) from public.tasks where topic='copy scribble') copy_task_kept,
       (select count(*) from public.tasks where topic='presenter task') presenter_task_left;
\echo '== a copy can never restart the demo (expect: error only the demo admin)'
set role authenticated; select pg_temp.act('a0000000-0000-4000-8000-000000000003'); select public.reset_demo();
reset role;
