/** Data & Information Systems: one completed-records DHIS2 report, one annual snapshot.
 * GET /api/dhis2/data-information-system[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Returns { source, period, ou, values }. An unreported selection has period: null and values: {}.
 */
import { Buffer } from 'node:buffer';
import { numberOrNull } from '../shared/reportedValues.js';
import { regionOuByCode } from './geo-mapping.js';

const DEFAULT_BASE = 'https://pmnpis.org.ph/app/api';
const ALL_YEARS = 'THIS_YEAR;LAST_5_YEARS';
const USER_OU = 'USER_ORGUNIT';
const LEVELS = { region: 2, province: 3, municipality: 4 };

// Keep all 28 items in report order, even when DHIS2 returns only the 11 facility rows.
// The six null entries have no labels in the supplied export. Only bind a system
// count if its returned metadata identifies it; proximity to another UID isn't a definition.
const REPORT_FIELDS = {
    zCJGykEzpWT: 'pcWithNet', nmYKMV34NPO: 'pcWithoutNet', imHlvekI25s: 'emergencyLights',
    T1eh7Sm74dI: 'generators', eHpPsUCtsPH: 'printers',
    'fphU0NAtkgR.vNqdc3mPTWL': 'pcWithNetBhs', 'fphU0NAtkgR.TtuFPeJLAF3': 'pcWithNetMnao',
    'fphU0NAtkgR.Iw7yjRxlAlo': 'pcWithoutNetBhs', 'fphU0NAtkgR.WHfI6QELVN0': 'pcWithoutNetMnao',
    'fphU0NAtkgR.UU5MkPx5ASX': 'licensedOfficeSoftware', // SUM of the boolean item, not a license total or percentage.
    'fphU0NAtkgR.vqUj3cQ6oXU': 'printersBhs', 'fphU0NAtkgR.bqAy0Tvqz0T': 'printersMnao',
    'fphU0NAtkgR.RFyRu40mFbd': 'generatorsBhs', 'fphU0NAtkgR.AjRonSYCcTV': 'generatorsMnao',
    'fphU0NAtkgR.lM9CtReA1zx': 'emergencyLightsBhs', 'fphU0NAtkgR.RDfwdHWBViO': 'emergencyLightsMnao',
    PiJWP0STueo: null, OpRat7mDHEx: 'fhsisRespondingLguCount',
    gwP4kid7VBs: null, FpY9fSZDGtL: 'optRespondingLguCount',
    D6m478KHsiW: null, sSysFoDFmiz: 'pmnpRespondingLguCount',
    JUk3ZKzg3KM: null, pSCxR130SJV: 'mellpiRespondingLguCount',
    OcNrUlbBhlE: null, RWa1vJjoWEJ: 'iclinicsysRespondingLguCount',
    wS193cyiPtJ: null, aINpzscL4G6: 'othersysRespondingLguCount',
};

const SYSTEM_PRESENT = { fhsis: 'fhsisYes', opt: 'optYes', 'opt+': 'optYes', pmnp: 'pmnpYes',
    mellpi: 'mellpiYes', iclinicsys: 'iclinicsysYes', 'other systems': 'othersysYes' };

function systemPresenceField(item) {
    const name = item?.name;
    if (typeof name !== 'string' || item.valueType === 'PERCENTAGE' || /%|\b(percent(?:age)?|rate|ratio|proportion)\b/i.test(name)) return null;
    const count = name.trim().match(/(?:^| - )(?:number|count|no\.?) of (?:LGUs?|municipalities) with (FHSIS|OPT\+?|PMNP|MELLPI|iClinicSys|other systems)(?: present)?$/i);
    return count ? SYSTEM_PRESENT[count[1].toLowerCase()] : null;
}

function connection(config) {
    try {
        const base = new URL(config.DHIS2_DATA_INFORMATION_SYSTEM_BASE_URL || DEFAULT_BASE);
        if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) return null;
        let { DHIS2_DATA_INFORMATION_SYSTEM_USERNAME: user, DHIS2_DATA_INFORMATION_SYSTEM_PASSWORD: pass } = config;
        // Never send another instance's shared credentials to the new report host.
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
        ['includeNumDen', 'true'], ['skipRounding', 'false'], ['completedOnly', 'true'],
        ['outputIdScheme', 'UID'], ['filter', `ou:${ou}`],
    ]);
    return `${base}/analytics.json?${query}`;
}

