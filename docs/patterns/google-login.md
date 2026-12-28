# Pattern: Google login for TheBooleanJulian apps

Status: canonical as of 2026-12-28. Proven on `bni-edm-generator` (Access route, live).
Owner: Julian. This file is public. Keep team names, emails, client IDs and any secret out of it.
Placeholders: `<team>` (Zero Trust team name), `<app-host>`, `<path>`, `<aud>`, `<client-id>`.

## 1. Choose the route

| Situation | Use | Code needed | Zero Trust needed |
|---|---|---|---|
| Internal or whitelisted tool, Cloudflare-hosted, a few known people | **A. Access with Google** | None for the gate | Yes (free plan) |
| App keeps its own user list, sign-up, or per-user data | **B. Direct Google sign-in in the Worker** | Yes (reviewed) | No |
| Not on Cloudflare | **B** | Yes | No |

Default to **A** for tools that only Julian or a short list uses. It's already working, needs no login code,
and the Access policy is the whitelist. Zero Trust is not unnecessary overhead: it's the
login layer for route A. Use **B** only when the app must know its own users. Since B is
login code, it needs Julian's explicit approval (branding §14.2) and a review before deploy.

Neither route makes the page's HTML private. Gate the *routes* (A) or the *API* (B), not the
static page.

## 2. Google Cloud client (one for all apps)

One Google Cloud project and one **Web application** OAuth client serve every app. Add each app's
origin and redirect URI to that same client. Don't create a new client per app. The consent screen
is set up once for the project. Separate clients per app are optional, if you want to isolate them.

Human step; the Google Cloud console is the only reliable path for web OAuth clients.

1. console.cloud.google.com → new project (one per product is fine).
2. APIs & Services → OAuth consent screen → External. App name, support email, developer contact.
   Add test users while in *Testing* mode, or publish the app. Testing mode only allows test users.
3. Credentials → Create credentials → OAuth client ID → **Web application**.
4. Authorized JavaScript origins and redirect URIs depend on the route:

   | Route | JavaScript origin | Redirect URI |
   |---|---|---|
   | A (Access) | `https://<team>.cloudflareaccess.com` | `https://<team>.cloudflareaccess.com/cdn-cgi/access/callback` |
   | B (direct) | `https://<app-host>` | `https://<app-host>/auth/google/callback` (only if using the redirect flow; GIS one-tap/button needs only the origin) |

5. Copy the **Client ID** and **Client secret**. The secret is a password. It goes only into Cloudflare
   (Zero Trust form or `wrangler secret put`), never into chat, git, or docs.

## 3. Route A: Access with Google (runbook)

Prerequisites: Zero Trust org with a team name (`<team>`). Google client from §2 (route A values).

1. **Add Google as login method.** Zero Trust → Integrations → Identity providers → Add → Google.
   Paste Client ID (labelled "App ID") and Client secret. Save, then **Test**.
   (Also works via the API: `POST /accounts/{account}/access/identity_providers`, type `google`.)
   *Agent:* can run this via API if given an API token with Access IdP write. Ask Julian for the secret
   through the secure prompt, not chat.
2. **Create the application.** Access controls → Applications → Create new application → Self-hosted.
   - Destination: host `<app-host>`, **path `<path>*`** (the trailing `*` matters: `crescendo` alone protects only the exact path).
     Leave the path empty only if the whole host should be gated. Other paths on the host stay public.
   - Identity providers: accept all, or pick Google only.
   - Policy: Allow, Include → Emails → the allowed address(es). One policy per app; don't share policies between apps.
   - Name it for the app, e.g. `bni-crescendo`. Session duration: default is fine.
3. **Verify** (from outside, no session):
   - `curl -sI https://<app-host><path>` → `302` to `https://<team>.cloudflareaccess.com/cdn-cgi/access/login/...`
   - Public paths still `200`.
   - In a signed-in browser: `https://<app-host>/cdn-cgi/access/get-identity` returns JSON with `email`.
   - Log out: link to `/cdn-cgi/access/logout`.
