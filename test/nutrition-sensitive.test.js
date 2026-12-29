import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { serveNutritionSensitive } from '../API/nutrition-sensitive.js';

// The reference URL and 27 value cells come from the supplied export, not from the handler.
const expectedUrl = 'https://pmnpis.org.ph/app/api/analytics.json?dimension=dx%3AfphU0NAtkgR.HlJJyiMIh1X%3BfphU0NAtkgR.SS7MDP3v5RQ%3BfphU0NAtkgR.iebrkflrw0T%3BfphU0NAtkgR.UeQ49z8anB2%3BfphU0NAtkgR.ZA2VQE52hN7%3BfphU0NAtkgR.fX5s05HJtgt%3BfphU0NAtkgR.yvv1fo7OY1Y%3BfphU0NAtkgR.spYnowoKiCP%3BfphU0NAtkgR.hMlvnzAuv3G%3BfphU0NAtkgR.OvY7TbOsL2u%3BfphU0NAtkgR.clwNjmJ5EDJ%3BfphU0NAtkgR.snsFgDvtA3B%3BfphU0NAtkgR.kvn4nSowiCM%3BfphU0NAtkgR.tZifAEWlaqA%3BfphU0NAtkgR.TZyPi41YulY%3BfphU0NAtkgR.pLxuQ2VUQjW%3BfphU0NAtkgR.ajJcR6AiJwp%3BfphU0NAtkgR.xdMuEHnQGkx%3BfphU0NAtkgR.pIm3mxggm0D%3BfphU0NAtkgR.YEvi1lHGbsk%3BfphU0NAtkgR.OleD2RBOTIF%3BfphU0NAtkgR.imKNcu0pGil%3BfphU0NAtkgR.iLQRtijtr3t%3BfphU0NAtkgR.DHJbIxSIZ8N%3BfphU0NAtkgR.aUPxLCYsrxu%3BfphU0NAtkgR.Im63QR7oeSZ%3BfphU0NAtkgR.zJy8gbMuhx9&dimension=pe%3ATHIS_YEAR%3BLAST_5_YEARS&showHierarchy=false&hierarchyMeta=false&includeMetadataDetails=true&includeNumDen=true&skipRounding=false&completedOnly=false&outputIdScheme=UID&filter=ou%3AUSER_ORGUNIT';
const ids = new URL(expectedUrl).searchParams.get('dimension').slice(3).split(';');
const countFields = [
    'wash_safe_water', 'wash_sanitation_mgt', 'wash_safe_drinking', 'wash_zod_barangays', 'wash_safe_water_l1',
    'wash_safe_water_l2', 'wash_safe_water_l3', 'wash_bs_flush_septic', 'wash_bs_flush_sewer', 'wash_bs_vip',
    'eccd_enrolled_total', 'eccd_2_4y', 'eccd_4_5y', 'eccd_3_5y', 'eccd_daycare_brgy', 'ffg_4ps_female',
    'fcu_4ps_children', 'eccd_improved', 'eccd_CDW', 'hhip4pspop_fhis',
    'ip_hh_pmnp', 'ip_anc', 'ip_pnc', 'ip_iycf', 'ip_ms', 'ip_eccdm', 'ip_eccdc',
];
const rateIds = 'gsBpHeOWL0b;G7GWt4GyabL;yskHIZfPBGI;NemKrJlzLNw;CEOdQKiLDqW;LM5jVLeTcnx;g7zIveQf62e;kbcIamJFF5s;Du775iydpIZ;yZqNc0R4tcS;aofpz2wE63w;tcjeZznjZEb;cqxt4IUdb6X;Vu2n82XE3eg;xs72RLNLhLJ;dWHdSSJqD9B';
const national = 'DcGhhRsspFX';
const meta = { dimensions: { dx: ids, pe: ['2026', '2021', '2022', '2023', '2024', '2025'], ou: [national] },
    items: { [national]: { name: 'Philippines' } } };
const columns = ['dx', 'pe', 'value', 'numerator', 'denominator', 'factor', 'multiplier', 'divisor'];
const report = (columns, rows, metaData) => ({ headers: columns.map(name => ({ name })), rows, metaData });
const sample = report(columns, ids.map(id => [id, '2026', '1.0', '', '', '', '', '']), meta);
const emptyRates = report(['dx', 'pe', 'ou', 'value'], []);
const ones = Object.fromEntries(countFields.map(key => [key, 1]));
const distinct = report(['numerator', 'value', 'dx', 'pe'],
    ids.map((id, i) => ['999', String(i), id, '2026']).reverse(), meta);
