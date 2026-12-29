import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { serveDemographicSocioEconomic } from '../API/demographic-socio-economic.js';

// Both user-supplied URLs and every source row. Only unused metadata is omitted.
const examples = JSON.parse(readFileSync(new URL('./fixtures/demographics-reports.json', import.meta.url), 'utf8'));
const POP = 'fphU0NAtkgR.d6zc8wIlQsC', HH = 'fphU0NAtkgR.xbtRzC2dbDU';
const GIDA = 'fphU0NAtkgR.Kxta54gyCZJ', GIDA_PCT = 'm38bqTzV86S';
const columns = ['dx', 'pe', 'value', 'numerator', 'denominator', 'factor', 'multiplier', 'divisor'];
const payload = (rows = [], names = columns, metaData) => ({ headers: names.map(name => ({ name })), rows, metaData });
const meta = (units, periods = []) => ({ dimensions: { ou: Object.keys(units), pe: periods },
    items: Object.fromEntries(Object.entries(units).map(([id, name]) => [id, { name }])) });
const baseConfig = { DHIS2_BASE_URL: 'https://pmnpis.org.ph/api', DHIS2_USERNAME: 'fixture', DHIS2_PASSWORD: 'fixture' };

// No network or real credentials. Dispatch by request content, not arrival order.
function setup(t, reports = examples.map(e => e.payload), lookup = { organisationUnits: [] }) {
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (input, options) => {
        const url = new URL(input);
        calls.push({ url, options });
        if (url.pathname.endsWith('/organisationUnits.json')) return Response.json(lookup);
        assert.ok(url.pathname.endsWith('/analytics.json'));
        const firstUid = url.searchParams.getAll('dimension').find(d => d.startsWith('dx:')).slice(3).split(';')[0];
        const report = reports[firstUid === POP ? 0 : 1];
        return typeof report === 'function' ? report() : Response.json(report);
    });
    async function request(query = '', overrideConfig = {}, method = 'GET') {
        const res = {
            writeHead(status, headers) { this.status = status; this.headers = headers; },
            end(body) { this.body = JSON.parse(body); }, setHeader(key, value) { this[key] = value; },
        };
        await serveDemographicSocioEconomic({ method, url: `/api/dhis2/demographic-socio-economic?${query}` }, res,
            { ...baseConfig, ...overrideConfig });
        return res;
    }
    return { calls, request };
}

test('matches both supplied URLs, maps the sample values, and counts the overlapping GIDA row only once', async t => {
    const { calls, request } = setup(t);
    const { status, body } = await request();
    assert.equal(status, 200);
    assert.equal(calls.length, 2);
    for (const [i, call] of calls.entries()) {
        const expected = new URL(examples[i].url);
        assert.equal(call.url.origin + call.url.pathname, expected.origin + expected.pathname);
        // Includes the exact ordered dx lists, relative periods, OU filter, and absence of aggregation overrides.
        assert.deepEqual([...call.url.searchParams], [...expected.searchParams]);
        assert.equal(call.options.headers.Accept, 'application/json');
        assert.match(call.options.headers.Authorization, /^Basic /);
    }
    assert.deepEqual(body.ou, { id: 'DcGhhRsspFX', name: 'Philippines', scope: 'user' });
    assert.equal(body.source, 'dhis2');
    assert.equal(body.period, '2026');
    assert.deepEqual(body.values, {
        totalPop: 63792, totalHH: 18450, totalBrgys: 116, avgPoverty: 5.77, pop059: 2, popPLW: 2, popIP: 2, popWRA: 8,
        rhuCount: 10, bhsCount: 10, phlCount: 10, nonphlCount: 10, edcCount: 10, dccCount: 10,
        brgyGida: 9, brgyMount: 17, brgyIsland: 21, brgyHrisk: 6, pop06m: 909, pop611m: 782, pop1223m: 63801,
        pop24m: 10, pop4yr: 10, primaryTotal: 20, birthingTotal: 20, childhoodTotal: 20, regularIndicator: 69,
    }); // No GIDA percentage, income figures or household average were reported.
});

