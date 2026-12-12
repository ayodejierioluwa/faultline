import crypto from "node:crypto";
import type {
  ParsedIncidentDraft,
  RunbookStep,
  ServiceEdge,
  ServiceNode,
  TimelineEvent
} from "@/types/incident";

export type WebhookSource = "aws-cloudwatch" | "github-actions";

export const SAMPLE_WEBHOOK_PAYLOADS: Array<{
  id: string;
  label: string;
  source: WebhookSource;
  payload: string;
}> = [
  {
    id: "cloudwatch-rds",
    label: "CloudWatch RDS Alarm",
    source: "aws-cloudwatch",
    payload: JSON.stringify(
      {
        Type: "Notification",
        TopicArn: "arn:aws:sns:us-east-2:123456789012:prod-ops-alarms",
        Subject: "ALARM: \"Aurora-ReadReplica-CPU-High\" in US East (Ohio)",
        Message: JSON.stringify({
          AlarmName: "Aurora-ReadReplica-CPU-High",
          AlarmDescription: "Aurora PostgreSQL 17 read replica CPU > 90% for 3 minutes",
          AWSAccountId: "123456789012",
          NewStateValue: "ALARM",
          NewStateReason:
            "Threshold Crossed: 3 out of 3 datapoints [94.2, 96.8, 98.1] were greater than the threshold (90.0).",
          StateChangeTime: "2026-12-12T08:14:00.000+0000",
          Region: "US East (Ohio)",
          Trigger: {
            MetricName: "CPUUtilization",
            Namespace: "AWS/RDS",
            Statistic: "AVERAGE",
            Period: 60,
            Threshold: 90.0,
            Dimensions: [
              { name: "DBClusterIdentifier", value: "faultline-prod-aurora" }
            ]
          }
        })
      },
      null,
      2
    )
  },
  {
    id: "github-deploy",
    label: "GitHub Actions Deploy Fail",
    source: "github-actions",
    payload: JSON.stringify(
      {
        action: "completed",
        repository: {
          full_name: "acme/checkout-platform"
        },
        sender: {
          login: "github-actions[bot]"
        },
        workflow_run: {
          name: "Deploy Production Amplify Gen 3",
          conclusion: "failure",
          head_branch: "main",
          head_sha: "9f31c8a4b201",
          updated_at: "2026-12-12T10:22:00Z",
          html_url: "https://github.com/acme/checkout-platform/actions/runs/918273"
        }
      },
      null,
      2
    )
  }
];

export function verifyHmacSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string
): boolean {
  if (!secret || !signatureHeader) return false;
  const normalized = signatureHeader.trim().replace(/^sha256=/i, "");
  if (!/^[0-9a-f]{64}$/i.test(normalized)) return false;

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const actualBuf = Buffer.from(normalized.toLowerCase(), "utf8");
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44);
  return base || "webhook-incident";
}

function mapCloudWatchNamespaceToService(namespace: string): {
  rootKey: string;
  rootLabel: string;
  rootTier: ServiceNode["tier"];
} {
  const ns = namespace.toLowerCase();
  if (ns.includes("rds") || ns.includes("aurora")) {
    return {
      rootKey: "aurora-pg",
      rootLabel: "Aurora PostgreSQL 17",
      rootTier: "data"
    };
  }
  if (ns.includes("sqs") || ns.includes("sns")) {
    return {
      rootKey: "sqs-queue",
      rootLabel: "SQS Event Queue",
      rootTier: "data"
    };
  }
  if (ns.includes("lambda") || ns.includes("ecs")) {
    return {
      rootKey: "compute-workers",
      rootLabel: "Compute Workers",
      rootTier: "compute"
    };
  }
  return {
    rootKey: "aws-backend",
    rootLabel: "AWS Managed Service",
    rootTier: "data"
  };
}

