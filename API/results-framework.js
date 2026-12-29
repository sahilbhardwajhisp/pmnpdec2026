/**
 * Results Framework dashboard — DHIS2 API call script.
 *
 * One file per dashboard (see API/service-delivery.js for the shared
 * conventions: server-side module, credentials from .env, retry against
 * the flaky gateway, ouMode=THIS_AND_DESCENDANTS scoping).
 *
 * This module owns ALL the DHIS2 fetching for the "Results Framework"
 * dashboard (previously GSheet/ODK-fed — the last non-DHIS2 page). It
 * fires a single analytics.json call:
 *   1. aggregationType=SUM     -> the "Number of X" count items, paired
 *      as gauge numerator/denominator ("Number of convergent households"
 *      over "Eligible household", IYCF/PIMAM/NIE training totals,
 *      EBF & Vitamin A counts, LNAP/BNAP budgets, SBC attendance,
 *      grievances, functional NCs, plus the context PDEs they divide
 *      by) and one raw count PDE (1.3 PH-facility equipment)
 *
 * Every gauge value is computed server-side as
 * (SUM numerator / SUM denominator) × 100 — the same weighted national
 * math the original GSheet/ODK version used (sum of numerators ÷ sum of
 * denominators), NOT the mean of precomputed per-LGU percentages. No
 * precomputed % indicators are used at all.
 *
 * The response nests `values.gauges` keyed by the widget's TARGET key
 * ("PDO 1", "Indicator 1.1", …) as { value, numerator, denominator }:
 *   value       – num/den × 100, or null when the source URL has no
 *     count pair for that gauge at the selected scope
 *   numerator / denominator – the SUM "Number of X" count items
 * Gauges with no count pair in the source URL (1.3 raw count only,
 * 1.5 quality checklist, 1.14 media campaign, 1.15 numerator-only)
 * come back with value: null and the widget renders their empty state
 * (user decision: keep all 24, empty where no data).
 *
 * "Indicator 1.1" (PHC staff trained on IYCF + PIMAM) combines the two
 * training count pairs: (IYCF-trained + PIMAM-trained) /
 * (IYCF-facilities + PIMAM-facilities).
 *
 * Default period is THIS_YEAR (consistent with the other 12 modules);
 * the user-provided URL is LAST_YEAR, reachable via ?year=<YYYY>.
 *
 * Source URL (kept for provenance):
 *   dx:xDQyaOutzWj;fphU0NAtkgR.Yvi6OllWmx4;…;fphU0NAtkgR.pRPqk0ZlofS
 *   &pe:LAST_YEAR&filter=ou:USER_ORGUNIT
 *
 * Route: GET /api/dhis2/results-framework[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Response:
 *   { source: 'dhis2', period: '2026'|null, ou: { name, scope }, values: { gauges: {...} } }
 *   When `period` is null / no gauge has a value the dashboard shows its
 *   empty state (DHIS2 only, no GSheet/ODK fallback).
 */

import { Buffer } from 'node:buffer';
import { numberOrNull, sumReported } from '../shared/reportedValues.js';
import { regionOuByCode } from './geo-mapping.js';

const NATIONAL_OU = { id: 'DcGhhRsspFX', name: 'Philippines' };
const LEVELS = { region: 2, province: 3, municipality: 4 };

// SUM call: count-item UID -> raw field.
const SUM_FIELDS = {
    // PDO 1 / 2 (IFA & ANC4, over pregnant & lactating women)
    'fphU0NAtkgR.Yvi6OllWmx4': 'nPdo1',
    'fphU0NAtkgR.jcEG7nAT8EB': 'dPdo12',
    'fphU0NAtkgR.IpRqMpkj0sK': 'nPdo2',

    // PDO 3 (convergence) / PDO 4 (diet diversity)
    'bdYCSZPAWeh': 'nPdo3',
    'EherIrpD2SG': 'dPdo3',
    'PtVgHtNctgg': 'nPdo4',
    'Qf5pnpi5q3J': 'dPdo4',

    // Indicator 1.1 (IYCF + PIMAM trained staff)
    'OZzQeoQAUnN': 'nIycf',
    'ui9AEDIoDtT': 'dIycf',
    'laQLhFjPab3': 'nPimam',
    'dQrkNlxQjN6': 'dPimam',

    // Indicator 1.2 (NIE)
    'CAS7fELXCx2': 'nInd12',
    'DAwxcNWsCpd': 'dInd12',

    // Indicator 1.3 (PH facilities w/ MBP equipment — raw count only)
    'u994PZkCFej': 'nInd13',

    // Indicator 1.4 (MLGUs full HCW complement)
    'uVmFFbbT0IM': 'nInd14',
    'PYXtD8GVEhy': 'dInd14',

    // Indicator 1.6 / 1.7 (EBF)
    'cT16DZDHGZ9': 'nInd16',
    'BFii1qyEsz2': 'dInd16',
    'e9POc3xasGW': 'nInd17',
    'UcDuyhxqMkL': 'dInd17',

    // Indicator 1.8 / 1.9 / 1.10 / 1.11 (Vitamin A)
    'GO56xtiqJOx': 'nInd18',
    'nPbcxJREuQB': 'dInd18',
    'fphU0NAtkgR.WhmY8E41YdD': 'nInd19',
    'NXJ4kaVMvZc': 'dInd19',
    'fphU0NAtkgR.YXzbiknQJxd': 'nInd110',
    'Q4nb6clRJ2D': 'dInd110',
    'GIrc4fxqWND': 'nInd111',
    'VHaKanpFYtf': 'dInd111',

    // Indicator 1.12 / 1.13 (LNAP / BNAP approved budgets)
    'DWSeB3Akcrw': 'nInd112',
    'DWUC1xjyrDP': 'dInd112',
    'YUKpI8fumv8': 'nInd113',
    'z7U0USTZ9W4': 'dInd113',

    // Indicator 1.15 / 1.16 (SBC session attendance)
    'oLTrwJEDOtt': 'nInd115',
    'BKorBU0vUbs': 'nInd116',
    'WuxI941cBtx': 'dInd116',

    // Indicator 3.1 (grievances)
    'WbbaCGR8wcg': 'nInd31',
    'SXxn2MTfwnA': 'dInd31',

    // Indicator 3.2 (barangays w/ updated nutrition info)
    'Xp72CqguYVA': 'nInd32',
    'fphU0NAtkgR.pRPqk0ZlofS': 'dInd32',

    // Indicator 3.3 (functional NC — municipality)
    'dRrc8Zv5xJl.ws9SHJtMp3r': 'nInd33',
    'd77pZtewU5y': 'dInd33',

    // Indicator 3.4 (functional NC — barangay, over barangays)
    'bnHaNO58LWc.W1GUyOJQ8S8': 'nInd34',
};

