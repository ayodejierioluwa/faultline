-- Idempotent reference demo incidents so deployed environments work immediately with zero login friction

insert into public.incidents (
  id, owner_id, slug, title, severity, status, summary, root_cause, root_cause_node_key,
  started_at, mitigated_at, is_public, raw_log_excerpt
) values
(
  '11111111-1111-4111-8111-111111111101',
  'system-demo',
  'aurora-pool-cascade',
  'Aurora PostgreSQL Connection Pool Cascade',
  'SEV-1',
  'postmortem',
  'A silent migration added an unindexed foreign-key lookup on checkout_sessions, saturating Aurora RDS Proxy connection slots and cascading timeouts through API Gateway and Checkout Workers.',
  'Missing composite index on checkout_sessions(merchant_id, created_at) pushed p99 query latency from 4ms to 1,920ms under peak load, exhausting the 250-slot RDS Proxy pool.',
  'aurora-pg',
  '2026-12-09T14:00:00Z',
  '2026-12-09T14:47:00Z',
  true,
  E'[14:00:00] @telemetry: [edge-gateway] p99 latency normal at 42ms\n[14:04:15] @cloudwatch: [aurora-pg] ALERT RDS Proxy connection pool utilization crossed 85% (214/250)\n[14:08:30] @oncall-sre: [checkout-api] SYMPTOM 504 Gateway Timeout spike (4.8% -> 31.2%)\n[14:15:00] @db-lead: [aurora-pg] DECISION Identified unindexed seq scan on checkout_sessions; preparing CONCURRENTLY index + worker concurrency cap\n[14:28:00] @oncall-sre: [rds-proxy] MITIGATION Applied worker pool cap (40 -> 15) and created index idx_checkout_merchant_ts CONCURRENTLY\n[14:47:00] @telemetry: [edge-gateway] RECOVERY 5xx rate < 0.05%, Aurora CPU at 28%'
),
(
  '11111111-1111-4111-8111-111111111102',
  'system-demo',
  'jwt-rotation-storm',
  'Edge Auth JWT Key Rotation Storm',
  'SEV-1',
  'postmortem',
  'An asymmetric JWKS key rotation removed the prior signing kid before edge PoP caches expired, triggering an exponential validation fallback stampede against the Better Auth origin.',
  'JWKS rotation dropped the previous key immediately instead of keeping a 2-hour overlap window, causing 18x origin auth verification QPS and 401 bursts on active user sessions.',
  'auth-service',
  '2026-12-10T09:10:00Z',
  '2026-12-10T09:38:00Z',
  true,
  E'[09:10:00] @deploy-bot: [auth-service] Rotated active JWT signing key kid=k26-12\n[09:12:40] @waf: [cloudfront-edge] ALERT 401 Unauthorized rate jumped from 0.2% to 19.4%\n[09:16:10] @auth-oncall: [session-verifier] SYMPTOM Cache miss storm hitting /auth/jwks (14,200 req/s)\n[09:21:00] @principal-sa: [auth-service] DECISION Re-publish previous public key kid=k26-11 alongside k26-12 in JWKS endpoint\n[09:29:30] @auth-oncall: [auth-service] MITIGATION Restored dual-key JWKS payload and bumped CDN max-age to 300s\n[09:38:00] @waf: [cloudfront-edge] RECOVERY Auth success rate restored to 99.94%'
),
(
  '11111111-1111-4111-8111-111111111103',
  'system-demo',
  'webhook-retry-herd',
  'Async Webhook Retry Thundering Herd',
  'SEV-2',
  'mitigated',
  'A third-party billing partner returned transient 502 responses for 90 seconds; zero-jitter retry scheduling synchronized 42,000 SQS replay deliveries into one minute, starving tenant API workers.',
  'Fixed 60s retry delay without exponential backoff or jitter caused synchronized thundering-herd retries that saturated shared Lambda concurrency and delayed tenant notifications.',
  'partner-webhook',
  '2026-12-11T16:20:00Z',
  '2026-12-11T16:56:00Z',
  true,
  E'[16:20:00] @monitor: [partner-webhook] External partner endpoint returning HTTP 502\n[16:23:10] @sqs-watch: [retry-queue] ALERT DLQ depth and inflight visibility backlog > 38,000 msgs\n[16:27:45] @api-oncall: [worker-fleet] SYMPTOM Shared Lambda concurrency throttled (840 throttles/min)\n[16:34:00] @staff-eng: [retry-queue] DECISION Isolate partner-webhook into dedicated reserved concurrency + drain via jittered replay\n[16:45:20] @api-oncall: [worker-fleet] MITIGATION Enabled circuit breaker on partner-webhook and shifted SQS batching to jittered backoff\n[16:56:00] @monitor: [worker-fleet] RECOVERY Tenant API p95 returned to 68ms; backlog draining cleanly'
)
on conflict (id) do nothing;