test('All Years picks one latest reported year across BOTH reports without borrowing or summing prior years', async t => {
    const metadata = meta({ unitA: 'Assigned area' }, ['2026', '2024', '2025']);
    const { request } = setup(t, [payload([
        [POP, '2026', ' '], ['XpzTHfVYnMT', '2026', '50'], [POP, '2024', '800'], [HH, '2024', '80'],
    ], columns, metadata), payload([[GIDA, '2025', '0'], [GIDA_PCT, '2024', '1.5']])]);
    const { body } = await request();
    assert.equal(body.period, '2025'); // The only known reported observation in 2025 is zero.
    assert.equal(body.values.brgyGida, 0);
    for (const key of ['totalPop', 'totalHH', 'brgyGidaPct']) assert.ok(!(key in body.values));
    assert.equal(body.values.regularIndicator, null);
    assert.equal(body.ou.name, 'Assigned area');
});

test('an explicit year is sent to both reports; unexpected years never fill an empty selection', async t => {
    const { calls, request } = setup(t, [payload([[POP, '2024', '8'], [POP, '2025', '42'], [HH, '2025', '2']]), payload()]);
    let result = await request('year=2024');
    assert.equal(result.body.period, '2024');
    assert.equal(result.body.values.totalPop, 8);
    assert.ok(!('totalHH' in result.body.values));
    result = await request('year=2023');
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.values, {});
    assert.equal(result.body.period, null);
    assert.deepEqual(calls.map(({ url }) => url.searchParams.getAll('dimension')[1]), ['pe:2024', 'pe:2024', 'pe:2023', 'pe:2023']);
});

test('metadata, blanks, numerator-only values and unmapped indicators do not create measurements', async t => {
    const { request } = setup(t, [payload([
        [HH, '2025', '  ', '22'], [POP, '2025', null, '7'], ['LHOgz4ptZ53', '2025', '90'],
    ], columns, meta({ unitB: 'Area B' }, ['2025'])), payload([[GIDA_PCT, '2025', 'not numeric', '9']])]);
    const { status, body } = await request();
    assert.equal(status, 200);
    assert.equal(body.ou.name, 'Area B');
    assert.equal(body.period, null);
    assert.deepEqual(body.values, {});
});

test('reads independently reordered columns, filters region rows, and keeps a reported zero percentage', async t => {
    const uid = 'spXTh9hs5dz';
    const { calls, request } = setup(t, [
        payload([['123', '301', HH, '2025', uid], ['99', '999', POP, '2025', 'wrong']], ['numerator', 'value', 'dx', 'pe', 'ou']),
        payload([['2025', GIDA, '7', '88'], ['2025', GIDA_PCT, '0', '9']], ['pe', 'dx', 'value', 'denominator']),
    ]);
    const { status, body } = await request('year=2025&scope=region&code=0300000000');
    assert.equal(status, 200);
    assert.equal(body.values.totalHH, 301);
    assert.ok(!('totalPop' in body.values));
    assert.equal(body.values.brgyGida, 7);
    assert.equal(body.values.brgyGidaPct, 0);
    assert.deepEqual(body.ou, { id: uid, name: 'Region III (Central Luzon)', scope: 'region' });
    assert.equal(calls.length, 2);
    assert.ok(calls.every(({ url }) => url.searchParams.get('filter') === `ou:${uid}` && !url.searchParams.has('ouMode')));
});

for (const [scope, level] of [['province', '3'], ['municipality', '4']]) {
    test(`${scope} lookup uses the report base and both reports use the selected UID, never USER_ORGUNIT`, async t => {
        const { calls, request } = setup(t, [payload([[POP, '2025', '4']]), payload()],
            { organisationUnits: [{ id: 'unitA', name: 'Selected area' }] });
        const { status, body } = await request(`scope=${scope}&code=0301400000`);
        assert.equal(status, 200);
        assert.equal(body.values.totalPop, 4);
        assert.deepEqual(body.ou, { id: 'unitA', name: 'Selected area', scope });
        const [{ url: lookup }, ...reports] = calls;
        assert.equal(lookup.origin + lookup.pathname, 'https://pmnpis.org.ph/app/api/organisationUnits.json');
        assert.equal(lookup.searchParams.get('level'), level);
        assert.equal(lookup.searchParams.get('filter'), 'code:in:[0301400000,301400000]');
        assert.equal(reports.length, 2);
        assert.ok(reports.every(({ url }) => url.searchParams.get('filter') === 'ou:unitA'));
    });
}

