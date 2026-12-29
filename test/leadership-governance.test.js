import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { serveLeadershipGovernance } from '../API/leadership-governance.js';

// Independent of the handler's mapping: supplied URL, all 35 rows and relevant metadata.
const example = JSON.parse(readFileSync(new URL('./fixtures/leadership-governance-report.json', import.meta.url), 'utf8'));
const config = { DHIS2_BASE_URL: 'https://pmnpis.org.ph/other/api', DHIS2_USERNAME: 'fixture', DHIS2_PASSWORD: 'fixture' };
const barangays = 'fphU0NAtkgR.pRPqk0ZlofS', committees = 'bnHaNO58LWc.W1GUyOJQ8S8';
const policyZero = 'dRrc8Zv5xJl.lgf8BdF62oX', monitoring = 'dRrc8Zv5xJl.Awz3KedXv0K';
const report = (rows, names = ['dx', 'pe', 'value'], metaData) => ({ headers: names.map(name => ({ name })), rows, metaData });
beforeEach(t => { t.mock.method(Date.prototype, 'getFullYear', () => 2026); });

async function run(t, data = example.report, query = '', options = {}) {
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (input, init) => {
        const url = new URL(input);
        calls.push({ url, init });
        if (url.pathname.endsWith('/organisationUnits.json')) return Response.json(options.lookup ?? { organisationUnits: [] });
        assert.ok(url.pathname.endsWith('/analytics.json'));
        return typeof data === 'function' ? data() : Response.json(data);
    });
    const res = { writeHead(status, headers) { this.status = status; this.headers = headers; },
        end(body) { this.body = JSON.parse(body); }, setHeader(key, value) { this[key] = value; } };
    await serveLeadershipGovernance({ method: options.method ?? 'GET', url: `/api/dhis2/leadership-governance?${query}` }, res,
        { ...config, ...options.config });
    assert.equal(res.status, options.status ?? 200);
    return { ...res.body, calls, headers: res.headers, allow: res.Allow };
}

test('matches the single 45-item URL and the values in all 35 rows of the Philippines report', async t => {
    const { source, period, ou, values, calls } = await run(t);
    assert.deepEqual(calls.map(c => c.url.href), [example.url]);
    const [dx, pe] = calls[0].url.searchParams.getAll('dimension');
    assert.equal(new Set(dx.slice(3).split(';')).size, 45);
    assert.equal(pe, 'pe:THIS_YEAR');
    assert.equal(calls[0].init.redirect, 'error');
    assert.equal(calls[0].init.headers.Accept, 'application/json');
    assert.equal(source, 'dhis2');
    assert.equal(period, '2026');
    assert.deepEqual(ou, { scope: 'user', id: 'DcGhhRsspFX', name: 'Philippines' });
    assert.equal(example.report.rows.length, 35);
    assert.equal(example.report.rows.filter(r => r[0] === monitoring && r[2] === '').length, 2);
    assert.deepEqual(values, {
        brgyCount: 116, bncCount: 4, lgAipResolution: 2, lgTraining: 2, lgMeetings: 2, lgMinutes: 2, lgOptReport: 2,
        lgFundsAllocated: 2, lgFundsExpended: 2, lgQuarterlyReport: 2, lgPir: 2, lgLdpIntegration: 2,
        lgSituationSection: 2, lgEnablingGovernance: 2, lgBudgetAllocation: 2, lgBudgetSource: 2, lnApBaseline: 2, lnApTargets: 2,
        policyCounts: {
            'dRrc8Zv5xJl.yS8jkX7txS8': 2, 'dRrc8Zv5xJl.UIuzw7R1fXu': 2, 'dRrc8Zv5xJl.dCqwwT7OZE5': 2,
            'dRrc8Zv5xJl.xCmpxar9zwj': 2, 'dRrc8Zv5xJl.KgHOis85AJH': 2, 'dRrc8Zv5xJl.tjyd1dztD7m': 1,
            'dRrc8Zv5xJl.lgf8BdF62oX': 0, 'dRrc8Zv5xJl.Fxv3VZaC6Pb': 1, 'dRrc8Zv5xJl.ZUe4k5mCIEB': 1,
            'dRrc8Zv5xJl.zEdGfiYxiJd': 1, 'dRrc8Zv5xJl.xelvhkhtkef': 1, 'dRrc8Zv5xJl.URzWk4sEcoe': 1,
            'dRrc8Zv5xJl.v2tH73KLrHc': 1, 'dRrc8Zv5xJl.KWgkPonpPJt': 1, 'dRrc8Zv5xJl.T4tTzhjifEH': 1,
        },
    });
});

