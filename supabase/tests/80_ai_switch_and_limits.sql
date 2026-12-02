\set ON_ERROR_STOP 0
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
create function pg_temp.act(uid text) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claim.role','authenticated',false) $$;
update public.policy set daily_ai_limit = 3, ai_enabled = true where id = 1;
set role authenticated;
\echo '== student s1: calls 1-3 allowed, call 4 refused (expect ok,ok,ok then reason=limit)'
select pg_temp.act('44444444-4444-4444-4444-444444444441');
select public.use_ai_call()->>'ok' as c1; select public.use_ai_call()->>'ok' as c2; select public.use_ai_call()->>'ok' as c3;
select public.use_ai_call()->>'reason' as c4;
\echo '== student s1 sees only their own usage row (expect 1 row)'
select count(*) from public.ai_usage;
\echo '== student s2 has their own fresh allowance (expect true)'
select pg_temp.act('44444444-4444-4444-4444-444444444442');
select public.use_ai_call()->>'ok';
\echo '== student cannot switch the AI off (expect 0 rows updated / AI still on)'
update public.policy set ai_enabled = false where id = 1;
select ai_enabled from public.policy where id = 1;
\echo '== student cannot read campus usage (expect ERROR not allowed)'
select public.ai_usage_today();
\echo '== professor is not limited (expect true, limit 0)'
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select public.use_ai_call()->>'ok', public.use_ai_call()->>'limit';
\echo '== admin switches the AI off, then a student call is refused (expect reason=off)'
select pg_temp.act('33333333-3333-3333-3333-333333333333');
update public.policy set ai_enabled = false where id = 1;
select public.ai_usage_today();
select pg_temp.act('44444444-4444-4444-4444-444444444442');
select public.use_ai_call()->>'reason';
reset role;
update public.policy set ai_enabled = true, daily_ai_limit = 150 where id = 1;
