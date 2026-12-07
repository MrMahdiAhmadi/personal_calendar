-- Add this statement above the migration in the same SQL Editor execution.
-- Supply SHA-256 of your own 64-character lowercase hexadecimal device key:
-- select set_config('calendar.device_key_hash', '<64 hex character SHA-256>', false);
-- Keep the original key private. Never use a Supabase administrative API key here.

begin;

create schema if not exists calendar_private;
revoke all on schema calendar_private from public, anon, authenticated;
create table if not exists calendar_private.device_access (
  only_row boolean primary key default true check (only_row),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$')
);
revoke all on table calendar_private.device_access from public, anon, authenticated;

do $$
declare device_hash text := nullif(current_setting('calendar.device_key_hash', true), '');
begin
  if to_regclass('calendar_private.applied_migrations') is null or not exists (
    select 1 from calendar_private.applied_migrations where name = 'legacy-calendar-data-v1'
  ) then
    raise exception 'Apply 001_calendar_data.sql first';
  end if;
  if device_hash is not null then
    insert into calendar_private.device_access (key_hash) values (device_hash)
    on conflict (only_row) do update set key_hash = excluded.key_hash;
  end if;
  if not exists (select 1 from calendar_private.device_access) then
    raise exception 'Set calendar.device_key_hash to your device key hash before installing the policy';
  end if;
end;
$$;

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
