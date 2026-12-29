import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { serveServiceDelivery } from '../API/service-delivery.js';

// Reference data transcribed from the user's count export, independently of the handler.
const expectedUrl = 'https://pmnpis.org.ph/app/api/analytics.json?dimension=dx%3AfphU0NAtkgR.l2y7l70HypI%3BfphU0NAtkgR.oZ1caF6u01l%3BfphU0NAtkgR.HWvoYYiVdFv%3BfphU0NAtkgR.xcUNfnwAZVs%3BfphU0NAtkgR.Yvi6OllWmx4%3BfphU0NAtkgR.y4dhMlV6pPW%3BfphU0NAtkgR.kYYN001WZ2n%3BfphU0NAtkgR.qMLIRxf6dK6%3BfphU0NAtkgR.QXtTz3ceu5U%3BfphU0NAtkgR.S9fRHnAzgSR%3BfphU0NAtkgR.OzWoJQgOqSh%3BfphU0NAtkgR.ZHFtC8HOIl9%3BfphU0NAtkgR.WhmY8E41YdD%3BfphU0NAtkgR.YXzbiknQJxd%3BfphU0NAtkgR.cLdNXDVgYYR%3BfphU0NAtkgR.nYGL01mAZLn%3BfphU0NAtkgR.pnXiozj6qJW%3BfphU0NAtkgR.Fn1ttzWMPPq%3BfphU0NAtkgR.T6N5tbEFJHb%3BfphU0NAtkgR.YwOFciVkIXL&dimension=pe%3ATHIS_YEAR%3BLAST_5_YEARS&showHierarchy=false&hierarchyMeta=false&includeMetadataDetails=true&includeNumDen=true&skipRounding=false&completedOnly=false&outputIdScheme=UID&filter=ou%3AUSER_ORGUNIT';
const ids = new URL(expectedUrl).searchParams.get('dimension').slice(3).split(';');
const names = ['deliveries', 'liveBirths', 'lbw', 'fbd', 'ifaComplete', 'mmsComplete', 'calciumComplete',
    'earlyBF', 'exclusiveBF', 'continued1yr', 'va611', 'va1259', 'mnp6_11', 'mnp_12_23',
    'samAdm', 'samCured', 'mamAdm', 'mamCured', 'samCases', 'mamCases'];
const national = 'DcGhhRsspFX';
const meta = { dimensions: { dx: ids, pe: ['2026', '2021', '2022', '2023', '2024', '2025'], ou: [national] },
    items: { [national]: { name: 'Philippines' } } };
const cols = ['dx', 'pe', 'value', 'numerator', 'denominator', 'factor', 'multiplier', 'divisor'];
const payload = (columns, rows, metaData) => ({ headers: columns.map(name => ({ name })), rows, metaData });
const sample = payload(cols, ids.map(id => [id, '2026', '1.0', '', '', '', '', '']), meta);
const noRates = payload(['dx', 'pe', 'ou', 'value'], []);
const shared = { DHIS2_BASE_URL: 'https://pmnpis.org.ph/app/api/', DHIS2_USERNAME: 'example', DHIS2_PASSWORD: 'example' };
beforeEach(t => { t.mock.method(Date.prototype, 'getFullYear', () => 2026); });

async function run(t, { counts = sample, rates = noRates, query = '', units = [], config = shared, method = 'GET' } = {}) {
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (input, init) => {
        const url = new URL(input);
        calls.push(url);
        assert.equal(init.redirect, 'error');
        if (url.pathname.endsWith('/organisationUnits.json')) return Response.json({ organisationUnits: units });
        const data = url.searchParams.has('aggregationType') ? rates : counts;
        return data instanceof Response ? data : Response.json(data);
    });
    const res = { setHeader() {}, writeHead(status) { this.status = status; }, end(json) { this.body = JSON.parse(json); } };
    await serveServiceDelivery({ method, url: `/api/dhis2/service-delivery?${query}` }, res, config);
    return { status: res.status, ...res.body, calls };
}

