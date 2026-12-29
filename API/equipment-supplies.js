/**
 * Equipment & Supplies dashboard — DHIS2 API call script.
 *
 * One file per dashboard (see API/service-delivery.js for the shared
 * conventions: server-side module, credentials from .env, retry against
 * the flaky gateway, ouMode=THIS_AND_DESCENDANTS scoping).
 *
 * This module owns ALL the DHIS2 fetching for the "Equipment & Supplies"
 * dashboard AND the six per-tool functionality sub-dashboards
 * (hanging_scale, digital_scale, length_board, height_board, child_muac,
 * adult_muac). It fires two analytics.json calls in parallel:
 *   1. aggregationType=SUM     -> equipment/supplies/job-aid PDE totals,
 *      yes/no tracking PINDs, calibration-frequency PINDs, stock-out
 *      mitigation PINDs, and per-tool functional/defective PINDs
 *   2. aggregationType=AVERAGE -> precomputed percentage indicators:
 *      4 compliance percents, 9 commodity stock percents, 18 per-tool
 *      functional/defective/coverage percents
 *
 * NOTE on PIND semantics: on this instance the "functional"/"defective"
 * PINDs count REPORTING LGUs, not equipment units — so the per-tool
 * "defective" figure is never computed as total − functional (that would
 * read ~5,000). defective = the defective/defect-count PIND, else the sum
 * of that tool's defect-reason PINDs. Availability % prefers the
 * precomputed indicator, else falls back to null (widget shows "—").
 *
 * Source URLs the dashboards are based on (kept for provenance; they use
 * aggregationType=COUNT which would return entry counts, so SUM/AVERAGE
 * are used per item instead):
 *   Summary : dx:N3xN0uAL9rB;…;fphU0NAtkgR.vfD1Ck4xydP;…;HWVf59G9xKM
 *             &pe:THIS_YEAR;LAST_YEAR&filter=ou:USER_ORGUNIT
 *             (55 items; per-tool UIDs below are the ones with 2026 data)
 *   Hanging : dx:dIYrOhQAX5N;LNgsZrPOiqO;hWjk4BwLjlO;tBu7o5WEmIg;
 *             W9JUdEY7dFw;fphU0NAtkgR.vfD1Ck4xydP;EFLnqq3O5GQ
 *   Digital : dx:iVlqkt6rKr0;vabHB7ap61E;oPaFr9WOBf9;ApDglrRjKuk;
 *             e3hRDxrA2lq;fphU0NAtkgR.GGmQzR31YFY;jAXVJtr09V1;
 *             e218a9ecNfA;YY8XodnWJSZ
 *   Length  : dx:aVjgYkbLlnQ;AJ9eglHWmoT;zttMjoG5X7R;HRdQN5sYCQW;
 *             OQVIwjZqP2o;fphU0NAtkgR.NpTg4Bwi6uo;uvirjNvKAvC;
 *             hyvcMmEw5dc;C5oElMi9lQp
 *   Height  : dx:ByWiidXgJEg;S2NJqDs7K8y;gKD03ou2Nou;Smfwrqhn6VA;
 *             tDNS5EV2hGH;fphU0NAtkgR.rqgr3ggs67B;IIJRDgOCpIa;
 *             GsxBAgummBa;W8AbaE8Zizb
 *   Ch.MUAC : dx:cGVBZpOejA6;iH0aFEOaglU;rT1ztIZV1Ft;yjJ7rvzQXdU;
 *             iWp47aQqX5e;fphU0NAtkgR.s4OYnw0MEGb;U7Xa01BQiKw
 *   Ad.MUAC : dx:U61ggJqOcne;arrGEO0XEFp;QHrIKKFegqz;AL3NxGHOn6P;
 *             EV8x2EtMyz9;fphU0NAtkgR.PgvZTuk2Ww6;nEjg6ew8tLp
 *
 * Route: GET /api/dhis2/equipment-supplies[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Response:
 *   { source: 'dhis2', period: '2026'|null, ou: { name, scope }, values: {...} }
 *   values.tools is keyed by sub-dashboard id (hanging_scale, …) so the
 *   six per-tool pages can read their slice from the same fetch.
 *   When `period` is null / `values` is empty the dashboards show their
 *   empty state (DHIS2 only, no ODK fallback).
 */