function unwrapSnsCloudWatch(obj: Record<string, unknown>): Record<string, unknown> | null {
  if (typeof obj.AlarmName === "string" && typeof obj.NewStateValue === "string") {
    return obj;
  }
  if (typeof obj.Message === "string") {
    try {
      const inner = JSON.parse(obj.Message) as unknown;
      if (
        inner &&
        typeof inner === "object" &&
        typeof (inner as Record<string, unknown>).AlarmName === "string"
      ) {
        return inner as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function parseCloudWebhookPayload(payload: unknown): {
  source: WebhookSource;
  draft: ParsedIncidentDraft;
} {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Webhook payload must be a JSON object.");
  }

  const obj = payload as Record<string, unknown>;

  // 1. AWS CloudWatch Alarm (Direct or SNS-wrapped)
  const cw = unwrapSnsCloudWatch(obj);
  if (cw) {
    const alarmName = String(cw.AlarmName).slice(0, 110);
    const state = String(cw.NewStateValue ?? "ALARM").toUpperCase();
    const reason = String(
      cw.NewStateReason ?? cw.AlarmDescription ?? "CloudWatch threshold crossed."
    ).slice(0, 420);
    const trigger = (cw.Trigger as Record<string, unknown> | undefined) ?? {};
    const namespace = String(trigger.Namespace ?? "AWS/RDS");
    const metricName = String(trigger.MetricName ?? "Latency");
    const threshold = trigger.Threshold !== undefined ? String(trigger.Threshold) : "SLO";
    const startedAt =
      typeof cw.StateChangeTime === "string" && !Number.isNaN(Date.parse(cw.StateChangeTime))
        ? new Date(cw.StateChangeTime).toISOString()
        : new Date().toISOString();

    const mapped = mapCloudWatchNamespaceToService(namespace);

    const nodes: ServiceNode[] = [
      { node_key: "edge-gateway", label: "API Gateway", tier: "edge", pos_x: 90, pos_y: 180 },
      { node_key: "app-compute", label: "Next.js App", tier: "compute", pos_x: 325, pos_y: 180 },
      {
        node_key: mapped.rootKey,
        label: mapped.rootLabel,
        tier: mapped.rootTier === "data" ? "data" : "compute",
        pos_x: 570,
        pos_y: 180
      },
      { node_key: "cloudwatch-sns", label: "CloudWatch SNS", tier: "external", pos_x: 790, pos_y: 180 }
    ];

    const edges: ServiceEdge[] = [
      { source_key: "edge-gateway", target_key: "app-compute", relation_label: "HTTPS SSR" },
      { source_key: "app-compute", target_key: mapped.rootKey, relation_label: "Data API / SQL" },
      { source_key: mapped.rootKey, target_key: "cloudwatch-sns", relation_label: `${metricName} alarm` }
    ];

    const events: TimelineEvent[] = [
      {
        offset_seconds: 0,
        event_type: "action",
        service_key: mapped.rootKey,
        service_state: "degraded",
        actor: "aws-cloudwatch",
        title: `${namespace} ${metricName} trending above baseline`,
        detail: `${metricName} approaching configured threshold (${threshold}).`,
        metric_label: metricName,
        metric_value: `>${threshold}`
      },
      {
        offset_seconds: 180,
        event_type: "alert",
        service_key: mapped.rootKey,
        service_state: state === "OK" ? "healthy" : "failing",
        actor: "cloudwatch-sns",
        title: `${state}: ${alarmName}`,
        detail: reason,
        metric_label: "State",
        metric_value: state
      },
      {
        offset_seconds: 300,
        event_type: "symptom",
        service_key: "app-compute",
        service_state: "degraded",
        actor: "alb-probe",
        title: "Downstream app latency elevated",
        detail: `App compute tier queued requests waiting on ${mapped.rootLabel}.`,
        metric_label: "p99",
        metric_value: "1,480 ms"
      },
      {
        offset_seconds: 480,
        event_type: "symptom",
        service_key: "edge-gateway",
        service_state: "degraded",
        actor: "edge-monitor",
        title: "Edge 5xx retries amplifying upstream pressure",
        detail: "API Gateway client retries add burst load during saturation.",
        metric_label: "5xx",
        metric_value: "8.4%"
      },
      {
        offset_seconds: 720,
        event_type: "decision",
        service_key: mapped.rootKey,
        service_state: "failing",
        actor: "oncall-sre",
        title: `Confirmed ${alarmName} saturation on ${mapped.rootLabel}`,
        detail: "Engaged read-shedding and connection/worker cap to stabilize cluster.",
        metric_label: "Action",
        metric_value: "Contain"
      },
      {
        offset_seconds: 1080,
        event_type: "mitigation",
        service_key: "app-compute",
        service_state: "recovering",
        actor: "oncall-sre",
        title: "Concurrency cap applied at Next.js BFF",
        detail: "Shed redundant retries so backend utilization drops cleanly.",
        metric_label: "p99",
        metric_value: "190 ms"
      },
      {
        offset_seconds: 1440,
        event_type: "recovery",
        service_key: "edge-gateway",
        service_state: "healthy",
        actor: "aws-cloudwatch",
        title: `${alarmName} returned to OK`,
        detail: "All tiers serving within SLO.",
        metric_label: "5xx",
        metric_value: "0.02%"
      }
    ];

    const runbook: RunbookStep[] = [
      {
        step_order: 1,
        phase: "detect",
        title: `Inspect ${namespace} ${metricName} datapoints`,
        command_hint: `aws cloudwatch describe-alarms --alarm-names "${alarmName}"`,
        owner_role: "On-Call SRE",
        expected_seconds: 45
      },
      {
        step_order: 2,
        phase: "contain",
        title: "Throttle non-essential API requests at edge/compute",
        command_hint: "aws amplifygen3 var set RATE_LIMIT_STRICT true -e production",
        owner_role: "Incident Commander",
        expected_seconds: 60
      },
      {
        step_order: 3,
        phase: "mitigate",
        title: `Inspect slow queries or worker saturation in ${mapped.rootLabel}`,
        command_hint: `aws amplifygen3 db query "select pid, state, left(query, 80) from pg_stat_activity where state <> 'idle' limit 20;"`,
        owner_role: "Database Lead",
        expected_seconds: 120
      },
      {
        step_order: 4,
        phase: "verify",
        title: "Verify alarm state returns to OK & 5xx < 0.1%",
        command_hint: "curl -sSf https://your-app.amplify.app/api/health",
        owner_role: "On-Call SRE",
        expected_seconds: 45
      }
    ];

    const slug = `${slugify(alarmName)}-${Date.now().toString(36).slice(-4)}`;
    return {
      source: "aws-cloudwatch",
      draft: {
        slug,
        title: `CloudWatch: ${alarmName}`,
        severity: "SEV-1",
        status: "postmortem",
        summary: `Ingested AWS CloudWatch ${namespace} alarm (${metricName}) for ${mapped.rootLabel}.`,
        root_cause: reason,
        root_cause_node_key: mapped.rootKey,
        started_at: startedAt,
        mitigated_at: new Date(new Date(startedAt).getTime() + 1440 * 1000).toISOString(),
        raw_log_excerpt: JSON.stringify(cw, null, 2).slice(0, 2000),
        nodes,
        edges,
        events,
        runbook,
        metrics: {
          ttd_seconds: 180,
          ttm_seconds: 1440,
          cascade_depth: 3,
          decision_latency_seconds: 540,
          total_events: events.length,
          runbook_step_count: runbook.length
        },
        guardrail: {
          id: `cw-guard-${slug}`,
          label: `Auto-Shed on ${metricName}`,
          description: `Trigger automated request shedding at Compute tier as soon as ${alarmName} fires.`,
          trigger_offset_seconds: 180,
          target_service_key: mapped.rootKey,
          spared_service_keys: ["app-compute", "edge-gateway"],
          projected_ttm_seconds: 420
        }
      }
    };
  }

  // 2. GitHub Actions Workflow Failure Webhook
  if (obj.workflow_run && typeof obj.workflow_run === "object") {
    const wf = obj.workflow_run as Record<string, unknown>;
    const repo =
      obj.repository && typeof obj.repository === "object"
        ? String((obj.repository as Record<string, unknown>).full_name ?? "org/repo")
        : "org/repo";
    const wfName = String(wf.name ?? "Production Deploy").slice(0, 100);
    const branch = String(wf.head_branch ?? "main").slice(0, 48);
    const sha = String(wf.head_sha ?? "head").slice(0, 12);
    const conclusion = String(wf.conclusion ?? "failure").toLowerCase();
    const startedAt =
      typeof wf.updated_at === "string" && !Number.isNaN(Date.parse(wf.updated_at))
        ? new Date(wf.updated_at).toISOString()
        : new Date().toISOString();

    const nodes: ServiceNode[] = [
      { node_key: "cloudfront-edge", label: "Amplify Edge", tier: "edge", pos_x: 90, pos_y: 180 },
      { node_key: "ci-runner", label: "GitHub Runner", tier: "compute", pos_x: 325, pos_y: 130 },
      { node_key: "amplify-build", label: "Amplify Build", tier: "compute", pos_x: 325, pos_y: 260 },
      { node_key: "aurora-db", label: "Aurora Postgres", tier: "data", pos_x: 575, pos_y: 180 }
    ];

    const edges: ServiceEdge[] = [
      { source_key: "ci-runner", target_key: "amplify-build", relation_label: `push ${branch}@${sha}` },
      { source_key: "amplify-build", target_key: "aurora-db", relation_label: "apply migrations" },
      { source_key: "cloudfront-edge", target_key: "amplify-build", relation_label: "serve deployment" }
    ];

    const events: TimelineEvent[] = [
      {
        offset_seconds: 0,
        event_type: "action",
        service_key: "ci-runner",
        service_state: "healthy",
        actor: "github-actions",
        title: `Triggered ${wfName} on ${branch} (${sha})`,
        detail: `Workflow started for repository ${repo}.`,
        metric_label: "Commit",
        metric_value: sha
      },
      {
        offset_seconds: 120,
        event_type: "alert",
        service_key: "amplify-build",
        service_state: "failing",
        actor: "github-actions",
        title: `Deployment concluded with ${conclusion.toUpperCase()}`,
        detail: `Amplify Gen 3 deploy gate halted promotion on ${branch}.`,
        metric_label: "Status",
        metric_value: conclusion
      },
      {
        offset_seconds: 260,
        event_type: "symptom",
        service_key: "aurora-db",
        service_state: "degraded",
        actor: "migration-check",
        title: "Pending migration lock contention",
        detail: "Deployment build paused while migration verification waited on lock.",
        metric_label: "Wait",
        metric_value: "140s"
      },
      {
        offset_seconds: 420,
        event_type: "decision",
        service_key: "amplify-build",
        service_state: "failing",
        actor: "release-lead",
        title: "Promote previous green Amplify deployment & fix forward",
        detail: "Verified zero impact on active leader URL; rolling back candidate build.",
        metric_label: "Leader",
        metric_value: "Intact"
      },
      {
        offset_seconds: 660,
        event_type: "recovery",
        service_key: "cloudfront-edge",
        service_state: "healthy",
        actor: "amplify-deploy",
        title: "Previous deployment verified healthy across PoPs",
        detail: "Production traffic remained on last known-good leader.",
        metric_label: "Availability",
        metric_value: "100%"
      }
    ];

    const runbook: RunbookStep[] = [
      {
        step_order: 1,
        phase: "detect",
        title: "Inspect failed Amplify deployment logs",
        command_hint: "aws amplifygen3 deployment list -e production",
        owner_role: "Release Engineer",
        expected_seconds: 45
      },
      {
        step_order: 2,
        phase: "contain",
        title: "Verify production leader URL remains healthy",
        command_hint: "curl -sSf https://your-app.amplify.app/api/health",
        owner_role: "Release Engineer",
        expected_seconds: 30
      },
      {
        step_order: 3,
        phase: "mitigate",
        title: "Roll back or redeploy patched commit to preview first",
        command_hint: "aws amplifygen3 deploy",
        owner_role: "Service Owner",
        expected_seconds: 120
      },
      {
        step_order: 4,
        phase: "verify",
        title: "Confirm migration list & promote cleanly",
        command_hint: "aws amplifygen3 migration list -e production",
        owner_role: "Release Engineer",
        expected_seconds: 45
      }
    ];

    const slug = `${slugify(`${repo}-${wfName}`)}-${Date.now().toString(36).slice(-4)}`;
    return {
      source: "github-actions",
      draft: {
        slug,
        title: `Deploy Failure: ${repo}`,
        severity: "SEV-2",
        status: "mitigated",
        summary: `GitHub Actions workflow "${wfName}" failed on ${branch} (${sha}).`,
        root_cause: `Workflow ${wfName} concluded "${conclusion}" on ${repo} (${branch}@${sha}).`,
        root_cause_node_key: "amplify-build",
        started_at: startedAt,
        mitigated_at: new Date(new Date(startedAt).getTime() + 660 * 1000).toISOString(),
        raw_log_excerpt: JSON.stringify(obj, null, 2).slice(0, 2000),
        nodes,
        edges,
        events,
        runbook,
        metrics: {
          ttd_seconds: 120,
          ttm_seconds: 660,
          cascade_depth: 2,
          decision_latency_seconds: 300,
          total_events: events.length,
          runbook_step_count: runbook.length
        },
        guardrail: {
          id: `gh-guard-${slug}`,
          label: "Preview Gate + Gradual Rollout",
          description:
            "Require passing `preview` migration dry-run before touching production leader.",
          trigger_offset_seconds: 120,
          target_service_key: "amplify-build",
          spared_service_keys: ["aurora-db", "cloudfront-edge"],
          projected_ttm_seconds: 210
        }
      }
    };
  }

  throw new Error(
    "Unsupported webhook JSON. Send an AWS CloudWatch Alarm (or SNS notification) or GitHub Actions workflow_run payload."
  );
}