test('matches the count URL byte for byte and maps all 20 numeric ones in the supplied report', async t => {
    const { status, period, values, ou, calls } = await run(t);
    assert.equal(status, 200);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].href, expectedUrl);
    assert.equal(period, '2026');
    assert.deepEqual(ou, { id: national, scope: 'user', name: 'Philippines' });
    assert.deepEqual(values, Object.fromEntries(names.map(field => [field, 1])));
    // The existing ten-indicator percentage request is not the count request.
    const q = calls[1].searchParams;
    assert.deepEqual(q.getAll('dimension'), [
        'dx:XISlXGclASa;FPMNkPeABko;HEkJRhAopoP;mtBQ8YG5q1C;W1e61gxLOYx;HFrZ0DpMBK7;bvxu2R90NFp;mzue4vY0bph;x2hsFL0bHMJ;UItF9ZqDUQ1',
        'pe:THIS_YEAR', `ou:${national}`]);
    assert.equal(q.get('aggregationType'), 'AVERAGE');
    assert.equal(q.get('ouMode'), 'THIS_AND_DESCENDANTS');
});

test('distinct counts with reordered headers and shuffled rows expose swapped mappings or off-by-one columns', async t => {
    const counts = payload(['factor', 'value', 'pe', 'dx', 'numerator'],
        ids.map((id, i) => ['100', String(i), '2026', id, '999']).reverse(), meta);
    const { status, values } = await run(t, { counts });
    assert.equal(status, 200);
    assert.deepEqual(values, Object.fromEntries(names.map((field, i) => [field, i])));
});

test('selects one latest year with reported counts and joins only matching year/unit percentages', async t => {
    const counts = payload(cols, [
        [ids[0], '2024', '40', '', '', '', '', ''], [ids[1], '2025', '0', '', '', '', '', ''],
        [ids[3], '2026', ' ', '88', '100', '', '', ''], ['notRequested', '2026', '321', '', '', '', '', ''],
        [ids[0], '2027', '700', '', '', '', '', ''], [ids[0], '2020', '200', '', '', '', '', ''],
    ], meta);
    const rates = payload(['value', 'ou', 'pe', 'dx'], [
        ['7.5', national, '2025', 'FPMNkPeABko'], ['30', national, '2026', 'FPMNkPeABko'],
        ['40', 'anotherUnit', '2025', 'FPMNkPeABko'], ['55', national, '2025', ids[0]],
    ]);
    const latest = await run(t, { counts, rates });
    assert.equal(latest.period, '2025');
    assert.deepEqual(latest.values, { liveBirths: 0, pctLbw: 7.5 });
    assert.ok(latest.calls[1].searchParams.getAll('dimension').includes('pe:2025'));
    const missing = await run(t, { counts, query: 'year=2026' });
    assert.equal(missing.period, null);
    assert.deepEqual(missing.values, {});
    assert.ok(missing.calls.every(url => url.searchParams.getAll('dimension').includes('pe:2026')));
});

test('the three tabs render the count fields; admission cards are not the identified-case chart', async t => {
    const vite = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)), configFile: false, envDir: false, appType: 'custom',
        server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
        esbuild: { jsx: 'automatic' }, plugins: [{ name: 'capture-chart-inputs', transform(_src, id) {
            if (id.endsWith('/components/ReportedChart.jsx')) return 'export const Bar = ({data}) => JSON.stringify(data.datasets[0].data);';
        } }],
    });
    t.after(() => vite.close());
    const { ServiceDeliveryView } = await vite.ssrLoadModule('/src/components/dashboards/ServiceDeliveryWidgets.jsx');
    const counts = payload(cols, ids.map((id, i) => [id, '2026', String(i), '', '', '', '', '']), meta);
    const analytics = await run(t, { counts });
    const render = activeTab => renderToStaticMarkup(createElement(ServiceDeliveryView, { analytics, activeTab }))
        .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const maternal = render('maternal');
    assert.match(maternal, /Philippines · Latest reported year: 2026/);
    assert.match(maternal, /Total Deliveries 0 Live Births 1 Low Birth Weight 2 Facility-Based Delivery 3/);
    assert.match(maternal, /Maternal Services Overview \[0,1,2,3\]/);
    const infant = render('infant');
    assert.match(infant, /Exclusive Breastfeeding \(6 months\) 8 Complementary feeding with breastfeeding from 6 months 9/);
    assert.doesNotMatch(infant, /\d%/); // No invented population denominators.
    const pimam = render('pimam');
    assert.match(pimam, /SAM Admissions 14/);
    assert.match(pimam, /MAM Admissions 16/);
    assert.match(pimam, /PIMAM Performance \[18,15,19,17\]/);
});

