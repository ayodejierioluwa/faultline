import type { Incident } from "@/types/incident";

export const SAMPLE_WAR_ROOM_LOGS: Array<{
  id: string;
  label: string;
  description: string;
  titleHint: string;
  rawLog: string;
}> = [
  {
    id: "redis-eviction",
    label: "Cache Eviction Stampede",
    description: "Slack war-room + CloudWatch alert lines showing a Redis maxmemory eviction cascade",
    titleHint: "Redis Maxmemory Eviction & Catalog Stampede",
    rawLog: `[11:00:00] @deploy-bot: [catalog-api] Deployed release v4.18.2 with 12x larger session hydration payload
[11:02:15] @cloudwatch: [redis-cluster] ALERT Memory utilization crossed 96% — volatile-lru evictions surging (18,400/s)
[11:04:30] @sre-oncall: [catalog-api] SYMPTOM Cache hit rate collapsed from 98.4% to 11.2%; forwarding full read storm to catalog-db
[11:06:10] @rds-watch: [catalog-db] FAILING Aurora read replica CPU pegged at 99% (1,640 active queries)
[11:08:45] @edge-waf: [api-gateway] DEGRADED 503 Service Unavailable rate climbing to 24.6% on /v2/catalog
[11:13:00] @staff-sre: [redis-cluster] DECISION Roll back v4.18.2 hydration payload and enable single-flight request coalescing
[11:19:30] @sre-oncall: [catalog-api] MITIGATION Enabled request coalescing + rolled back v4.18.2; cache hit ratio climbing
[11:25:00] @cloudwatch: [catalog-db] RECOVERING Read replica CPU dropped from 99% to 34%
[11:29:00] @edge-waf: [api-gateway] RECOVERY 5xx rate < 0.04% and p95 latency back to 52ms`
  },
  {
    id: "dns-egress-blackhole",
    label: "NAT Gateway Port Exhaustion",
    description: "ISO-8601 structured service telemetry for SNAT port exhaustion on outbound payments",
    titleHint: "NAT Gateway SNAT Port Exhaustion Outage",
    rawLog: `2026-12-11T19:00:00Z service=billing-worker actor=autoscaler state=healthy msg="Scaled billing-worker from 12 to 64 tasks for batch invoicing"
2026-12-11T19:03:20Z service=nat-gateway actor=vpc-flow-log type=alert state=degraded metric="SNAT Drops=1,240/m" msg="ALERT PortAllocationErrors spiking on NAT Gateway nat-09a1"
2026-12-11T19:06:00Z service=billing-worker actor=oncall-eng type=symptom state=failing metric="Timeouts=44%" msg="Outbound HTTPS handshakes to payment-psp hanging on SYN"
2026-12-11T19:09:15Z service=checkout-bff actor=edge-probe type=symptom state=degraded metric="p99=4,120ms" msg="Invoice confirmation endpoints stalling on billing-worker RPC"
2026-12-11T19:14:00Z service=nat-gateway actor=net-lead type=decision state=failing msg="DECISION Root cause is ephemeral SNAT port reuse cap with keep-alive disabled on billing-worker; attach secondary Elastic IP + enable HTTP keep-alive"
2026-12-11T19:21:00Z service=billing-worker actor=oncall-eng type=mitigation state=recovering metric="Timeouts=3.1%" msg="MITIGATION Enabled persistent HTTP agent pooling and paused non-urgent batch retries"
2026-12-11T19:27:30Z service=nat-gateway actor=vpc-flow-log type=recovery state=healthy metric="SNAT Drops=0" msg="RECOVERY PortAllocationErrors dropped to zero after keep-alive deploy"
2026-12-11T19:31:00Z service=checkout-bff actor=edge-probe type=recovery state=healthy metric="p99=61ms" msg="RECOVERY All checkout and invoicing flows healthy"`
  }
];

