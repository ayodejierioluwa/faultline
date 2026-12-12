# Faultline — Interactive Incident Replay & Living Runbook OS

> **Category:** Workplace efficiency (`#workplace-efficiency`)  
> **Hackathon:** AWS *Amplify Your Ideas* Competition  
> **License:** MIT ([LICENSE](./LICENSE))

Faultline turns messy production incident logs and Slack war-room transcripts into a synchronized **Flight Recorder** replay, an interactive **Blast-Radius Dependency Graph**, and **Timed GameDay Drills** — deployed on **AWS Amplify Gen 3** (`aws amplifygen3`) for **\$0/month**.

---

## Why Faultline?

Teams spend hours assembling static Markdown postmortems that nobody re-reads until the next 3 AM outage. Faultline makes incident reviews operational:

1. **Interactive Flight Recorder:** Scrub chronologically (`T+00:00` → recovery) across an architectural schematic (`EDGE → COMPUTE → DATA → EXTERNAL`) with an **Impact Intensity Waveform** scrubber and keyboard shortcuts (`Space`, `←`, `→`).
2. **What-If Guardrail Simulator:** Toggle counterfactual guardrails (e.g., *"Cap RDS Proxy at 85%"* or *"2h Dual-Key JWKS Overlap"*) directly on the schematic to shield downstream nodes, overlay the projected vs. actual outage waveform, and quantify time/services saved.
3. **Log & CloudWatch / Webhook Ingest (Zero LLM Cost):** Paste Slack transcripts, ISO-8601/JSON logs (`POST /api/parse`), or ingest native **AWS CloudWatch Alarm / SNS** and **GitHub Actions** payloads (`POST /api/webhooks/ingest` with HMAC-SHA256 verification).
4. **Timed GameDay Drills:** Rehearse past outages against a live stopwatch with copyable AWS CLI / SQL remediation commands and earn a Readiness Score benchmarked against the historical outage's Time to Mitigate.
5. **Public COE Reports:** Share clean, read-only Correction of Errors (COE) pages at `/share/[slug]` with 1-click Markdown export.

---

## Architecture (AWS Amplify Gen 3)

```mermaid
flowchart LR
  U["Browser (No Login Wall for Demos)"] -->|"HTTPS + Nonce CSP + CSRF"| NF["Next.js 16 App Router + BFF"]
  NF -->|"@aws-amplifygen3/adapter-nextjs"| AH["Amplify Gen 3 Hosting (Basic Plan $0)"]
  NF -->|"@aws-amplifygen3/auth-js/server"| BA["Better Auth (/auth/*, HttpOnly Cookies)"]
  NF -->|"@aws-amplifygen3/backend-client-js"| PR["PostgREST Data API (/rest/*)"]
  PR -->|"PostgreSQL 17 RLS + SECURITY INVOKER RPC"| PG[("Aurora Managed PostgreSQL 17")]
```

### Security & Data Isolation
- **Row-Level Security (RLS)** is enabled on all 6 tables in `public` (`incidents`, `service_nodes`, `service_edges`, `timeline_events`, `runbook_steps`, `gameday_runs`).
- Public demo incidents (`is_public = true`) are readable by `anon` and `authenticated`; private incidents and `gameday_runs` enforce `(select auth.uid()) = owner_id`.
- `public.get_incident_metrics(uuid)` uses `SECURITY INVOKER` with `search_path = ''`.
- Session tokens remain strictly in `HttpOnly`, `SameSite=Lax` cookies (never `localStorage`), protected by double-submit CSRF tokens, per-IP rate limiting, Zod validation, and per-request nonce CSP headers.

---

## Local Development

### Prerequisites
- **Node.js** 22.12+ (tested on Node 25.8.1) & **npm** 10+
- *(Optional for local full-stack Postgres/Auth)* **Docker** or **Finch** + **AWS CLI v2** (`>= 2.35.0`)

### 1. Zero-Config Local Preview (No Docker or AWS account needed)

```bash
npm install
npm run test
npm run dev
```

Open `http://127.0.0.1:3000`. Faultline boots immediately in **Local Preview Mode** with 3 full multi-tier outage scenarios, interactive Flight Recorder playback, the Log-to-Graph parser, and GameDay drills.

### 2. Full-Stack Local Mode (PostgreSQL 17 + Better Auth)

```bash
aws amplifygen3 local run
```

This applies all timestamped SQL migrations in `migrations/`, starts local PostgreSQL 17 + PostgREST + Better Auth, injects `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, and launches Next.js.

---

## Deploying to AWS Amplify Gen 3 (\$0/month Basic Plan)

```bash
# 1. Authenticate AWS CLI
aws login

# 2. Deploy preview environment (provisions hosting, Aurora Postgres 17, Better Auth, Data API, and runs migrations/)
aws amplifygen3 deploy

# 3. Promote to production when verified
aws amplifygen3 deploy -e production
```

### Monthly Running Cost Breakdown

| Component | Amplify Gen 3 Plan | Cost |
|---|---|---|
| Next.js SSR & Edge Hosting | Amplify Basic Plan | \$0.00 / mo |
| Managed Aurora PostgreSQL 17 | Amplify Basic Plan (serverless sleep/wake) | \$0.00 / mo |
| Better Auth & PostgREST Data API | Included in Amplify Gen 3 Backend | \$0.00 / mo |
| Log-to-Graph & Causal DAG Engine | Deterministic TypeScript (no external LLM calls) | \$0.00 / mo |
| **Total** | | **\$0.00 / mo** |

---

## AWS Agent Toolkit & Amplify Skill Proof

Faultline was built using the official **Agent Toolkit for AWS** (`aws-amplify` v3 skill). See [docs/AMPLIFY_SKILL_PROOF.md](./docs/AMPLIFY_SKILL_PROOF.md) for the exact CLI commands, installed skill paths, and SHA-256 verification details.