const shared = { DHIS2_BASE_URL: 'https://pmnpis.org.ph/app/api/', DHIS2_USERNAME: 'fixture', DHIS2_PASSWORD: 'fixture' };
beforeEach(t => { t.mock.method(Date.prototype, 'getFullYear', () => 2026); });

async function run(t, { counts = sample, rates = emptyRates, units = [], query = '', config = shared } = {}) {
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (input, options) => {
        calls.push(String(input));
        assert.equal(options.redirect, 'error');
        const url = new URL(input);
        if (url.pathname.endsWith('/organisationUnits.json')) return Response.json({ organisationUnits: units });
        const data = url.searchParams.has('aggregationType') ? rates : counts;
        return data instanceof Response ? data : Response.json(data);
    });
    const res = { writeHead(status) { this.status = status; }, end(json) { this.body = JSON.parse(json); } };
    await serveNutritionSensitive({ method: 'GET', url: `/api/dhis2/nutrition-sensitive?${query}` }, res, config);
    return { status: res.status, ...res.body, calls };
}

test('matches the supplied count URL exactly and reads the 27 Philippines observations as counts', async t => {
    const { status, source, period, ou, values, calls } = await run(t);
    assert.equal(status, 200);
    assert.equal(source, 'dhis2');
    assert.equal(period, '2026');
    assert.deepEqual(ou, { scope: 'user', id: national, name: 'Philippines' });
    assert.equal(calls[0], expectedUrl);
    assert.equal(Object.keys(values).length, 27);
    assert.deepEqual(values, ones);
    assert.equal(calls.length, 2);
    const q = new URL(calls[1]).searchParams;
    assert.deepEqual(q.getAll('dimension'), [`dx:${rateIds}`, 'pe:THIS_YEAR', `ou:${national}`]);
    assert.equal(q.get('aggregationType'), 'AVERAGE');
    assert.equal(q.get('ouMode'), 'THIS_AND_DESCENDANTS');
});

test('maps each UID independently of row and column order; zero is a reported count', async t => {
    const { values } = await run(t, { counts: distinct });
    assert.deepEqual(values, Object.fromEntries(countFields.map((key, i) => [key, i])));
});

test('year selection never combines years, fills blanks from numerator cells, or treats metadata as counts', async t => {
    const counts = report(['pe', 'dx', 'numerator', 'value'], [
        ['2024', ids[0], '', '41'], ['2025', ids[1], '', '0'], ['2026', ids[0], '99', ' '],
        ['2026', 'notRequested', '', '8'], ['2027', ids[0], '', '70'], ['2020', ids[0], '', '20'],
    ], meta);
    const rates = report(['ou', 'dx', 'value', 'pe'], [[national, 'G7GWt4GyabL', '7.5', '2025'],
        [national, 'G7GWt4GyabL', '80', '2026'], ['otherUnit', 'G7GWt4GyabL', '90', '2025']]);
    const latest = await run(t, { counts, rates });
    assert.equal(latest.period, '2025');
    assert.deepEqual(latest.values, { wash_sanitation_mgt: 0, pctSanitation: 7.5 });
    assert.ok(new URL(latest.calls[1]).searchParams.getAll('dimension').includes('pe:2025'));
    const exact = await run(t, { counts, query: 'year=2024' });
    assert.equal(exact.period, '2024');
    assert.deepEqual(exact.values, { wash_safe_water: 41 });
    const absent = await run(t, { counts, query: 'year=2026' });
    assert.equal(absent.period, null);
    assert.deepEqual(absent.values, {});
});

test('filters the count query to the selected unit and year; unresolved places never return national counts', async t => {
    const regionId = 'spXTh9hs5dz';
    const counts = report(['dx', 'value', 'pe'], [[ids[26], '4', '2023']]);
    const region = await run(t, { counts, query: 'year=2023&scope=region&code=0300000000' });
    assert.equal(region.calls[0], expectedUrl.replace('THIS_YEAR%3BLAST_5_YEARS', '2023').replace('USER_ORGUNIT', regionId));
    assert.equal(region.ou.id, regionId);
    assert.deepEqual(region.values, { ip_eccdc: 4 });
    const query = 'year=2023&scope=municipality&code=0301401000';
    const local = await run(t, { query, counts, units: [{ id: 'localUnit', name: 'Selected municipality' }] });
    assert.equal(new URL(local.calls[0]).searchParams.get('level'), '4');
    assert.equal(new URL(local.calls[1]).searchParams.get('filter'), 'ou:localUnit');
    assert.deepEqual(local.ou, { scope: 'municipality', id: 'localUnit', name: 'Selected municipality' });
    assert.deepEqual(local.values, { ip_eccdc: 4 });
    const unresolved = await run(t, { query });
    assert.equal(unresolved.calls.length, 1);
    assert.equal(unresolved.ou, null);
    assert.deepEqual(unresolved.values, {});
});

