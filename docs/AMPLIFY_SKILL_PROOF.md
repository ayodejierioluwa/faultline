# AWS Agent Toolkit & AWS Amplify Skill Proof

This repository (**Faultline**) was built using the official **Agent Toolkit for AWS** and its **`aws-amplify` (v3)** skill, as required by the AWS *Amplify Your Ideas* Hackathon.

## 1. Installed Versions & Environment

- **AWS CLI:** `aws-cli/2.43.7 Python/3.14.10 Darwin/24.6.0 exe/x86_64` (`~/.local/bin/aws`)
- **Skill Name & Version:** `aws-amplify` (`v3`)
- **Skill Registry Region:** `us-east-1`
- **Install Paths:**
  - `~/.agents/skills/aws-amplify/` (Universal — Codex, Devin, Gemini CLI, OpenCode, Windsurf)
  - `~/.claude/skills/aws-amplify/` (Claude Code)
  - `~/.cline/skills/aws-amplify/` (Cline)
  - `~/.kiro/skills/aws-amplify/` (Kiro)
- **Verification Checksum (`SKILL.md`):** `14ff3d0279a0b3cd783ef6f13881cd97fbfe05a9ff7fe2bf0679a6974cfff551` (98 reference docs in `references/`)

## 2. Exact Commands Executed

```bash
# Inspect skill metadata from AWS Agent Toolkit
aws agent-toolkit get-skill-metadata --skill-name aws-amplify --region us-east-1 --no-sign-request

# Install the aws-amplify (v3) skill locally
aws agent-toolkit add-skill --skill-name aws-amplify --region us-east-1 --no-sign-request
```

## 3. Amplify Gen 3 Skill Conventions Followed

From `~/.agents/skills/aws-amplify/SKILL.md` and `references/`:
1. **Gen 3 Configuration (`amplify.jsonc`):** Configured `deploy.build` (`npx @aws-amplifygen3/adapter-nextjs`), `deploy.output_directory` (`.amplify`), and `backend.auth` (`emailAndPassword` with `minPasswordLength: 12`).
2. **Timestamped Migrations (`migrations/`):** Every SQL migration uses the mandatory `<14-digit UTC timestamp>_<description>.sql` naming format (`migrations/20261212100500_initial_schema.sql`, `migrations/20261212100510_rls_and_rpcs.sql`, `migrations/20261212100520_seed_demo_incidents.sql`).
3. **PostgreSQL 17 RLS & Grants:** All tables live in `public`, use `owner_id text` matching `auth.uid()`, wrap `auth.uid()` in `(select auth.uid())`, enable Row-Level Security explicitly, grant explicit table privileges to `anon`/`authenticated`, and enforce `SECURITY INVOKER` on `public.get_incident_metrics`.
4. **SDK & BFF Auth:** Uses `@aws-amplifygen3/backend-client-js` and `@aws-amplifygen3/auth-js/server` (`createServerAuth`) with HttpOnly cookies (`amplifygen3.session_token` locally / `__Host-amplifygen3.session_token` deployed), plus strict Next.js CSP and security headers.

