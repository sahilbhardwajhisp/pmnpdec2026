import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { serveLeadershipGovernance } from '../API/leadership-governance.js';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { getAllForms, getFormConfig } from '../src/data/forms-config.js';
import { analyticsState, NO_DATA } from '../src/utils/dataAvailability.js';

// Render the real dashboard components with fixture hook responses. No app server,
// browser, network, credentials, or extra test dependencies are needed.
let vite, Dashboard, charts;
before(async () => {
    vite = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)), configFile: false, envDir: false,
        appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true }, esbuild: { jsx: 'automatic' },
        plugins: [{
            name: 'fixture-analytics-hooks',
            transform(_code, id) {
                const hook = id.match(/\/src\/utils\/(use\w+Analytics)\.js$/)?.[1];
                if (hook) return `export const ${hook} = filters => filters.fixture;`;
            },
        }],
    });
    ({ default: Dashboard } = await vite.ssrLoadModule('/src/components/dashboards/DashboardWidgets.jsx'));
    charts = await vite.ssrLoadModule('/src/components/ReportedChart.jsx');
});
after(async () => { await vite?.close(); });

const url = '/test?year=2025';
const loaded = values => analyticsState(url, { url, ou: { scope: 'national' }, period: '2025', values });
const render = (id, fixture, filters = {}) => renderToStaticMarkup(createElement(Dashboard, {
    config: getFormConfig(id), filters: { ...filters, fixture }, stats: {}, data: [],
}));
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const statuses = html => [...html.matchAll(/<p\b[^>]*role="status"[^>]*>([^<]*)<\/p>/g)].map(match => match[1]);

test('every configured dashboard shows exactly one appropriate status for empty, pending, and failed requests', () => {
    for (const form of getAllForms()) {
        for (const [state, expected] of [
            [loaded({}), NO_DATA],
            [analyticsState(url, { url: '/test?year=2024', values: { oldCount: 1 } }), 'Loading DHIS2 figures…'],
            [analyticsState(url, { url, error: true }), 'DHIS2 is unavailable.'],
        ]) {
            const html = render(form.id, state);
            assert.deepEqual(statuses(html), [expected], form.id);
            if (expected !== NO_DATA) assert.ok(!/No Available Data|No Data Available/.test(html), form.id);
        }
    }
});

test('all chart types ignore labels and styling, list only reported zeros, and still render populated charts', () => {
    for (const name of ['Bar', 'Doughnut', 'Pie', 'PolarArea']) {
        const renderChart = values => renderToStaticMarkup(createElement(charts[name], {
            data: { labels: ['A', 'B', 'C'], datasets: [{ data: values, borderWidth: 2 }] },
            options: { plugins: { title: { display: true, text: 'Measured cases' } }, scales: { y: { max: 100 } } },
        }));
        const empty = renderChart([null, undefined, null]);
        assert.deepEqual(statuses(empty), [NO_DATA], name);
        assert.match(empty, /Measured cases/);
        assert.doesNotMatch(empty, /<canvas/);
        const zero = text(renderChart([null, 0, 0]));
        assert.match(zero, /B: 0 C: 0/);
        assert.doesNotMatch(zero, /A:|No Available Data/);
        const mixed = renderChart([null, 0, 5]);
        assert.match(mixed, /<canvas/);
        assert.doesNotMatch(mixed, /No Available Data/);
    }
});

test('the header keeps the fullscreen control without an Official Data badge', async () => {
    const { default: Header } = await vite.ssrLoadModule('/src/components/Header.jsx');
    const header = text(renderToStaticMarkup(createElement(Header)));
    assert.match(header, /Fullscreen/);
    assert.doesNotMatch(header, /Official Data/i);
});