test('failed or mismatched percentages leave counts intact; an unambiguous zero rate remains a rate', async t => {
    t.mock.method(console, 'warn', () => {});
    for (const rates of [new Response('', { status: 403 }), report(['dx', 'pe', 'value'], [['dWHdSSJqD9B', '2026', '91']],
        { dimensions: { ou: ['otherUnit'] } })]) {
        const result = await run(t, { rates });
        assert.equal(result.status, 200);
        assert.deepEqual(result.values, ones);
    }
    const ratesOnly = await run(t, { counts: report(columns, [], meta), rates: report(['pe', 'dx', 'value', 'ou'],
        [['2026', 'xs72RLNLhLJ', '0', national]]) });
    assert.equal(ratesOnly.period, '2026');
    assert.deepEqual(ratesOnly.values, { pctMunIPCoverage: 0 });
});

test('uses the Nutrition-Sensitive configuration only for this report and never joins another instance', async t => {
    const other = { ...shared, DHIS2_BASE_URL: 'https://other.invalid/api' };
    const unconfigured = await run(t, { config: other });
    assert.equal(unconfigured.status, 503);
    assert.deepEqual(unconfigured.calls, []);
    const configured = await run(t, { config: { ...other, DHIS2_NUTRITION_SENSITIVE_USERNAME: 'fixture',
        DHIS2_NUTRITION_SENSITIVE_PASSWORD: 'fixture' } });
    assert.deepEqual(configured.calls, [expectedUrl]);
    assert.deepEqual(configured.values, ones);
});

test('renders the reported counts with the correct units; no percentages are inferred from enrollment or household counts', async t => {
    const vite = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)), configFile: false, envDir: false, appType: 'custom',
        server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
        esbuild: { jsx: 'automatic' },
    });
    t.after(() => vite.close());
    const { NutritionSensitiveView } = await vite.ssrLoadModule('/src/components/dashboards/NutritionSensitiveWidget.jsx');
    const markup = (analytics, year) => renderToStaticMarkup(createElement(NutritionSensitiveView, { analytics, year }));
    const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/\s+/g, ' ').trim();
    const render = (analytics, year) => text(markup(analytics, year));
    const sampleHtml = markup(await run(t));
    assert.equal((sampleHtml.match(/>1<\//g) ?? []).length, 27);
    assert.doesNotMatch(text(sampleHtml), /\d%/);
    const distinctText = render(await run(t, { counts: distinct }));
    assert.match(distinctText, /Philippines · Latest reported year: 2026/);
    assert.match(distinctText, /Households with a safe water supply 0/);
    assert.match(distinctText, /Total enrolled \(ages 2 to <5\) 10 Ages 2 to <4 11 Ages 4 to <5 12 Ages 3 to <5 13/);
    assert.match(distinctText, /Barangays with day care centers 14/);
    assert.match(distinctText, /Renovated day care centers 17 Barangays with child development workers 18/);
    assert.match(distinctText, /Women with access to ECCD services 25 Households with access to ECCD services 26/);
    assert.doesNotMatch(distinctText, /\d%/);
    const sparseText = render(await run(t, { query: 'year=2026', counts: report(columns, [[ids[11], '2026', '0']], meta),
        rates: report(['dx', 'pe', 'ou', 'value'], [['tcjeZznjZEb', '2026', national, '100'],
            ['xs72RLNLhLJ', '2026', national, '0']]) }), '2026');
    assert.match(sparseText, /Philippines · Reporting year: 2026/);
    assert.match(sparseText, /Ages 2 to <4 0 \(100%\) Ages 4 to <5 No Available Data/);
    assert.match(sparseText, /Municipal IP Coverage 0%/);
    assert.match(render({ message: 'No Available Data' }), /No Available Data$/);
});