/**
 * gauge key -> { num[], den[] } wiring. Each entry sums the listed
 * fields (Indicator 1.1 combines IYCF + PIMAM; PDO 1/2 share the PLW
 * denominator; 3.4 divides by the barangay count). Gauges without both
 * sides (1.3, 1.5, 1.14, 1.15) get value: null -> empty state.
 */
const GAUGE_WIRING = {
    'PDO 1': { num: ['nPdo1'], den: ['dPdo12'] },
    'PDO 2': { num: ['nPdo2'], den: ['dPdo12'] },
    'PDO 3': { num: ['nPdo3'], den: ['dPdo3'] },
    'PDO 4': { num: ['nPdo4'], den: ['dPdo4'] },
    'Indicator 1.1': { num: ['nIycf', 'nPimam'], den: ['dIycf', 'dPimam'] },
    'Indicator 1.2': { num: ['nInd12'], den: ['dInd12'] },
    'Indicator 1.3': { num: ['nInd13'] }, // raw count, no denominator item
    'Indicator 1.4': { num: ['nInd14'], den: ['dInd14'] },
    'Indicator 1.5': {}, // quality checklist — no count items in the source URL
    'Indicator 1.6': { num: ['nInd16'], den: ['dInd16'] },
    'Indicator 1.7': { num: ['nInd17'], den: ['dInd17'] },
    'Indicator 1.8': { num: ['nInd18'], den: ['dInd18'] },
    'Indicator 1.9': { num: ['nInd19'], den: ['dInd19'] },
    'Indicator 1.10': { num: ['nInd110'], den: ['dInd110'] },
    'Indicator 1.11': { num: ['nInd111'], den: ['dInd111'] },
    'Indicator 1.12': { num: ['nInd112'], den: ['dInd112'] },
    'Indicator 1.13': { num: ['nInd113'], den: ['dInd113'] },
    'Indicator 1.14': {}, // mass media campaign — no count items in the source URL
    'Indicator 1.15': { num: ['nInd115'] }, // no eligible-HH denominator item
    'Indicator 1.16': { num: ['nInd116'], den: ['dInd116'] },
    'Indicator 3.1': { num: ['nInd31'], den: ['dInd31'] },
    'Indicator 3.2': { num: ['nInd32'], den: ['dInd32'] },
    'Indicator 3.3': { num: ['nInd33'], den: ['dInd33'] },
    'Indicator 3.4': { num: ['nInd34'], den: ['dInd32'] }, // over number of barangays
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildQuery({ baseUrl, dxList, ou, ouMode, period }) {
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
        'aggregationType=SUM',
        'completedOnly=false',
        'outputIdScheme=UID',
    );
    return `${baseUrl}/analytics.json?${parts.join('&')}`;
}

function buildGauges(v) {
    const sum = fields => sumReported(...fields.map(key => v[key]));
    const gauges = {};
    for (const [key, w] of Object.entries(GAUGE_WIRING)) {
        const num = w.num ? sum(w.num) : null;
        const den = w.den ? sum(w.den) : null;
        gauges[key] = {
            value: num != null && den != null && den > 0 ? (num / den) * 100 : null,
            numerator: num,
            denominator: den,
        };
    }
    return gauges;
}

export async function serveResultsFramework(req, res, config) {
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

        const sumPayload = await readJson(buildQuery({ baseUrl, dxList: Object.keys(SUM_FIELDS), ou: ou.id, ouMode: 'THIS_AND_DESCENDANTS', period }));

        const values = {};
        for (const row of sumPayload.rows || []) {
            const n = numberOrNull(row[3]);
            if (n == null) continue;
            const field = SUM_FIELDS[row[0]];
            if (field) values[field] = n;
        }

        values.gauges = buildGauges(values);
        const hasAny = Object.values(values.gauges).some((g) => g.numerator != null || g.denominator != null);

        const periodLabel = hasAny ? (period === 'THIS_YEAR' ? String(currentYear) : period) : null;
        return send(200, { source: 'dhis2', period: periodLabel, ou, values });
    } catch (err) {
        console.warn('[DHIS2] results-framework unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
