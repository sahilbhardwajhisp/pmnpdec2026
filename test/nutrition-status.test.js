import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { serveNutritionStatus } from '../API/nutrition-status.js';

// The URLs and all 13 rows came from the two Nutrition Status reports, not from the handler.
const [countExample, pctExample] = JSON.parse(readFileSync(new URL('./fixtures/nutrition-status-reports.json', import.meta.url), 'utf8'));
const shared = { DHIS2_BASE_URL: 'https://pmnpis.org.ph/other/api', DHIS2_USERNAME: 'fixture', DHIS2_PASSWORD: 'fixture' };
// Freeze the reporting year, so the six-year export is still testable in future years.
beforeEach(t => { t.mock.method(Date.prototype, 'getFullYear', () => 2026); });

// Older export: the indicator numerator and denominator are usable as count fallbacks.
const columns = ['dx', 'pe', 'value', 'numerator', 'denominator'];
const rows = [
    ['J8JZw8I6x9K', '2026', '12.57', '10411.0', '82837.0'],
    ['TuNwUX14NFy', '2026', '76.2', '63123.0', '82837.0'],
    ['ZS4DNYsjHoR', '2026', '76.44', '63322.0', '82837.0'],
    ['kO5bMUukcGC', '2026', '9.89', '8193.0', '82837.0'],
    ['zsDpL8uRYec', '2026', '408.33', '58110.0', '14231.0'],
    ['Qukygje8jIQ', '2026', '11.36', '1616.0', '14231.0'],
    ['PJRuLRVX1K0', '2026', '65.74', '9355.0', '14231.0'],
    ['FiGx9kWLcNh', '2026', '49.35', '7023.0', '14231.0'],
];
const payload = (names, rows, metaData) => ({ headers: names.map(name => ({ name })), rows, metaData });
const meta = units => ({ dimensions: { ou: Object.keys(units) }, items: Object.fromEntries(
    Object.entries(units).map(([id, name]) => [id, { name }])) });

async function run(t, indicators, counts = [], query = 'year=2026', options = {}) {
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (input, init) => {
        const url = new URL(input);
        calls.push({ url, init });
        if (url.pathname.endsWith('/organisationUnits.json')) return Response.json(options.lookup ?? { organisationUnits: [] });
        const dx = url.searchParams.getAll('dimension').find(d => d.startsWith('dx:'));
        const data = dx?.includes('GYUzBjNGbdJ')
            ? (Array.isArray(counts) ? payload(['dx', 'pe', 'value'], counts) : counts) : indicators;
        return typeof data === 'function' ? data() : Response.json(data);
    });
    const res = {
        writeHead(status, headers) { this.status = status; this.headers = headers; },
        end(body) { this.body = JSON.parse(body); }, setHeader() {},
    };
    await serveNutritionStatus({ method: options.method ?? 'GET', url: `/api/dhis2/nutrition-status?${query}` }, res,
        { ...shared, ...options.config });
    assert.equal(res.status, options.status ?? 200);
    return { ...res.body, calls, requests: calls.filter(c => c.url.pathname.endsWith('/analytics.json')).map(c => c.url.searchParams), headers: res.headers };
}

test('maps both OPT+ versions from the supplied rows without adding coverage or capping rates', async t => {
    const { values, period, requests } = await run(t, payload(columns, rows));
    assert.equal(period, '2026');
    assert.deepEqual(values, {
        stunted: 10411, pctStunting: 12.57, wasted: 63123, pctWasting: 76.2,
        underweight: 63322, pctUnderweight: 76.44, overweight: 8193, pctOverweight: 9.89, optCount: 82837,
        stuntedV2: 58110, pctStuntingV2: 408.33, wastedV2: 1616, pctWastingV2: 11.36,
        underweightV2: 9355, pctUnderweightV2: 65.74, overweightV2: 7023, pctOverweightV2: 49.35, optCountV2: 14231,
    });
    assert.equal(requests.length, 2);
    for (const p of requests) {
        assert.deepEqual(p.getAll('filter'), ['ou:USER_ORGUNIT']);
        assert.ok(p.getAll('dimension').includes('pe:2026'));
        assert.equal(p.has('aggregationType') || p.has('ouMode'), false);
    }
});

test('uses named columns, the selected region and year, and distinguishes zero from missing', async t => {
    const { values, requests } = await run(t, payload(['denominator', 'ou', 'pe', 'value', 'dx', 'numerator'], [
        ['100', 'spXTh9hs5dz', '2025', '0', 'Qukygje8jIQ', '0'],
        ['100', 'spXTh9hs5dz', '2025', '', 'm2SGSWRMJZt', null],
        ['42', 'spXTh9hs5dz', '2024', '100', 'Qukygje8jIQ', '42'],
        ['12', 'other', '2025', '100', 'Qukygje8jIQ', '12'],
    ]), [], 'year=2025&scope=region&code=0300000000');
    assert.deepEqual(values, { wastedV2: 0, pctWastingV2: 0, optCountV2: 100 });
    assert.ok(requests.every(p => p.get('filter') === 'ou:spXTh9hs5dz' && p.getAll('dimension').includes('pe:2025')));
});

