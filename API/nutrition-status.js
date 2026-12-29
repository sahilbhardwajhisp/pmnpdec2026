/**
 * Nutrition Status: one annual OPT+ snapshot from the count and prevalence reports.
 * GET /api/dhis2/nutrition-status[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Returns { source, period, ou, values }; period is null for a successful empty selection.
 * Both DHIS2 requests and all authentication are server-side.
 */
import { Buffer } from 'node:buffer';
import { numberOrNull } from '../shared/reportedValues.js';
import { regionOuByCode } from './geo-mapping.js';

const API_BASE = 'https://pmnpis.org.ph/app/api';
const ALL_YEARS = 'THIS_YEAR;LAST_5_YEARS';
const USER_OU = 'USER_ORGUNIT';
const LEVELS = { region: 2, province: 3, municipality: 4 };

// Ordered as in the count URL: eight case totals, then two distinct coverage counts.
const COUNT_FIELDS = {
    GYUzBjNGbdJ: 'stunted', Xeh0z8r2ow8: 'wasted', prlKNHhZ1yb: 'underweight', SV1eFesKEYT: 'overweight',
    kD4M0W876FE: 'stuntedV2', Nru5jM59i7I: 'wastedV2', aQDhZCgclug: 'underweightV2', iMZSmZ0u8RP: 'overweightV2',
    'fphU0NAtkgR.QWSbexgK5gJ': 'optCount', 'fphU0NAtkgR.YgjEkEuZgdy': 'optCountV2',
};
// [case count, *reported* prevalence, version-specific coverage]. Never infer a percentage.
const INDICATORS = {
    J8JZw8I6x9K: ['stunted', 'pctStunting', 'optCount'],
    TuNwUX14NFy: ['wasted', 'pctWasting', 'optCount'],
    ZS4DNYsjHoR: ['underweight', 'pctUnderweight', 'optCount'],
    kO5bMUukcGC: ['overweight', 'pctOverweight', 'optCount'],
    zsDpL8uRYec: ['stuntedV2', 'pctStuntingV2', 'optCountV2'],
    Qukygje8jIQ: ['wastedV2', 'pctWastingV2', 'optCountV2'],
    PJRuLRVX1K0: ['underweightV2', 'pctUnderweightV2', 'optCountV2'],
    FiGx9kWLcNh: ['overweightV2', 'pctOverweightV2', 'optCountV2'],
};

