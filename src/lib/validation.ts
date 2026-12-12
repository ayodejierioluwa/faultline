import { z } from "zod";

export const parseRequestSchema = z.object({
  rawLog: z
    .string()
    .trim()
    .min(10, "Provide at least one timestamped log or timeline line (min 10 chars).")
    .max(30_000, "Log input exceeds 30,000 character safety limit."),
  titleHint: z
    .string()
    .trim()
    .max(120, "Title hint must be 120 characters or fewer.")
    .optional()
});

export const serviceNodeSchema = z.object({
  node_key: z.string().trim().min(1).max(64).regex(/^[a-z0-9_-]+$/i),
  label: z.string().trim().min(1).max(80),
  tier: z.enum(["edge", "compute", "data", "external"]),
  pos_x: z.number().int().min(0).max(2000),
  pos_y: z.number().int().min(0).max(2000)
});

export const serviceEdgeSchema = z.object({
  source_key: z.string().trim().min(1).max(64),
  target_key: z.string().trim().min(1).max(64),
  relation_label: z.string().trim().min(1).max(64)
});

export const timelineEventSchema = z.object({
  offset_seconds: z.number().int().min(0).max(86_400),
  event_type: z.enum(["alert", "symptom", "action", "decision", "mitigation", "recovery"]),
  service_key: z.string().trim().min(1).max(64),
  service_state: z.enum(["healthy", "degraded", "failing", "recovering"]),
  actor: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(160),
  detail: z.string().trim().min(1).max(1000),
  metric_label: z.string().trim().max(48).nullable().optional(),
  metric_value: z.string().trim().max(48).nullable().optional()
});

export const runbookStepSchema = z.object({
  step_order: z.number().int().min(1).max(50),
  phase: z.enum(["detect", "contain", "mitigate", "verify"]),
  title: z.string().trim().min(1).max(160),
  command_hint: z.string().trim().max(500).nullable().optional(),
  owner_role: z.string().trim().min(1).max(64),
  expected_seconds: z.number().int().min(5).max(7200)
});

export const createIncidentSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only."),
  title: z.string().trim().min(3).max(140),
  severity: z.enum(["SEV-1", "SEV-2", "SEV-3"]),
  status: z.enum(["active", "mitigated", "postmortem"]),
  summary: z.string().trim().min(10).max(1000),
  root_cause: z.string().trim().min(5).max(1000),
  root_cause_node_key: z.string().trim().max(64).nullable().optional(),
  started_at: z.string().datetime(),
  mitigated_at: z.string().datetime().nullable().optional(),
  is_public: z.boolean().default(false),
  raw_log_excerpt: z.string().max(10_000).nullable().optional(),
  nodes: z.array(serviceNodeSchema).min(1).max(30),
  edges: z.array(serviceEdgeSchema).max(60),
  events: z.array(timelineEventSchema).min(1).max(250),
  runbook: z.array(runbookStepSchema).min(1).max(50)
});

export const updateIncidentSchema = z
  .object({
    summary: z.string().trim().min(10).max(1000).optional(),
    root_cause: z.string().trim().min(5).max(1000).optional(),
    status: z.enum(["active", "mitigated", "postmortem"]).optional(),
    is_public: z.boolean().optional()
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update."
  });

export const gamedaySubmitSchema = z.object({
  incident_id: z.string().trim().min(1).max(80),
  runner_name: z.string().trim().min(1).max(64),
  total_seconds: z.number().int().min(1).max(86_400),
  completed_steps: z.array(z.number().int().min(1).max(50)).max(50),
  total_steps: z.number().int().min(1).max(50),
  historical_ttm_seconds: z.number().int().min(1).max(86_400)
});

// Strong password policy: minimum 12 chars, up to 128 chars, allow all characters
export const authSignInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z.string().min(1, "Password is required.").max(128)
});

export const authSignUpSchema = z.object({
  name: z.string().trim().min(2, "Display name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters long.")
    .max(128, "Password must be 128 characters or fewer.")
});

