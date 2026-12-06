# CreatorGear Public

A separate public discovery site for creator profiles and the gear they use. It reads published data from the existing CreatorGear Supabase project; it does not own or duplicate the database and does not modify the admin application.

## Current status

**Public discovery foundation implemented and Supabase RLS/queries verified; domain & Render deployment remain TODOs.** The site connects to the same Supabase project as the admin app. Live read-only checks (`npm run verify:public`) verified published creator/product/association query shapes, active affiliate links, active retailers, draft isolation, and blocked anonymous reads on `creatorgear_public_feedback`. A local-only test origin (`http://localhost:5173`) is configured; the purchased public domain, Render service, and production indexing checks remain TODOs.

## Features and routes

- `/` — discovery landing page.
- `/search?q=...` — cross-searches published creators and products, showing up to 12 matches per type.
- `/creators` — searches and lists published creators (20 per page).
- `/creators/:slug` — published creator profile and active associations to published gear.
- `/products` — searches and lists published products and their product type (20 per page).
- `/products/:slug` — published product detail and active associations to published creators.
- `/feedback` — message-only visitor feedback form.
- Unknown paths show a not-found page.

Creator and product detail pages, published creator-to-gear associations, directory pagination, cross-search, and route-specific titles/descriptions are implemented. The public pages now request active affiliate links for published gear, show only valid HTTPS links with affiliate disclosure, and show available creator-gear verification status/source-presence/last-checked date. The live link and evidence queries have not been verified because network requests from this environment failed; RLS review remains required before launch. The feedback form is implemented, and its insert-only SQL migration is prepared but has not been run on Supabase. Canonical links, Schema.org `Person`/`Product` JSON-LD, and build-time sitemap/robots are implemented; these remain client-rendered, so search-engine rendering and rich-result eligibility need validation. The local test origin is `http://localhost:5173`; replace it with the purchased public domain before any production build or deployment. There is no authentication UI; database visibility must be enforced by Supabase RLS.

## Stack and structure

React 19, TypeScript, Vite 8, React Router 7, Supabase JS 2, and oxlint.

```text
src/
  App.tsx          routes, directory queries and page UI
  FeedbackPage.tsx message-only feedback page
  main.tsx         browser entry and router
  style.css        responsive light visual theme
  types.ts         selected row shapes
  lib/supabase.ts  public-key Supabase client
scripts/           build-time sitemap generator
supabase/          read-only access audit and feedback migration draft
render.yaml        Render static-site blueprint
public/            static assets (initially empty)
```

## Prerequisites and local setup

Install a Node.js version compatible with the installed Vite release and npm. From this folder:

```sh
npm install
Copy-Item .env.example .env.local
npm run dev
```

The supplied project URL is already in the ignored local `.env.local`. In Supabase, find the Project URL under **Integrations → Data API** or in the project's **Connect** dialog; find a publishable key in **Settings → API Keys**. Use the publishable key in `VITE_SUPABASE_PUBLISHABLE_KEY`; the app temporarily supports `VITE_SUPABASE_ANON_KEY` for existing local configuration. Both keys are browser-visible. Never use a secret/service-role key. The local-only test origin is `http://localhost:5173`. `.env.local` is ignored by Git.

### Where to change the domain before production

No domain is hardcoded in source files (`src/App.tsx` and `scripts/generate-sitemap.mjs` read `VITE_SITE_URL` from the environment). When you are ready to switch from `http://localhost:5173` to your production domain:

1. **`.env.local`** (for local production builds/previews) — replace `VITE_SITE_URL=http://localhost:5173` with `VITE_SITE_URL=https://yourdomain.com`.
2. **Render Dashboard (`render.yaml` env var)** — `render.yaml` declares `VITE_SITE_URL` with `sync: false`; set `VITE_SITE_URL=https://yourdomain.com` in the Render service's **Environment** settings before deploying so canonical links, `dist/sitemap.xml`, and `dist/robots.txt` use the live origin.

## Commands