import { Buffer } from 'node:buffer';
import { numberOrNull } from '../shared/reportedValues.js';
import { regionOuByCode } from './geo-mapping.js';

const NATIONAL_OU = { id: 'DcGhhRsspFX', name: 'Philippines' };
const LEVELS = { region: 2, province: 3, municipality: 4 };

// PDE totals -> flat field (SUM call).
const PDE_FIELDS = {
    // --- Equipment (tool totals; also the per-tool `total`) ---
    'fphU0NAtkgR.vfD1Ck4xydP': 'eqHangingScales',
    'fphU0NAtkgR.GGmQzR31YFY': 'eqDigitalScales',
    'fphU0NAtkgR.rqgr3ggs67B': 'eqHeightBoards',
    'fphU0NAtkgR.NpTg4Bwi6uo': 'eqLengthBoards',
    'fphU0NAtkgR.PgvZTuk2Ww6': 'eqAdultMuac',
    'fphU0NAtkgR.s4OYnw0MEGb': 'eqChildMuac',

    // --- Nutrition supplies ---
    'fphU0NAtkgR.ea1btimSvMj': 'supBfKits',
    'fphU0NAtkgR.WUJtio1BmUP': 'supDeworming',
    'fphU0NAtkgR.U9l3fvs4Ijk': 'supIfa',
    'fphU0NAtkgR.o0Bstz0NiZC': 'supMnp',
    'fphU0NAtkgR.qVMxZB6JtS1': 'supMms',
    'fphU0NAtkgR.HjRlb0A5DZH': 'supRusf',
    'fphU0NAtkgR.Dht0uf7DsBz': 'supRutf',
    'fphU0NAtkgR.yyhdTM7rPNk': 'supVa100',
    'fphU0NAtkgR.sZMMxttIJCC': 'supVa200',

    // --- Job aids (IEC materials) ---
    'fphU0NAtkgR.QuGdqxxmKxu': 'jaidCgs',
    'fphU0NAtkgR.RTKz9XkSFyo': 'jaidWtCharts',
    'fphU0NAtkgR.lLT5JydAldO': 'jaidPregnancy',
    'fphU0NAtkgR.I7LgvhnUITc': 'jaidIycf',
    'fphU0NAtkgR.vB46uCBBqer': 'jaidPinggang',
    'fphU0NAtkgR.UDcb9uetR3i': 'jaidNutriGuidelines',
};