function connection(config) {
    try {
        const base = new URL(config.DHIS2_NUTRITION_STATUS_BASE_URL || API_BASE);
        if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) return null;
        let { DHIS2_NUTRITION_STATUS_USERNAME: user, DHIS2_NUTRITION_STATUS_PASSWORD: pass } = config;
        // A different instance must opt in with its own credentials. Never mix credential pairs.
        if (!user && !pass && new URL(config.DHIS2_BASE_URL).origin === base.origin) {
            user = config.DHIS2_USERNAME;
            pass = config.DHIS2_PASSWORD;
        }
        if (!user || !pass) return null;
        return { base: base.href.replace(/\/+$/, ''), headers: {
            Accept: 'application/json', Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`,
        } };
    } catch { return null; }
}

function reportUrl(base, fields, period, ou) {
    const query = new URLSearchParams([
        ['dimension', `dx:${Object.keys(fields).join(';')}`], ['dimension', `pe:${period}`],
        ['showHierarchy', 'false'], ['hierarchyMeta', 'false'], ['includeMetadataDetails', 'true'],
        ['includeNumDen', 'true'], ['skipRounding', 'false'], ['completedOnly', 'false'],
        ['outputIdScheme', 'UID'], ['filter', `ou:${ou}`],
    ]);
    return `${base}/analytics.json?${query}`;
}

async function readJson(url, headers, label) {
    for (let attempt = 1; ; attempt++) {
        let response;
        try {
            response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
        } catch {
            if (attempt === 3) throw new Error(`${label}: connection failed`);
        }
        if (response?.ok) {
            try { return await response.json(); }
            catch { throw new Error(`${label}: expected JSON`); }
        }
        if (response) {
            const status = response.status;
            await response.body?.cancel();
            if (attempt === 3 || (status < 500 && status !== 409 && status !== 429)) {
                throw new Error(`${label}: HTTP ${status}`);
            }
        }
        await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
}

async function resolveSelectedOu(scope, code, { base, headers }) {
    if (scope === 'region') return regionOuByCode(code);
    const codes = [...new Set([code.padStart(10, '0'), String(Number(code))])];
    const q = new URLSearchParams({ level: LEVELS[scope], filter: `code:in:[${codes.join(',')}]`, fields: 'id,name', paging: 'false' });
    const lookup = await readJson(`${base}/organisationUnits.json?${q}`, headers, 'Location lookup');
    const units = lookup?.organisationUnits;
    if (!Array.isArray(units)) throw new Error('Invalid location lookup');
    if (!units.length) return null;
    if (units.length !== 1 || !units[0]?.id) throw new Error('Location lookup did not resolve to one unit');
    return { scope, id: units[0].id, name: units[0].name || units[0].id };
}

function parseReport(data, fields, label) {
    if (!Array.isArray(data?.headers) || !Array.isArray(data.rows)) throw new Error(`${label}: invalid analytics response`);
    const col = Object.fromEntries(data.headers.map((h, i) => [h?.name, i]));
    if (!['dx', 'pe', 'value'].every(k => Object.hasOwn(col, k))) throw new Error(`${label}: missing analytics columns`);
    const lastRequired = Math.max(col.dx, col.pe, col.value);
    if (data.rows.some(r => !Array.isArray(r) || r.length <= lastRequired)) throw new Error(`${label}: invalid analytics row`);
    return { col, rows: data.rows, meta: data.metaData, fields };
}

function reportLocation(reports, selected) {
    let ids = selected ? [selected.id] : [];
    const names = new Map(), rowUnits = new Set();
    for (const { meta, rows, col } of reports) {
        const units = [...new Set((meta?.dimensions?.ou ?? []).filter(id => id && id !== USER_OU))].sort();
        if (units.length) {
            if (ids.length && (ids.length !== units.length || ids.some((id, i) => id !== units[i]))) {
                throw new Error('Nutrition reports cover different organisation units');
            }
            ids = units;
            for (const id of units) if (meta.items?.[id]?.name) names.set(id, meta.items[id].name);
        }
        if (col.ou !== undefined) for (const row of rows) if (row[col.ou]) rowUnits.add(row[col.ou]);
    }
    if (!ids.length) ids = [...rowUnits];
    // The URLs request one aggregate, not a per-unit breakdown. Never combine separate prevalence rows across units.
    if (ids.length > 1 && rowUnits.size) throw new Error('Expected aggregated nutrition reports for the assigned units');
    if (selected) return { ...selected, name: names.get(selected.id) || selected.name };
    return { scope: 'user', ...(ids.length === 1 ? { id: ids[0] } : {}),
        name: ids.map(id => names.get(id) || id).join(', ') || 'Assigned organisation unit' };
}

function record(target, key, n) {
    if (n === null) return;
    if (Object.hasOwn(target, key) && target[key] !== n) throw new Error(`Conflicting observations for ${key}`);
    target[key] = n;
}

function nutritionSnapshot(reports, ou, year, currentYear) {
    const years = new Map();
    for (const { rows, col, fields } of reports) {
        for (const row of rows) {
            const uid = row[col.dx];
            if (!Object.hasOwn(fields, uid) || (col.ou !== undefined && ou.id && row[col.ou] !== ou.id)) continue;
            const pe = row[col.pe] === 'THIS_YEAR' ? String(currentYear) : String(row[col.pe]);
            if (!/^\d{4}$/.test(pe) || (year ? pe !== year : (+pe > currentYear || +pe < currentYear - 5))) continue;
            const value = numberOrNull(row[col.value]);
            const isRate = fields === INDICATORS;
            const num = isRate ? numberOrNull(row[col.numerator]) : null;
            const den = isRate ? numberOrNull(row[col.denominator]) : null;
            if (value === null && num === null && den === null) continue;
            if (!years.has(pe)) years.set(pe, {
                direct: {}, numerators: {}, denominators: { optCount: new Set(), optCountV2: new Set() },
            });
            const state = years.get(pe);
            if (isRate) {
                const [count, pct, coverage] = fields[uid];
                record(state.direct, pct, value); // Already a percentage; no scaling, clipping or reconstruction.
                record(state.numerators, count, num);
                if (den !== null) state.denominators[coverage].add(den);
            } else {
                record(state.direct, fields[uid], value);
            }
        }
    }
    for (const period of [...years.keys()].sort().reverse()) {
        const { direct, numerators, denominators } = years.get(period);
        const values = { ...numerators, ...direct }; // Dedicated counts win, even when zero.
        for (const [coverage, dens] of Object.entries(denominators)) {
            if (values[coverage] === undefined && dens.size === 1) values[coverage] = [...dens][0];
        }
        if (Object.keys(values).length) return { period, values };
    }
    return { period: null, values: {} };
}

export async function serveNutritionStatus(req, res, config) {
    const send = (status, body) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': status === 200 ? 'private, max-age=60' : 'no-store' });
        res.end(JSON.stringify(body));
    };
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return send(405, { error: 'GET required' });
    }
    const params = new URL(req.url, 'http://localhost').searchParams;
    const year = params.get('year'), scope = params.get('scope') || '', code = params.get('code') || '';
    const currentYear = new Date().getFullYear();
    const validYear = year === null || (/^\d{4}$/.test(year) && +year >= 2022 && +year <= currentYear);
    if (!validYear || (!scope && code) || (scope && (!Object.hasOwn(LEVELS, scope) || !/^\d{9,10}$/.test(code)))) {
        return send(400, { error: 'Invalid reporting year or PSGC filter' });
    }
    const conn = connection(config);
    if (!conn) return send(503, { error: 'DHIS2 is not configured for Nutrition Status' });
    try {
        const selected = scope ? await resolveSelectedOu(scope, code, conn) : null;
        if (scope && !selected) return send(200, { source: 'dhis2', period: null, ou: null, values: {} });
        const reports = await Promise.all([COUNT_FIELDS, INDICATORS].map(async fields => {
            const label = fields === COUNT_FIELDS ? 'Count report' : 'Prevalence report';
            const url = reportUrl(conn.base, fields, year ?? ALL_YEARS, selected?.id ?? USER_OU);
            return parseReport(await readJson(url, conn.headers, label), fields, label);
        }));
        const ou = reportLocation(reports, selected);
        return send(200, { source: 'dhis2', ou, ...nutritionSnapshot(reports, ou, year, currentYear) });
    } catch (err) {
        console.warn('[DHIS2] nutrition-status unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