test('demographic Key Figures starts with the cards for both year modes and omits missing GIDA percentages', () => {
    const state = analyticsState(url, {
        url, ou: { scope: 'user', name: 'Philippines' }, period: '2026',
        values: { totalPop: 63792, totalHH: 18450, totalBrgys: 116, avgPoverty: 5.77, brgyGida: 9 },
    });
    const all = text(render('demographic_socioeconomic', state));
    assert.match(all, /Key Figures Total Population 63,792 Population reported for 2026/);
    assert.match(all, /Households 18,450 No Available Data/);
    assert.match(all, /Total Barangays 116 9 GIDA/);
    assert.match(all, /Poverty Rate 5\.77%/);
    assert.doesNotMatch(all, /9 GIDA ·|9%|18 GIDA/);
    const selected = text(render('demographic_socioeconomic', {
        ...state, ou: { scope: 'province', name: 'Selected province' }, period: '2025', values: { totalPop: 0 },
    }, { year: '2025' }));
    assert.match(selected, /Key Figures Total Population 0 Population reported for 2025/);
    assert.doesNotMatch(selected, /Latest reported|Philippines|2026/);
});

test('demographic population cards keep distinct category colors for reported, zero and missing counts', () => {
    const html = render('demographic_socioeconomic', loaded({ pop059: 2, popPLW: 0, pregnant_lactating: 0, popWRA: 8 }));
    const cards = [...html.matchAll(/--group-accent:(#[\da-f]{6})[^>]*><div class="coverage-label">([^<]+)</gi)];
    assert.deepEqual(cards.map(card => card[2]), ['Children 0-59 months', 'Pregnant/Lactating', 'Indigenous People', 'Women 10-49 y/o']);
    assert.equal(new Set(cards.map(card => card[1])).size, 4);
    assert.match(text(html), /Children 0-59 months 2 Pregnant\/Lactating 0 0% Indigenous People No Available Data Women 10-49 y\/o 8/);
});

const facilityRows = values => render('demographic_socioeconomic', loaded(values)).match(/<section\b[^>]*>[\s\S]*?<\/section>/g);
const segmentWidths = row => [...row.matchAll(/<span\b[^>]*style="[^"]*?\bwidth:([\d.]+)%/g)].map(match => Number(match[1]));

test('facility count bars match their legends without presenting calculated shares as reported rates', () => {
    const rows = facilityRows({ rhuCount: 10, bhsCount: 10, phlCount: 3, nonphlCount: 1, edcCount: 0, dccCount: 4 });
    assert.deepEqual(rows.map(segmentWidths), [[50, 50], [75, 25], [0, 100]]);
    assert.match(text(rows[0]), /Primary Health Facilities By count 20 Rural Health Units: 10 Barangay Health Stations: 10/);
    for (const row of rows) {
        assert.doesNotMatch(text(row), /%/);
        const fills = [...row.matchAll(/<span style="[^"]*background-color:(#[\da-f]+)/gi)].map(m => m[1]);
        const dots = [...row.matchAll(/<i style="[^"]*background:(#[\da-f]+)/gi)].map(m => m[1]);
        assert.equal(new Set(fills).size, 2);
        assert.deepEqual(fills, dots);
    }
});

test('reported facility percentages take precedence and never mix with count-based widths', () => {
    const rows = facilityRows({ rhuCount: 10, bhsCount: 10, rhuPct: 35, bhsPct: 25,
        phlCount: 10, nonphlCount: 10, phlPct: 0, edcPct: 40 });
    assert.deepEqual(rows.map(segmentWidths), [[35, 25], [0, 0], [40, 0]]);
    assert.match(text(rows[0]), /Reported percentages 20 Rural Health Units: 10 \(35%\) Barangay Health Stations: 10 \(25%\)/);
    assert.match(text(rows[1]), /PhilHealth Accredited: 10 \(0%\) Non-PhilHealth Accredited: 10$/);
    assert.match(text(rows[2]), /Early Childhood Development: No Available Data \(40%\)/);
});

test('facility breakdowns distinguish zero counts from partial or missing counts', () => {
    const rows = facilityRows({ rhuCount: 5, phlCount: 0, nonphlCount: 0 });
    assert.deepEqual(rows.map(segmentWidths), [[], [0, 0], []]);
    assert.match(text(rows[0]), /Not enough data for a breakdown 5 Rural Health Units: 5 Barangay Health Stations: No Available Data/);
    assert.match(text(rows[1]), /By count 0 PhilHealth Accredited: 0 Non-PhilHealth Accredited: 0/);
    assert.match(text(rows[2]), /Not enough data for a breakdown No Available Data/);
});

test('an empty equipment tool has one message even when a different tool reports zero', () => {
    const state = loaded({ tools: { digital_scale: { total: 0, functional: 0 }, hanging_scale: { total: null, defects: {} } } });
    const hanging = render('hanging_scale', state);
    assert.deepEqual(statuses(hanging), [NO_DATA]);
    assert.doesNotMatch(hanging, /Total Equipment/);
    const digital = text(render('digital_scale', state));
    assert.match(digital, /Functional Equipment 0/);
    assert.match(digital, /Defective Equipment No Available Data/);
    assert.match(digital, /Total Equipment 0/);
    assert.match(digital, /Functionality Distribution Functional: 0/);
    assert.match(digital, /Reasons for Defect No Available Data/);
});

test('a reported count in OPT+ v2 does not supply missing v1 cards or the v1 chart', () => {
    const html = render('nutrition_status', loaded({ stuntedV2: 0 }));
    assert.match(text(html), /OPT\+ Data \(v1\) Stunting No Available Data/);
    assert.match(text(html), /OPT\+ Data \(v2\) Stunting 0/);
    assert.match(text(html), /Total Cases by Indicator \(v1\) No Available Data/);
});

test('Nutrition Status displays reported rates above 100% for both OPT+ versions without a review note', () => {
    const values = { stunted: 2, wasted: 2, underweight: 2, overweight: 2, optCount: 1,
        stuntedV2: 2, wastedV2: 2, underweightV2: 2, overweightV2: 1, optCountV2: 1,
        pctWasting: 200, pctWastingV2: 200, pctUnderweightV2: 200 };
    const fixture = { values, ou: { name: 'Philippines', scope: 'user' }, period: '2026' };
    const html = render('nutrition_status', fixture);
    assert.match(text(html), /Philippines · Latest reported year: 2026/);
    assert.doesNotMatch(html, /role="note"|source data review/i);
    const [v1, v2] = Array.from(html.matchAll(/<section\b[^>]*>([\s\S]*?)<\/section>/g), m => text(m[1]));
    assert.match(v1, /Stunting 2 Percentage: No Available Data Wasting \(200%\) 2 Underweight 2 Percentage: No Available Data Overweight\/Obese 2 Percentage: No Available Data/);
    assert.match(v2, /Stunting 2 Percentage: No Available Data Wasting \(200%\) 2 Underweight \(200%\) 2 Overweight\/Obese 1 Percentage: No Available Data/);
    assert.match(text(html), /OPT\+ Coverage \(v1\): 1 OPT\+ Coverage \(v2\): 1/);
    const zero = render('nutrition_status', { ...fixture, period: '2025', ou: { name: 'Selected town' },
        values: { wasted: 0, pctWasting: 0, pctStuntingV2: 100 } }, { year: '2025' });
    assert.match(text(zero), /Selected town · Reporting year: 2025/);
    assert.match(text(zero), /Wasting \(0%\) 0/);
    assert.doesNotMatch(zero, /role="note"|Latest reported|200%|Philippines/);
});

test('Governance renders the supplied report in the existing cards, policy text and checklist', async t => {
    const { report, url: reportUrl } = JSON.parse(readFileSync(new URL('./fixtures/leadership-governance-report.json', import.meta.url), 'utf8'));
    t.mock.method(Date.prototype, 'getFullYear', () => 2026);
    const fetchReport = t.mock.method(globalThis, 'fetch', async () => Response.json(report));
    let body;
    await serveLeadershipGovernance({ method: 'GET', url: '/api/dhis2/leadership-governance' }, {
        writeHead(status) { assert.equal(status, 200); }, end(json) { body = JSON.parse(json); },
    }, { DHIS2_BASE_URL: 'https://pmnpis.org.ph/other/api', DHIS2_USERNAME: 'fixture', DHIS2_PASSWORD: 'fixture' });
    assert.deepEqual(fetchReport.mock.calls.map(c => String(c.arguments[0])), [reportUrl]);
    const html = render('leadership_governance', analyticsState(url, { ...body, url }));
    const page = text(html);
    assert.match(page, /Barangay Nutrition Committees 4 Out of 116 Barangays/);
    assert.match(page, /Fully Functional BNC No Available Data Active PPAs No Available Data/);
    assert.match(page, /Total Barangays with BNC 4 Fully Functional No Available Data/);
    assert.match(page, /Target \(national\): No Available Data Not-adopted \(national\): No Available Data/);
    const lines = html.match(/<p>Per-policy implementation counts<\/p><p\b[^>]*>([^<]+)<\/p>/)?.[1];
    assert.deepEqual(lines?.split('\n'), [
        'RA 11148: 2', 'RA 11037: 2', 'EO 51: 2', 'RA 10028: 2', 'DILG MC 2011-54: 2', 'NNC Resolution 2014: 1',
        'NNC Resolution 2012/2018: 0', 'NNC Resolution 2012 OPT Plus: 1', 'NNC Resolution 2012 Nutrition Guidelines: 1',
        'NNC Resolution 2009 Emergencies: 1', 'RA 8980: 1', 'RA 10410: 1', 'Local WASH Policies: 1', 'RA 8172: 1', 'RA 8976: 1',
    ]);
    assert.match(page, /Completed: No Available Data · criteria-met indicator: No Available Data/);
    assert.match(page, /✓ Nutrition Situation No Available Data Nutrition-Specific for F1K No Available Data Nutrition-Sensitive/);
    assert.doesNotMatch(html, /role="note"|source data review|<canvas|15\/15/i);
});

test('a local zero is a policy count, not a status; unavailable policies and totals stay missing', () => {
    const local = (values) => text(render('leadership_governance', { values, ou: { id: 'unit1', scope: 'province', name: 'Area' }, period: '2025' }));
    const sparse = local({ policyCounts: { 'dRrc8Zv5xJl.lgf8BdF62oX': 0 }, lgSituationSection: 0, lgNutriSitReport: 2 });
    assert.match(sparse, /RA 11148: No Available Data/);
    assert.match(sparse, /NNC Resolution 2012\/2018: 0 NNC Resolution 2012 OPT Plus: No Available Data/);
    assert.match(sparse, /✗ Nutrition Situation/);
    assert.doesNotMatch(sparse, /Target \(national\)|Not-adopted \(national\)|15\/15/);
    const noPolicies = local({ bncCount: 0, bncFull: 0 });
    assert.match(noPolicies, /Fully Functional BNC 0/);
    assert.match(noPolicies, /Per-policy implementation counts No Available Data LNAP Quality Components/);
    assert.doesNotMatch(noPolicies, /RA 11148:/);
});

test('Results Framework renders missing percentages, available counts, and a valid 0% separately', () => {
    const state = loaded({ gauges: {
        'PDO 1': { value: null, numerator: null, denominator: 20 },
        'PDO 2': { value: 0, numerator: 0, denominator: 20 },
        'Indicator 1.3': { value: null, numerator: 4, denominator: null },
    } });
    const html = render('results_framework', state);
    const cards = html.split('class="gauge-card"').slice(1).map(text);
    assert.match(cards.find(c => /PDO 1\b/.test(c)), /No Available Data Denominator: 20/);
    assert.match(cards.find(c => /PDO 2\b/.test(c)), /0\.0%.*0 \/ 20/);
    assert.match(cards.find(c => /Indicator 1\.3\b/.test(c)), /No Available Data 4 \(count\)/);
    const hiddenOnly = loaded({ gauges: { 'PDO 3': { value: 40, numerator: 8, denominator: 20 } } });
    assert.deepEqual(statuses(render('results_framework', hiddenOnly, { region: '1900000000' })), [NO_DATA]);
});
