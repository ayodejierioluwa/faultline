import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import {
  parseCloudWebhookPayload,
  SAMPLE_WEBHOOK_PAYLOADS,
  verifyHmacSignature
} from "../src/lib/webhook-parser";

test("parseCloudWebhookPayload parses SNS-wrapped AWS CloudWatch Alarm JSON", () => {
  const snsJson = JSON.parse(SAMPLE_WEBHOOK_PAYLOADS[0].payload);
  const result = parseCloudWebhookPayload(snsJson);

  assert.equal(result.source, "aws-cloudwatch");
  assert.equal(result.draft.severity, "SEV-1");
  assert.equal(result.draft.root_cause_node_key, "aurora-pg");
  assert.ok(result.draft.nodes.length >= 4);
  assert.ok(result.draft.events.length >= 5);
  assert.ok(result.draft.guardrail);
});

test("parseCloudWebhookPayload parses GitHub Actions workflow_run failure JSON", () => {
  const ghJson = JSON.parse(SAMPLE_WEBHOOK_PAYLOADS[1].payload);
  const result = parseCloudWebhookPayload(ghJson);

  assert.equal(result.source, "github-actions");
  assert.equal(result.draft.severity, "SEV-2");
  assert.equal(result.draft.root_cause_node_key, "amplify-build");
  assert.ok(result.draft.runbook.length === 4);
});

test("parseCloudWebhookPayload rejects unsupported payloads", () => {
  assert.throws(
    () => parseCloudWebhookPayload({ hello: "world" }),
    /Unsupported webhook JSON/i
  );
  assert.throws(
    () => parseCloudWebhookPayload(["not", "an", "object"]),
    /JSON object/i
  );
});

test("verifyHmacSignature validates sha256 HMAC signatures with constant-time comparison", () => {
  const secret = "test-webhook-secret-value";
  const body = JSON.stringify({ AlarmName: "TestAlarm", NewStateValue: "ALARM" });
  const digest = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");

  assert.equal(verifyHmacSignature(body, `sha256=${digest}`, secret), true);
  assert.equal(verifyHmacSignature(body, digest, secret), true);
  assert.equal(verifyHmacSignature(body, "sha256=" + "0".repeat(64), secret), false);
  assert.equal(verifyHmacSignature(body, "", secret), false);
  assert.equal(verifyHmacSignature(body, `sha256=${digest}`, ""), false);
});

