/** Server-side DHIS2 adapter for annual service counts and their separate legacy percentage reports. */
import { Buffer } from 'node:buffer';
import { regionOuByCode } from '../API/geo-mapping.js';
import { numberOrNull } from '../shared/reportedValues.js';

const DEFAULT_BASE = 'https://pmnpis.org.ph/app/api';
const ALL_YEARS = 'THIS_YEAR;LAST_5_YEARS';
const USER_OU = 'USER_ORGUNIT';
const LEVELS = { region: 2, province: 3, municipality: 4 };

function apiBase(raw) {
    try {
        const u = new URL(raw);
        if (u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash) return u.href.replace(/\/+$/, '');
    } catch { /* Missing or invalid server configuration. */ }
    return null;
}
const headersFor = (user, pass) => ({ Accept: 'application/json', Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` });

function connection(config, prefix) {
    const base = apiBase(config[`${prefix}_BASE_URL`] || DEFAULT_BASE);
    const shared = apiBase(config.DHIS2_BASE_URL);
    if (!base) return null;
    let user = config[`${prefix}_USERNAME`], pass = config[`${prefix}_PASSWORD`];
    if (!user && !pass && shared && new URL(shared).origin === new URL(base).origin) {
        user = config.DHIS2_USERNAME;
        pass = config.DHIS2_PASSWORD;
    }
    if (!user || !pass) return null;
    // Keep the percentage report on its configured instance, with its own login.
    const rateHeaders = shared === base && config.DHIS2_USERNAME && config.DHIS2_PASSWORD
        ? headersFor(config.DHIS2_USERNAME, config.DHIS2_PASSWORD) : null;
    return { base, headers: headersFor(user, pass), rateHeaders };
}

function reportUrl(base, fields, period, unit, { average = false } = {}) {
    const q = new URLSearchParams([['dimension', `dx:${Object.keys(fields).join(';')}`], ['dimension', `pe:${period}`]]);
    if (average) { q.append('dimension', `ou:${unit}`); q.set('ouMode', 'THIS_AND_DESCENDANTS'); }
    q.set('showHierarchy', 'false'); q.set('hierarchyMeta', 'false'); q.set('includeMetadataDetails', 'true');
    q.set('includeNumDen', 'true'); q.set('skipRounding', 'false');
    if (average) q.set('aggregationType', 'AVERAGE');
    q.set('completedOnly', 'false'); q.set('outputIdScheme', 'UID');
    if (!average) q.set('filter', `ou:${unit}`);
    return `${base}/analytics.json?${q}`;
}

async function readJson(url, headers) {
    for (let attempt = 1; ; attempt++) {
        let response;
        try { response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) }); }
        catch { if (attempt === 3) throw new Error('DHIS2 connection failed'); }
        if (response?.ok) {
            try { return await response.json(); } catch { throw new Error('DHIS2 returned invalid JSON'); }
        }
        if (response) {
            const status = response.status;
            await response.body?.cancel();
            if (attempt === 3 || (status < 500 && status !== 409 && status !== 429)) throw new Error(`DHIS2 HTTP ${status}`);
        }
        await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
}

async function resolveSelectedOu(scope, code, { base, headers }) {
    if (scope === 'region') return regionOuByCode(code);
    const codes = [...new Set([code.padStart(10, '0'), String(Number(code))])];
    const q = new URLSearchParams({ level: LEVELS[scope], filter: `code:in:[${codes.join(',')}]`, fields: 'id,name', paging: 'false' });
    const { organisationUnits: units } = await readJson(`${base}/organisationUnits.json?${q}`, headers);
    if (!Array.isArray(units)) throw new Error('Invalid location lookup');
    if (!units.length) return null;
    if (units.length !== 1 || !units[0]?.id) throw new Error('Ambiguous location lookup');
    return { id: units[0].id, name: units[0].name || units[0].id, scope };
}

function readReport(data) {
    if (!Array.isArray(data?.headers) || !Array.isArray(data.rows)) throw new Error('Invalid analytics response');
    const col = Object.fromEntries(data.headers.map((h, i) => [h?.name, i]));
    if (!['dx', 'pe', 'value'].every(k => Object.hasOwn(col, k))) throw new Error('Missing analytics columns');
    const last = Math.max(col.dx, col.pe, col.value, col.ou ?? -1);
    if (data.rows.some(r => !Array.isArray(r) || r.length <= last)) throw new Error('Invalid analytics row');
    const ids = [...new Set((data.metaData?.dimensions?.ou ?? []).filter(id => id && id !== USER_OU))];
    return { col, rows: data.rows, ids, items: data.metaData?.items };
}

function countLocation({ col, rows, ids, items }, selected) {
    if (selected) {
        if (ids.length && (ids.length !== 1 || ids[0] !== selected.id)) throw new Error('Count report location does not match selection');
        return { ...selected, name: items?.[selected.id]?.name || selected.name };
    }
    if (col.ou !== undefined && rows.length) {
        const rowIds = [...new Set(rows.map(r => r[col.ou]))];
        if (rowIds.length !== 1 || !rowIds[0] || (ids.length && (ids.length !== 1 || ids[0] !== rowIds[0]))) {
            throw new Error('Expected an aggregate for the assigned organisation units');
        }
        ids = rowIds;
    }
    return { scope: 'user', ...(ids.length === 1 ? { id: ids[0] } : {}),
        name: ids.map(id => items?.[id]?.name || id).join(', ') || 'Assigned organisation unit' };
}

function snapshot({ col, rows }, fields, ou, year, currentYear) {
    const years = new Map();
    for (const row of rows) {
        const uid = row[col.dx];
        if (!Object.hasOwn(fields, uid) || (col.ou !== undefined && row[col.ou] !== ou.id)) continue;
        const period = row[col.pe] === 'THIS_YEAR' ? String(currentYear) : String(row[col.pe]);
        if (!/^\d{4}$/.test(period) || (year ? period !== year : +period < currentYear - 5 || +period > currentYear)) continue;
        const n = numberOrNull(row[col.value]); // Never treat a numerator, a blank, or metadata as a measurement.
        if (n === null) continue;
        if (!years.has(period)) years.set(period, {});
        const values = years.get(period), field = fields[uid];
        if (Object.hasOwn(values, field) && values[field] !== n) throw new Error('Conflicting observations for the same year');
        values[field] = n;
    }
    const period = [...years.keys()].sort().at(-1) ?? null;
    return { period, values: years.get(period) ?? {} };
}

export async function serveAnnualCountReport(req, res, config, { label, envPrefix, countFields, rateFields }) {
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
    const conn = connection(config, envPrefix);
    if (!conn) return send(503, { error: `DHIS2 is not configured for ${label}` });
    try {
        const selected = scope ? await resolveSelectedOu(scope, code, conn) : null;
        if (scope && !selected) return send(200, { source: 'dhis2', period: null, ou: null, values: {} });
        const countUrl = reportUrl(conn.base, countFields, year ?? ALL_YEARS, selected?.id ?? USER_OU);
        const counts = readReport(await readJson(countUrl, conn.headers));
        const ou = countLocation(counts, selected);
        const result = snapshot(counts, countFields, ou, year, currentYear);

        // The legacy percentage query needs a concrete unit. Only join observations for that
        // unit and the snapshot year; a failed percentage lookup must not discard valid counts.
        if (conn.rateHeaders && ou.id) {
            const rateYear = result.period ?? year ?? String(currentYear);
            const pe = !year && rateYear === String(currentYear) ? 'THIS_YEAR' : rateYear;
            try {
                const url = reportUrl(conn.base, rateFields, pe, ou.id, { average: true });
                const rates = readReport(await readJson(url, conn.rateHeaders));
                if ((rates.ids.length && !rates.ids.includes(ou.id)) || (rates.col.ou === undefined && rates.ids.length !== 1)) {
                    throw new Error('Percentage report has no matching location');
                }
                const matched = snapshot(rates, rateFields, ou, rateYear, currentYear);
                Object.assign(result.values, matched.values);
                result.period ??= matched.period;
            } catch (err) {
                console.warn(`[DHIS2] ${label} percentages unavailable:`, err.message);
            }
        }
        return send(200, { source: 'dhis2', ou, ...result });
    } catch (err) {
        console.warn(`[DHIS2] ${label} unavailable:`, err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
