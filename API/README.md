# How the app gets DHIS2 data — one-page overview

Each dashboard is populated by **its own single fetch module** in `API/`, served to
the browser by the local server. No credentials ever reach the client.

## 1. One module per dashboard (`API/`)

Every DHIS2-fed dashboard has exactly one script that owns its API calls:
`API/demographic-socio-economic.js`, `API/nutrition-status.js`, `API/financing.js`,
`API/service-delivery.js`, etc. (10 today). Each module starts with a **field map**:
DHIS2 item UIDs → the app's field names. That map *is* the contract — add or change a
number on the dashboard, you edit one file.

## 2. What the module asks DHIS2 for

Per request, 2–3 parallel GETs to `{instance}/api/analytics.json`:

- **SUM call** — the count/money items (population, staff, budgets, hardware, cases).
- **AVERAGE call** — the precomputed percentage/rate indicators.
- **COUNT call** (where needed) — items that genuinely mean "how many facilities
  reported this" (income classes).

Each call carries: the item list (`dx:`), the period (`pe:THIS_YEAR` or a `?year=`),
and **one org unit** (`ou:<uid>` with `ouMode=THIS_AND_DESCENDANTS`) — DHIS2 rolls the
whole subtree up server-side, so unreported LGUs simply contribute nothing.

Scoping: no filter → the national root org unit; a Region / Province / Municipality
filter → the 10-digit PSGC code is resolved to that org unit via
`/organisationUnits.json` (levels 2/3/4). One call set, whole territory.

> The pivot-table URLs we started from use `COUNT` aggregation, which returns
> "how many LGUs reported" (5, 4, 3…) instead of the figures. The modules deliberately
> use SUM/AVERAGE per item; the original URLs are kept in each file header for reference.

## 3. Reliability

The UAT gateway intermittently rejects identical requests (409) across its backends, so
every call retries up to 5 times with backoff. A full dashboard fetch still completes
in under a second.

## 4. What the module returns

Rows are merged into one flat `values` map (keyed by app field name) plus a few derived
fields, and sent back as:

```json
{ "source": "dhis2", "period": "2026" | null, "ou": { "name": "…", "scope": "…" }, "values": { … } }
```

`period: null` (empty `values`) means the selected scope has not reported anything yet —
the dashboard shows its empty state. **DHIS2-only: no ODK fallback.**

## 5. Serving

- **Production:** `proxy.js` routes `GET /api/dhis2/<dashboard>` to the module.
- **Dev:** the Vite dev server (`vite.config.js`) exposes the same routes.
- **Vercel:** `API/dhis2/[dashboard].js` dispatches to the modules (see `vercel.json`).

The module reads `DHIS2_BASE_URL` / `DHIS2_USERNAME` / `DHIS2_PASSWORD` from `.env`
(server-side, or Vercel env vars). The browser only ever talks to the local route.

## 6. React side

Each dashboard has a `use<X>Analytics(filters, offlineMode)` hook (`src/utils/`):
it builds the query from the active Region / Province / Municipality / Year filters,
fetches the route, and hands back either `{ values, period, ou, message }` or a status
message (loading / error / no data). The widgets render the values into their existing
cards and charts; when there is nothing, they show the status line.

## The whole flow

```
Browser widget (use<X>Analytics)
   → GET /api/dhis2/<dashboard>?scope=municipality&code=…&year=…
   → proxy.js / vite dev server / Vercel function
   → API/<dashboard>.js: 2–3 parallel analytics.json calls
        (SUM counts · AVERAGE indicators · COUNT where needed)
        on the selected org unit + descendants, with retry
   → merged { period, ou, values } JSON back
   → widget renders DHIS2 numbers — or the empty state
```

## Adding a new dashboard (4 steps)

1. Probe the count / percent URLs; write `API/<dashboard>.js` with its UID→field map.
2. Register the route in `proxy.js`, `vite.config.js`, and `API/dhis2/[dashboard].js`.
3. Add the `use<X>Analytics` hook and wire the widget to render DHIS2-only.
4. `npm run build`, smoke-test the route.
