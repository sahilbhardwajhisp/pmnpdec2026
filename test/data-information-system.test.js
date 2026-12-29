import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { serveDataInformationSystem } from '../API/data-information-system.js';

// Independent reference: the URL, column order, all 11 rows and location from the supplied export.
const expectedUrl = 'https://pmnpis.org.ph/app/api/analytics.json?dimension=dx%3AzCJGykEzpWT%3BnmYKMV34NPO%3BimHlvekI25s%3BT1eh7Sm74dI%3BeHpPsUCtsPH%3BfphU0NAtkgR.vNqdc3mPTWL%3BfphU0NAtkgR.TtuFPeJLAF3%3BfphU0NAtkgR.Iw7yjRxlAlo%3BfphU0NAtkgR.WHfI6QELVN0%3BfphU0NAtkgR.UU5MkPx5ASX%3BfphU0NAtkgR.vqUj3cQ6oXU%3BfphU0NAtkgR.bqAy0Tvqz0T%3BfphU0NAtkgR.RFyRu40mFbd%3BfphU0NAtkgR.AjRonSYCcTV%3BfphU0NAtkgR.lM9CtReA1zx%3BfphU0NAtkgR.RDfwdHWBViO%3BPiJWP0STueo%3BOpRat7mDHEx%3BgwP4kid7VBs%3BFpY9fSZDGtL%3BD6m478KHsiW%3BsSysFoDFmiz%3BJUk3ZKzg3KM%3BpSCxR130SJV%3BOcNrUlbBhlE%3BRWa1vJjoWEJ%3BwS193cyiPtJ%3BaINpzscL4G6&dimension=pe%3ATHIS_YEAR%3BLAST_5_YEARS&showHierarchy=false&hierarchyMeta=false&includeMetadataDetails=true&includeNumDen=true&skipRounding=false&completedOnly=true&outputIdScheme=UID&filter=ou%3AUSER_ORGUNIT';
const payload = (cols, rows, metaData) => ({ headers: cols.map(name => ({ name })), rows, metaData });
const sample = payload(['dx', 'pe', 'value', 'numerator', 'denominator', 'factor', 'multiplier', 'divisor'], [
    ['vNqdc3mPTWL', '4557.0'], ['TtuFPeJLAF3', '456.0'], ['Iw7yjRxlAlo', '4786.0'],
    ['WHfI6QELVN0', '46.0'], ['UU5MkPx5ASX', '1.0'], ['vqUj3cQ6oXU', '352.0'],
    ['bqAy0Tvqz0T', '43.0'], ['RFyRu40mFbd', '3423.0'], ['AjRonSYCcTV', '768.0'],
    ['lM9CtReA1zx', '345.0'], ['RDfwdHWBViO', '89.0'],
].map(([uid, n]) => [`fphU0NAtkgR.${uid}`, '2026', n, '', '', '', '', '']), {
    dimensions: { ou: ['DcGhhRsspFX'], pe: ['2026', '2021', '2022', '2023', '2024', '2025'] },
    items: { DcGhhRsspFX: { name: 'Philippines' } },
});
const defaultConfig = { DHIS2_BASE_URL: 'https://pmnpis.org.ph/other/api', DHIS2_USERNAME: 'test', DHIS2_PASSWORD: 'test' };
beforeEach(t => { t.mock.method(Date.prototype, 'getFullYear', () => 2026); });

async function run(t, data, { query = '', config = defaultConfig, units = [] } = {}) {
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (input, init) => {
        const url = new URL(input);
        calls.push(url);
        assert.equal(init.redirect, 'error');
        return Response.json(url.pathname.endsWith('/organisationUnits.json') ? { organisationUnits: units } : data);
    });
    const res = { writeHead(status) { this.status = status; }, end(body) { this.body = JSON.parse(body); } };
    await serveDataInformationSystem({ method: 'GET', url: `/api/dhis2/data-information-system?${query}` }, res, config);
    return { ...res, calls };
}

test('issues just the supplied URL and maps every sample row without inventing totals, systems or percentages', async t => {
    const { status, body, calls } = await run(t, sample);
    assert.deepEqual(calls.map(String), [expectedUrl]);
    assert.equal(status, 200);
    assert.deepEqual(body, { source: 'dhis2', period: '2026', ou: { id: 'DcGhhRsspFX', name: 'Philippines', scope: 'user' }, values: {
        pcWithNetBhs: 4557, pcWithNetMnao: 456, pcWithoutNetBhs: 4786, pcWithoutNetMnao: 46,
        licensedOfficeSoftware: 1, printersBhs: 352, printersMnao: 43, generatorsBhs: 3423, generatorsMnao: 768,
        emergencyLightsBhs: 345, emergencyLightsMnao: 89,
    } });
});

