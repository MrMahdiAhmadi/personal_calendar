-- Personal Calendar setup and upgrade
-- Paste this entire file into the Supabase SQL Editor and run it.
-- Copy the calendar_device_key from Results on the first run. Rerunning
-- this script preserves any calendar device key already configured.

begin;

do $$
begin
  perform set_config('calendar.fresh_install', (to_regclass('public.planner_tags') is null)::text, true);
end;
$$;

-- 1. Tags Table
create table if not exists public.planner_tags (
  id text primary key,
  name text not null,
  color text not null,
  created_at timestamptz default timezone('utc'::text, now()) not null
);

-- 2. Tasks Bank Table
create table if not exists public.planner_tasks (
  id text primary key,
  tag_id text references public.planner_tags(id) on delete set null,
  title text not null,
  completed boolean default false not null,
  completed_at timestamptz,
  created_at timestamptz default timezone('utc'::text, now()) not null
);

-- 3. Planner Blocks Table (24 blocks per day, 7 days per week)
create table if not exists public.planner_blocks (
  week_key text not null,
  day_id text not null,
  block_index integer not null,
  title text default '' not null,
  status text default 'pending' not null,
  tag_id text default 'misc',
  additional_tag_ids text[] default '{}' not null,
  notes text default '' not null,
  block_tasks jsonb default '{}'::jsonb not null,
  task_order jsonb default '[]'::jsonb not null,
  pomodoro jsonb default '{"sessions": 0, "totalFocusMinutes": 0}'::jsonb not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  primary key (week_key, day_id, block_index)
);

-- 4. Planner Settings & Preferences Table
create table if not exists public.planner_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

-- 5. Planner Routine Templates Table
create table if not exists public.planner_templates (
  id text primary key,
  name text not null,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  total_blocks integer default 0 not null,
  tag_ids jsonb default '[]'::jsonb not null,
  blocks_data jsonb default '{}'::jsonb not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

-- Indexes for performance
create index if not exists idx_planner_tasks_tag_id on public.planner_tasks (tag_id);
create index if not exists idx_planner_blocks_week_key on public.planner_blocks (week_key);
create index if not exists idx_planner_blocks_week_day on public.planner_blocks (week_key, day_id);
create index if not exists idx_planner_blocks_tag_id on public.planner_blocks (tag_id);
create index if not exists idx_planner_templates_created_at on public.planner_templates (created_at desc);

-- Enable Row Level Security (RLS) on all exposed tables
alter table public.planner_tags enable row level security;
alter table public.planner_tasks enable row level security;
alter table public.planner_blocks enable row level security;
alter table public.planner_settings enable row level security;
alter table public.planner_templates enable row level security;

-- Lock down table access until the single-owner policy is installed.
revoke all on table public.planner_tags, public.planner_tasks, public.planner_blocks,
  public.planner_settings, public.planner_templates from public, anon;

-- Add planner tables to the Supabase Realtime publication when present.
do $$
declare
  tbl text;
  tables text[] := array[
    'planner_tags',
    'planner_tasks',
    'planner_blocks',
    'planner_settings',
    'planner_templates'
  ];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array tables loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = tbl
      ) then
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      end if;
    end loop;
  end if;
end $$;

-- Example tags and tasks for new calendar databases only.
insert into public.planner_tags (id, name, color)
select id, name, color from (values
  ('misc',     'General',          '#64748b'),
  ('work',     'Work & Projects',  '#2563eb'),
  ('study',    'Study & Learning', '#059669'),
  ('fitness',  'Health & Fitness', '#d97706'),
  ('leisure',  'Rest & Leisure',   '#9333ea')
) as defaults(id, name, color)
where current_setting('calendar.fresh_install') = 'true'
on conflict (id) do nothing;