-- Service nodes
insert into public.service_nodes (incident_id, node_key, label, tier, pos_x, pos_y) values
  ('11111111-1111-4111-8111-111111111101', 'edge-gateway', 'API Gateway', 'edge', 90, 140),
  ('11111111-1111-4111-8111-111111111101', 'auth-guard', 'Better Auth', 'edge', 90, 290),
  ('11111111-1111-4111-8111-111111111101', 'checkout-api', 'Checkout API', 'compute', 320, 140),
  ('11111111-1111-4111-8111-111111111101', 'inventory-svc', 'Inventory Worker', 'compute', 320, 290),
  ('11111111-1111-4111-8111-111111111101', 'rds-proxy', 'RDS Proxy Pool', 'data', 560, 140),
  ('11111111-1111-4111-8111-111111111101', 'aurora-pg', 'Aurora PostgreSQL 17', 'data', 790, 140),
  ('11111111-1111-4111-8111-111111111101', 'stripe-psp', 'Payment PSP', 'external', 560, 290),

  ('11111111-1111-4111-8111-111111111102', 'cloudfront-edge', 'CloudFront Edge', 'edge', 90, 180),
  ('11111111-1111-4111-8111-111111111102', 'session-verifier', 'JWT Verifier', 'compute', 320, 120),
  ('11111111-1111-4111-8111-111111111102', 'bff-api', 'Next.js BFF', 'compute', 320, 270),
  ('11111111-1111-4111-8111-111111111102', 'auth-service', 'Better Auth Origin', 'data', 570, 120),
  ('11111111-1111-4111-8111-111111111102', 'jwks-cache', 'JWKS Key Store', 'data', 790, 120),
  ('11111111-1111-4111-8111-111111111102', 'tenant-db', 'Aurora Tenant DB', 'data', 570, 270),

  ('11111111-1111-4111-8111-111111111103', 'ingest-edge', 'Webhook Ingress', 'edge', 90, 180),
  ('11111111-1111-4111-8111-111111111103', 'retry-queue', 'SQS Retry Queue', 'data', 320, 120),
  ('11111111-1111-4111-8111-111111111103', 'worker-fleet', 'Lambda Worker Fleet', 'compute', 560, 120),
  ('11111111-1111-4111-8111-111111111103', 'tenant-api', 'Tenant Core API', 'compute', 560, 270),
  ('11111111-1111-4111-8111-111111111103', 'delivery-log', 'Audit Postgres', 'data', 790, 270),
  ('11111111-1111-4111-8111-111111111103', 'partner-webhook', 'Billing Partner API', 'external', 790, 120)
on conflict (incident_id, node_key) do nothing;

-- Service edges
insert into public.service_edges (incident_id, source_key, target_key, relation_label) values
  ('11111111-1111-4111-8111-111111111101', 'edge-gateway', 'checkout-api', 'routes /checkout'),
  ('11111111-1111-4111-8111-111111111101', 'auth-guard', 'checkout-api', 'verifies JWT'),
  ('11111111-1111-4111-8111-111111111101', 'checkout-api', 'rds-proxy', 'SQL pool'),
  ('11111111-1111-4111-8111-111111111101', 'inventory-svc', 'rds-proxy', 'stock lock'),
  ('11111111-1111-4111-8111-111111111101', 'rds-proxy', 'aurora-pg', 'multiplexed TLS'),
  ('11111111-1111-4111-8111-111111111101', 'checkout-api', 'stripe-psp', 'capture charge'),

  ('11111111-1111-4111-8111-111111111102', 'cloudfront-edge', 'session-verifier', 'edge auth check'),
  ('11111111-1111-4111-8111-111111111102', 'cloudfront-edge', 'bff-api', 'SSR requests'),
  ('11111111-1111-4111-8111-111111111102', 'session-verifier', 'auth-service', 'fetch JWKS'),
  ('11111111-1111-4111-8111-111111111102', 'bff-api', 'tenant-db', 'PostgREST RLS'),
  ('11111111-1111-4111-8111-111111111102', 'auth-service', 'jwks-cache', 'signing keys'),

  ('11111111-1111-4111-8111-111111111103', 'ingest-edge', 'retry-queue', 'enqueue event'),
  ('11111111-1111-4111-8111-111111111103', 'retry-queue', 'worker-fleet', 'batch trigger'),
  ('11111111-1111-4111-8111-111111111103', 'worker-fleet', 'partner-webhook', 'POST webhook'),
  ('11111111-1111-4111-8111-111111111103', 'ingest-edge', 'tenant-api', 'shared concurrency'),
  ('11111111-1111-4111-8111-111111111103', 'tenant-api', 'delivery-log', 'write audit')
