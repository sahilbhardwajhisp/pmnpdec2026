/**
 * Dashboard 1: two DHIS2 analytics reports, one annual snapshot.
 * Served by both Vite and proxy.js. Only the server contacts DHIS2.
 * GET /api/dhis2/demographic-socio-economic[?year=YYYY&scope=...&code=...]
 * Returns { source, period, ou, values }. A successful empty selection has period: null.
 */
import { Buffer } from 'node:buffer';
import { numberOrNull, sumReported } from '../shared/reportedValues.js';
import { regionOuByCode } from './geo-mapping.js';

const DEFAULT_BASE = 'https://pmnpis.org.ph/app/api';
const ALL_YEARS = 'THIS_YEAR;LAST_5_YEARS';
const USER_OU = 'USER_ORGUNIT';
const LEVELS = { region: 2, province: 3, municipality: 4 };
const GIDA_COUNT = 'fphU0NAtkgR.Kxta54gyCZJ';

// Ordered as in the two supplied reports. null means request the UID, but don't
// assign it to a dashboard figure without a verified field mapping.
const REPORT_FIELDS = [
    {
        'fphU0NAtkgR.d6zc8wIlQsC': 'totalPop',
        'fphU0NAtkgR.xbtRzC2dbDU': 'totalHH',
        'fphU0NAtkgR.pRPqk0ZlofS': 'totalBrgys',
        'fphU0NAtkgR.FWwEflR7vNo': 'avgPoverty',
        'fphU0NAtkgR.FRfBfXX6SKY': 'pop059',
        'fphU0NAtkgR.jcEG7nAT8EB': 'popPLW',
        'fphU0NAtkgR.GibFmwkDHrj': 'popIP',
        'fphU0NAtkgR.MDbONMILfTn': 'popWRA',
        'fphU0NAtkgR.t2pzjoYUYMb': 'rhuCount',
        'fphU0NAtkgR.UhGgLzoEsBu': 'bhsCount',
        XpzTHfVYnMT: null,
        'fphU0NAtkgR.OA7eKB35yKb': 'phlCount',
        'fphU0NAtkgR.ROhaooOvVy6': 'nonphlCount',
        YGlAbE1mmfj: null,
        'fphU0NAtkgR.AShovrLSE0w': 'edcCount',
        'fphU0NAtkgR.vVcCswCRAdz': 'dccCount',
        r2g4h7E26df: null,
        [GIDA_COUNT]: 'brgyGida',
        'fphU0NAtkgR.kftwEZWsYRz': 'brgyMount',
        'fphU0NAtkgR.d6TeIZ3EvRI': 'brgyIsland',
        nK7lcKRVcfa: null,
        'fphU0NAtkgR.ckpMCPxVYah': 'brgyHrisk',
        'fphU0NAtkgR.OsBpUoeT7TM': 'pop06m',
        'fphU0NAtkgR.TRG0BjIejbN': 'pop611m',
        'fphU0NAtkgR.Il5B3f6IlDs': 'pop1223m',
        'fphU0NAtkgR.eYLAx0Vr7Sy': 'pop24m',
        'fphU0NAtkgR.qGIewCctkMb': 'pop4yr',
        rDAb21MuR8x: 'income1',
        G32SR0vmg9k: 'income2',
        QfGCWWZVNVQ: 'income3',
        eVukIdYX1YN: 'income4',
        rHzzCEmQqDc: 'income5',
        WnUwHmApiLc: 'agriculture',
        ef9exxvt3PG: 'fishing',
        vozXoXLaA1T: 'mining',
        Q0yZ3qxoQ2X: 'tourism',
        LHOgz4ptZ53: null,
        zt2rMXy47yU: 'otherIncome',
    },
    {
        Ls4w9cSg7DD: 'avgHh',
        [GIDA_COUNT]: 'brgyGida', // A count in BOTH reports; the percentage is a different UID.
        l6bHo7eVbfX: 'children_0_59',
        njm8f3oUG0i: 'pregnant_lactating',
        MkVB5CZHcEE: 'indigenous',
        NcHGeIaVZMy: 'women_10_49',
        BqoQ67TbuP5: 'rhuPct',
        WYOI8mD5KPI: 'bhsPct',
        hJWIKbfilpF: 'primaryPct',
        b4HeuJNwG9d: 'nonphlPct',
        nmaqY9rzVTG: 'phlPct',
        JkKe0d8ABzk: 'birthingPct',
        fUdCtvTm2E5: 'edcPct',
        bxXhSSaeink: 'dccPct',
        BVNYLNOySni: 'childhoodPct',
        JH8vhs7uzWH: 'pop611mPct',
        CJlI1bgafcT: 'pop06mPct',
        eT8xybXOT6z: 'pop1223mPct',
        Gu17yyM4Lg7: 'pop24mPct',
        La2y1iDHsEe: 'pop4yrPct',
        tJN2XjUpqGV: 'brgyIslandPct',
        zxhzZn6hnPB: 'brgyMountPct',
        m38bqTzV86S: 'brgyGidaPct',
        drOCcXqNDvq: 'brgyHriskPct',
        tWzw5ESFNG7: 'regularPct',
        FPMHOhpoAwt: null,
        lDrtyRvjKB6: null,
        mlDPRAZmedX: null,
        urutSgoiGQ2: null,
        PbyX2OC7ye2: null,
        ZwskmsXLbaV: null,
        S9SJImmcqFW: null,
        DGDQjf9uR0s: null,
        kO1bGjlH1qr: null,
        bLNfLbBPNbZ: null,
        Q3GuaikwAgU: null,
    },
];

