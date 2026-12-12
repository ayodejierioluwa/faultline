import assert from "node:assert/strict";
import test from "node:test";
import { parseIncidentLogs } from "../src/lib/log-parser";

test("parseIncidentLogs parses Slack war-room logs into nodes, edges, metrics, and 4-phase runbook", () => {
  const sample = [
    "[14:00:00] @deploy-bot: [aurora-pg] Deployed migration without index",
    "[14:03:00] @cloudwatch: [rds-proxy] ALERT Pool utilization at 88%",
    "[14:06:00] @sre: [checkout-api] SYMPTOM 504 timeouts climbing (32%)",
    "[14:10:00] @db-lead: [aurora-pg] DECISION Add composite index CONCURRENTLY",
    "[14:18:00] @sre: [rds-proxy] MITIGATION Capped pool concurrency",
    "[14:25:00] @cloudwatch: [checkout-api] RECOVERY 5xx rate < 0.04%"
  ].join("\n");

  const draft = parseIncidentLogs(sample, "Aurora Pool Replay");

  assert.equal(draft.title, "Aurora Pool Replay");
  assert.equal(draft.severity, "SEV-1");
  assert.equal(draft.status, "postmortem");
  assert.equal(draft.root_cause_node_key, "aurora-pg");
  assert.equal(draft.events.length, 6);
  assert.equal(draft.nodes.length, 3);
  assert.ok(draft.edges.length >= 2);
  assert.equal(draft.metrics.ttd_seconds, 180);
  assert.equal(draft.metrics.ttm_seconds, 1500);
  assert.equal(draft.metrics.decision_latency_seconds, 420);
  assert.deepEqual(
    draft.runbook.map((s) => s.phase),
    ["detect", "contain", "mitigate", "verify"]
  );
});

test("parseIncidentLogs parses ISO-8601 structured telemetry and JSON log lines safely", () => {
  const sample = [
    '2026-12-11T10:00:00Z service=api-gateway actor=probe type=alert state=degraded metric="Latency=1200ms" msg="ALERT p99 spike"',
    '{"timestamp":"2026-12-11T10:04:00Z","service":"worker-queue","actor":"autoscaler","state":"failing","msg":"SQS backlog throttled"}',
    '2026-12-11T10:12:00Z service=api-gateway actor=oncall type=recovery state=healthy msg="RECOVERY latency normal"'
  ].join("\n");

  const draft = parseIncidentLogs(sample);
  assert.equal(draft.nodes.length, 2);
  assert.equal(draft.events[0].metric_value, "1200ms");
  assert.equal(draft.metrics.ttm_seconds, 720);
  assert.equal(draft.status, "postmortem");
});

test("parseIncidentLogs throws on empty input and preserves plain text without execution", () => {
  assert.throws(() => parseIncidentLogs("   \n  "), /at least one/i);

  const xssAttempt =
    '[12:00:00] @attacker: [edge-gateway] ALERT <script>alert("xss")</script>';
  const draft = parseIncidentLogs(xssAttempt);
  assert.equal(draft.events.length, 1);
  assert.ok(draft.events[0].detail.includes("<script>"));
});

