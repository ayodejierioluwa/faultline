-- Faultline initial PostgreSQL 17 schema for AWS Amplify Gen 3

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default auth.uid(),
  slug text unique not null,
  title text not null,
  severity text not null check (severity in ('SEV-1', 'SEV-2', 'SEV-3')),
  status text not null check (status in ('active', 'mitigated', 'postmortem')),
  summary text not null,
  root_cause text not null,
  root_cause_node_key text,
  started_at timestamptz not null,
  mitigated_at timestamptz,
  is_public boolean not null default false,
  raw_log_excerpt text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists incidents_owner_idx on public.incidents (owner_id);
create index if not exists incidents_public_idx on public.incidents (is_public);

create table if not exists public.service_nodes (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  node_key text not null,
  label text not null,
  tier text not null check (tier in ('edge', 'compute', 'data', 'external')),
  pos_x int not null,
  pos_y int not null,
  unique (incident_id, node_key)
);

create index if not exists service_nodes_incident_idx on public.service_nodes (incident_id);

create table if not exists public.service_edges (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  source_key text not null,
  target_key text not null,
  relation_label text not null,
  unique (incident_id, source_key, target_key)
);

create index if not exists service_edges_incident_idx on public.service_edges (incident_id);

create table if not exists public.timeline_events (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  offset_seconds int not null check (offset_seconds >= 0),
  event_type text not null check (event_type in ('alert', 'symptom', 'action', 'decision', 'mitigation', 'recovery')),
  service_key text not null,
  service_state text not null check (service_state in ('healthy', 'degraded', 'failing', 'recovering')),
  actor text not null,
  title text not null,
  detail text not null,
  metric_label text,
  metric_value text,
  unique (incident_id, offset_seconds, service_key, title)
);

create index if not exists timeline_events_incident_idx on public.timeline_events (incident_id, offset_seconds);

create table if not exists public.runbook_steps (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  step_order int not null check (step_order > 0),
  phase text not null check (phase in ('detect', 'contain', 'mitigate', 'verify')),
  title text not null,
  command_hint text,
  owner_role text not null,
  expected_seconds int not null check (expected_seconds > 0),
  unique (incident_id, step_order)
);

create index if not exists runbook_steps_incident_idx on public.runbook_steps (incident_id, step_order);

create table if not exists public.gameday_runs (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  owner_id text not null default auth.uid(),
  runner_name text not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  total_seconds int not null check (total_seconds >= 0),
  completed_steps jsonb not null default '[]'::jsonb,
  readiness_score int not null check (readiness_score between 0 and 100)
);

create index if not exists gameday_runs_incident_idx on public.gameday_runs (incident_id);
create index if not exists gameday_runs_owner_idx on public.gameday_runs (owner_id);

