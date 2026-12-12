-- Enable Row-Level Security, explicit grants, policies, and SECURITY INVOKER metrics RPC

alter table public.incidents enable row level security;
alter table public.service_nodes enable row level security;
alter table public.service_edges enable row level security;
alter table public.timeline_events enable row level security;
alter table public.runbook_steps enable row level security;
alter table public.gameday_runs enable row level security;

-- Grants: public read on incident graph tables; authenticated-only writes; owner-only on gameday_runs
grant select on public.incidents to anon, authenticated;
grant insert, update, delete on public.incidents to authenticated;

grant select on public.service_nodes to anon, authenticated;
grant insert, update, delete on public.service_nodes to authenticated;

grant select on public.service_edges to anon, authenticated;
grant insert, update, delete on public.service_edges to authenticated;

grant select on public.timeline_events to anon, authenticated;
grant insert, update, delete on public.timeline_events to authenticated;

grant select on public.runbook_steps to anon, authenticated;
grant insert, update, delete on public.runbook_steps to authenticated;

grant select, insert, update, delete on public.gameday_runs to authenticated;

-- Incidents policies
create policy "incidents_select_public_or_own"
  on public.incidents for select
  to anon, authenticated
  using (is_public = true or owner_id = (select auth.uid()));

create policy "incidents_insert_own"
  on public.incidents for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "incidents_update_own"
  on public.incidents for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "incidents_delete_own"
  on public.incidents for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- Child tables inherit access from parent incidents row
create policy "service_nodes_select_public_or_own"
  on public.service_nodes for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id
        and (i.is_public = true or i.owner_id = (select auth.uid()))
    )
  );

create policy "service_nodes_insert_own"
  on public.service_nodes for insert
  to authenticated
  with check (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "service_nodes_update_own"
  on public.service_nodes for update
  to authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "service_nodes_delete_own"
  on public.service_nodes for delete
  to authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "service_edges_select_public_or_own"
  on public.service_edges for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id
        and (i.is_public = true or i.owner_id = (select auth.uid()))
    )
  );

create policy "service_edges_insert_own"
  on public.service_edges for insert
  to authenticated
  with check (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "service_edges_update_own"
  on public.service_edges for update
  to authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "service_edges_delete_own"
  on public.service_edges for delete
  to authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "timeline_events_select_public_or_own"
  on public.timeline_events for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id
        and (i.is_public = true or i.owner_id = (select auth.uid()))
    )
  );

create policy "timeline_events_insert_own"
  on public.timeline_events for insert
  to authenticated
  with check (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "timeline_events_update_own"
  on public.timeline_events for update
  to authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "timeline_events_delete_own"
  on public.timeline_events for delete
  to authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "runbook_steps_select_public_or_own"
  on public.runbook_steps for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id
        and (i.is_public = true or i.owner_id = (select auth.uid()))
    )
  );

create policy "runbook_steps_insert_own"
  on public.runbook_steps for insert
  to authenticated
  with check (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "runbook_steps_update_own"
  on public.runbook_steps for update
  to authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

create policy "runbook_steps_delete_own"
  on public.runbook_steps for delete
  to authenticated
  using (
    exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.owner_id = (select auth.uid())
    )
  );

-- GameDay runs policies (strictly owner-only)
create policy "gameday_runs_select_own"
  on public.gameday_runs for select
  to authenticated
  using (owner_id = (select auth.uid()));

create policy "gameday_runs_insert_own"
  on public.gameday_runs for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "gameday_runs_update_own"
  on public.gameday_runs for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "gameday_runs_delete_own"
  on public.gameday_runs for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- SECURITY INVOKER RPC so callers only compute metrics on incidents they are authorized to read
create or replace function public.get_incident_metrics(p_incident_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'ttd_seconds', coalesce(
      (select min(te.offset_seconds) from public.timeline_events te where te.incident_id = i.id and te.event_type = 'alert'),
      0
    ),
    'ttm_seconds', coalesce(
      greatest(0, extract(epoch from (i.mitigated_at - i.started_at))::int),
      (select max(te.offset_seconds) from public.timeline_events te where te.incident_id = i.id),
      0
    ),
    'cascade_depth', (
      select count(distinct te.service_key)::int
      from public.timeline_events te
      where te.incident_id = i.id and te.service_state in ('degraded', 'failing')
    ),
    'decision_latency_seconds', coalesce(
      (
        select min(te.offset_seconds)
        from public.timeline_events te
        where te.incident_id = i.id and te.event_type = 'decision'
      ) - coalesce(
        (select min(te.offset_seconds) from public.timeline_events te where te.incident_id = i.id and te.event_type = 'alert'),
        0
      ),
      0
    ),
    'total_events', (
      select count(*)::int from public.timeline_events te where te.incident_id = i.id
    ),
    'runbook_step_count', (
      select count(*)::int from public.runbook_steps rs where rs.incident_id = i.id
    )
  )
  from public.incidents i
  where i.id = p_incident_id;
$$;

revoke execute on function public.get_incident_metrics(uuid) from public;
grant execute on function public.get_incident_metrics(uuid) to anon, authenticated;

