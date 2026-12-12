import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_INCIDENTS } from "../src/data/demo-incidents";
import {
  buildSimulatedTimeline,
  computeGuardrailDelta,
  deriveGuardrailScenario
} from "../src/lib/counterfactual";
import { parseIncidentLogs } from "../src/lib/log-parser";

test("deriveGuardrailScenario returns tailored guardrail for seeded incidents and simulates spared services", () => {
  const aurora = DEMO_INCIDENTS[0];
  const guardrail = deriveGuardrailScenario(aurora);
  assert.equal(guardrail.id, "rds-proxy-cap-85");

  const simulated = buildSimulatedTimeline(aurora, guardrail);
  const delta = computeGuardrailDelta(aurora, guardrail);

  assert.equal(delta.actualTtmSeconds, 2820);
  assert.equal(delta.projectedTtmSeconds, 660);
  assert.equal(delta.timeSavedSeconds, 2160);
  assert.equal(delta.servicesSparedCount, 3);

  // Spared services should have zero failing/degraded events after guardrail trigger
  const postTriggerSparedFails = simulated.filter(
    (ev) =>
      ev.offset_seconds > guardrail.trigger_offset_seconds &&
      guardrail.spared_service_keys.includes(ev.service_key) &&
      (ev.service_state === "failing" || ev.service_state === "degraded")
  );
  assert.equal(postTriggerSparedFails.length, 0);
  assert.ok(simulated.some((ev) => ev.actor === "faultline-guardrail"));
});

test("deriveGuardrailScenario synthesizes a valid guardrail for newly parsed log drafts", () => {
  const draft = parseIncidentLogs(
    [
      "[11:00:00] @deploy: [catalog-api] Healthy",
      "[11:02:00] @cw: [redis-cluster] ALERT Memory 96%",
      "[11:06:00] @sre: [catalog-api] FAILING Cache miss storm",
      "[11:12:00] @edge: [api-gateway] DEGRADED 503 spike",
      "[11:24:00] @edge: [api-gateway] RECOVERY Normal"
    ].join("\n"),
    "Redis Eviction"
  );

  const syntheticIncident = {
    id: "draft-1",
    owner_id: "local",
    ...draft,
    is_public: false
  };

  const guardrail = deriveGuardrailScenario(syntheticIncident);
  const delta = computeGuardrailDelta(syntheticIncident, guardrail);

  assert.ok(guardrail.spared_service_keys.length >= 1);
  assert.ok(delta.projectedTtmSeconds < delta.actualTtmSeconds);
  assert.ok(delta.timeSavedSeconds > 0);
});