test('retains standalone v1 counts where no ratio is reported and never borrows them for v2', async t => {
    const { values } = await run(t, payload(columns, [
        rows[0],
        ['Qukygje8jIQ', '2026', '9', '9', '100'],
        ['PJRuLRVX1K0', '2026', '10', '12', '120'],
    ]), [
        ['fphU0NAtkgR.QWSbexgK5gJ', '2026', '200'],
        ['fphU0NAtkgR.YgjEkEuZgdy', '2026', '150'],
        ['GYUzBjNGbdJ', '2026', '3'],
        ['prlKNHhZ1yb', '2026', '0'],
    ]);
    assert.deepEqual(values, {
        stunted: 3, pctStunting: 12.57, optCount: 200, optCountV2: 150, underweight: 0,
        wastedV2: 9, pctWastingV2: 9, underweightV2: 12, pctUnderweightV2: 10,
    }); // Conflicting v2 denominators must not replace the dedicated count total.
});

test('supports THIS_YEAR rows when no explicit year is provided', async t => {
    const { values, period, requests } = await run(t, payload([
        'dx', 'pe', 'value', 'numerator', 'denominator'
    ], [['J8JZw8I6x9K', 'THIS_YEAR', '12.5', '5', '40']]), [], '');
    assert.equal(period, String(new Date().getFullYear()));
    assert.equal(values.pctStunting, 12.5);
    assert.equal(values.stunted, 5);
    assert.equal(values.optCount, 40);
    assert.ok(requests.every(p => p.getAll('dimension').includes('pe:THIS_YEAR;LAST_5_YEARS')));
});

test('a selection with no reported figures keeps the existing empty state', async t => {
    const { values, period } = await run(t, payload(columns, []));
    assert.deepEqual(values, {});
    assert.equal(period, null);
});

test('matches both supplied URLs and all 13 sample rows, including three 200% rates and five absent rates', async t => {
    const { source, period, ou, values, calls } = await run(t, pctExample.payload, countExample.payload, '');
    assert.deepEqual(calls.map(c => c.url.href), [countExample.url, pctExample.url]);
    assert.ok(calls.every(c => c.init.redirect === 'error' && c.init.headers.Accept === 'application/json'));
    assert.equal(source, 'dhis2');
    assert.deepEqual(ou, { scope: 'user', id: 'DcGhhRsspFX', name: 'Philippines' });
    assert.equal(period, '2026');
    assert.deepEqual(values, {
        stunted: 2, wasted: 2, underweight: 2, overweight: 2,
        stuntedV2: 2, wastedV2: 2, underweightV2: 2, overweightV2: 1,
        optCount: 1, optCountV2: 1, pctWasting: 200, pctWastingV2: 200, pctUnderweightV2: 200,
    });
});

test('latest year with data is shared by both reports; blanks, metadata and out-of-window years do not win', async t => {
    const counts = [
        ['GYUzBjNGbdJ', '2024', '15'], ['GYUzBjNGbdJ', '2026', ' '], ['GYUzBjNGbdJ', '2027', '99'],
        ['fphU0NAtkgR.QWSbexgK5gJ', '2020', '77'], ['notRequested', '2026', '77'],
    ];
    const rates = payload(columns, [
        ['TuNwUX14NFy', '2024', '40', '2', '5'], ['FiGx9kWLcNh', '2025', '0', '', ''],
    ], meta({ unit1: 'Assigned province' }));
    const latest = await run(t, rates, counts, '');
    assert.equal(latest.ou.name, 'Assigned province');
    assert.equal(latest.period, '2025');
    assert.deepEqual(latest.values, { pctOverweightV2: 0 });
    const old = await run(t, rates, counts, 'year=2024');
    assert.equal(old.period, '2024');
    assert.deepEqual(old.values, { stunted: 15, wasted: 2, pctWasting: 40, optCount: 5 });
    const missing = await run(t, rates, counts, 'year=2026');
    assert.equal(missing.period, null);
    assert.deepEqual(missing.values, {});
    assert.ok(missing.requests.every(q => q.getAll('dimension')[1] === 'pe:2026'));
});

test('a count-only year wins over older percentages; conflicting denominators alone do not create a newer snapshot', async t => {
    const { period, values } = await run(t, payload(columns, [
        ['J8JZw8I6x9K', '2026', '', '', '4'], ['TuNwUX14NFy', '2026', '', '', '6'],
        ['Qukygje8jIQ', '2024', '200', '2', '1'],
    ]), [['iMZSmZ0u8RP', '2025', '1'], ['fphU0NAtkgR.YgjEkEuZgdy', '2025', '1']], '');
    assert.equal(period, '2025');
    assert.deepEqual(values, { overweightV2: 1, optCountV2: 1 }); // No inferred 100% overweight.
});

