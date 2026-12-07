begin;

alter table public.planner_tasks add column if not exists completed boolean not null default false;
alter table public.planner_tasks add column if not exists completed_at timestamptz;
alter table public.planner_blocks add column if not exists task_order jsonb not null default '[]'::jsonb;
alter table public.planner_blocks add column if not exists pomodoro jsonb not null default '{"sessions":0,"totalFocusMinutes":0}'::jsonb;
alter table public.planner_blocks add column if not exists mutation_id text;

create schema if not exists calendar_private;
revoke all on schema calendar_private from public, anon, authenticated;
create table if not exists calendar_private.applied_migrations (name text primary key);
create table if not exists calendar_private.legacy_blocks (
  week_key text not null,
  day_id text not null,
  block_index integer not null,
  data jsonb not null,
  primary key (week_key, day_id, block_index)
);
create table if not exists calendar_private.legacy_settings (
  key text primary key,
  value jsonb not null
);

create or replace function pg_temp.calendar_parse_timestamp(value text)
returns timestamptz language plpgsql as $$
begin
  return value::timestamptz;
exception when invalid_datetime_format or datetime_field_overflow then
  return null;
end;
$$;

-- Preserve the old completion source, even when its payload contains an orphan task.
insert into calendar_private.legacy_settings (key, value)
select key, value from public.planner_settings where key in ('__tasks__', '__templates__')
on conflict (key) do nothing;

-- The legacy task fallback is migrated once, so repeated runs cannot roll back later edits.
with eligible as (
  insert into calendar_private.applied_migrations values ('legacy-calendar-data-v1')
  on conflict do nothing returning name
), legacy_tasks as (
  select distinct on (item->>'id')
    item->>'id' as id, item->>'title' as title, coalesce(item->>'tagId', item->>'tag_id') as tag_id,
    case when jsonb_typeof(item->'completed') = 'boolean' then (item->>'completed')::boolean end as completed,
    coalesce(item->>'completedAt', item->>'completed_at') as completed_at
  from eligible
  cross join calendar_private.legacy_settings as old
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(old.value) = 'array' then old.value else '[]'::jsonb end
  ) as item
  where old.key = '__tasks__' and nullif(item->>'id', '') is not null
  order by item->>'id'
)
insert into public.planner_tasks (id, title, tag_id, completed, completed_at)
select old.id, coalesce(old.title, ''), tags.id, coalesce(old.completed, false),
  case when old.completed = true then pg_temp.calendar_parse_timestamp(old.completed_at) end
from legacy_tasks as old
left join public.planner_tags as tags on tags.id = old.tag_id
where old.completed is not null
on conflict (id) do update set
  completed = excluded.completed,
  completed_at = excluded.completed_at;

insert into calendar_private.legacy_blocks
select week_key, day_id, block_index, to_jsonb(blocks)
from public.planner_blocks as blocks where week_key ~ '^w-[0-9]{4}-[0-9]{1,2}$'
on conflict do nothing;

-- Convert the old Sunday-first bucket plus weekday to a calendar date, then
-- use its Saturday. If two old blocks collide, the original rows are archived.
with old as (
  select blocks.*, make_date(substring(week_key, 3, 4)::integer, 1, 1) as jan,
    split_part(week_key, '-', 3)::integer as old_week,
    array_position(array['sun','mon','tue','wed','thu','fri','sat'], day_id) - 1 as weekday
  from public.planner_blocks as blocks
  where week_key ~ '^w-[0-9]{4}-[0-9]{1,2}$'
    and substring(week_key, 3, 4) <> '0000'
), dates as (
  select old.*, jan - extract(dow from jan)::integer + ((old_week - 1) * 7) + weekday as day_date
  from old where old_week between 1 and 54 and weekday is not null
)
insert into public.planner_blocks (
  week_key, day_id, block_index, title, status, tag_id, notes, block_tasks,
  task_order, pomodoro, updated_at, mutation_id
)
select to_char(day_date - ((extract(dow from day_date)::integer + 1) % 7), 'YYYY-MM-DD'),
  day_id, block_index, title, status, tag_id, notes, block_tasks, task_order,
  pomodoro, updated_at, mutation_id
from dates order by updated_at desc, week_key desc
on conflict do nothing;

delete from public.planner_blocks
where week_key ~ '^w-[0-9]{4}-[0-9]{1,2}$';

-- Freeze existing weeks using the schedule available at migration time. Older
-- installations did not store historical settings, so exact prior times are unknown.
insert into public.planner_settings (key, value)
select 'week_schedule:' || week_key,
  jsonb_build_object('workBlockMins', 90, 'breakBlockMins', 30, 'bedtime', '23:30', 'wakeTime', '07:30')
    || coalesce((
      select block_tasks from public.planner_blocks
      where week_key = '__config__' and day_id = '__settings__' and block_index = 0
        and jsonb_typeof(block_tasks) = 'object'
    ), '{}'::jsonb)
    || coalesce((
      select jsonb_object_agg(key, value) from public.planner_settings
      where key in ('workBlockMins', 'breakBlockMins', 'bedtime', 'wakeTime')
    ), '{}'::jsonb)
from (select distinct week_key from public.planner_blocks where week_key ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') as weeks
on conflict (key) do nothing;

create or replace function calendar_private.touch_block()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists calendar_touch_block on public.planner_blocks;
create trigger calendar_touch_block before insert or update on public.planner_blocks
for each row execute function calendar_private.touch_block();

commit;
