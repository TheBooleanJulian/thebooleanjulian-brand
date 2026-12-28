# App chrome standard: rollout plan

Date: 2026-12-27
Owner: Julian
Status: decisions taken in chat on 27 Dec. Phase 1 is in this PR; later phases need their own PRs.

## What each kind of product gets

| Element | Web app | Desktop app | Game | Telegram bot |
|---|---|---|---|---|
| Dark/light toggle, top right | Yes | Yes | No (not requested) | No (no UI) |
| Footer "Built by TheBooleanJulian" | Yes | Yes (in its status or About area) | Yes | Yes (in /start or /about text) |
| Visible version | Yes (footer) | Yes (footer or About) | Yes (footer) | Yes (/about or /version) |
| Anonymous recent-use counts | Where a backend exists | No (no backend) | Where a backend exists | Where the bot has a database |

Games keep their shared splash (existing rule in AGENTS.md section 6).

## Decisions (27 Dec)

- **Version:** semver per repo, tagged in git on each release, shown in the footer from one source per repo.
- **Social proof:** anonymous aggregate counts only, and only where a backend already exists. Desktop apps show none unless Julian later decides on opt-in telemetry, which is a separate privacy decision.
- **Rollout:** canary (wave 0), then wave 1, then wave 2. Start now.

## Current state (thebooleanjulian-brand, dev, 27 Dec)

Already exists:
- `repos.toml`: registry with tier, venture, status, host, data and wave for each repo.
- `brand.toml`: standards 1.1.0, `enforce = "warn"`, `auto_sync = false`, per-venture footer strings, palette `unified`.
- `tokens/unified.json` and `tokens/legacy.json`, plus `julian-unified-ui-design-system.md`.
- `tbjsync/checks.py`: checks for README footer (`footer`) and brand tokens in UI (`ui_tokens`). It already vendors `brand/tokens.css`.
- `templates/`: `files`, `hero`, `readme`.
- Reference app: `sg-observatory`, on Julian Unified UI since 0.2.0.
- Games: shared splash in `thebooleanjulian-games/splash/`.
- Bots: `thebooleanjulian-bot-core`.

Missing:
- No app-chrome template (toggle, in-app footer, version) before this PR.
- No `tbjsync` check for the in-app toggle, in-app footer, version display or social proof.
- No versioning policy. AGENTS.md section 16 lists it as open. The decision above settles it for app footers only.

## Phases

1. **This PR:** this plan, plus static templates in `templates/app-chrome/`. No checks, no tier changes, no standards bump, no `brand.toml` change.
2. **Brand PR:** add `tbjsync` checks (`theme_toggle`, `app_footer`, `version_shown`, warn-level) to the product and tool tiers, with tests written first in `tests/`. Add an `[chrome]` section to `brand.toml`. Bump standards to 1.2.0. Keep `enforce = "warn"`.
3. **Canary (wave 0):** `qr-forge` and `readme-forge` (both live). `miku-ocr` is also wave 0, but `repos.toml` records a Zeabur port decided 10 Dec. Check its state before touching it. One PR per repo into `dev`.
4. **Wave 1:** maintained products (roughly two dozen in `repos.toml`), one PR per repo.
5. **Wave 2:** tools, bots, games and themed projects.
6. **Social proof:** a separate design PR for the counter. Proposed: a per-app schema in the shared Supabase project, a write-only function, aggregate reads only, and no IPs, user IDs or client data.

## Rules that apply to every repo

- Dark is the default. Light follows `prefers-color-scheme` until the user picks a theme. The choice is stored under the localStorage key `tbj-theme`.
- Colours and fonts come from `tokens/unified.json`. No new colours or fonts (AGENTS.md section 14.9).
- Vanilla JS and CSS, no framework, no build step, no new dependency.
- Single-file HTML tools inline the two files.
- The version and any counts never show personal or client data.

## Open items

- Social proof: which Supabase schema name each app uses, and who gets write rights (phase 6).
- Desktop telemetry: out of scope until Julian decides on it.
- Games: the toggle is not requested. Revisit if needed.
- Zeabur: confirm which `repos.toml` entries marked as Zeabur ports are actually finished, since the shutdown is 31 Dec.
