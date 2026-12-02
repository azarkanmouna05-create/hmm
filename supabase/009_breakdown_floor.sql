-- 009 · Privacy floor on every breakdown, not only on the whole class.
-- Before: class_insights hid the class when fewer than min_group students had sessions,
-- but each breakdown (stuck steps, misconceptions, characters, levels) counted SESSIONS
-- and showed groups of any size ("1 students"). Now each breakdown counts distinct
-- students and drops any group smaller than min_group (NFR-02, NFR-10).
-- Safe to run more than once.

create or replace function public.class_insights_unchecked(p_course text, p_task uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare floor int; n int; uniq int; result jsonb; demo_viewer boolean := public.is_demo(); enrolled int;
begin
  if public.my_role() not in ('professor','admin') then raise exception 'not allowed'; end if;
  select min_group into floor from public.policy where id = 1;
  select count(*) into enrolled from public.enrollments e join public.user_roles r using (user_id)
    where e.course_code = p_course and (demo_viewer or not r.demo);
  create temp table if not exists _rows on commit drop as select * from public.session_aggregates limit 0;
  truncate _rows;
  insert into _rows select * from public.session_aggregates
    where course = p_course and (p_task is null or task_id = p_task) and (demo_viewer or not sample);
  select count(*), count(distinct anon_id) into n, uniq from _rows;
  if demo_viewer then enrolled := greatest(enrolled, (select count(distinct anon_id) from public.session_aggregates where course = p_course)); end if;
  if uniq < floor then
    return jsonb_build_object('hidden', true, 'students', uniq, 'floor', floor, 'enrolled', enrolled);
  end if;
  select jsonb_build_object(
    'hidden', false, 'sessions', n, 'students', uniq, 'floor', floor, 'enrolled', enrolled,
    'includes_sample', (select bool_or(sample) from _rows),
    'avg_conf', (select round(avg(conf)::numeric, 1) from _rows),
    'avg_hints', (select round(avg(hints)::numeric, 1) from _rows),
    'answer_requests', (select sum(coalesce(answer_req, 0)) from _rows),
    'stuck', (select coalesce(jsonb_agg(jsonb_build_object('label', stuck_step, 'n', c) order by c desc), '[]')
              from (select stuck_step, count(distinct anon_id) c from _rows
                    where coalesce(stuck_step,'') not in ('','none')
                    group by stuck_step having count(distinct anon_id) >= floor) x),
    'misconceptions', (select coalesce(jsonb_agg(jsonb_build_object('label', misconception, 'n', c) order by c desc), '[]')
              from (select misconception, count(distinct anon_id) c from _rows
                    where coalesce(misconception,'') not in ('','other')
                    group by misconception having count(distinct anon_id) >= floor) y),
    'chars', (select coalesce(jsonb_object_agg(char, c), '{}')
              from (select char, count(*) c from _rows group by char having count(distinct anon_id) >= floor) z),
    'levels', (select coalesce(jsonb_object_agg(level, c), '{}')
              from (select level, count(*) c from _rows where level is not null
                    group by level having count(distinct anon_id) >= floor) l)
  ) into result;
  return result;
end $$;
