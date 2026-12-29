/**
 * Human Resource & Workforce dashboard — DHIS2 API call script.
 *
 * One file per dashboard (see API/demographic-socio-economic.js for the
 * shared conventions: server-side module, credentials from .env, retry
 * against the flaky gateway, ouMode=THIS_AND_DESCENDANTS scoping).
 *
 * This module owns ALL the DHIS2 fetching for the "Human Resource &
 * Workforce" dashboard. It fires a single analytics.json call:
 *   aggregationType=SUM -> 72 HR items (staff counts, employment status,
 *   HSP/CHW/LCE trainings, NAO/NPC, and the plain-indicator totals) plus
 *   3 demographic PDEs (Actual Population / Est Households / Barangays)
 *   so the dashboard's per-1,000-population ratio cards stay computable.
 *
 * The plain indicators (e.g. "MBP-HR Total staff" = 29,679, "%Training by
 * Health Worker Type" items) equal the PDE sums on this instance, so SUM
 * over the whole dx list yields consistent figures in one call.
 *
 * Source URL the dashboard is based on (COUNT aggregation returns entry
 * counts, so we use SUM for the real figures):
 *   dimension=dx:fphU0NAtkgR.c19OT8o5C5T;fphU0NAtkgR.Xso0CybT4HJ;...
 *   (72 HR UIDs)&pe:THIS_YEAR&filter=ou:USER_ORGUNIT
 *
 * Route: GET /api/dhis2/human-resource-workforce[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Response:
 *   { source: 'dhis2', period: '2026'|null, ou: { name, scope }, values: {...} }
 *   When `period` is null / `values` is empty the dashboard shows its
 *   empty state (DHIS2 only, no ODK fallback).
 */

import { Buffer } from 'node:buffer';
import { numberOrNull, sumReported } from '../shared/reportedValues.js';
import { regionOuByCode } from './geo-mapping.js';

const NATIONAL_OU = { id: 'DcGhhRsspFX', name: 'Philippines' };
const LEVELS = { region: 2, province: 3, municipality: 4 };

