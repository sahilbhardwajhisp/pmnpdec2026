# PMNP LANA React Dashboard

This is the new React Vite version of the dashboard, implementing the consistent component-based architecture requested.

## Setup

1. Open terminal in this folder (`pmnp-lana-react`).
2. Run `npm install` (Dependencies are already set up).
3. Run `npm run dev` to start the development server.
4. Open http://localhost:5173 (or the URL shown in terminal).

## Architecture

- **Framwork**: React + Vite
- **Routing**: react-router-dom handling all 16 dashboard pages.
- **Styling**: Vanilla CSS (migrated from original dashboard for consistency) in `src/index.css`.

## Structure

- `src/components/`: Reusable UI components.
  - `Layout.jsx`: Main wrapper ensuring consistent Header/Footer across all pages.
  - `Header.jsx`: Standardized header.
  - `Footer.jsx`: Standardized footer with copyright.
  - `Pagination.jsx`: Dynamic pagination matching the 16-page sequence.
- `src/pages/`: Dashboard page components.
  - `GenericDashboard.jsx`: Template for dashboards.
- `src/data/`: Data and Configuration.
  - `forms-config.js`: Central configuration for all 16 forms.
  - `geo-data.js`: Geographic data for filters.
- `API/`: One module per dashboard. Each module owns that dashboard's DHIS2
  API calls and exposes a single JSON route. `demographic-socio-economic.js`
  serves the Demographic & Socioeconomic dashboard.
- `src/App.jsx`: Main Router setup generating routes dynamically from configuration.

## Live DHIS2 demographics

The Demographic & Socioeconomic page is populated directly from the DHIS2
instance by [`API/demographic-socio-economic.js`](API/demographic-socio-economic.js).
That module registers the local route

```
GET /api/dhis2/demographic-socio-economic[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
```

and returns `{ source, period, ou, values }` for the selected scope. Set
`DHIS2_BASE_URL` (including `/api`), `DHIS2_USERNAME`, and `DHIS2_PASSWORD` in
the server's `.env`. Run `npm run dev` and open <http://localhost:3000/index.html>;
the Node proxy serves the same route in production.

The module fires three `analytics.json` calls in parallel, each aggregated
server-side over the selected org unit and its descendants
(`ouMode=THIS_AND_DESCENDANTS`):

- `SUM` for the count-type program data elements (population, households,
  facilities, barangay types, age bands),
- `AVERAGE` for the precomputed percentage/rate indicators (poverty, avg
  household size, group %, facility %, income-source counts),
- `COUNT` for the income program-indicator submissions.

When a scope has not reported anything the module returns an empty `values`
map and the dashboard shows its empty state — this page renders DHIS2 only,
with no ODK fallback.

## Deployment

For detailed deployment instructions, including reverse proxy setup and automated webhooks, see [DEPLOY.md](./DEPLOY.md).