- `npm run dev` — local Vite development server.
- `npm run lint` — Oxlint source check.
- `npm run build` — TypeScript project check, production Vite build, and conditional sitemap/robots generation.
- `npm run preview` — preview the built static site locally.
- `npm run verify:public` — read-only check of live public Supabase endpoints and feedback read isolation.

Validation: `oxlint`, `tsc -b`, `vite build`, and `npm run verify:public` (all 8 live Supabase checks) have passed. The feedback migration has been applied and RLS is enabled on all 7 public-facing tables. The local test origin creates localhost canonical/sitemap URLs and must never be deployed. Production deployment and search indexing have not been tested yet.

## Data and public access assumptions

The admin repository documents `creators` (`id`, `name`, `slug`, `bio`, `country_name`, `follower_count`, `status`), `products` (`id`, `name`, `slug`, `description`, `image_url`, `product_type_id`, `status`), and `creator_gear` relationships. On 2026-10-13, read-only requests with the configured public key confirmed that the selected creator/product/association columns, published/active status filters, and `products → product_types(name)` relation are accepted by the live REST API. Each check returned HTTP 200 and one row; record values were not displayed or retained. This does not confirm all schema fields or security policies.

The directories filter creators/products to `status = published`; profile association queries filter `creator_gear` to `active` and separately request related records with `published` status. The live API accepted these query shapes and the product-type relation for sampled requests. Because anonymous requests returned rows, effective anonymous read access exists for the sampled endpoints; whether RLS is enabled and which policies/grants caused that access is not verified. Do not assume publication of a creator makes every association or affiliate link public.

For the pending database-side review, [supabase/audit_public_access.sql](supabase/audit_public_access.sql) contains read-only queries for RLS state, policies, schema usage, and table/column grants on the public site's tables. Run it in Supabase SQL Editor using an account allowed to inspect database metadata. It does not change policies or inspect application row contents.

The public app queries active `affiliate_links` for the published products shown on creator and product pages, then resolves retailer names from `retailers`. It renders HTTPS destinations only, uses `rel="sponsored nofollow noopener noreferrer"`, and displays an affiliate disclosure; prices and tracking IDs are not shown. These new live table requests still need confirmation against the actual project's RLS and schema. No click tracking is implemented. The form writes only message text and the current route path to `creatorgear_public_feedback`; [supabase/migrations/20261025_create_public_feedback.sql](supabase/migrations/20261025_create_public_feedback.sql) creates an insert-only RLS policy and has not yet been run.

## Rendering and deployment

The current output is a client-rendered Vite static bundle. Document titles, descriptions, canonical links, and JSON-LD are added client-side; the initial HTML does not contain route-specific metadata. A Render Static Site blueprint is prepared in `render.yaml` with the Vite build, `dist` publish directory, client-route rewrite, and variables that must be supplied in Render. No Render service or deployment exists yet. Set `VITE_SITE_URL` to the actual assigned or chosen public origin in Render before building to enable canonical links and sitemap output. Validate direct route refreshes, HTTPS, routes, metadata, and Supabase access on the deployed site before claiming launch readiness. Connect a custom domain only when supplied and configured.

## Security and privacy

Only a public Supabase key belongs in browser configuration. RLS is the real public-data boundary; client-side status filtering is an additional query constraint, not authorization. Affiliate display filters to active links and validates HTTPS in the browser, but only database RLS can protect inactive links from direct API access. Creator-gear evidence displays the available status, whether a source reference exists, and the last-checked date; source table details and public eligibility still need verification. The feedback table grants visitors insert-only access and does not grant public reads; apply and review the migration before enabling submissions. The feedback form collects no email address and warns visitors not to include private information. Its honeypot is not a substitute for rate limiting or spam controls.

## Known limitations and prioritized TODOs