// PINDs -> flat field (SUM call).
const PIND_FIELDS = {
    // --- yes/no tracking ---
    'B0ZV1ycixOx': 'trackAnthroYes',   // anthropometric tracking yes
    'Z9RiRh31b9e': 'supplyInvYes',     // supply inventory yes
    'TY3dClX6I7R': 'jaidAvailYes',     // job aid availability yes
    'oL0OGYmzRDE': 'jaidAvailNo',      // job aid availability no
    'EFLnqq3O5GQ': 'calibrationYes',   // calibration yes

    // --- calibration frequency ---
    'x1a4GNudwRY': 'calib6mo',
    'MJXbpvEgbXp': 'calibYearly',
    'Zbm3fAFTVdm': 'calib3yr',
    'uWtew9eFtZt': 'calib5yr',

    // --- stock-out mitigation: "commodity-*" PINDs -> anthropometric
    //     bucket of the ODK layout ---
    'PlaPkNfcbuf': 'mitAnthroPurchase',
    'sz9rxXJK8XW': 'mitAnthroProvinceReq',
    'GvsQheK4FPO': 'mitAnthroCsoNgo',
    'JB2tJ6Atsqg': 'mitAnthroAlliances',
    'zuNnghekkAL': 'mitAnthroWaiting',
    'dhaqgMqoZQZ': 'mitAnthroNoAction',

    // --- stock-out mitigation: "Nutrition Supplies-*" + "supply-*"
    //     PINDs -> nutrition-supplies bucket ---
    'jbeGYeEpGd5': 'mitSuppliesPurchase',
    'sFza8s7uL6P': 'mitSuppliesCsoNgo',
    'SEDrW3eUZZe': 'mitSuppliesAlliances',

    // --- stock-out mitigation: "job aid-*" PINDs -> job-aid bucket ---
    'EwOZrEIewYj': 'mitJaidAlliances',
    'DvRvgaRf7Ju': 'mitJaidNoAction',
    'jibBF9Mb5YK': 'mitJaidProvinceReq',
    'sjxIlifQcpy': 'mitJaidWaiting',

    // --- per-tool functional / defective (reporting-LGU counts) ---
    'hWjk4BwLjlO': 'hsFunc',
    'W9JUdEY7dFw': 'hsDef',
    'oPaFr9WOBf9': 'dsFunc',
    'ApDglrRjKuk': 'dsDef',
    'e218a9ecNfA': 'dsDefInaccurate',
    'jAXVJtr09V1': 'dsDefNoPower',
    'YY8XodnWJSZ': 'dsDefOther',
    'zttMjoG5X7R': 'lbFunc',
    'HRdQN5sYCQW': 'lbDef',
    'uvirjNvKAvC': 'lbDefCount',
    'hyvcMmEw5dc': 'lbDefHead',
    'C5oElMi9lQp': 'lbDefFoot',
    'gKD03ou2Nou': 'hbFunc',
    'Smfwrqhn6VA': 'hbDef',
    'GsxBAgummBa': 'hbDefCount',
    'IIJRDgOCpIa': 'hbDefHead',
    'W8AbaE8Zizb': 'hbDefStability',
    'rT1ztIZV1Ft': 'cmFunc',
    'yjJ7rvzQXdU': 'cmDef',
    'U7Xa01BQiKw': 'cmDefStretched',
    'QHrIKKFegqz': 'amFunc',
    'AL3NxGHOn6P': 'amDef',
    'nEjg6ew8tLp': 'amDefStretched',
};

// Percentage indicators -> flat field (AVERAGE call).
const AVG_FIELDS = {
    // --- compliance percents ---
    'N3xN0uAL9rB': 'pctTrackAnthro',
    'xrOFtjdWzex': 'pctSupplyInv',
    'MRp9UMwVl9P': 'pctJaidAvail',
    'LBoA9oF9PAV': 'pctCalibration',

    // --- commodity stock percents ---
    'nvsyhDpKpZL': 'stockBfKit',
    'Bs5RMs8P50f': 'stockDeworming',
    'aAtRXP1luim': 'stockIfa',
    'qQsz0wnQizf': 'stockMnp',
    'q5egnEJg3Lt': 'stockMms',
    'v95q79cfD9s': 'stockRusf',
    'KjeGZxIatED': 'stockRutf',
    'CYQT6Yb1bwK': 'stockVa100',
    'HzqwBRR13sY': 'stockVa200',

    // --- per-tool functional / defective / coverage percents ---
    'dIYrOhQAX5N': 'hsPctFunc',
    'tBu7o5WEmIg': 'hsPctDef',
    'LNgsZrPOiqO': 'hsCoverage',
    'iVlqkt6rKr0': 'dsPctFunc',
    'e3hRDxrA2lq': 'dsPctDef',
    'vabHB7ap61E': 'dsCoverage',
    'aVjgYkbLlnQ': 'lbPctFunc',
    'OQVIwjZqP2o': 'lbPctDef',
    'AJ9eglHWmoT': 'lbCoverage',
    'ByWiidXgJEg': 'hbPctFunc',
    'tDNS5EV2hGH': 'hbPctDef',
    'S2NJqDs7K8y': 'hbCoverage',
    'cGVBZpOejA6': 'cmPctFunc',
    'iWp47aQqX5e': 'cmPctDef',
    'iH0aFEOaglU': 'cmCoverage',
    'U61ggJqOcne': 'amPctFunc',
    'EV8x2EtMyz9': 'amPctDef',
    'arrGEO0XEFp': 'amCoverage',
};

