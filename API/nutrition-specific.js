/**
 * Service Delivery – Nutrition Specific dashboard — DHIS2 API call script.
 *
 * One file per dashboard (see API/demographic-socio-economic.js for the
 * shared conventions: server-side module, credentials from .env, retry
 * against the flaky gateway, ouMode=THIS_AND_DESCENDANTS scoping).
 *
 * This module owns ALL the DHIS2 fetching for the "Service Delivery →
 * Nutrition Specific" dashboard. It fires two analytics.json calls in
 * parallel:
 *   1. aggregationType=SUM     -> 30 nutrition-service counts (maternal
 *      care, births, feeding practices, immunization, supplementation,
 *      SAM/MAM case management) + 8 demographic PDEs from the same
 *      program (population denominators the widget's percentages divide
 *      by — no new cards/labels, they feed the existing math)
 *   2. aggregationType=AVERAGE -> 27 percentage/rate indicators
 *
 * Source URLs the dashboard is based on (aggregationType=COUNT on the
 * count items would return entry counts, so SUM is used):
 *   Count : dimension=dx:fphU0NAtkgR.IpRqMpkj0sK;fphU0NAtkgR.Yvi6OllWmx4;...
 *           &pe:THIS_YEAR&filter=ou:USER_ORGUNIT
 *   Percent: dimension=dx:e6Iw5c1hEuT;xDQyaOutzWj;...&pe:THIS_YEAR&filter=ou:USER_ORGUNIT
 *
 * Route: GET /api/dhis2/nutrition-specific[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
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

// dx UID -> dashboard field (SUM call).
const SUM_FIELDS = {
    // --- Maternal ---
    'fphU0NAtkgR.IpRqMpkj0sK': 'preg_anc',           // Pregnant women 4 ANC visits
    'fphU0NAtkgR.Yvi6OllWmx4': 'preg_ifa',           // Iron + Folic Acid
    'fphU0NAtkgR.y4dhMlV6pPW': 'preg_mms',           // MMS
    'fphU0NAtkgR.ZaS8Qe1OOGI': 'pp_pnc',             // 2 postpartum checkups
    'fphU0NAtkgR.xcUNfnwAZVs': 'faci_birth',         // Facility-based deliveries
    'fphU0NAtkgR.fzjj9982zSf': 'skilled_births',     // Skilled birth attendance

    // --- Feeding / births ---
    'fphU0NAtkgR.QXtTz3ceu5U': 'ebf_num',            // EBF (6m)
    'fphU0NAtkgR.qMLIRxf6dK6': 'early_init_num',     // Breastfeeding initiation
    'fphU0NAtkgR.S9fRHnAzgSR': 'contfeeding_num',    // Complementary feeding at 6m
    'N8rFYN18LHs': 'total_births',                    // Total birth
    'fphU0NAtkgR.oZ1caF6u01l': 'live_births',        // Live births
    'fphU0NAtkgR.S3GTG1yJlz2': 'fullterm',
    'fphU0NAtkgR.Mkrcp318o0O': 'preterm',
    'fphU0NAtkgR.xUsFkLJTHhU': 'fetal_deaths',
    'fphU0NAtkgR.HWvoYYiVdFv': 'lbw_num',            // Low birth weight
    'fphU0NAtkgR.V3izh4lBseI': 'fic_num',            // Fully immunized children

    // --- Supplementation ---
    'fphU0NAtkgR.WhmY8E41YdD': 'mnp_6_11',
    'fphU0NAtkgR.YXzbiknQJxd': 'mnp_12_23',
    'fphU0NAtkgR.OzWoJQgOqSh': 'vitA_6_11',
    'fphU0NAtkgR.ZHFtC8HOIl9': 'vitA_12_59',
    'fphU0NAtkgR.hmmdkRLOxkX': 'vitA_diarrhea_6_11',
    'fphU0NAtkgR.w1EHw2WyJEH': 'vitA_diarrhea_12_59',

    // --- PIMAM case management ---
    'fphU0NAtkgR.cLdNXDVgYYR': 'sam_adm',            // SAM admissions
    'fphU0NAtkgR.nYGL01mAZLn': 'sam_cured',
    'fphU0NAtkgR.uHvP0gBqDL1': 'sam_death',
    'fphU0NAtkgR.JxrJ1FQkRKV': 'sam_defaulter',
    'fphU0NAtkgR.qpX9lAoQOXy': 'sam_non_cured',
    'fphU0NAtkgR.pnXiozj6qJW': 'mam_adm',            // MAM admissions
    'fphU0NAtkgR.Fn1ttzWMPPq': 'mam_cured',
    'fphU0NAtkgR.cr3dyWx5Ieo': 'mam_death',

    // --- Demographic denominators (same program; feeds the widget's
    //      existing percentage math, no new labels) ---
    'fphU0NAtkgR.FRfBfXX6SKY': 'pop059',
    'fphU0NAtkgR.jcEG7nAT8EB': 'popPLW',
    'fphU0NAtkgR.GibFmwkDHrj': 'popIP',
    'fphU0NAtkgR.OsBpUoeT7TM': 'pop06m',
    'fphU0NAtkgR.TRG0BjIejbN': 'pop611m',
    'fphU0NAtkgR.Il5B3f6IlDs': 'pop1223m',
    'fphU0NAtkgR.eYLAx0Vr7Sy': 'pop23yr',
    'fphU0NAtkgR.qGIewCctkMb': 'pop4yr',
};

// Percentage indicators (AVERAGE call).
const AVG_FIELDS = {
    'e6Iw5c1hEuT': 'pctPregAnc',
    'xDQyaOutzWj': 'pctPregIfa',
    'ng9aogetxLO': 'pctPregMms',
    'SGgVxkZ9H9g': 'pctPpPnc',
    'wDsgdSiF5eH': 'pctFaciBirth',
    'ABOCmOnKgC7': 'pctSkilledBirths',
    'W1e61gxLOYx': 'pctEbf',
    'mtBQ8YG5q1C': 'pctEarlyInit',
    'HFrZ0DpMBK7': 'pctContFeeding',
    'XISlXGclASa': 'pctLiveBirths',
    'WaRxeakoEsD': 'pctFullterm',
    'nFnjDBaE4ad': 'pctPreterm',
    'vOBMkuAVK2x': 'pctFetalDeath',
    'Lz9pSSWgdpP': 'pctMnp611',
    'mRtqorsW3BS': 'pctMnp1223',
    'ZDelXSfAhjC': 'pctVita611',
    'WcFtVEPLu7F': 'pctVita1259',
    'suNAPh7LR9D': 'pctVitaDiarrhea611',
    'HGyuvTn8lMB': 'pctVitaDiarrhea1259',
    'FOuE8lnb1bK': 'pctSamAdm',
    'JdosKoBOBOm': 'pctSamCured',
    'NiruEYCcZBi': 'pctSamDeath',
    'ZWQ2hE29WGD': 'pctSamDefaulter',
    'sEIfaJOlxes': 'pctSamNonCured',
    'NfHGeXY0JAi': 'pctMamAdm',
    'J2SYXmqa2j6': 'pctMamCured',
    'yKHjZlz0N5f': 'pctMamDeath',
};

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

export async function serveNutritionSpecific(req, res, config) {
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
        if (hasAny) {
            // Widget-consistent derived values (same formulas as before,
            // now DHIS2-fed)
            values.lbw_den = values.live_births ?? null;
            values.mnp_num = sumReported(values.mnp_6_11, values.mnp_12_23);
            values.vita_num = sumReported(values.vitA_6_11, values.vitA_12_59);
            values.totalVitADiarrhea = sumReported(values.vitA_diarrhea_6_11, values.vitA_diarrhea_12_59);
            values.pop6_23 = sumReported(values.pop611m, values.pop1223m);
            values.sam_id = values.sam_adm ?? null;
            values.mam_id = values.mam_adm ?? null;
        }

        const periodLabel = hasAny ? (period === 'THIS_YEAR' ? String(currentYear) : period) : null;
        return send(200, { source: 'dhis2', period: periodLabel, ou, values });
    } catch (err) {
        console.warn('[DHIS2] nutrition-specific unavailable:', err.message);
        return send(502, { error: 'DHIS2 analytics unavailable' });
    }
}