function connection(config) {
    // Never silently send a different instance's shared credentials to the new host.
    try {
        const base = new URL(config.DHIS2_DEMOGRAPHICS_BASE_URL || DEFAULT_BASE);
        if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) return null;
        let { DHIS2_DEMOGRAPHICS_USERNAME: username, DHIS2_DEMOGRAPHICS_PASSWORD: password } = config;
        if (!username && !password && new URL(config.DHIS2_BASE_URL).origin === base.origin) {
            username = config.DHIS2_USERNAME;
            password = config.DHIS2_PASSWORD;
        }
        if (!username || !password) return null;
        return {
            baseUrl: base.href.replace(/\/+$/, ''),
            headers: { Accept: 'application/json', Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` },
        };
    } catch {
        return null; // Missing or invalid server configuration, not an empty dataset.
    }
}

function reportUrl(baseUrl, fields, period, ou) {
    const q = new URLSearchParams([
        ['dimension', `dx:${Object.keys(fields).join(';')}`], ['dimension', `pe:${period}`],
        ['showHierarchy', 'false'], ['hierarchyMeta', 'false'], ['includeMetadataDetails', 'true'],
        ['includeNumDen', 'true'], ['skipRounding', 'false'], ['completedOnly', 'false'],
        ['outputIdScheme', 'UID'], ['filter', `ou:${ou}`],
    ]);
    return `${baseUrl}/analytics.json?${q}`;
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
            catch { throw new Error(`${label}: invalid JSON`); }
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

async function resolveSelectedOu(scope, code, { baseUrl, headers }) {
    if (scope === 'region') return regionOuByCode(code);
    const codes = [...new Set([code.padStart(10, '0'), String(Number(code))])];
    const q = new URLSearchParams({
        level: String(LEVELS[scope]), filter: `code:in:[${codes.join(',')}]`, fields: 'id,name', paging: 'false',
    });
    const data = await readJson(`${baseUrl}/organisationUnits.json?${q}`, headers, 'location lookup');
    if (!Array.isArray(data?.organisationUnits)) throw new Error('Invalid location lookup response');
    if (data.organisationUnits.length === 0) return null;
    const [ou] = data.organisationUnits;
    if (typeof ou?.id !== 'string' || !ou.id) throw new Error('Location lookup returned no organisation unit ID');
    return { id: ou.id, name: ou.name || ou.id, scope };
}

function reportScope(reports, selected) {
    let ids = selected ? [selected.id] : [];
    const names = new Map();
    for (const report of reports) {
        const meta = report?.metaData;
        const units = [...new Set((meta?.dimensions?.ou || []).filter(id => id && id !== USER_OU))].sort();
        if (!units.length) continue;
        if (ids.length && (units.length !== ids.length || units.some((id, i) => id !== ids[i]))) {
            throw new Error('Reports do not cover the same requested organisation units');
        }
        ids = units;
        for (const id of units) {
            const name = meta.items?.[id]?.name;
            if (name) names.set(id, name);
        }
    }
    if (selected) return { ...selected, name: names.get(selected.id) || selected.name };
    return {
        scope: 'user', ...(ids.length === 1 ? { id: ids[0] } : {}),
        name: ids.map(id => names.get(id) || id).join(', ') || 'Assigned organisation unit',
    };
}

function snapshot(reports, ou, year) {
    const byYear = new Map();
    for (const [i, report] of reports.entries()) {
        const { headers, rows } = report || {};
        if (!Array.isArray(headers) || !Array.isArray(rows)) throw new Error(`Report ${i + 1}: invalid analytics response`);
        const col = Object.fromEntries(headers.map((header, index) => [header?.name, index]));
        if (!['dx', 'pe', 'value'].every(key => Object.hasOwn(col, key))) {
            throw new Error(`Report ${i + 1}: missing dx, pe or value column`);
        }
        const fields = REPORT_FIELDS[i];
        for (const row of rows) {
            if (!Array.isArray(row)) throw new Error(`Report ${i + 1}: invalid analytics row`);
            if (col.ou !== undefined && ou.id && row[col.ou] !== ou.id) continue;
            const uid = row[col.dx];
            if (!Object.hasOwn(fields, uid) || !fields[uid]) continue;
            const period = String(row[col.pe]);
            if (!/^\d{4}$/.test(period) || (year && period !== year)) continue;
            const n = numberOrNull(row[col.value]);
            if (n === null) continue;
            if (!byYear.has(period)) byYear.set(period, {});
            const values = byYear.get(period);
            const field = fields[uid];
            // The same UID/year can appear in both reports. Never sum duplicate observations.
            if (Object.hasOwn(values, field) && values[field] !== n) {
                throw new Error(`Conflicting values for ${uid} in ${period}`);
            }
            values[field] = n;
        }
    }
    // Only years with a known, numeric dashboard observation qualify, including zero.
    // No per-field fallback: every figure and derived total belongs to this same year.
    const period = [...byYear.keys()].sort().at(-1);
    if (!period) return { period: null, values: {} };
    const values = byYear.get(period);
    values.primaryTotal = sumReported(values.rhuCount, values.bhsCount);
    values.birthingTotal = sumReported(values.phlCount, values.nonphlCount);
    values.childhoodTotal = sumReported(values.edcCount, values.dccCount);
    values.regularIndicator = [values.totalBrgys, values.brgyIsland, values.brgyMount, values.brgyGida].every(Number.isFinite)
        ? Math.max(0, values.totalBrgys - (values.brgyIsland + values.brgyMount + values.brgyGida)) : null;
    return { period, values };
}

export async function serveDemographicSocioEconomic(req, res, config) {
    const send = (status, body) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': status === 200 ? 'private, max-age=60' : 'no-store' });
        res.end(JSON.stringify(body));
    };
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return send(405, { error: 'GET required' });
    }
    const params = new URL(req.url, 'http://localhost').searchParams;
    const year = params.get('year');
    const scope = params.get('scope') || '';
    const code = params.get('code') || '';
    const validYear = year === null || (/^\d{4}$/.test(year) && +year >= 2022 && +year <= new Date().getFullYear());
    if (!validYear || (!scope && code) || (scope && (!Object.hasOwn(LEVELS, scope) || !/^\d{9,10}$/.test(code)))) {
        return send(400, { error: 'Invalid reporting year or PSGC filter' });
    }
    const conn = connection(config);
    if (!conn) return send(503, { error: 'DHIS2 is not configured for the demographics endpoint' });
    try {
        const selected = scope ? await resolveSelectedOu(scope, code, conn) : null;
        if (scope && !selected) return send(200, { source: 'dhis2', period: null, ou: null, values: {} });
        const reports = await Promise.all(REPORT_FIELDS.map((fields, i) => readJson(
            reportUrl(conn.baseUrl, fields, year ?? ALL_YEARS, selected?.id ?? USER_OU), conn.headers, `Report ${i + 1}`,
        )));
        const ou = reportScope(reports, selected);
        return send(200, { source: 'dhis2', ou, ...snapshot(reports, ou, year) });
    } catch (err) {
        // Identify the failing report without logging credentials, response bodies or records.
        console.warn('[DHIS2] demographic-socio-economic unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