test('unknown locations and invalid inputs never fall back to a broader report', async t => {
    const { calls, request } = setup(t, []);
    for (const query of ['year=not-a-year', 'scope=municipality&code=invalid', 'code=0300000000']) {
        assert.equal((await request(query)).status, 400);
    }
    assert.equal((await request('', {}, 'POST')).status, 405);
    const missing = await request('scope=region&code=1900000000');
    assert.deepEqual(missing.body, { source: 'dhis2', period: null, ou: null, values: {} });
    assert.equal(calls.length, 0);
    const unresolved = await request('scope=province&code=1000000000');
    assert.equal(unresolved.status, 200);
    assert.equal(unresolved.body.period, null);
    assert.equal(calls.length, 1); // Lookup only.
});

test('labels the actual assigned units from response metadata, not a fixed national label', async t => {
    const first = meta({ unitB: 'Area B', unitA: 'Area A' });
    const second = meta({ unitA: 'Area A', unitB: 'Area B' });
    const { request } = setup(t, [payload([[POP, '2025', '5']], columns, first), payload([], columns, second)]);
    const { status, body } = await request();
    assert.equal(status, 200);
    assert.deepEqual(body.ou, { scope: 'user', name: 'Area A, Area B' });
});

test('does not combine reports for different locations or duplicate values that disagree', async t => {
    t.mock.method(console, 'warn', () => {});
    for (const reports of [
        [payload([[GIDA, '2025', 9]]), payload([[GIDA, '2025', 10]])],
        [payload([[POP, '2025', 1]], columns, meta({ unitA: 'Area A' })), payload([], columns, meta({ unitB: 'Area B' }))],
    ]) {
        const { request } = setup(t, reports);
        assert.equal((await request()).status, 502);
    }
});

test('an upstream 409 that persists is a failure, never a partially populated or empty success', async t => {
    const warn = t.mock.method(console, 'warn', () => {});
    let attempts = 0;
    const { request } = setup(t, [payload([[POP, '2025', 1]]), () => {
        attempts++;
        return new Response('private upstream details', { status: 409 });
    }]);
    const res = await request();
    assert.equal(res.status, 502);
    assert.equal(res.headers['Cache-Control'], 'no-store');
    assert.deepEqual(res.body, { error: 'DHIS2 analytics unavailable' });
    assert.equal(attempts, 3);
    const message = warn.mock.calls.at(-1).arguments.join(' ');
    assert.match(message, /Report 2: HTTP 409/);
    assert.doesNotMatch(message, /private upstream details|fixture/);
});

test('an invalid success payload is an error (not No Available Data), including a missing value header', async t => {
    t.mock.method(console, 'warn', () => {});
    for (const bad of [() => new Response('<html>login</html>'), {}, payload([[POP, '2025', '7']], ['dx', 'pe', 'numerator'])]) {
        const { request } = setup(t, [bad, payload()]);
        assert.equal((await request()).status, 502);
    }
});

test('never sends another host’s shared credentials and supports an explicit dashboard-only connection', async t => {
    const { calls, request } = setup(t, [payload(), payload()]);
    const otherHost = { DHIS2_BASE_URL: 'https://other.invalid/api' };
    for (const cfg of [otherHost, { ...otherHost, DHIS2_DEMOGRAPHICS_USERNAME: 'dedicated' },
        { DHIS2_DEMOGRAPHICS_BASE_URL: 'http://pmnpis.org.ph/app/api' }]) {
        assert.equal((await request('', cfg)).status, 503);
    }
    assert.equal(calls.length, 0);
    assert.equal((await request('', { ...otherHost, DHIS2_DEMOGRAPHICS_BASE_URL: 'https://dashboard.invalid/demo/api/',
        DHIS2_DEMOGRAPHICS_USERNAME: 'dedicated', DHIS2_DEMOGRAPHICS_PASSWORD: 'test-only',
    })).status, 200);
    assert.equal(calls.length, 2);
    assert.ok(calls.every(({ url, options }) => url.origin + url.pathname === 'https://dashboard.invalid/demo/api/analytics.json'
        && options.redirect === 'error' && options.headers.Authorization === `Basic ${Buffer.from('dedicated:test-only').toString('base64')}`));
});