async function readJson(url, headers) {
    for (let attempt = 1; ; attempt++) {
        let response;
        try {
            response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
        } catch {
            if (attempt === 5) throw new Error('DHIS2 connection failed');
        }
        if (response?.ok) {
            try { return await response.json(); }
            catch { throw new Error('DHIS2 returned invalid JSON'); }
        }
        if (response) {
            const status = response.status;
            await response.body?.cancel();
            if (attempt === 5 || (status < 500 && status !== 409 && status !== 429)) throw new Error(`DHIS2 HTTP ${status}`);
        }
        await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
}

async function resolveSelectedOu(scope, code, { base, headers }) {
    if (scope === 'region') return regionOuByCode(code);
    const codes = [...new Set([code.padStart(10, '0'), String(Number(code))])];
    const query = new URLSearchParams({ level: LEVELS[scope], filter: `code:in:[${codes.join(',')}]`, fields: 'id,name', paging: 'false' });
    const { organisationUnits: units } = await readJson(`${base}/organisationUnits.json?${query}`, headers);
    if (!Array.isArray(units)) throw new Error('Invalid location lookup');
    if (!units.length) return null;
    if (units.length !== 1 || !units[0]?.id) throw new Error('Ambiguous location lookup');
    return { id: units[0].id, name: units[0].name || units[0].id, scope };
}

function reportLocation({ metaData, rows }, ouColumn, selected) {
    let ids = [...new Set((metaData?.dimensions?.ou ?? []).filter(id => id && id !== USER_OU))];
    const name = id => metaData?.items?.[id]?.name;
    if (selected) {
        if (ids.length && (ids.length !== 1 || ids[0] !== selected.id)) throw new Error('Report location does not match selection');
        return { ...selected, name: name(selected.id) || selected.name };
    }
    if (ouColumn !== undefined && rows.length) {
        const rowIds = [...new Set(rows.map(row => row[ouColumn]))];
        if (rowIds.length !== 1 || !rowIds[0] || (ids.length && (ids.length !== 1 || ids[0] !== rowIds[0]))) {
            throw new Error('Expected an aggregate for the assigned organisation units');
        }
        ids = rowIds;
    }
    return { scope: 'user', ...(ids.length === 1 ? { id: ids[0] } : {}),
        name: ids.map(id => name(id) || id).join(', ') || 'Assigned organisation unit' };
}

function snapshot(report, selected, year, currentYear) {
    if (!Array.isArray(report?.headers) || !Array.isArray(report.rows)) throw new Error('Invalid analytics response');
    const col = Object.fromEntries(report.headers.map((h, i) => [h?.name, i]));
    if (!['dx', 'pe', 'value'].every(k => Object.hasOwn(col, k))) throw new Error('Missing analytics columns');
    const last = Math.max(col.dx, col.pe, col.value, col.ou ?? -1);
    if (report.rows.some(r => !Array.isArray(r) || r.length <= last)) throw new Error('Invalid analytics row');
    const ou = reportLocation(report, col.ou, selected);
    const years = new Map();
    for (const row of report.rows) {
        const uid = row[col.dx];
        if (!Object.hasOwn(REPORT_FIELDS, uid) || (col.ou !== undefined && ou.id && row[col.ou] !== ou.id)) continue;
        const pe = row[col.pe] === 'THIS_YEAR' ? String(currentYear) : String(row[col.pe]);
        if (!/^\d{4}$/.test(pe) || (year ? pe !== year : +pe < currentYear - 5 || +pe > currentYear)) continue;
        const value = numberOrNull(row[col.value]); // Neither a blank cell nor a numerator is a reported value.
        const field = REPORT_FIELDS[uid] ?? systemPresenceField(report.metaData?.items?.[uid]);
        if (!field || value === null) continue;
        if (!years.has(pe)) years.set(pe, {});
        const values = years.get(pe);
        if (Object.hasOwn(values, field) && values[field] !== value) throw new Error('Conflicting observations for the same year');
        values[field] = value;
    }
    const period = [...years.keys()].sort().at(-1) ?? null;
    const values = years.get(period) ?? {};
    if (values.pcWithNet != null && values.pcWithoutNet != null) values.totalPCs = values.pcWithNet + values.pcWithoutNet;
    return { source: 'dhis2', ou, period, values };
}

export async function serveDataInformationSystem(req, res, config) {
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
    if (!conn) return send(503, { error: 'DHIS2 is not configured for Data and Information Systems' });
    try {
        const selected = scope ? await resolveSelectedOu(scope, code, conn) : null;
        if (scope && !selected) return send(200, { source: 'dhis2', period: null, ou: null, values: {} });
        const report = await readJson(reportUrl(conn.base, year ?? ALL_YEARS, selected?.id ?? USER_OU), conn.headers);
        return send(200, snapshot(report, selected, year, currentYear));
    } catch (err) {
        console.warn('[DHIS2] data-information-system unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