test('reads reordered count columns and does not turn factors or count-report numerators into percentages', async t => {
    const { values } = await run(t, payload(columns, []), payload(['factor', 'value', 'dx', 'numerator', 'pe'], [
        ['100', '0', 'GYUzBjNGbdJ', '8', '2025'], ['100', '', 'Xeh0z8r2ow8', '9', '2025'],
    ]), 'year=2025');
    assert.deepEqual(values, { stunted: 0 });
});

for (const [scope, level] of [['province', '3'], ['municipality', '4']]) {
    test(`resolves the selected ${scope} on the report base and scopes both queries to the resolved unit`, async t => {
        const { calls, ou, values, requests } = await run(t, payload(columns, []), [['aQDhZCgclug', '2025', 0]],
            `scope=${scope}&code=0301400000&year=2025`, { lookup: { organisationUnits: [{ id: 'unit1', name: 'Area one' }] } });
        assert.equal(calls.length, 3);
        assert.equal(calls[0].url.origin + calls[0].url.pathname, 'https://pmnpis.org.ph/app/api/organisationUnits.json');
        assert.equal(calls[0].url.searchParams.get('level'), level);
        assert.equal(calls[0].url.searchParams.get('filter'), 'code:in:[0301400000,301400000]');
        assert.deepEqual(ou, { scope, id: 'unit1', name: 'Area one' });
        assert.deepEqual(values, { underweightV2: 0 });
        assert.ok(requests.every(q => q.get('filter') === 'ou:unit1' && q.getAll('dimension')[1] === 'pe:2025'));
    });
}

test('no fallback to a national report for an unresolved or invalid selection', async t => {
    const empty = await run(t, pctExample.payload, countExample.payload, 'scope=province&code=0301400000');
    assert.equal(empty.calls.length, 1);
    assert.equal(empty.requests.length, 0);
    assert.equal(empty.ou, null);
    assert.deepEqual(empty.values, {});
    for (const query of ['year=bad', 'scope=village&code=0301400000', 'scope=region', 'code=0301400000']) {
        assert.equal((await run(t, {}, [], query, { status: 400 })).calls.length, 0);
    }
});

test('both successful reports must have the same scope; only an aggregate can describe multiple assigned units', async t => {
    t.mock.method(console, 'warn', () => {});
    const rates = payload(columns, [], meta({ b: 'B', a: 'A' }));
    const aggregated = payload(columns, [['GYUzBjNGbdJ', '2025', '3']], meta({ a: 'A', b: 'B' }));
    const good = await run(t, rates, aggregated, 'year=2025');
    assert.equal(good.ou.name, 'A, B');
    assert.deepEqual(good.values, { stunted: 3 });
    const mismatched = await run(t, rates, { ...aggregated, metaData: meta({ a: 'A' }) }, '', { status: 502 });
    assert.equal(mismatched.values, undefined);
    const perUnit = payload(['dx', 'pe', 'ou', 'value'], [['GYUzBjNGbdJ', '2025', 'a', '3']], meta({ a: 'A', b: 'B' }));
    assert.equal((await run(t, rates, perUnit, '', { status: 502 })).values, undefined);
});

test('a failed or malformed report is an error, not partial data or a successful empty snapshot', async t => {
    const warn = t.mock.method(console, 'warn', () => {});
    for (const bad of [() => new Response('private error body', { status: 403 }), () => new Response('<html>Log in</html>'),
        {}, payload(['dx', 'pe', 'numerator'], [])]) {
        const res = await run(t, bad, countExample.payload, '', { status: 502 });
        assert.equal(res.values, undefined);
        assert.equal(res.headers['Cache-Control'], 'no-store');
        assert.equal(res.error, 'DHIS2 analytics unavailable');
    }
    assert.match(warn.mock.calls[0].arguments.join(' '), /Prevalence report: HTTP 403/);
    assert.doesNotMatch(warn.mock.calls.flatMap(c => c.arguments).join(' '), /private error body|fixture/);
});

test('credentials are origin-bound; changing the Nutrition Status instance requires an explicit login pair', async t => {
    const different = { DHIS2_BASE_URL: 'https://other.invalid/api' };
    for (const config of [different, { ...different, DHIS2_NUTRITION_STATUS_USERNAME: 'nutrition' },
        { DHIS2_NUTRITION_STATUS_BASE_URL: 'http://pmnpis.org.ph/app/api' }]) {
        const result = await run(t, {}, [], '', { config, status: 503 });
        assert.equal(result.calls.length, 0);
    }
    const { calls } = await run(t, pctExample.payload, countExample.payload, '', { config: {
        ...different, DHIS2_NUTRITION_STATUS_BASE_URL: 'https://reports.invalid/nutrition/api/',
        DHIS2_NUTRITION_STATUS_USERNAME: 'nutrition', DHIS2_NUTRITION_STATUS_PASSWORD: 'test-only',
    } });
    assert.ok(calls.every(c => c.url.href.startsWith('https://reports.invalid/nutrition/api/analytics.json?') &&
        c.init.headers.Authorization === `Basic ${Buffer.from('nutrition:test-only').toString('base64')}`));
});