on conflict (incident_id, source_key, target_key) do nothing;

-- Timeline events
insert into public.timeline_events (
  incident_id, offset_seconds, event_type, service_key, service_state, actor, title, detail, metric_label, metric_value
) values
  ('11111111-1111-4111-8111-111111111101', 0, 'action', 'aurora-pg', 'healthy', 'deploy-pipeline', 'Schema migration 20261209_add_session_meta deployed', 'Added merchant_id filter without creating a supporting composite index.', 'DB CPU', '19%'),
  ('11111111-1111-4111-8111-111111111101', 120, 'symptom', 'aurora-pg', 'degraded', 'rds-monitor', 'Sequential scans climbing on checkout_sessions', 'Query planner falls back to full table scan under Friday traffic ramp.', 'p99 SQL', '410 ms'),
  ('11111111-1111-4111-8111-111111111101', 255, 'alert', 'rds-proxy', 'degraded', 'cloudwatch', 'RDS Proxy connection utilization > 85%', 'Active connections reached 214/250; client queue wait time exceeding 900ms.', 'Pool Used', '86%'),
  ('11111111-1111-4111-8111-111111111101', 420, 'symptom', 'rds-proxy', 'failing', 'rds-monitor', 'Connection pool exhausted (250/250)', 'New checkout requests block waiting for connections until 5s statement timeout.', 'Queue Wait', '4,850 ms'),
  ('11111111-1111-4111-8111-111111111101', 510, 'symptom', 'checkout-api', 'failing', 'oncall-sre', 'Checkout API 504 timeout cascade', 'Checkout workers hold open threads waiting on RDS Proxy, starving health checks.', '5xx Rate', '31.2%'),
  ('11111111-1111-4111-8111-111111111101', 630, 'symptom', 'edge-gateway', 'degraded', 'alb-telemetry', 'Edge Gateway p99 latency breach', 'Upstream checkout timeouts trigger automatic client retries, amplifying traffic 2.4x.', 'Edge p99', '3,940 ms'),
  ('11111111-1111-4111-8111-111111111101', 780, 'symptom', 'inventory-svc', 'degraded', 'worker-watch', 'Inventory Worker pool contention', 'Shared RDS Proxy saturation slows stock reservation updates.', 'Stock Lock', '2,100 ms'),
  ('11111111-1111-4111-8111-111111111101', 900, 'decision', 'aurora-pg', 'failing', 'db-lead', 'Confirmed root cause via pg_stat_activity', 'Isolated 142 blocked sessions executing unindexed checkout_sessions lookup.', 'Blocked Tx', '142'),
  ('11111111-1111-4111-8111-111111111101', 1260, 'mitigation', 'checkout-api', 'recovering', 'oncall-sre', 'Shed retry load & cap worker concurrency (40 -> 15)', 'Circuit breaker sheds redundant retries so existing connections can drain.', '5xx Rate', '11.4%'),
  ('11111111-1111-4111-8111-111111111101', 1680, 'mitigation', 'aurora-pg', 'recovering', 'db-lead', 'Created composite index CONCURRENTLY', 'Built idx_checkout_merchant_ts without table write lock; query time drops to 3ms.', 'p99 SQL', '3.2 ms'),
  ('11111111-1111-4111-8111-111111111101', 2280, 'recovery', 'rds-proxy', 'healthy', 'cloudwatch', 'RDS Proxy pool drained below 22%', 'Connection borrowing returned to normal sub-millisecond acquire latency.', 'Pool Used', '21%'),
  ('11111111-1111-4111-8111-111111111101', 2820, 'recovery', 'edge-gateway', 'healthy', 'oncall-sre', 'Full service recovery confirmed across all tiers', 'Edge p99 stabilized at 44ms and 5xx dropped below 0.05% for 10 consecutive minutes.', '5xx Rate', '0.03%'),

  ('11111111-1111-4111-8111-111111111102', 0, 'action', 'auth-service', 'healthy', 'security-bot', 'Scheduled monthly JWT signing key rotation', 'Activated key kid=k26-12 and pruned k26-11 immediately from JWKS response.', 'Active Keys', '1'),
  ('11111111-1111-4111-8111-111111111102', 110, 'symptom', 'jwks-cache', 'degraded', 'edge-probe', 'Unknown kid cache misses across PoPs', 'Active 15-minute access tokens signed with k26-11 fail verification against new JWKS.', 'Miss Ratio', '41%'),
  ('11111111-1111-4111-8111-111111111102', 160, 'alert', 'cloudfront-edge', 'failing', 'waf-monitor', '401 Unauthorized spike above 15% threshold', 'Authenticated dashboard requests rejected at edge before reaching BFF.', '401 Rate', '19.4%'),
  ('11111111-1111-4111-8111-111111111102', 310, 'symptom', 'session-verifier', 'failing', 'auth-oncall', 'Origin JWKS refresh stampede (14.2k req/s)', 'Every unknown kid miss triggers synchronous uncached origin fetch.', 'JWKS QPS', '14,200/s'),
  ('11111111-1111-4111-8111-111111111102', 490, 'symptom', 'auth-service', 'degraded', 'cloudwatch', 'Auth origin CPU saturation at 91%', 'Login and token refresh latency spikes while serving JWKS bursts.', 'Auth p99', '1,840 ms'),
  ('11111111-1111-4111-8111-111111111102', 660, 'decision', 'auth-service', 'failing', 'principal-sa', 'Approved emergency dual-key JWKS publish', 'Re-adding k26-11 public key resolves in-flight JWTs without forcing user logouts.', 'Plan', 'Dual-Key'),
  ('11111111-1111-4111-8111-111111111102', 1020, 'mitigation', 'jwks-cache', 'recovering', 'auth-oncall', 'Restored k26-11 in JWKS + negative-cache guard', 'Published [k26-12, k26-11] with 300s stale-while-revalidate header.', 'Active Keys', '2'),
  ('11111111-1111-4111-8111-111111111102', 1320, 'recovery', 'session-verifier', 'healthy', 'auth-oncall', 'JWKS origin QPS dropped by 96%', 'PoP caches converged and stopped hammering Better Auth origin.', 'JWKS QPS', '480/s'),
  ('11111111-1111-4111-8111-111111111102', 1680, 'recovery', 'cloudfront-edge', 'healthy', 'waf-monitor', '401 rate back to baseline 0.18%', 'Verified clean sign-in, token refresh, and RLS queries across BFF.', '401 Rate', '0.18%'),

  ('11111111-1111-4111-8111-111111111103', 0, 'symptom', 'partner-webhook', 'failing', 'egress-probe', 'Billing Partner API returning HTTP 502', '90-second upstream outage fails 42,000 outbound webhook deliveries.', '502 Rate', '100%'),
  ('11111111-1111-4111-8111-111111111103', 190, 'alert', 'retry-queue', 'degraded', 'sqs-watch', 'SQS queue backlog exceeded 38,000 messages', 'Uniform 60s VisibilityTimeout queues entire wave onto exact same timestamp.', 'Backlog', '38,400'),
  ('11111111-1111-4111-8111-111111111103', 465, 'symptom', 'worker-fleet', 'failing', 'lambda-metrics', 'Worker fleet concurrency throttled', 'All 42,000 retries wake up simultaneously, consuming account concurrency cap.', 'Throttles', '840/min'),
  ('11111111-1111-4111-8111-111111111103', 640, 'symptom', 'tenant-api', 'degraded', 'api-oncall', 'Tenant Core API cold-start & throttling spillover', 'Shared Lambda concurrency pool starves customer-facing reads.', 'API p95', '1,420 ms'),
  ('11111111-1111-4111-8111-111111111103', 840, 'decision', 'retry-queue', 'failing', 'staff-eng', 'Isolate webhook worker concurrency + circuit break', 'Cap webhook fleet to 50 reserved concurrency and pause retries while 502 persists.', 'Cap', '50 conc'),
  ('11111111-1111-4111-8111-111111111103', 1320, 'mitigation', 'worker-fleet', 'recovering', 'api-oncall', 'Enabled exponential backoff + full jitter', 'Replay rate smoothed across 15-minute window; zero new throttles.', 'Throttles', '0/min'),
  ('11111111-1111-4111-8111-111111111103', 1740, 'recovery', 'tenant-api', 'healthy', 'api-oncall', 'Tenant Core API p95 latency recovered', 'Customer traffic isolated cleanly from async retry queue.', 'API p95', '68 ms'),
  ('11111111-1111-4111-8111-111111111103', 2160, 'recovery', 'partner-webhook', 'healthy', 'monitor', 'Webhook delivery backlog drained to zero', 'All 42,000 events delivered idempotently and logged to Audit Postgres.', 'Backlog', '0')