const SUM_FIELDS = { ...PDE_FIELDS, ...PIND_FIELDS };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildQuery({ baseUrl, agg, dxList, ou, ouMode, period }) {
    const parts = [
        `dimension=${encodeURIComponent('dx:' + dxList.join(';'))}`,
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
        `aggregationType=${agg}`,
        'completedOnly=false',
        'outputIdScheme=UID',
    );
    return `${baseUrl}/analytics.json?${parts.join('&')}`;
}

/** One per-tool slice, keyed by sub-dashboard id. */
function buildTools(v) {
    // Defect indicators may overlap; keep the existing maximum across reported
    // indicators, but never create a zero from the absence of every indicator.
    const tool = (pfx, total, defPind, defCountPind, reasons) => {
        const reportedDefects = [defPind, defCountPind, ...reasons]
            .map(key => v[key]).filter(Number.isFinite);
        return {
            total: v[total] ?? null,
            functional: v[pfx + 'Func'] ?? null,
            defective: reportedDefects.length ? Math.max(...reportedDefects) : null,
            pctFunctional: v[pfx + 'PctFunc'] ?? null,
            pctDefective: v[pfx + 'PctDef'] ?? null,
            coverage: v[pfx + 'Coverage'] ?? null,
            defects: {},
        };
    };
    const add = (t, field, label) => {
        if (Number.isFinite(v[field])) t.defects[label] = v[field];
    };
    const out = {};
    const hs = tool('hs', 'eqHangingScales', 'hsDef', null, []);
    out.hanging_scale = hs;
    const ds = tool('ds', 'eqDigitalScales', 'dsDef', null, ['dsDefInaccurate', 'dsDefNoPower', 'dsDefOther']);
    out.digital_scale = ds;
    add(ds, 'dsDefInaccurate', 'Inaccurate reading');
    add(ds, 'dsDefNoPower', 'No power/battery');
    add(ds, 'dsDefOther', 'Other damage');
    const lb = tool('lb', 'eqLengthBoards', 'lbDef', 'lbDefCount', ['lbDefHead', 'lbDefFoot']);
    out.length_board = lb;
    add(lb, 'lbDefHead', 'Head board');
    add(lb, 'lbDefFoot', 'Foot piece');
    const hb = tool('hb', 'eqHeightBoards', 'hbDef', 'hbDefCount', ['hbDefHead', 'hbDefStability']);
    out.height_board = hb;
    add(hb, 'hbDefHead', 'Head piece');
    add(hb, 'hbDefStability', 'Stability');
    const cm = tool('cm', 'eqChildMuac', 'cmDef', null, ['cmDefStretched']);
    out.child_muac = cm;
    add(cm, 'cmDefStretched', 'Stretched/loose');
    const am = tool('am', 'eqAdultMuac', 'amDef', null, ['amDefStretched']);
    out.adult_muac = am;
    add(am, 'amDefStretched', 'Stretched/loose');
    return out;
}

export async function serveEquipmentSupplies(req, res, config) {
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
                const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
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

        const [sumPayload, avgPayload] = await Promise.all([
            readJson(buildQuery({ baseUrl, agg: 'SUM', dxList: Object.keys(SUM_FIELDS), ou: ou.id, ouMode: 'THIS_AND_DESCENDANTS', period })),
            readJson(buildQuery({ baseUrl, agg: 'AVERAGE', dxList: Object.keys(AVG_FIELDS), ou: ou.id, ouMode: 'THIS_AND_DESCENDANTS', period })),
        ]);

        const values = {};
        const put = (payload, map) => {
            for (const row of payload.rows || []) {
                const n = numberOrNull(row[3]);
                if (n == null) continue;
                const field = map[row[0]];
                if (field) values[field] = n;
            }
        };
        put(sumPayload, SUM_FIELDS);
        put(avgPayload, AVG_FIELDS);

        const hasAny = Object.keys(values).length > 0;
        if (hasAny) values.tools = buildTools(values);

        const periodLabel = hasAny ? (period === 'THIS_YEAR' ? String(currentYear) : period) : null;
        return send(200, { source: 'dhis2', period: periodLabel, ou, values });
    } catch (err) {
        console.warn('[DHIS2] equipment-supplies unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
