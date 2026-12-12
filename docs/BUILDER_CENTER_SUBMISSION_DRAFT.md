# AWS Builder Center Submission Draft — Faultline

> **Project Title:** Faultline — Interactive Incident Replay & Living Runbook OS  
> **Category Tag:** `#workplace-efficiency`  
> **License:** MIT  

---

## Article Draft (Publish on AWS Builder Center)

### Overview: Why Faultline Exists & What Problem It Solves

When a production outage hits at 3 AM, engineering teams scramble across CloudWatch metrics, RDS connection graphs, and chaotic Slack war-room threads. Once service is restored, someone spends three hours writing a static Markdown postmortem (Correction of Errors) that gets filed in a wiki and rarely opened again—until the exact same failure mode strikes six months later.

**Faultline** solves that operational gap by turning raw incident telemetry and war-room transcripts into three connected artifacts inside a single **AWS Amplify Gen 3** web application:

1. **An Interactive Incident Flight Recorder + What-If Guardrail Simulator:** Scrub chronologically (`T+00:00` to full recovery) across a Swiss drafting-table schematic (`EDGE → COMPUTE → DATA → EXTERNAL`) paired with an Impact Intensity Waveform. With one click on **What-If Guardrail**, engineers test counterfactual containment (e.g., *"Cap RDS Proxy at 85%"*), immediately see downstream services shift to `SHIELDED`, compare the ghosted actual outage waveform against the contained curve, and quantify minutes and services saved.
2. **A Zero-Cost Log & AWS CloudWatch / GitHub Webhook Studio:** Paste messy Slack war-room transcripts, ISO-8601 logs, or JSON telemetry lines—or send native **AWS CloudWatch Alarm / SNS** and **GitHub Actions** webhook JSON to `POST /api/webhooks/ingest` (HMAC-SHA256 signed). Faultline deterministically parses events, extracts service dependencies, isolates the primary root-cause node, computes Time to Detect (TTD) and Time to Mitigate (TTM), and synthesizes a 4-phase (`detect → contain → mitigate → verify`) executable runbook.
3. **Timed GameDay Drills:** Turn every historical outage into a live stopwatch drill where on-call engineers check off mitigation steps, copy exact AWS CLI / SQL diagnostic commands, and receive a Readiness Score benchmarked against the original outage's Time to Mitigate—persisted per user in Aurora PostgreSQL.

### Key Insight / "Aha" Moment

The biggest "aha" moment during the build was realizing that **incident postmortems fail because they are static prose, not state machines**. The moment we modeled an incident as ordered `(offset_seconds, service_key, service_state)` transitions over a directed service topology, three separate problems collapsed into one clean data model:
- Scrubbing the timeline automatically animates the blast radius across tiers.
- Computing TTD, TTM, and Decision Latency becomes a single `SECURITY INVOKER` PostgreSQL function (`public.get_incident_metrics`).
- Every resolved incident automatically becomes a repeatable GameDay drill without writing separate training scenarios.

Another critical insight came directly from **AWS Amplify Gen 3**: shipping public interactive demos alongside private user workspaces requires zero friction for reviewers while keeping user data locked down. By combining explicit PostgreSQL `GRANT`s with Row-Level Security (`is_public = true or owner_id = (select auth.uid())`), judges and AI scorers can explore Faultline immediately with zero login wall, while authenticated users' custom incidents and GameDay runs stay isolated.

### Tip for the AWS Builder Community

If you are building with the new **AWS Amplify Gen 3 (`aws amplifygen3`)** and **AWS Agent Toolkit (`aws-amplify` v3 skill)**:
- **Install the official skill first** (`aws agent-toolkit add-skill --skill-name aws-amplify --region us-east-1`). It immediately prevents classic migration pitfalls—like using `001_*.sql` instead of `<14-digit-UTC-timestamp>_*.sql` filenames, typing `owner_id` as `uuid` instead of `text` (which `auth.uid()` returns), or forgetting explicit `GRANT` statements alongside RLS policies.
- **Keep reference/demo data in a timestamped migration** (`ON CONFLICT DO NOTHING`) rather than `seed.sql` if your deployed app needs starter data out of the box—because `aws amplifygen3 deploy` runs `migrations/`, never `seed.sql`.

