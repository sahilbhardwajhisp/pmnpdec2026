/** Leadership & Governance: one DHIS2 analytics report for one year and location.
 * GET /api/dhis2/leadership-governance[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Returns { source, period, ou, values }. No measurements is a successful empty selection.
 */
import { Buffer } from 'node:buffer';
import { GOVERNANCE_POLICIES } from '../shared/governancePolicies.js';
import { numberOrNull } from '../shared/reportedValues.js';
import { regionOuByCode } from './geo-mapping.js';

const DEFAULT_BASE = 'https://pmnpis.org.ph/app/api';
const USER_OU = 'USER_ORGUNIT';
const LEVELS = { region: 2, province: 3, municipality: 4 };

// Keep the supplied dx order and let DHIS2 use each item's own aggregation.
const REPORT_FIELDS = {
    EnQHRUkRRvF: 'pctBncFull', ES7tm93fGhP: 'sevenPointCompleted', ApNvWDvom9Z: 'bncFull',
    'fphU0NAtkgR.pRPqk0ZlofS': 'brgyCount',
    'dRrc8Zv5xJl.eC3mEBNUUJC': 'lgAipResolution', 'dRrc8Zv5xJl.BtESpXe2Hq0': 'lgTraining',
    'dRrc8Zv5xJl.E3bTiyj5b2K': 'lgMeetings', 'dRrc8Zv5xJl.DOEQ3xeIgQo': 'lgMinutes',
    'dRrc8Zv5xJl.EBp53lWKLxG': 'lgOptReport', 'YEyKRIThy0b.ClzSN64cwcs': 'lgNutriSitReport',
    'dRrc8Zv5xJl.v8gxI0z1bc2': 'lgFundsAllocated', 'dRrc8Zv5xJl.YD71JgDYjPf': 'lgFundsExpended',
    'dRrc8Zv5xJl.Awz3KedXv0K': null, // Monitoring documentation is LONG_TEXT, not a count of visits.
    'dRrc8Zv5xJl.CHpOyFIhmkr': 'lgQuarterlyReport', 'dRrc8Zv5xJl.wNWSKKjd4aO': 'lgPir',
    'dRrc8Zv5xJl.z1OlPUoxcSN': 'lgLdpIntegration', 'bnHaNO58LWc.W1GUyOJQ8S8': 'bncCount',
    jQhyxAFRXbE: 'bncSubstantial', TtJMDMi9ePj: 'bncPartial', ycVlZdq09E3: 'bncNonFunctional',
    ...Object.fromEntries(Object.keys(GOVERNANCE_POLICIES).map(uid => [uid, 'policyCounts'])),
    yik2LVejrFg: 'policiesNotAdopted', os6ESkaF7ia: 'policiesTarget',
    'dRrc8Zv5xJl.SUrFjtNtJ67': 'lgSituationSection',
    ttkxieKzIpk: 'interventionsSensitive', IEMgPma6WWH: 'interventionsSpecific',
    'dRrc8Zv5xJl.m3wSbdZFFl1': 'lgEnablingGovernance', 'dRrc8Zv5xJl.lpBy0iDDbNg': 'lgBudgetAllocation',
    'dRrc8Zv5xJl.dXHaAFojhfY': 'lgBudgetSource', 'dRrc8Zv5xJl.elgV5yQnvxR': 'lnApBaseline',
    'dRrc8Zv5xJl.IklumBipy5U': 'lnApTargets',
};

