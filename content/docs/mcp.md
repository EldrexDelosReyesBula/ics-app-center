# MCP server for AI agents

The official OnePass MCP server (`@icsnpc/onepass-mcp`) lets AI coding agents work with OnePass for you: inspect a codebase and suggest scopes, read the live developer docs, list and register your OAuth apps, update settings, rotate secrets, and diagnose integration errors — all over a Personal Access Token (PAT), never your password.

## Set up (VS Code example)

Create a PAT in OnePass first (below), then add this to `.vscode/mcp.json` in your project. **Never commit this file** — it holds a live token; keep it gitignored.

```json
{
  "servers": {
    "onepass": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@icsnpc/onepass-mcp"],
      "env": {
        "ONEPASS_PAT_TOKEN": "op_pat_replace_with_yours",
        "ONEPASS_API_URL": "https://onepass-gdbe.onrender.com"
      }
    }
  }
}
```

Other MCP clients (Trae, Cursor, desktop agents) use the same command and env vars. The server is read-only by default in spirit: writes happen only when you ask the agent to call a write tool, and every write is audit-logged in OnePass (`app.created_via_mcp`, `app.secret_rotated_via_mcp`, …).

## Get a PAT

1. Sign in to OnePass → **Developer** → **Settings → Access Tokens** (or the AI Agents/MCP page in the Developer Console).
2. Generate a token. Abilities are granular: `docs.read`, `apps.read`, `apps.write` — grant only what the agent needs.
3. Tokens always expire (30 days default, 90 days maximum) and are stored server-side as SHA-256 hashes only. Revoke anytime from the same settings page.
4. Admins may use PATs without developer activation; developers must have completed activation first. Suspended/trashed accounts are rejected.

Per-token rate limits: 60/min reads, 5/min writes. Exceeding them returns 429 — the agent should slow down and retry.

## Tools

| Tool | What it does |
| --- | --- |
| `analyze_codebase_for_scopes` | Reads **package.json + lockfile names only** (never `.env` files or source code) and suggests a framework, callback URL, and baseline scopes for a project directory. |
| `read_documentation` | Fetches public OnePass developer docs as Markdown by slug (e.g. `quickstart`, `scopes`, `mcp`). Read this before writing integration code. |
| `list_my_apps` / `list_registered_apps` | Lists OAuth apps visible to your PAT (project-scoped tokens only see their project). |
| `get_app_details` | App settings, scopes, redirect URIs, status. Client secrets are never returned. |
| `update_app_settings` | Update description, logo, homepage, redirect URIs, or scopes. Changes on approved apps are **staged for admin review** (live app unchanged until approved). |
| `submit_for_review` | Pushes a draft app into the administrator review queue. |
| `register_oauth_app` / `register_new_app` | Creates an OAuth client (sandbox `op_test_client_…` or production `op_live_client_…`). Returns the Client ID and a **one-time Client Secret** to the agent — save it immediately; it is never shown again. Sensitive scopes may need justifications and admin review. |
| `rotate_app_secret` | Rotates a client secret (old secret stops working immediately). The new secret is returned once to the agent. |
| `diagnose_integration_error` | Explains common OAuth/API errors; with a client ID it compares registered redirect URIs/scopes (no secrets read). |

## Typical workflows

**New integration, safely:**

1. Ask the agent to `analyze_codebase_for_scopes` on your project directory.
2. Ask it to `read_documentation` for `quickstart` and `scopes`.
3. Register the app (`register_new_app`, sandbox first) with the exact redirect URIs the analyzer suggests — corrected to your real callback path, e.g. `http://localhost:3000/callback`.
4. Save the returned Client ID (and secret, if your backend needs it) into your `.env` yourself — the MCP server never writes your `.env` files.
5. Test sign-in locally, then ask the agent to `diagnose_integration_error` with any error text if something fails.

**Storefront-specific:** for the ICS App Center, the production client is already registered for both `icsapp-center.vercel.app` and `icsapp-center.web.app` origins (callback, silent-callback relay, install callback). Catalog apps that want the embedded Connect flow must register `{app-center-origin}/install/callback` — see [For developers](/docs/developers).

## Security notes

- Treat the PAT like a password: local `.env`/MCP config only, gitignored, rotated on schedule.
- Registration/rotation secrets are returned to the MCP client (your agent) exactly once. Rotate immediately if one is ever pasted into a public place.
- The analyzer intentionally reads only project metadata and lockfile names — it cannot see your `.env`, secrets, or source code.
- Prefer sandbox (`op_test_client_…`) clients while developing; promote to production credentials only for the real deployment.

Questions about publishing basics first? Start with [For developers](/docs/developers), then come back here.