### What I Learned & What I Would Do Differently

- **What I learned:** Amplify Gen 3's shift to standard **PostgreSQL 17, PostgREST Data API, Better Auth, and SQL migrations** makes full-stack security auditable in plain SQL. Every table's grants, RLS policies, and `SECURITY INVOKER` RPCs live side-by-side in version control.
- **What I would do differently:** Next time, I would start with `aws amplifygen3 local init --type fullstack` on day one inside a Docker-enabled environment so `local db lint --level error` runs on every migration edit automatically, and add an optional Amazon Bedrock enrichment toggle for summarizing 1,000+ line CloudWatch exports when API budget is configured.

### What It Costs to Run

**\$0.00 / month** on the **AWS Amplify Gen 3 Basic Plan**:
- **Next.js 16 Hosting + `@aws-amplifygen3/adapter-nextjs`:** \$0/month (Basic free tier)
- **Managed Aurora PostgreSQL 17 + PostgREST Data API + Better Auth:** \$0/month (Basic free tier with automatic sleep/wake and zero auto-billing)
- **Log-to-Graph & Causal DAG Synthesis:** \$0/month (100% deterministic TypeScript parser—zero external LLM API costs)

### Category & Links

- **Designated Category:** Workplace efficiency (`#workplace-efficiency`)
- **Live Application URL:** `<INSERT_AMPLIFY_PRODUCTION_URL>`
- **Public GitHub Repository (MIT License):** https://github.com/ayodejierioluwa/faultline
- **Demo Video (< 3 minutes):** `<INSERT_YOUTUBE_OR_VIMEO_URL>`
- **AWS Agent Toolkit Proof:** Included in [`docs/AMPLIFY_SKILL_PROOF.md`](https://github.com/ayodejierioluwa/faultline/blob/main/docs/AMPLIFY_SKILL_PROOF.md)

---

## Demo Video Script (< 3 Minutes — Target 2m 20s)

> **Video Description Requirement (CRITICAL):** Paste this at the VERY BEGINNING of your YouTube/Vimeo description:
> `#AWSAmplifyCompetition Built Faultline for the AWS Amplify your Ideas Competition — turning raw incident logs into interactive blast-radius replays and GameDay drills on AWS Amplify Gen 3.`

- **0:00 – 0:20 | Intro & Mandatory Verbal Mention**
  - *"Hi everyone! I built **Faultline** for the **AWS Amplify your Ideas Competition** in the Workplace Efficiency category. Faultline turns messy incident logs and Slack war-room threads into an interactive Flight Recorder, a causal blast-radius graph, and timed GameDay drills—built on AWS Amplify Gen 3."*
- **0:20 – 1:00 | Interactive Flight Recorder Demo**
  - Show the preloaded **Aurora PostgreSQL Connection Pool Cascade (`SEV-1`)** scenario at `/`.
  - Press **Replay** (`2x` speed) and scrub across `T+00:00` → `T+15:00` → `T+47:00`. Point out nodes shifting from `HEALTHY` → `DEGRADED` → `FAILING` → `RECOVERING`, animated hot edges, the `ROOT` badge on `Aurora PostgreSQL 17`, and clicking a node to filter the war-room timeline.
- **1:00 – 1:40 | Log-to-Graph Studio**
  - Switch to **Log-to-Graph**, click **Load: Cache Eviction Stampede**, click **Generate Causal Graph & Replay**, show the extracted services, TTD/TTM metrics, and 4-phase runbook, then click **Open in Flight Recorder** to replay the freshly parsed incident immediately.
- **1:40 – 2:10 | Timed GameDay Drill & COE Share**
  - Switch to **GameDay Drills**, click **Start Timed Drill**, check off `detect` → `contain` → `mitigate` → `verify` steps, copy a CLI hint, click **Complete & Score** to show the Readiness Score vs historical TTM, and open `/share/aurora-pool-cascade` to show the public COE report + Markdown export.
- **2:10 – 2:30 | AWS Amplify Gen 3 Stack & Proof**
  - Show the **AWS Stack** tab, `amplify.jsonc`, timestamped `migrations/` with PostgreSQL 17 RLS + `SECURITY INVOKER` RPC, and `docs/AMPLIFY_SKILL_PROOF.md`. Thank the judges!