4. **Server-side check** (only if a Worker API must know who called):
   read header `Cf-Access-Jwt-Assertion`; verify RS256 against `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`;
   require `aud` = `<aud>` (the app's Audience tag from its Overview page), `exp` in the future, `email` present.
   Trust the verified email only, never a client-sent one.

Pitfalls seen in practice:
- A path without `*` doesn't cover subpaths or the trailing slash. Check with curl after saving.
- The Access policy only applies to the matched path. Don't assume the whole host is protected.
- Google sign-in needs the consent screen set up first, and the test user list in Testing mode.
- Access "Legacy" policies still work, but a reusable policy is cleaner for new apps.

## 4. Route B: direct Google sign-in (design, reviewed before build)

Flow:
1. Page loads Google Identity Services (GIS) and shows the Google button (`client_id` = `<client-id>`).
2. GIS returns an ID token (a JWT) to a callback in the page.
3. Page POSTs the token to the Worker, e.g. `POST /api/auth/google`.
4. Worker verifies the token:
   - signature (RS256) against Google's keys: `https://www.googleapis.com/oauth2/v3/certs` (cache by `Cache-Control`);
   - `iss` is `accounts.google.com` or `https://accounts.google.com`;
   - `aud` equals `<client-id>`;
   - `exp` in the future; `email_verified` is `true`;
   - email is on the app's allowlist (or the app's own user table allows sign-up).
5. Worker sets a session cookie: `HttpOnly; Secure; SameSite=Lax; Path=/`, value = user id + expiry,
   signed with HMAC-SHA256 using `SESSION_SECRET` (a Worker secret). Expiry 12–24 h.
6. Every API route checks the cookie signature and expiry, and filters data by the session's user id.
7. Logout clears the cookie. GIS also sets a `g_csrf_token` cookie; for POST routes, also require
   `Origin` to match the app host.

Reference sketch (untested; verify before use):
```js
// Verify a Google ID token in a Worker. Uses WebCrypto only.
// base64url -> bytes (JWT segments have no padding, so add it back before atob)
function b64urlToBytes(s) {
  let b = s.replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  return Uint8Array.from(atob(b), c => c.charCodeAt(0));
}
const b64urlToJson = s => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));

async function verifyGoogleIdToken(idToken, clientId) {
  const [h, p, s] = idToken.split('.');
  const header = b64urlToJson(h);
  const claims = b64urlToJson(p);
  const certs = await (await fetch('https://www.googleapis.com/oauth2/v3/certs')).json();
  const jwk = certs.keys.find(k => k.kid === header.kid);
  if (!jwk) throw new Error('unknown kid');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const bytes = b64urlToBytes(s);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes, new TextEncoder().encode(h + '.' + p));
  if (!ok) throw new Error('bad signature');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss)) throw new Error('bad iss');
  if (claims.aud !== clientId) throw new Error('bad aud');
  if (claims.exp * 1000 < Date.now()) throw new Error('expired');
  if (claims.email_verified !== true) throw new Error('email not verified');
  return claims; // use claims.email (lowercase it) as the user key
}
```

Route B needs Julian's approval before the build (branding §14.2), and a review before deploy.
Test with two accounts: a non-allowlisted email, an expired token, and a token with a wrong `aud`.

## 5. Agent checklist

- Ask which route, and whether the app needs its own users.
- Agent can do: wrangler config, Worker code, Access app via API (with a token), curl checks, PR.
- Julian must do: create the Google OAuth client, and approve the Worker auth code for route B.
- Secrets: request through the secure prompt. Never print them, never commit them, never put them in a PR.
- Record what was done in the app's README and AGENTS.md (team/AUD values stay out of public repos).
- After setup, run the §3 verify checks and state the results in the PR.

## 6. Per-app checklist (route B)

Repeat for each app. Only the first two steps are human; the rest an agent can do.

1. **Google (human, once per app):** add https://<app-host> to the JavaScript origins of the shared
   client, and https://<app-host>/auth/google/callback only if using the redirect flow.
2. **Config (agent):** Worker variables in wrangler.jsonc: GOOGLE_CLIENT_ID (not secret, same for all apps
   unless isolated), ALLOWED_DOMAINS or OPEN_SIGNUP (	rue/alse), APP_HOST.
3. **Secret (agent, via secure prompt):** SESSION_SECRET, a fresh random value per app, set with
   wrangler secret put SESSION_SECRET. Never shared between apps. Never printed.
4. **Code (agent):** the shared verifier from §4 plus the session cookie. Keep it one file per app,
   with tests (see §7).
5. **Data (agent, if the app stores per-user data):** its own schema and role per the DB standard,
   with every query filtered by the verified email.
6. **Verify:** unsigned request to a protected route → 401; forged token (wrong ud, iss, expired,
   unverified email) → 401; a second account cannot read the first account's data.
7. **Record:** app README and AGENTS.md list the origin, the variables (not values) and the test accounts.

## 7. Tests (agent)

- Sign a test JWT with a local RSA key and inject that key as the JWKS (no network). Check: valid token
  accepted; wrong ud, iss, expired, unverified email, bad signature all rejected.
- Cookie: tampered value rejected; expired rejected; logout clears it.
- Run the tests before any deploy.