test('filters by the requested year, not the newest nonempty row in the export', async t => {
    const mixed = report([[barangays, '2025', 99], [committees, 'THIS_YEAR', 4], [committees, '2027', 7]]);
    assert.deepEqual((await run(t, mixed)).values, { bncCount: 4 });
    const old = await run(t, mixed, 'year=2025');
    assert.equal(old.calls[0].url.searchParams.getAll('dimension')[1], 'pe:2025');
    assert.deepEqual(old.values, { brgyCount: 99 });
    const empty = await run(t, mixed, 'year=2024');
    assert.equal(empty.period, null);
    assert.deepEqual(empty.values, {});
});

test('reads named columns, filters row geography, and never treats a numerator as a value', async t => {
    const region = 'spXTh9hs5dz';
    const data = report([
        ['50', region, '2025', '0.0', policyZero], ['8', region, '2025', ' ', committees],
        ['10', 'other', '2025', '55', policyZero], ['1', region, '2026', '22', barangays],
        ['100', region, '2025', '12.3', 'EnQHRUkRRvF'], ['7', region, '2025', '2', 'ApNvWDvom9Z'],
    ], ['numerator', 'ou', 'pe', 'value', 'dx']);
    const { values, calls, ou } = await run(t, data, 'year=2025&scope=region&code=0300000000');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url.searchParams.get('filter'), `ou:${region}`);
    assert.equal(ou.scope, 'region');
    assert.deepEqual(values, { policyCounts: { [policyZero]: 0 }, pctBncFull: 12.3, bncFull: 2 });
});

test('metadata and documentation rows are not observations; duplicate numeric rows are not added', async t => {
    const noise = [[committees, '2026', '\t'], [monitoring, '2026', ''], [monitoring, '2026', ''],
        [monitoring, '2026', '2'], ['not-requested', '2026', '1']];
    const res = await run(t, report(noise, undefined, example.report.metaData));
    assert.deepEqual(res.values, {});
    assert.equal(res.period, null);
    const zero = await run(t, report([...noise, [policyZero, '2026', '0'], [policyZero, '2026', '0.0']]));
    assert.equal(zero.period, '2026');
    assert.deepEqual(zero.values, { policyCounts: { [policyZero]: 0 } });
    t.mock.method(console, 'warn', () => {});
    const conflict = await run(t, report([[policyZero, '2026', 0], [policyZero, '2026', 1]]), '', { status: 502 });
    assert.equal(conflict.values, undefined);
});

for (const [scope, level] of [['province', '3'], ['municipality', '4']]) {
    test(`resolves a ${scope} by level and code, then sends exactly one analytics request for it`, async t => {
        const { calls, ou, values } = await run(t, report([[committees, '2025', 0]]), `scope=${scope}&code=0301400000&year=2025`,
            { lookup: { organisationUnits: [{ id: 'unit1', name: 'Selected area' }] } });
        assert.equal(calls.length, 2);
        assert.equal(calls[0].url.pathname, '/app/api/organisationUnits.json');
        assert.equal(calls[0].url.searchParams.get('level'), level);
        assert.equal(calls[0].url.searchParams.get('filter'), 'code:in:[0301400000,301400000]');
        assert.deepEqual(calls[1].url.searchParams.getAll('filter'), ['ou:unit1']);
        assert.deepEqual(calls[1].url.searchParams.getAll('dimension').slice(1), ['pe:2025']);
        assert.deepEqual(ou, { id: 'unit1', name: 'Selected area', scope });
        assert.deepEqual(values, { bncCount: 0 });
    });
}