// dx UID -> dashboard field. All fetched with SUM in one call.
const SUM_FIELDS = {
    // --- Core staff counts (PDEs) ---
    'fphU0NAtkgR.c19OT8o5C5T': 'docs',            // Physician (aside from MHO)
    'fphU0NAtkgR.Xso0CybT4HJ': 'nurses',          // Nurse
    'fphU0NAtkgR.lfY4bNJ8Bws': 'midwives',        // Midwife
    'fphU0NAtkgR.J314XuDQYVq': 'medtech',        // Medical Technologist
    'fphU0NAtkgR.EtyLgdJTPrU': 'pharma',         // Pharmacist
    'fphU0NAtkgR.TsYYSz0HyXd': 'nutritionist',   // Nutritionist-Dietitian
    'fphU0NAtkgR.ewUzBDrfo9K': 'bhws',           // BHW
    'BL2yp3fcm8K': 'totalStaff',                 // MBP-HR Total staff

    // --- Employment status (plain indicators) ---
    'XDu2gHOsYzy': 'permanent',                  // Employment Status-permanent
    'Z50L7MaRW2X': 'contractual',                // Employment Status-contractual
    'Q6hWc6fznGB': 'doh',                        // Employment Status-DOH other

    // --- Employment status per cadre (PDEs) ---
    'fphU0NAtkgR.T698xX1t43W': 'docsPerm',
    'fphU0NAtkgR.Kqb20nh5MBf': 'docsContractual',
    'fphU0NAtkgR.Sltg2tNStT1': 'docsDoh',
    'fphU0NAtkgR.C2O1HlaMKAL': 'nursesPerm',
    'fphU0NAtkgR.Slas80K7W72': 'nursesContractual',
    'fphU0NAtkgR.DaH9jpnjxur': 'nursesDoh',
    'fphU0NAtkgR.Uvtectn29iC': 'midwivesPerm',
    'fphU0NAtkgR.r2yYp3ut4pU': 'midwivesContractual',
    'fphU0NAtkgR.uWiCOTyBp5I': 'midwivesDoh',
    'fphU0NAtkgR.lvPYPls95D0': 'medtechPerm',
    'fphU0NAtkgR.KYRj77yg7Qt': 'medtechContractual',
    'fphU0NAtkgR.BI0JAb8FVNL': 'medtechDoh',
    'fphU0NAtkgR.BXuq8AlWSml': 'pharmaPerm',
    'fphU0NAtkgR.hSJ2K6ODflf': 'pharmaContractual',
    'fphU0NAtkgR.rjoB3smCyHU': 'pharmaDoh',
    'fphU0NAtkgR.vJWSngf2Yz3': 'nutritionistPerm',
    'fphU0NAtkgR.sPPQIRAhCmH': 'nutritionistContractual',
    'fphU0NAtkgR.k3OU9XR45kL': 'nutritionistDoh',

    // --- HSP trainings (PDEs) ---
    'fphU0NAtkgR.UEWn7DnISIi': 'iycfHsp',        // IYCF
    'fphU0NAtkgR.GCFp69p0ZwQ': 'uhcpcwHsp',      // UHC Primary Care
    'fphU0NAtkgR.zIJNntQKtqW': 'imciHsp',        // IMCI
    'fphU0NAtkgR.F3ZHzhw2zW3': 'pimamHsp',       // PIMAM
    'fphU0NAtkgR.O2qGEekDnSp': 'nieHsp',         // Nutrition in Emergencies
    'fphU0NAtkgR.HVNFVihKY8D': 'tcnsdHsp',       // Community Mobilization
    'fphU0NAtkgR.XNprlC5PWvA': 'ohgHsp',         // IPCS / Omnibus Health Guidelines
    'fphU0NAtkgR.QaiqN0O5onD': 'eccd1Hsp',       // ECCD Level 1
    'fphU0NAtkgR.UJ8rwKXo4u3': 'eccd2Hsp',      // ECCD Level 2

    // --- CHW trainings (PDEs) ---
    'fphU0NAtkgR.wtLQsZ4TvxQ': 'iycfChw',
    'fphU0NAtkgR.dOtLNL96iyk': 'imciChw',
    'fphU0NAtkgR.fvpOzWbpigq': 'pimamChw',
    'fphU0NAtkgR.eQOXtHwxhKs': 'nieChw',
    'fphU0NAtkgR.DADfMJVWIr0': 'tcnsdChw',
    'fphU0NAtkgR.gZTxLFIXFk5': 'ohgChw',
    'fphU0NAtkgR.QvlhfMuLQYU': 'eccd1Chw',
    'fphU0NAtkgR.QzZixct5MXp': 'eccd2Chw',

    // --- LCE/HSP (leadership) trainings (PDEs) ---
    'fphU0NAtkgR.tbxKUW13B4T': 'lceRecent3yr',   // LCE/HSP trained in last 3 years
    'fphU0NAtkgR.cfGD6FL1qwh': 'lceNutritionMgmt',
    'fphU0NAtkgR.ifAydv8CiMP': 'lceShepherding',
    'fphU0NAtkgR.phEnVuzRGUn': 'lceLhearn',
    'fphU0NAtkgR.I3lDB1BGfhm': 'lceLnap',         // LNAP to CDP
    'fphU0NAtkgR.mQfajPr8Enj': 'lceHlgp',         // HLGP
    'fphU0NAtkgR.x1kBFvqgFoo': 'lceUhc',          // UHC course
    'fphU0NAtkgR.uZWJfYlaw2N': 'lceSbc',          // SBC planning & budgeting
    'fphU0NAtkgR.balra2wbJyz': 'bnsBhwTrained3yr',

    // --- Training totals (plain indicators = HSP + CHW PDE sums) ---
    'nDLpKlBkbZd': 'iycfTotal',
    'hIlDWs5n4iR': 'imciTotal',
    'dVmczq63yKd': 'pimamTotal',
    'phZGN30d3Zf': 'nieTotal',
    'qUY4RWNhgnm': 'tcnsdTotal',
    'pHkK07Qo0ov': 'eccd1Total',
    'npKJe1tkEHk': 'eccd2Total',
    'VS4mpCYYOjn': 'governanceTotal',            // Health & Nutrition Governance (CHW+HSP)

    // --- NAO / NPC status ---
    'XSjoAKoaz5I': 'naoNum',
    'uPyUE3QkAiY': 'naoFulltime',
    'LNKiZQrEIwG': 'naoYears',                   // often empty on this instance
    'WGNiQmHJZ93': 'naoOffice',
    'xIPXJvnQFuq': 'npcNum',
    'K0BnLsItKnx': 'npcFulltime',
    'd7DLmMPcElD': 'npcYears',                   // often empty on this instance
    'z6Di5nI16x3': 'npcOffice',
    'CzgWBScNmoy': 'chwUntrained',

    // --- Context PDEs (same program) so the ratio cards stay computable ---
    'fphU0NAtkgR.d6zc8wIlQsC': 'population',      // Actual Population
    'fphU0NAtkgR.xbtRzC2dbDU': 'households',     // Estimated Households
    'fphU0NAtkgR.pRPqk0ZlofS': 'brgys',          // Number of Barangays
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildQuery({ baseUrl, fields, ou, ouMode, period }) {
    const parts = [
        `dimension=${encodeURIComponent('dx:' + Object.keys(fields).join(';'))}`,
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

export async function serveHumanResourceWorkforce(req, res, config) {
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

    // The DHIS2 gateway occasionally 409s on relative periods (backend
    // round-robin); short backoff retries fix it.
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
            buildQuery({ baseUrl, fields: SUM_FIELDS, ou: ou.id, ouMode: 'THIS_AND_DESCENDANTS', period }),
        );

        const values = {};
        for (const row of payload.rows || []) {
            const n = numberOrNull(row[3]);
            if (n == null) continue;
            const field = SUM_FIELDS[row[0]];
            if (field) values[field] = n;
        }

        const hasAny = Object.keys(values).length > 0;
        if (hasAny) {
            // Derived values for the widget (only when the scope reported)
            values.chwTrained = sumReported(values.iycfChw, values.imciChw, values.pimamChw, values.nieChw, values.tcnsdChw, values.ohgChw, values.eccd1Chw, values.eccd2Chw);
            values.chwTotal = sumReported(values.chwTrained, values.chwUntrained);
            values.hspPer1000 = values.population > 0 && values.totalStaff != null ? +((values.totalStaff / values.population) * 1000).toFixed(2) : null;
            values.bhwPer1000 = values.population > 0 && values.bhws != null ? +((values.bhws / values.population) * 1000).toFixed(2) : null;
        }

        const periodLabel = hasAny ? (period === 'THIS_YEAR' ? String(currentYear) : period) : null;
        return send(200, { source: 'dhis2', period: periodLabel, ou, values });
    } catch (err) {
        console.warn('[DHIS2] human-resource-workforce unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
