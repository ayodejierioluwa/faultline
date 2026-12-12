import assert from "node:assert/strict";
import test from "node:test";
import {
  authSignUpSchema,
  gamedaySubmitSchema,
  parseRequestSchema,
  updateIncidentSchema
} from "../src/lib/validation";

test("parseRequestSchema rejects too-short and oversized log payloads", () => {
  const tooShort = parseRequestSchema.safeParse({ rawLog: "short" });
  assert.equal(tooShort.success, false);

  const tooLong = parseRequestSchema.safeParse({ rawLog: "a".repeat(30_001) });
  assert.equal(tooLong.success, false);

  const valid = parseRequestSchema.safeParse({
    rawLog: "[14:00:00] @sre: [api-gateway] ALERT 503 spike detected"
  });
  assert.equal(valid.success, true);
});

test("authSignUpSchema enforces strong 12-char minimum password without arbitrary character rules", () => {
  const shortPw = authSignUpSchema.safeParse({
    name: "Alex",
    email: "alex@example.com",
    password: "short"
  });
  assert.equal(shortPw.success, false);

  // Passphrases with spaces and lowercase should be accepted when >= 12 chars
  const passphrase = authSignUpSchema.safeParse({
    name: "Alex",
    email: "alex@example.com",
    password: "correct horse battery staple"
  });
  assert.equal(passphrase.success, true);
});

test("updateIncidentSchema requires at least one allowed field", () => {
  assert.equal(updateIncidentSchema.safeParse({}).success, false);
  assert.equal(
    updateIncidentSchema.safeParse({ is_public: true }).success,
    true
  );
});

test("gamedaySubmitSchema validates positive drill timings", () => {
  const valid = gamedaySubmitSchema.safeParse({
    incident_id: "11111111-1111-4111-8111-111111111101",
    runner_name: "Squad Alpha",
    total_seconds: 185,
    completed_steps: [1, 2, 3, 4],
    total_steps: 4,
    historical_ttm_seconds: 2820
  });
  assert.equal(valid.success, true);
});