test('invalid or unresolved selections never fall back to USER_ORGUNIT', async t => {
    for (const query of ['year=no', 'year=2027', 'scope=region', 'code=0300000000', 'scope=ward&code=0300000000']) {
        assert.equal((await run(t, {}, query, { status: 400 })).calls.length, 0);
    }
    const missing = await run(t, {}, 'scope=province&code=0301400000');
    assert.equal(missing.calls.length, 1);
    assert.equal(missing.ou, null);
    assert.deepEqual(missing.values, {});
    const region = await run(t, {}, 'scope=region&code=1900000000');
    assert.equal(region.calls.length, 0);
    assert.equal(region.period, null);
    const method = await run(t, {}, '', { method: 'POST', status: 405 });
    assert.equal(method.allow, 'GET');
    assert.equal(method.calls.length, 0);
});

test('respects assigned-unit aggregates, rejects mismatched metadata and multi-unit breakdowns', async t => {
    const meta = { dimensions: { ou: ['a', 'b'] }, items: { a: { name: 'A' }, b: { name: 'B' } } };
    const aggregate = report([[barangays, '2026', '7']], undefined, meta);
    const good = await run(t, aggregate);
    assert.deepEqual(good.ou, { name: 'A, B', scope: 'user' });
    assert.deepEqual(good.values, { brgyCount: 7 });
    t.mock.method(console, 'warn', () => {});
    assert.equal((await run(t, aggregate, 'scope=region&code=0300000000', { status: 502 })).values, undefined);
    assert.equal((await run(t, report([[barangays, '2026', 7, 'a']], ['dx', 'pe', 'value', 'ou'], meta), '', { status: 502 })).values, undefined);
});

test('reported aggregates and percentages stay independent of policy counts and BNC totals', async t => {
    const rows = [['ES7tm93fGhP', '2026', 0], ['yik2LVejrFg', '2026', 3], ['os6ESkaF7ia', '2026', 7],
        ['ttkxieKzIpk', '2026', 0], ['EnQHRUkRRvF', '2026', 0]];
    const sparse = await run(t, report(rows));
    assert.deepEqual(sparse.values, { sevenPointCompleted: 0, policiesNotAdopted: 3, policiesTarget: 7, interventionsSensitive: 0, pctBncFull: 0 });
    assert.equal((await run(t, report([...rows, ['IEMgPma6WWH', '2026', 2]]))).values.interventionCount, 2);
});

test('rejects unsuccessful, malformed or login responses instead of returning an empty dashboard', async t => {
    const warn = t.mock.method(console, 'warn', () => {});
    for (const data of [() => new Response('upstream response body', { status: 403 }), () => new Response('<html>Sign in</html>'),
        {}, report([], ['dx', 'pe', 'numerator']), report([[barangays, '2026']])]) {
        const failed = await run(t, data, '', { status: 502 });
        assert.equal(failed.error, 'DHIS2 analytics unavailable');
        assert.equal(failed.values, undefined);
        assert.equal(failed.headers['Cache-Control'], 'no-store');
    }
    assert.match(warn.mock.calls[0].arguments.join(' '), /HTTP 403/);
    assert.doesNotMatch(warn.mock.calls.flatMap(c => c.arguments).join(' '), /upstream response body|Sign in|fixture/);
});

test('credentials stay server-side and on the intended HTTPS origin; never mix pairs', async t => {
    const other = { DHIS2_BASE_URL: 'https://other.invalid/api' };
    for (const cfg of [other, { DHIS2_LEADERSHIP_GOVERNANCE_USERNAME: 'report-only' },
        { DHIS2_LEADERSHIP_GOVERNANCE_BASE_URL: 'http://pmnpis.org.ph/app/api' }]) {
        assert.equal((await run(t, {}, '', { config: cfg, status: 503 })).calls.length, 0);
    }
    const { calls } = await run(t, report([]), '', { config: { ...other, DHIS2_LEADERSHIP_GOVERNANCE_BASE_URL: 'https://reports.invalid/new/api/',
        DHIS2_LEADERSHIP_GOVERNANCE_USERNAME: 'governance', DHIS2_LEADERSHIP_GOVERNANCE_PASSWORD: 'fixture-only' } });
    assert.equal(calls[0].url.origin + calls[0].url.pathname, 'https://reports.invalid/new/api/analytics.json');
    assert.equal(calls[0].init.headers.Authorization, `Basic ${Buffer.from('governance:fixture-only').toString('base64')}`);
    assert.equal(calls[0].init.redirect, 'error');
});