export const DEMO_INCIDENTS: Incident[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    owner_id: "system-demo",
    slug: "aurora-pool-cascade",
    title: "Aurora PostgreSQL Connection Pool Cascade",
    severity: "SEV-1",
    status: "postmortem",
    summary:
      "A silent migration added an unindexed foreign-key lookup on checkout_sessions, saturating Aurora RDS Proxy connection slots and cascading timeouts through API Gateway and Checkout Workers.",
    root_cause:
      "Missing composite index on checkout_sessions(merchant_id, created_at) pushed p99 query latency from 4ms to 1,920ms under peak load, exhausting the 250-slot RDS Proxy pool.",
    root_cause_node_key: "aurora-pg",
    started_at: "2026-12-09T14:00:00Z",
    mitigated_at: "2026-12-09T14:47:00Z",
    is_public: true,
    raw_log_excerpt: `[14:00:00] @telemetry: [edge-gateway] p99 latency normal at 42ms
[14:04:15] @cloudwatch: [aurora-pg] ALERT RDS Proxy connection pool utilization crossed 85% (214/250)
[14:08:30] @oncall-sre: [checkout-api] SYMPTOM 504 Gateway Timeout spike (4.8% -> 31.2%)
[14:15:00] @db-lead: [aurora-pg] DECISION Identified unindexed seq scan on checkout_sessions; preparing CONCURRENTLY index + worker concurrency cap
[14:28:00] @oncall-sre: [rds-proxy] MITIGATION Applied worker pool cap (40 -> 15) and created index idx_checkout_merchant_ts CONCURRENTLY
[14:47:00] @telemetry: [edge-gateway] RECOVERY 5xx rate < 0.05%, Aurora CPU at 28%`,
    nodes: [
      { node_key: "edge-gateway", label: "API Gateway", tier: "edge", pos_x: 90, pos_y: 140 },
      { node_key: "auth-guard", label: "Better Auth", tier: "edge", pos_x: 90, pos_y: 290 },
      { node_key: "checkout-api", label: "Checkout API", tier: "compute", pos_x: 320, pos_y: 140 },
      { node_key: "inventory-svc", label: "Inventory Worker", tier: "compute", pos_x: 320, pos_y: 290 },
      { node_key: "rds-proxy", label: "RDS Proxy Pool", tier: "data", pos_x: 560, pos_y: 140 },
      { node_key: "aurora-pg", label: "Aurora PostgreSQL 17", tier: "data", pos_x: 790, pos_y: 140 },
      { node_key: "stripe-psp", label: "Payment PSP", tier: "external", pos_x: 560, pos_y: 290 }
    ],
    edges: [
      { source_key: "edge-gateway", target_key: "checkout-api", relation_label: "routes /checkout" },
      { source_key: "auth-guard", target_key: "checkout-api", relation_label: "verifies JWT" },
      { source_key: "checkout-api", target_key: "rds-proxy", relation_label: "SQL pool" },
      { source_key: "inventory-svc", target_key: "rds-proxy", relation_label: "stock lock" },
      { source_key: "rds-proxy", target_key: "aurora-pg", relation_label: "multiplexed TLS" },
      { source_key: "checkout-api", target_key: "stripe-psp", relation_label: "capture charge" }
    ],
    events: [
      {
        offset_seconds: 0,
        event_type: "action",
        service_key: "aurora-pg",
        service_state: "healthy",
        actor: "deploy-pipeline",
        title: "Schema migration 20261209_add_session_meta deployed",
        detail: "Added merchant_id filter without creating a supporting composite index.",
        metric_label: "DB CPU",
        metric_value: "19%"
      },
      {
        offset_seconds: 120,
        event_type: "symptom",
        service_key: "aurora-pg",
        service_state: "degraded",
        actor: "rds-monitor",
        title: "Sequential scans climbing on checkout_sessions",
        detail: "Query planner falls back to full table scan under Friday traffic ramp.",
        metric_label: "p99 SQL",
        metric_value: "410 ms"
      },
      {
        offset_seconds: 255,
        event_type: "alert",
        service_key: "rds-proxy",
        service_state: "degraded",
        actor: "cloudwatch",
        title: "RDS Proxy connection utilization > 85%",
        detail: "Active connections reached 214/250; client queue wait time exceeding 900ms.",
        metric_label: "Pool Used",
        metric_value: "86%"
      },
      {
        offset_seconds: 420,
        event_type: "symptom",
        service_key: "rds-proxy",
        service_state: "failing",
        actor: "rds-monitor",
        title: "Connection pool exhausted (250/250)",
        detail: "New checkout requests block waiting for connections until 5s statement timeout.",
        metric_label: "Queue Wait",
        metric_value: "4,850 ms"
      },
      {
        offset_seconds: 510,
        event_type: "symptom",
        service_key: "checkout-api",
        service_state: "failing",
        actor: "oncall-sre",
        title: "Checkout API 504 timeout cascade",
        detail: "Checkout workers hold open threads waiting on RDS Proxy, starving health checks.",
        metric_label: "5xx Rate",
        metric_value: "31.2%"
      },
      {
        offset_seconds: 630,
        event_type: "symptom",
        service_key: "edge-gateway",
        service_state: "degraded",
        actor: "alb-telemetry",
        title: "Edge Gateway p99 latency breach",
        detail: "Upstream checkout timeouts trigger automatic client retries, amplifying traffic 2.4x.",
        metric_label: "Edge p99",
        metric_value: "3,940 ms"
      },
      {
        offset_seconds: 780,
        event_type: "symptom",
        service_key: "inventory-svc",
        service_state: "degraded",
        actor: "worker-watch",
        title: "Inventory Worker pool contention",
        detail: "Shared RDS Proxy saturation slows stock reservation updates.",
        metric_label: "Stock Lock",
        metric_value: "2,100 ms"
      },
      {
        offset_seconds: 900,
        event_type: "decision",
        service_key: "aurora-pg",
        service_state: "failing",
        actor: "db-lead",
        title: "Confirmed root cause via pg_stat_activity",
        detail: "Isolated 142 blocked sessions executing unindexed checkout_sessions lookup.",
        metric_label: "Blocked Tx",
        metric_value: "142"
      },
      {
        offset_seconds: 1260,
        event_type: "mitigation",
        service_key: "checkout-api",
        service_state: "recovering",
        actor: "oncall-sre",
        title: "Shed retry load & cap worker concurrency (40 -> 15)",
        detail: "Circuit breaker sheds redundant retries so existing connections can drain.",
        metric_label: "5xx Rate",
        metric_value: "11.4%"
      },
      {
        offset_seconds: 1680,
        event_type: "mitigation",
        service_key: "aurora-pg",
        service_state: "recovering",
        actor: "db-lead",
        title: "Created composite index CONCURRENTLY",
        detail: "Built idx_checkout_merchant_ts without table write lock; query time drops to 3ms.",
        metric_label: "p99 SQL",
        metric_value: "3.2 ms"
      },
      {
        offset_seconds: 2280,
        event_type: "recovery",
        service_key: "rds-proxy",
        service_state: "healthy",
        actor: "cloudwatch",
        title: "RDS Proxy pool drained below 22%",
        detail: "Connection borrowing returned to normal sub-millisecond acquire latency.",
        metric_label: "Pool Used",
        metric_value: "21%"
      },
      {
        offset_seconds: 2820,
        event_type: "recovery",
        service_key: "edge-gateway",
        service_state: "healthy",
        actor: "oncall-sre",
        title: "Full service recovery confirmed across all tiers",
        detail: "Edge p99 stabilized at 44ms and 5xx dropped below 0.05% for 10 consecutive minutes.",
        metric_label: "5xx Rate",
        metric_value: "0.03%"
      }
    ],
    runbook: [
      {
        step_order: 1,
        phase: "detect",
        title: "Inspect active blocked queries in Aurora Postgres",
        command_hint:
          "aws amplifygen3 db query \"select pid, state, wait_event, left(query, 80) from pg_stat_activity where state <> 'idle' order by query_start asc limit 20;\"",
        owner_role: "On-Call SRE",
        expected_seconds: 45
      },
      {
        step_order: 2,
        phase: "detect",
        title: "Confirm RDS Proxy connection saturation metrics",
        command_hint:
          "aws cloudwatch get-metric-statistics --namespace AWS/RDS --metric-name DatabaseConnections --period 60 --statistics Maximum",
        owner_role: "On-Call SRE",
        expected_seconds: 45
      },
      {
        step_order: 3,
        phase: "contain",
        title: "Cap Checkout Worker concurrency & enable retry shedding",
        command_hint:
          "aws amplifygen3 var set CHECKOUT_POOL_MAX 15 -e production && aws amplifygen3 var set RETRY_SHED_PCT 50 -e production",
        owner_role: "Incident Commander",
        expected_seconds: 90
      },
      {
        step_order: 4,
        phase: "mitigate",
        title: "Add missing composite index without write locking",
        command_hint:
          "CREATE INDEX CONCURRENTLY idx_checkout_merchant_ts ON public.checkout_sessions (merchant_id, created_at DESC);",
        owner_role: "Database Lead",
        expected_seconds: 180
      },
      {
        step_order: 5,
        phase: "verify",
        title: "Confirm RDS Proxy pool drops below 35% and 5xx < 0.1%",
        command_hint: "curl -sSf https://faultline.amplify.app/api/health | jq .",
        owner_role: "On-Call SRE",
        expected_seconds: 60
      }
    ],
    metrics: {
      ttd_seconds: 255,
      ttm_seconds: 2820,
      cascade_depth: 5,
      decision_latency_seconds: 645,
      total_events: 12,
      runbook_step_count: 5
    },
    guardrail: {
      id: "rds-proxy-cap-85",
      label: "Cap RDS Proxy at 85%",
      description:
        "Shed non-critical retries and enforce 15-connection worker cap automatically when RDS Proxy hits 85%.",
      trigger_offset_seconds: 255,
      target_service_key: "rds-proxy",
      spared_service_keys: ["checkout-api", "edge-gateway", "inventory-svc"],
      projected_ttm_seconds: 660
    }
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    owner_id: "system-demo",
    slug: "jwt-rotation-storm",
    title: "Edge Auth JWT Key Rotation Storm",
    severity: "SEV-1",
    status: "postmortem",
    summary:
      "An asymmetric JWKS key rotation removed the prior signing kid before edge PoP caches expired, triggering an exponential validation fallback stampede against the Better Auth origin.",
    root_cause:
      "JWKS rotation dropped the previous key immediately instead of keeping a 2-hour overlap window, causing 18x origin auth verification QPS and 401 bursts on active user sessions.",
    root_cause_node_key: "auth-service",
    started_at: "2026-12-10T09:10:00Z",
    mitigated_at: "2026-12-10T09:38:00Z",
    is_public: true,
    raw_log_excerpt: `[09:10:00] @deploy-bot: [auth-service] Rotated active JWT signing key kid=k26-12
[09:12:40] @waf: [cloudfront-edge] ALERT 401 Unauthorized rate jumped from 0.2% to 19.4%
[09:16:10] @auth-oncall: [session-verifier] SYMPTOM Cache miss storm hitting /auth/jwks (14,200 req/s)
[09:21:00] @principal-sa: [auth-service] DECISION Re-publish previous public key kid=k26-11 alongside k26-12 in JWKS endpoint
[09:29:30] @auth-oncall: [auth-service] MITIGATION Restored dual-key JWKS payload and bumped CDN max-age to 300s
[09:38:00] @waf: [cloudfront-edge] RECOVERY Auth success rate restored to 99.94%`,
    nodes: [
      { node_key: "cloudfront-edge", label: "CloudFront Edge", tier: "edge", pos_x: 90, pos_y: 180 },
      { node_key: "session-verifier", label: "JWT Verifier", tier: "compute", pos_x: 320, pos_y: 120 },
      { node_key: "bff-api", label: "Next.js BFF", tier: "compute", pos_x: 320, pos_y: 270 },
      { node_key: "auth-service", label: "Better Auth Origin", tier: "data", pos_x: 570, pos_y: 120 },
      { node_key: "jwks-cache", label: "JWKS Key Store", tier: "data", pos_x: 790, pos_y: 120 },
      { node_key: "tenant-db", label: "Aurora Tenant DB", tier: "data", pos_x: 570, pos_y: 270 }
    ],
    edges: [
      { source_key: "cloudfront-edge", target_key: "session-verifier", relation_label: "edge auth check" },
      { source_key: "cloudfront-edge", target_key: "bff-api", relation_label: "SSR requests" },
      { source_key: "session-verifier", target_key: "auth-service", relation_label: "fetch JWKS" },
      { source_key: "bff-api", target_key: "tenant-db", relation_label: "PostgREST RLS" },
      { source_key: "auth-service", target_key: "jwks-cache", relation_label: "signing keys" }
    ],
    events: [
      {
        offset_seconds: 0,
        event_type: "action",
        service_key: "auth-service",
        service_state: "healthy",
        actor: "security-bot",
        title: "Scheduled monthly JWT signing key rotation",
        detail: "Activated key kid=k26-12 and pruned k26-11 immediately from JWKS response.",
        metric_label: "Active Keys",
        metric_value: "1"
      },
      {
        offset_seconds: 110,
        event_type: "symptom",
        service_key: "jwks-cache",
        service_state: "degraded",
        actor: "edge-probe",
        title: "Unknown kid cache misses across PoPs",
        detail: "Active 15-minute access tokens signed with k26-11 fail verification against new JWKS.",
        metric_label: "Miss Ratio",
        metric_value: "41%"
      },
      {
        offset_seconds: 160,
        event_type: "alert",
        service_key: "cloudfront-edge",
        service_state: "failing",
        actor: "waf-monitor",
        title: "401 Unauthorized spike above 15% threshold",
        detail: "Authenticated dashboard requests rejected at edge before reaching BFF.",
        metric_label: "401 Rate",
        metric_value: "19.4%"
      },
      {
        offset_seconds: 310,
        event_type: "symptom",
        service_key: "session-verifier",
        service_state: "failing",
        actor: "auth-oncall",
        title: "Origin JWKS refresh stampede (14.2k req/s)",
        detail: "Every unknown kid miss triggers synchronous uncached origin fetch.",
        metric_label: "JWKS QPS",
        metric_value: "14,200/s"
      },
      {
        offset_seconds: 490,
        event_type: "symptom",
        service_key: "auth-service",
        service_state: "degraded",
        actor: "cloudwatch",
        title: "Auth origin CPU saturation at 91%",
        detail: "Login and token refresh latency spikes while serving JWKS bursts.",
        metric_label: "Auth p99",
        metric_value: "1,840 ms"
      },
      {
        offset_seconds: 660,
        event_type: "decision",
        service_key: "auth-service",
        service_state: "failing",
        actor: "principal-sa",
        title: "Approved emergency dual-key JWKS publish",
        detail: "Re-adding k26-11 public key resolves in-flight JWTs without forcing user logouts.",
        metric_label: "Plan",
        metric_value: "Dual-Key"
      },
      {
        offset_seconds: 1020,
        event_type: "mitigation",
        service_key: "jwks-cache",
        service_state: "recovering",
        actor: "auth-oncall",
        title: "Restored k26-11 in JWKS + negative-cache guard",
        detail: "Published [k26-12, k26-11] with 300s stale-while-revalidate header.",
        metric_label: "Active Keys",
        metric_value: "2"
      },
      {
        offset_seconds: 1320,
        event_type: "recovery",
        service_key: "session-verifier",
        service_state: "healthy",
        actor: "auth-oncall",
        title: "JWKS origin QPS dropped by 96%",
        detail: "PoP caches converged and stopped hammering Better Auth origin.",
        metric_label: "JWKS QPS",
        metric_value: "480/s"
      },
      {
        offset_seconds: 1680,
        event_type: "recovery",
        service_key: "cloudfront-edge",
        service_state: "healthy",
        actor: "waf-monitor",
        title: "401 rate back to baseline 0.18%",
        detail: "Verified clean sign-in, token refresh, and RLS queries across BFF.",
        metric_label: "401 Rate",
        metric_value: "0.18%"
      }
    ],
    runbook: [
      {
        step_order: 1,
        phase: "detect",
        title: "Verify active JWKS kids vs failing JWT header kid",
        command_hint: "curl -sS \"$AMPLIFY_BACKEND_URL/auth/jwks\" | jq '.keys[].kid'",
        owner_role: "Auth On-Call",
        expected_seconds: 45
      },
      {
        step_order: 2,
        phase: "contain",
        title: "Enable CDN stale-while-revalidate on JWKS endpoint",
        command_hint: "Cache-Control: public, max-age=300, stale-while-revalidate=600",
        owner_role: "Edge Lead",
        expected_seconds: 60
      },
      {
        step_order: 3,
        phase: "mitigate",
        title: "Restore dual-key JWKS grace window (old + new kid)",
        command_hint: "Publish both k26-11 and k26-12 in JWKS until max token TTL expires",
        owner_role: "Auth On-Call",
        expected_seconds: 120
      },
      {
        step_order: 4,
        phase: "verify",
        title: "Confirm 401 rate < 0.3% and origin JWKS QPS normalized",
        command_hint: "aws amplifygen3 logs get --log-type access --since 15m",
        owner_role: "Incident Commander",
        expected_seconds: 60
      }
    ],
    metrics: {
      ttd_seconds: 160,
      ttm_seconds: 1680,
      cascade_depth: 4,
      decision_latency_seconds: 500,
      total_events: 9,
      runbook_step_count: 4
    },
    guardrail: {
      id: "jwks-overlap-2h",
      label: "2h Dual-Key JWKS Overlap",
      description:
        "Enforce minimum 2-hour JWKS overlap policy and stale-while-revalidate edge caching during key rotation.",
      trigger_offset_seconds: 110,
      target_service_key: "jwks-cache",
      spared_service_keys: ["cloudfront-edge", "session-verifier", "auth-service"],
      projected_ttm_seconds: 240
    }
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    owner_id: "system-demo",
    slug: "webhook-retry-herd",
    title: "Async Webhook Retry Thundering Herd",
    severity: "SEV-2",
    status: "mitigated",
    summary:
      "A third-party billing partner returned transient 502 responses for 90 seconds; zero-jitter retry scheduling synchronized 42,000 SQS replay deliveries into one minute, starving tenant API workers.",
    root_cause:
      "Fixed 60s retry delay without exponential backoff or jitter caused synchronized thundering-herd retries that saturated shared Lambda concurrency and delayed tenant notifications.",
    root_cause_node_key: "partner-webhook",
    started_at: "2026-12-11T16:20:00Z",
    mitigated_at: "2026-12-11T16:56:00Z",
    is_public: true,
    raw_log_excerpt: `[16:20:00] @monitor: [partner-webhook] External partner endpoint returning HTTP 502
[16:23:10] @sqs-watch: [retry-queue] ALERT DLQ depth and inflight visibility backlog > 38,000 msgs
[16:27:45] @api-oncall: [worker-fleet] SYMPTOM Shared Lambda concurrency throttled (840 throttles/min)
[16:34:00] @staff-eng: [retry-queue] DECISION Isolate partner-webhook into dedicated reserved concurrency + drain via jittered replay
[16:45:20] @api-oncall: [worker-fleet] MITIGATION Enabled circuit breaker on partner-webhook and shifted SQS batching to jittered backoff
[16:56:00] @monitor: [worker-fleet] RECOVERY Tenant API p95 returned to 68ms; backlog draining cleanly`,
    nodes: [
      { node_key: "ingest-edge", label: "Webhook Ingress", tier: "edge", pos_x: 90, pos_y: 180 },
      { node_key: "retry-queue", label: "SQS Retry Queue", tier: "data", pos_x: 320, pos_y: 120 },
      { node_key: "worker-fleet", label: "Lambda Worker Fleet", tier: "compute", pos_x: 560, pos_y: 120 },
      { node_key: "tenant-api", label: "Tenant Core API", tier: "compute", pos_x: 560, pos_y: 270 },
      { node_key: "delivery-log", label: "Audit Postgres", tier: "data", pos_x: 790, pos_y: 270 },
      { node_key: "partner-webhook", label: "Billing Partner API", tier: "external", pos_x: 790, pos_y: 120 }
    ],
    edges: [
      { source_key: "ingest-edge", target_key: "retry-queue", relation_label: "enqueue event" },
      { source_key: "retry-queue", target_key: "worker-fleet", relation_label: "batch trigger" },
      { source_key: "worker-fleet", target_key: "partner-webhook", relation_label: "POST webhook" },
      { source_key: "ingest-edge", target_key: "tenant-api", relation_label: "shared concurrency" },
      { source_key: "tenant-api", target_key: "delivery-log", relation_label: "write audit" }
    ],
    events: [
      {
        offset_seconds: 0,
        event_type: "symptom",
        service_key: "partner-webhook",
        service_state: "failing",
        actor: "egress-probe",
        title: "Billing Partner API returning HTTP 502",
        detail: "90-second upstream outage fails 42,000 outbound webhook deliveries.",
        metric_label: "502 Rate",
        metric_value: "100%"
      },
      {
        offset_seconds: 190,
        event_type: "alert",
        service_key: "retry-queue",
        service_state: "degraded",
        actor: "sqs-watch",
        title: "SQS queue backlog exceeded 38,000 messages",
        detail: "Uniform 60s VisibilityTimeout queues entire wave onto exact same timestamp.",
        metric_label: "Backlog",
        metric_value: "38,400"
      },
      {
        offset_seconds: 465,
        event_type: "symptom",
        service_key: "worker-fleet",
        service_state: "failing",
        actor: "lambda-metrics",
        title: "Worker fleet concurrency throttled",
        detail: "All 42,000 retries wake up simultaneously, consuming account concurrency cap.",
        metric_label: "Throttles",
        metric_value: "840/min"
      },
      {
        offset_seconds: 640,
        event_type: "symptom",
        service_key: "tenant-api",
        service_state: "degraded",
        actor: "api-oncall",
        title: "Tenant Core API cold-start & throttling spillover",
        detail: "Shared Lambda concurrency pool starves customer-facing reads.",
        metric_label: "API p95",
        metric_value: "1,420 ms"
      },
      {
        offset_seconds: 840,
        event_type: "decision",
        service_key: "retry-queue",
        service_state: "failing",
        actor: "staff-eng",
        title: "Isolate webhook worker concurrency + circuit break",
        detail: "Cap webhook fleet to 50 reserved concurrency and pause retries while 502 persists.",
        metric_label: "Cap",
        metric_value: "50 conc"
      },
      {
        offset_seconds: 1320,
        event_type: "mitigation",
        service_key: "worker-fleet",
        service_state: "recovering",
        actor: "api-oncall",
        title: "Enabled exponential backoff + full jitter",
        detail: "Replay rate smoothed across 15-minute window; zero new throttles.",
        metric_label: "Throttles",
        metric_value: "0/min"
      },
      {
        offset_seconds: 1740,
        event_type: "recovery",
        service_key: "tenant-api",
        service_state: "healthy",
        actor: "api-oncall",
        title: "Tenant Core API p95 latency recovered",
        detail: "Customer traffic isolated cleanly from async retry queue.",
        metric_label: "API p95",
        metric_value: "68 ms"
      },
      {
        offset_seconds: 2160,
        event_type: "recovery",
        service_key: "partner-webhook",
        service_state: "healthy",
        actor: "monitor",
        title: "Webhook delivery backlog drained to zero",
        detail: "All 42,000 events delivered idempotently and logged to Audit Postgres.",
        metric_label: "Backlog",
        metric_value: "0"
      }
    ],
    runbook: [
      {
        step_order: 1,
        phase: "detect",
        title: "Check SQS inflight vs DLQ depth and Lambda throttles",
        command_hint:
          "aws sqs get-queue-attributes --queue-url \"$WEBHOOK_QUEUE_URL\" --attribute-names ApproximateNumberOfMessagesNotVisible",
        owner_role: "API On-Call",
        expected_seconds: 45
      },
      {
        step_order: 2,
        phase: "contain",
        title: "Set reserved concurrency cap on webhook consumer",
        command_hint:
          "aws lambda put-function-concurrency --function-name webhook-consumer --reserved-concurrent-executions 50",
        owner_role: "Staff Engineer",
        expected_seconds: 60
      },
      {
        step_order: 3,
        phase: "mitigate",
        title: "Trip partner circuit breaker & apply jittered backoff",
        command_hint: "min(300, base * 2^attempt * random(0.5, 1.0))",
        owner_role: "API On-Call",
        expected_seconds: 120
      },
      {
        step_order: 4,
        phase: "verify",
        title: "Confirm Tenant Core API p95 < 100ms & 0 throttles",
        command_hint:
          "aws cloudwatch get-metric-statistics --namespace AWS/Lambda --metric-name Throttles --period 60 --statistics Sum",
        owner_role: "API On-Call",
        expected_seconds: 60
      }
    ],
    metrics: {
      ttd_seconds: 190,
      ttm_seconds: 2160,
      cascade_depth: 4,
      decision_latency_seconds: 650,
      total_events: 8,
      runbook_step_count: 4
    },
    guardrail: {
      id: "webhook-jitter-cap",
      label: "Jittered Backoff + 50 Cap",
      description:
        "Isolate webhook consumers to 50 reserved concurrency and apply full-jitter backoff on first 502 spike.",
      trigger_offset_seconds: 190,
      target_service_key: "retry-queue",
      spared_service_keys: ["worker-fleet", "tenant-api"],
      projected_ttm_seconds: 480
    }
  }
];