test('takes one latest reported year; metadata, blanks and future dates do not win over a reported zero', async t => {
    const data = payload(['value', 'numerator', 'pe', 'dx'], [
        ['0', '17', '2025', 'zCJGykEzpWT'], ['14', '', '2024', 'nmYKMV34NPO'],
        ['', '80', '2026', 'zCJGykEzpWT'], ['8', '', '2027', 'fphU0NAtkgR.vqUj3cQ6oXU'],
        ['4', '', '2026', 'notRequested'], ['33', '', '2026', 'PiJWP0STueo'],
    ], sample.metaData);
    const { status, body } = await run(t, data);
    assert.equal(status, 200);
    assert.equal(body.period, '2025');
    assert.deepEqual(body.values, { pcWithNet: 0 });
    const selected = await run(t, data, { query: 'year=2026' });
    assert.equal(selected.status, 200);
    assert.equal(selected.body.period, null);
    assert.deepEqual(selected.body.values, {});
    assert.equal(selected.calls[0].searchParams.getAll('dimension')[1], 'pe:2026');
});

test('uses the selected region and year, not the last row or the default location', async t => {
    const unit = 'spXTh9hs5dz';
    const { status, calls, body } = await run(t, payload(['pe', 'dx', 'ou', 'value'], [
        ['2025', 'zCJGykEzpWT', unit, '0'], ['2025', 'nmYKMV34NPO', unit, '12'],
        ['2025', 'nmYKMV34NPO', 'anotherUnit', '99'], ['2026', 'nmYKMV34NPO', unit, '39'],
    ]), { query: 'scope=region&code=0300000000&year=2025' });
    assert.equal(status, 200);
    assert.equal(body.ou.id, unit);
    assert.equal(body.period, '2025');
    assert.deepEqual(body.values, { pcWithNet: 0, pcWithoutNet: 12, totalPCs: 12 });
    const expected = new URL(expectedUrl);
    const dx = expected.searchParams.get('dimension');
    const q = calls[0].searchParams;
    assert.deepEqual(q.getAll('dimension'), [dx, 'pe:2025']);
    assert.equal(q.get('filter'), `ou:${unit}`);
    assert.equal(q.get('completedOnly'), 'true');
});

test('distinguishes a reported presence count from a rate, denominator or unlabeled indicator', async t => {
    const data = payload(['dx', 'pe', 'value', 'numerator'], [
        ['PiJWP0STueo', '2025', '0', ''], ['OpRat7mDHEx', '2025', '8', ''],
        ['gwP4kid7VBs', '2025', '25', '2'], ['D6m478KHsiW', '2025', '8', ''],
    ], { items: {
        PiJWP0STueo: { name: 'Number of LGUs with FHSIS' },
        gwP4kid7VBs: { name: 'Percentage of LGUs with OPT+' },
    } });
    const { status, body } = await run(t, data);
    assert.equal(status, 200);
    assert.deepEqual(body.values, { fhsisYes: 0, fhsisRespondingLguCount: 8 });
});

test('resolves local selections on the report host; an unknown selection never fetches assigned-unit data', async t => {
    for (const [scope, level] of [['province', '3'], ['municipality', '4']]) {
        const query = `scope=${scope}&code=0301400000&year=2025`;
        const found = await run(t, payload(['dx', 'pe', 'value'], [['eHpPsUCtsPH', '2025', '2']]), {
            query, units: [{ id: 'unit1', name: 'Selected area' }],
        });
        assert.equal(found.status, 200);
        assert.equal(found.calls.length, 2);
        assert.equal(found.calls[0].origin + found.calls[0].pathname, 'https://pmnpis.org.ph/app/api/organisationUnits.json');
        assert.equal(found.calls[0].searchParams.get('level'), level);
        assert.equal(found.calls[1].searchParams.get('filter'), 'ou:unit1');
        assert.deepEqual(found.body.ou, { scope, id: 'unit1', name: 'Selected area' });
        const empty = await run(t, sample, { query });
        assert.equal(empty.status, 200);
        assert.equal(empty.calls.length, 1);
        assert.deepEqual(empty.body, { source: 'dhis2', period: null, ou: null, values: {} });
    }
});

test('does not forward credentials to a different origin or treat a broken report as an empty selection', async t => {
    const config = { ...defaultConfig, DHIS2_BASE_URL: 'https://other.invalid/api' };
    const denied = await run(t, sample, { config });
    assert.equal(denied.status, 503);
    assert.deepEqual(denied.calls, []);
    const allowed = await run(t, sample, { config: { ...config,
        DHIS2_DATA_INFORMATION_SYSTEM_USERNAME: 'dedicated', DHIS2_DATA_INFORMATION_SYSTEM_PASSWORD: 'test-only',
    } });
    assert.equal(allowed.status, 200);
    assert.deepEqual(allowed.calls.map(String), [expectedUrl]);
    t.mock.method(console, 'warn', () => {});
    for (const bad of [{}, payload(['dx', 'pe', 'numerator'], []), payload(['dx', 'pe', 'value'], [['uid']])]) {
        const result = await run(t, bad);
        assert.equal(result.status, 502);
        assert.equal(result.body.values, undefined);
    }
});