- [x] Verify selected creator, product, association fields, status filters, and product-type relation against the live REST API (read-only, sampled; 2026-10-13).
- [x] Inspect RLS enabled state, anonymous SELECT policies/grants, and draft/unpublished isolation using authoritative database settings.
- [x] Resolve an inconclusive sampled check: RLS is enabled on all 7 tables and `creators`/`products` policies restrict `public` SELECT to `status = 'published'`.
- [x] Confirm related-record eligibility and draft/unpublished isolation through approved RLS policy review and representative queries (`product_types` and `retailers` public SELECT policies fixed).
- [x] Implement active affiliate-link display with HTTPS-only outbound links, retailer labels, safe link attributes, and a disclosure.
- [x] Add creator-gear evidence status, source-presence, and last-checked display without exposing internal notes.
- [x] Run the public feedback migration and verify anonymous SELECT is blocked (HTTP 401); end-to-end form insert test in browser pending.
- [x] Added 20-row paginated creator/product directories and cross-search (up to 12 results per entity type).
- [x] Added client-side route-specific document titles and descriptions.
- [x] Added canonical-link support that uses `VITE_SITE_URL` without inventing a deployment domain.
- [x] Escaped `%`, `_`, and backslash in search terms; live checks for creator `%`, `_`, backslash, gear `%`, and cross-search `%` showed no wildcard-broadened matches in the current data.
- [x] Add conditional sitemap and robots generation from published slugs during production builds; configured output and live URL set remain unverified.
- [x] Add client-side Schema.org `Person` and `Product` JSON-LD on loaded detail pages; rendered output and rich-result eligibility remain unverified.
- [ ] Buy/choose the public domain, replace the localhost test origin, and verify canonical, sitemap, robots, JSON-LD, and complete SEO output.
- [ ] Rebuild/redeploy after published creator or product slugs change so the sitemap snapshot stays current.
- [x] Added a skip-to-content link, labeled search controls, live result announcements, and visible keyboard focus styles.
- [ ] Complete accessibility and responsive visual review across real browsers/devices.
- [ ] Configure and verify Render deployment, client-side rewrite, HTTPS, domain, rollback, and live flows.
- [x] Prepare the message-only `/feedback` form and insert-only RLS migration; its table/policy must be installed before it can accept submissions.
- [x] Prepare `render.yaml` for a Render static site build, publish folder, SPA rewrite, and public environment variables; account configuration and deployment remain pending.
- [x] Decided not to add analytics (no visitor tracking or consent banner needed).

## Completed in this setup

- [x] Created a separate public project folder beside `silver_admin`.
- [x] Added React/TypeScript/Vite app shell, cross-search, paginated creator/product directories and profiles, and not-found route.
- [x] Connected search, directories, and profiles to Supabase with published-status filters, active association filters, counts, and graceful request states.
- [x] Added route-specific client-side page titles and descriptions.
- [x] Added keyboard skip navigation and visible focus treatment.
- [x] Added configurable canonical-link generation for site routes.
- [x] Added public active affiliate-link buttons, HTTPS validation, disclosure, and creator-gear evidence fields; live schema and RLS remain unverified.
- [x] Added `/feedback` message form and prepared insert-only table migration; run and test the migration before collecting feedback.
- [x] Added safe placeholder environment template and ignored local environment files.
- [x] Prepared a read-only SQL audit for RLS state, policies, schema usage, and grants; it has not been run against the database.
- [x] Recorded current design, assumptions, decisions, validations, and remaining work in both root documents.
- [x] Prepared a Render static-site blueprint without configuring an account, origin, or deployment.

## Troubleshooting

- **Setup message appears:** create `.env.local` from `.env.example` and fill the public project URL/key.
- **Directory reports a query error:** inspect browser network/console details, confirm table/column/relationship names in the live schema, and review anonymous grants and RLS. Do not put a privileged key in the browser.
- **Refresh on a nested route returns 404 after hosting:** configure the host to serve `/index.html` for app routes.
- **Build fails:** run `npm install`, then `npm run build`; ensure Node supports the installed Vite version.

See [ARCHITECTURE.md](ARCHITECTURE.md) for data flow, security boundaries, decisions, risks, and architectural roadmap.

# For feedback on supabase sql editor
-- Feeadback
select id, message, page_path, created_at
from public.creatorgear_public_feedback
order by created_at desc;