function connection(config) {
    try {
        const base = new URL(config.DHIS2_LEADERSHIP_GOVERNANCE_BASE_URL || DEFAULT_BASE);
        if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) return null;
        let { DHIS2_LEADERSHIP_GOVERNANCE_USERNAME: user, DHIS2_LEADERSHIP_GOVERNANCE_PASSWORD: pass } = config;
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

function reportUrl(base, period, ou) {
    const query = new URLSearchParams([
        ['dimension', `dx:${Object.keys(REPORT_FIELDS).join(';')}`], ['dimension', `pe:${period}`],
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
            if (attempt === 3 || (status < 500 && status !== 409 && status !== 429)) throw new Error(`${label}: HTTP ${status}`);
        }
        await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
}

async function resolveSelectedOu(scope, code, { base, headers }) {
    if (scope === 'region') return regionOuByCode(code);
    const codes = [...new Set([code.padStart(10, '0'), String(Number(code))])];
    const query = new URLSearchParams({ level: LEVELS[scope], filter: `code:in:[${codes.join(',')}]`, fields: 'id,name', paging: 'false' });
    const data = await readJson(`${base}/organisationUnits.json?${query}`, headers, 'Location lookup');
    const units = data?.organisationUnits;
    if (!Array.isArray(units)) throw new Error('Invalid location lookup response');
    if (!units.length) return null;
    if (units.length !== 1 || typeof units[0]?.id !== 'string' || !units[0].id) throw new Error('Location lookup did not resolve to one unit');
    const { id, name } = units[0];
    return { id, name: name || id, scope };
}

function reportLocation({ metaData, rows }, ouColumn, selected) {
    const units = metaData?.dimensions?.ou ?? [];
    if (!Array.isArray(units)) throw new Error('Invalid report location metadata');
    let ids = [...new Set(units.filter(id => id && id !== USER_OU))];
    if (selected && ids.length && (ids.length !== 1 || ids[0] !== selected.id)) throw new Error('Report is for a different location');
    const name = id => metaData?.items?.[id]?.name;
    if (selected) return { ...selected, name: name(selected.id) || selected.name };
    // A USER_ORGUNIT filter may represent several units. Accept their aggregate,
    // never merge separate per-unit rows or relabel one as the entire assignment.
    if (ouColumn !== undefined) {
        if (!ids.length) ids = [...new Set(rows.map(row => row[ouColumn]).filter(Boolean))];
        if (ids.length > 1 && rows.length) throw new Error('Expected one aggregate for the assigned locations');
    }
    return { scope: 'user', ...(ids.length === 1 ? { id: ids[0] } : {}),
        name: ids.map(id => name(id) || id).join(', ') || 'Assigned organisation unit' };
}

function snapshot(data, selected, year, currentYear) {
    if (!Array.isArray(data?.headers) || !Array.isArray(data.rows)) throw new Error('Invalid analytics response');
    const col = Object.fromEntries(data.headers.map((header, i) => [header?.name, i]));
    if (!['dx', 'pe', 'value'].every(k => Object.hasOwn(col, k))) throw new Error('Missing dx, pe or value column');
    const last = Math.max(col.dx, col.pe, col.value, col.ou ?? -1);
    if (data.rows.some(row => !Array.isArray(row) || row.length <= last)) throw new Error('Invalid analytics row');
    const ou = reportLocation(data, col.ou, selected);
    const values = {};
    for (const row of data.rows) {
        if (col.ou !== undefined && ou.id && row[col.ou] !== ou.id) continue;
        const pe = row[col.pe] === 'THIS_YEAR' ? currentYear : String(row[col.pe]);
        if (pe !== year) continue;
        const uid = row[col.dx];
        if (!Object.hasOwn(REPORT_FIELDS, uid) || !REPORT_FIELDS[uid]) continue;
        const n = numberOrNull(row[col.value]); // Never read a numerator, factor, row count, or metadata entry as a measurement.
        if (n === null) continue;
        const field = REPORT_FIELDS[uid];
        const target = field === 'policyCounts' ? (values.policyCounts ??= {}) : values;
        const key = field === 'policyCounts' ? uid : field;
        if (Object.hasOwn(target, key) && target[key] !== n) throw new Error('Conflicting observations in governance report');
        target[key] = n;
    }
    if (Number.isFinite(values.interventionsSensitive) && Number.isFinite(values.interventionsSpecific)) {
        values.interventionCount = values.interventionsSensitive + values.interventionsSpecific;
    }
    return { source: 'dhis2', ou, period: Object.keys(values).length ? year : null, values };
}

export async function serveLeadershipGovernance(req, res, config) {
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
    const currentYear = String(new Date().getFullYear());
    const validYear = year === null || (/^\d{4}$/.test(year) && +year >= 2022 && +year <= +currentYear);
    if (!validYear || (!scope && code) || (scope && (!Object.hasOwn(LEVELS, scope) || !/^\d{9,10}$/.test(code)))) {
        return send(400, { error: 'Invalid reporting year or PSGC filter' });
    }
    const conn = connection(config);
    if (!conn) return send(503, { error: 'DHIS2 is not configured for Leadership and Governance' });
    try {
        const selected = scope ? await resolveSelectedOu(scope, code, conn) : null;
        if (scope && !selected) return send(200, { source: 'dhis2', period: null, ou: null, values: {} });
        const url = reportUrl(conn.base, year ?? 'THIS_YEAR', selected?.id ?? USER_OU);
        const data = await readJson(url, conn.headers, 'Governance report');
        return send(200, snapshot(data, selected, year ?? currentYear, currentYear));
    } catch (err) {
        console.warn('[DHIS2] leadership-governance unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