on conflict (incident_id, offset_seconds, service_key, title) do nothing;

-- Runbook steps
insert into public.runbook_steps (incident_id, step_order, phase, title, command_hint, owner_role, expected_seconds) values
  ('11111111-1111-4111-8111-111111111101', 1, 'detect', 'Inspect active blocked queries in Aurora Postgres', 'aws amplifygen3 db query "select pid, state, wait_event, left(query, 80) from pg_stat_activity where state <> ''idle'' order by query_start asc limit 20;"', 'On-Call SRE', 45),
  ('11111111-1111-4111-8111-111111111101', 2, 'detect', 'Confirm RDS Proxy connection saturation metrics', 'aws cloudwatch get-metric-statistics --namespace AWS/RDS --metric-name DatabaseConnections --period 60 --statistics Maximum', 'On-Call SRE', 45),
  ('11111111-1111-4111-8111-111111111101', 3, 'contain', 'Cap Checkout Worker concurrency & enable retry shedding', 'aws amplifygen3 var set CHECKOUT_POOL_MAX 15 -e production && aws amplifygen3 var set RETRY_SHED_PCT 50 -e production', 'Incident Commander', 90),
  ('11111111-1111-4111-8111-111111111101', 4, 'mitigate', 'Add missing composite index without write locking', 'CREATE INDEX CONCURRENTLY idx_checkout_merchant_ts ON public.checkout_sessions (merchant_id, created_at DESC);', 'Database Lead', 180),
  ('11111111-1111-4111-8111-111111111101', 5, 'verify', 'Confirm RDS Proxy pool drops below 35% and 5xx < 0.1%', 'curl -sSf https://faultline.amplify.app/api/health | jq .', 'On-Call SRE', 60),

  ('11111111-1111-4111-8111-111111111102', 1, 'detect', 'Verify active JWKS kids vs failing JWT header kid', 'curl -sS "$AMPLIFY_BACKEND_URL/auth/jwks" | jq ''.keys[].kid''', 'Auth On-Call', 45),
  ('11111111-1111-4111-8111-111111111102', 2, 'contain', 'Enable CDN stale-while-revalidate on JWKS endpoint', 'Cache-Control: public, max-age=300, stale-while-revalidate=600', 'Edge Lead', 60),
  ('11111111-1111-4111-8111-111111111102', 3, 'mitigate', 'Restore dual-key JWKS grace window (old + new kid)', 'Publish both k26-11 and k26-12 in JWKS until max token TTL expires', 'Auth On-Call', 120),
  ('11111111-1111-4111-8111-111111111102', 4, 'verify', 'Confirm 401 rate < 0.3% and origin JWKS QPS normalized', 'aws amplifygen3 logs get --log-type access --since 15m', 'Incident Commander', 60),

  ('11111111-1111-4111-8111-111111111103', 1, 'detect', 'Check SQS inflight vs DLQ depth and Lambda throttles', 'aws sqs get-queue-attributes --queue-url "$WEBHOOK_QUEUE_URL" --attribute-names ApproximateNumberOfMessagesNotVisible', 'API On-Call', 45),
  ('11111111-1111-4111-8111-111111111103', 2, 'contain', 'Set reserved concurrency cap on webhook consumer', 'aws lambda put-function-concurrency --function-name webhook-consumer --reserved-concurrent-executions 50', 'Staff Engineer', 60),
  ('11111111-1111-4111-8111-111111111103', 3, 'mitigate', 'Trip partner circuit breaker & apply jittered backoff', 'min(300, base * 2^attempt * random(0.5, 1.0))', 'API On-Call', 120),
  ('11111111-1111-4111-8111-111111111103', 4, 'verify', 'Confirm Tenant Core API p95 < 100ms & 0 throttles', 'aws cloudwatch get-metric-statistics --namespace AWS/Lambda --metric-name Throttles --period 60 --statistics Sum', 'API On-Call', 60)
on conflict (incident_id, step_order) do nothing;

