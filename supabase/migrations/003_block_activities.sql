alter table public.planner_blocks
  add column if not exists additional_tag_ids text[] not null default '{}';