insert into public.planner_tasks (id, tag_id, title)
select id, tag_id, title from (values
  ('tsk-1', 'work',    'Plan daily priorities & review action items'),
  ('tsk-2', 'work',    'Deep focus on core task deliverables'),
  ('tsk-3', 'study',   'Read chapter / learn new concept'),
  ('tsk-4', 'study',   'Review notes & summarize key takeaways'),
  ('tsk-5', 'fitness', 'Light walk, stretch or workout'),
  ('tsk-6', 'misc',    'Clear inbox and organize workspace')
) as defaults(id, tag_id, title)
where current_setting('calendar.fresh_install') = 'true'
on conflict (id) do nothing;

-- Upgrade existing calendar data and install the block timestamp trigger.
alter table public.planner_tasks add column if not exists completed boolean not null default false;
alter table public.planner_tasks add column if not exists completed_at timestamptz;
alter table public.planner_blocks add column if not exists task_order jsonb not null default '[]'::jsonb;
alter table public.planner_blocks add column if not exists pomodoro jsonb not null default '{"sessions":0,"totalFocusMinutes":0}'::jsonb;
alter table public.planner_blocks add column if not exists mutation_id text;
alter table public.planner_blocks add column if not exists additional_tag_ids text[] not null default '{}';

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
  week_key, day_id, block_index, title, status, tag_id, additional_tag_ids, notes, block_tasks,
  task_order, pomodoro, updated_at, mutation_id
)
select to_char(day_date - ((extract(dow from day_date)::integer + 1) % 7), 'YYYY-MM-DD'),
  day_id, block_index, title, status, tag_id, additional_tag_ids, notes, block_tasks, task_order,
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

-- Gate browser access with the private calendar device key.
create table if not exists calendar_private.device_access (
  only_row boolean primary key default true check (only_row),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$')
);
revoke all on table calendar_private.device_access from public, anon, authenticated;

create or replace function public.calendar_sync_ready()
returns boolean language sql stable security definer set search_path = ''
as $$
  with supplied as (
    select nullif(current_setting('request.headers', true), '')::json->>'x-calendar-device-key' as device_key
  )
  select exists (
    select 1 from calendar_private.device_access cross join supplied
    where supplied.device_key ~ '^[0-9a-f]{64}$'
      and key_hash = encode(sha256(convert_to(supplied.device_key, 'UTF8')), 'hex')
  );
$$;
revoke all on function public.calendar_sync_ready() from public;
grant execute on function public.calendar_sync_ready() to anon, authenticated;

do $$
declare tab text;
begin
  foreach tab in array array['planner_tags','planner_tasks','planner_blocks','planner_settings','planner_templates']
  loop
    execute format('alter table public.%I enable row level security', tab);
    execute format('revoke all on public.%I from public, anon, authenticated', tab);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', tab);
    execute format('drop policy if exists %I on public.%I', 'Allow all access to ' || tab, tab);
    execute format('drop policy if exists calendar_owner on public.%I', tab);
    execute format('drop policy if exists calendar_owner_required on public.%I', tab);
    execute format('drop policy if exists calendar_device on public.%I', tab);
    execute format('drop policy if exists calendar_device_required on public.%I', tab);
    execute format(
      'create policy calendar_device_required on public.%I as restrictive to public using ((select public.calendar_sync_ready())) with check ((select public.calendar_sync_ready()))', tab);
    execute format(
      'create policy calendar_device on public.%I to anon, authenticated using ((select public.calendar_sync_ready())) with check ((select public.calendar_sync_ready()))', tab);
  end loop;
end;
$$;

commit;

-- Return a key only if this project has no calendar device key yet.
-- Store the hash only. This final statement returns the key to the SQL Editor.
with new_key as materialized (
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as value
  where not exists (select 1 from calendar_private.device_access)
), installed as (
  insert into calendar_private.device_access (key_hash)
  select encode(sha256(convert_to(value, 'UTF8')), 'hex') from new_key
  on conflict (only_row) do nothing
  returning only_row
)
select value as calendar_device_key, 'Copy this key and save it somewhere private.' as status
from new_key cross join installed
union all
select null, 'Calendar already set up. Keep using your existing calendar device key.'
where not exists (select 1 from installed);
