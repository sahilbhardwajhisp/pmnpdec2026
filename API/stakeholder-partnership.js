/**
 * Stakeholder Partnerships dashboard — DHIS2 API call script.
 *
 * One file per dashboard (see API/demographic-socio-economic.js for the
 * shared conventions: server-side module, credentials from .env, retry
 * against the flaky gateway, ouMode=THIS_AND_DESCENDANTS scoping).
 *
 * This module owns ALL the DHIS2 fetching for the "Stakeholder Partnerships"
 * dashboard. It fires a single analytics.json call:
 *   aggregationType=SUM -> 11 stakeholder-partnership items
 *   (development partners, Nutrition-in-Emergencies partners, cluster
 *   coordination, IP partner coverage, and 7 focus-area counts)
 *
 * Source URL the dashboard is based on (aggregationType=COUNT would return
 * entry counts, so SUM is used for the real figures):
 *   dimension=dx:fphU0NAtkgR.uxjoeUdgymq;fphU0NAtkgR.DbYiqSrZuaY;...
 *   &pe:THIS_YEAR&filter=ou:USER_ORGUNIT
 *
 * Route: GET /api/dhis2/stakeholder-partnerships[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Response:
 *   { source: 'dhis2', period: '2026'|null, ou: { name, scope }, values: {...} }
 *   When `period` is null / `values` is empty the dashboard shows its
 *   empty state (DHIS2 only, no ODK fallback).
 */

import { Buffer } from 'node:buffer';
import { numberOrNull } from '../shared/reportedValues.js';
import { regionOuByCode } from './geo-mapping.js';

const NATIONAL_OU = { id: 'DcGhhRsspFX', name: 'Philippines' };
const LEVELS = { region: 2, province: 3, municipality: 4 };

// dx UID -> dashboard field (all fetched with SUM in one call).
const SUM_FIELDS = {
    'fphU0NAtkgR.uxjoeUdgymq': 'devPartners',         // Active Development Partners
    'fphU0NAtkgR.DbYiqSrZuaY': 'niemPartners',       // Nutrition in Emergencies Partners
    'pMR35JX3HSM': 'clusterCoordination',             // LGUs with cluster coordination (yes+no)
    'lpimxr1t22m': 'ipPartners',                     // Partners covering IPs
    // Focus-area indicators (LGUs reporting partners in each area)
    'PTQ2iufCvF1': 'focusBreastfeeding',
    'i1X4CF0eySA': 'focusComplementaryFeeding',
    'r6ZCyOBjwte': 'focusMaternalHealth',
    'l8K9D92QC7P': 'focusInfantChildHealth',
    'ifxprm0KwQc': 'focusImmunization',
    'K6SD3MfnJsx': 'focusWash',
    'PoZHes2xXfu': 'focusReproductiveHealth',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildQuery({ baseUrl, ou, ouMode, period }) {
    const parts = [
        `dimension=${encodeURIComponent('dx:' + Object.keys(SUM_FIELDS).join(';'))}`,
        `dimension=${encodeURIComponent('pe:' + period)}`,
        `dimension=${encodeURIComponent('ou:' + ou)}`,
    ];
    if (ouMode) parts.push(`ouMode=${ouMode}`);
    parts.push(
        'showHierarchy=false',
        'hierarchyMeta=false',
        'includeMetadataDetails=true',
        'includeNumDen=true',
        'skipRounding=false',
        'aggregationType=SUM',
        'completedOnly=false',
        'outputIdScheme=UID',
    );
    return `${baseUrl}/analytics.json?${parts.join('&')}`;
}

export async function serveStakeholderPartnerships(req, res, config) {
    const send = (status, body) => {
        res.writeHead(status, {
            'Content-Type': 'application/json',
            'Cache-Control': status === 200 ? 'private, max-age=60' : 'no-store',
        });
        res.end(JSON.stringify(body));
    };

    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return send(405, { error: 'GET required' });
    }

    const params = new URL(req.url, 'http://localhost').searchParams;
    const year = params.get('year');
    const currentYear = new Date().getFullYear();
    const period = year !== null ? year : 'THIS_YEAR';
    const validYear = year === null || (/^\d{4}$/.test(year) && +year >= 2022 && +year <= currentYear);

    const scope = params.get('scope') || '';
    const code = params.get('code') || '';
    const validScope = Object.hasOwn(LEVELS, scope) && /^\d{9,10}$/.test(code);

    if (!validYear || (scope && !validScope)) {
        return send(400, { error: 'Invalid reporting year or PSGC filter' });
    }
    if (!config.DHIS2_BASE_URL || !config.DHIS2_USERNAME || !config.DHIS2_PASSWORD) {
        return send(503, { error: 'DHIS2 is not configured' });
    }

    const baseUrl = config.DHIS2_BASE_URL.replace(/\/+$/, '');
    const auth = `Basic ${Buffer.from(`${config.DHIS2_USERNAME}:${config.DHIS2_PASSWORD}`).toString('base64')}`;
    const headers = { Authorization: auth, Accept: 'application/json' };

    async function readJson(url, { attempts = 5 } = {}) {
        let last;
        for (let i = 0; i < attempts; i++) {
            try {
                const response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
                const text = await response.text();
                if (response.ok) return JSON.parse(text);
                last = new Error(`DHIS2 ${url.split('?')[0].replace(baseUrl, '')} -> HTTP ${response.status}`);
            } catch (e) {
                last = e;
            }
            if (i < attempts - 1) await sleep(1000 * (i + 1));
        }
        throw last;
    }

    async function resolveOu() {
        if (!scope) return { ...NATIONAL_OU, scope: 'national' };
        if (scope === 'region') return regionOuByCode(code);
        const level = LEVELS[scope];
        const codes = [...new Set([code.padStart(10, '0'), String(Number(code))])];
        const q = new URLSearchParams({
            level: String(level),
            filter: `code:in:[${codes.join(',')}]`,
            fields: 'id,name',
            paging: 'false',
        });
        const { organisationUnits } = await readJson(`${baseUrl}/organisationUnits.json?${q}`);
        const ou = organisationUnits[0];
        if (!ou) return null;
        return { id: ou.id, name: ou.name, scope };
    }

    try {
        const ou = await resolveOu();
        if (!ou) {
            return send(200, { source: 'dhis2', period: null, ou: null, values: {} });
        }

        const payload = await readJson(
            buildQuery({ baseUrl, ou: ou.id, ouMode: 'THIS_AND_DESCENDANTS', period }),
        );

        const values = {};
        for (const row of payload.rows || []) {
            const n = numberOrNull(row[3]);
            if (n == null) continue;
            const field = SUM_FIELDS[row[0]];
            if (field) values[field] = n;
        }

        const hasAny = Object.keys(values).length > 0;
        const periodLabel = hasAny ? (period === 'THIS_YEAR' ? String(currentYear) : period) : null;
        return send(200, { source: 'dhis2', period: periodLabel, ou, values });
    } catch (err) {
        console.warn('[DHIS2] stakeholder-partnerships unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