test('explicit region and year change only the requested count filters; older and foreign rows are ignored', async t => {
    const region = 'spXTh9hs5dz';
    const counts = payload(['dx', 'pe', 'ou', 'value'], [[ids[14], '2023', region, '3'],
        [ids[18], '2023', region, '11'], [ids[14], '2026', region, '7'], [ids[14], '2023', national, '30']]);
    const result = await run(t, { counts, query: 'scope=region&code=0300000000&year=2023' });
    assert.equal(result.status, 200);
    assert.deepEqual(result.values, { samAdm: 3, samCases: 11 });
    assert.equal(result.period, '2023');
    assert.equal(result.ou.id, region);
    assert.equal(result.calls[0].href, expectedUrl.replace('THIS_YEAR%3BLAST_5_YEARS', '2023').replace('USER_ORGUNIT', region));
});

test('local lookups use the count instance; unresolved and invalid selections never fall back to national data', async t => {
    for (const [scope, level] of [['province', '3'], ['municipality', '4']]) {
        const query = `scope=${scope}&code=0301400000&year=2024`;
        const local = await run(t, { counts: payload(cols, [[ids[0], '2024', '7', '', '', '', '', '']]),
            query, units: [{ id: 'localUnit', name: 'Selected area' }] });
        assert.equal(local.calls[0].origin + local.calls[0].pathname, 'https://pmnpis.org.ph/app/api/organisationUnits.json');
        assert.equal(local.calls[0].searchParams.get('level'), level);
        assert.equal(local.calls[1].searchParams.get('filter'), 'ou:localUnit');
        assert.deepEqual(local.ou, { id: 'localUnit', scope, name: 'Selected area' });
        assert.deepEqual(local.values, { deliveries: 7 });
        const missing = await run(t, { query });
        assert.equal(missing.calls.length, 1);
        assert.equal(missing.ou, null);
        assert.deepEqual(missing.values, {});
    }
    for (const query of ['year=no', 'scope=region&code=x', 'code=0301400000']) {
        const invalid = await run(t, { query });
        assert.equal(invalid.status, 400);
        assert.equal(invalid.calls.length, 0);
    }
});

test('a rate-only observation is not a count; failed or differently scoped rates cannot erase valid counts', async t => {
    const onlyRate = await run(t, { counts: payload(cols, [], meta), query: 'year=2025',
        rates: payload(['dx', 'ou', 'pe', 'value'], [['UItF9ZqDUQ1', national, '2025', '0']]) });
    assert.deepEqual(onlyRate.values, { pctMamCured: 0 });
    assert.equal(onlyRate.period, '2025');
    t.mock.method(console, 'warn', () => {});
    for (const rates of [new Response('', { status: 403 }), payload(['dx', 'pe', 'value'], [['UItF9ZqDUQ1', '2026', '81']],
        { dimensions: { ou: ['notTheAssignedUnit'] } })]) {
        const result = await run(t, { rates });
        assert.equal(result.status, 200);
        assert.deepEqual(result.values, Object.fromEntries(names.map(field => [field, 1])));
    }
    const multiple = await run(t, { counts: { ...sample, metaData: { dimensions: { ou: ['a', 'b'] } } } });
    assert.equal(multiple.calls.length, 1); // No unverified national percentage overlay on this aggregate.
    assert.equal(multiple.ou.name, 'a, b');
});

test('origin-bound authentication, invalid count responses and conflicting observations do not produce plausible data', async t => {
    const other = { ...shared, DHIS2_BASE_URL: 'https://other.invalid/app/api' };
    for (const config of [other, { ...other, DHIS2_SERVICE_DELIVERY_USERNAME: 'incomplete' }]) {
        const blocked = await run(t, { config });
        assert.equal(blocked.status, 503);
        assert.equal(blocked.calls.length, 0);
    }
    const dedicated = await run(t, { config: { ...other,
        DHIS2_SERVICE_DELIVERY_USERNAME: 'counts', DHIS2_SERVICE_DELIVERY_PASSWORD: 'test-only' } });
    assert.equal(dedicated.status, 200);
    assert.deepEqual(dedicated.calls.map(String), [expectedUrl]);
    t.mock.method(console, 'warn', () => {});
    for (const counts of [new Response('', { status: 401 }), {}, payload(['dx', 'pe', 'numerator'], []),
        payload(cols, [[ids[0], '2026', '1'], [ids[0], '2026', '9']], meta)]) {
        const bad = await run(t, { counts });
        assert.equal(bad.status, 502);
        assert.equal(bad.values, undefined);
        assert.equal(bad.calls.length, 1);
    }
});
