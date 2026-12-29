import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { serveDemographicSocioEconomic } from '../API/demographic-socio-economic.js';
import { encodeCsv } from '../src/utils/csvDownload.js';
import { demographicCsv, demographicIndicators } from '../src/utils/demographicIndicators.js';

// Simple names in the snapshot fixtures contain no CSV delimiters. Quoted,
// multi-line and formula-like text are exercised separately at the byte level.
function records(csv) {
    const [header, ...rows] = csv.slice(1).trimEnd().split('\r\n').map(line => line.split(','));
    return rows.map(row => {
        assert.equal(row.length, header.length);
        return Object.fromEntries(header.map((key, i) => [key, row[i]]));
    });
}

test('the export of both DHIS2 report fixtures matches the resolved snapshot, including unreported measures', async t => {
    const reports = JSON.parse(readFileSync(new URL('./fixtures/demographics-reports.json', import.meta.url), 'utf8'));
    const byUrl = new Map(reports.map(({ url, payload }) => [new URL(url).search, payload]));
    const requests = t.mock.method(globalThis, 'fetch', async url => {
        const payload = byUrl.get(new URL(url).search);
        assert.ok(payload);
        return Response.json(payload);
    });
    let snapshot;
    await serveDemographicSocioEconomic({ method: 'GET', url: '/api/dhis2/demographic-socio-economic' }, {
        writeHead(status) { assert.equal(status, 200); }, end(body) { snapshot = JSON.parse(body); },
    }, { DHIS2_BASE_URL: 'https://pmnpis.org.ph/api', DHIS2_USERNAME: 'fixture', DHIS2_PASSWORD: 'fixture' });
    const { csv, filename } = demographicCsv(snapshot, demographicIndicators(snapshot.values));
    assert.equal(requests.mock.callCount(), 2); // Exporting didn't request a third report.
    assert.equal(filename, 'demographic-socioeconomic_philippines_2026.csv');
    const downloaded = readFileSync(new URL('./fixtures/sample-demographic-export.csv', import.meta.url), 'utf8');
    assert.equal(csv.replaceAll('\r\n', '\n'), downloaded.replaceAll('\r\n', '\n'));
    const rows = records(csv);
    assert.equal(rows.length, 38);
    assert.ok(rows.every(row => row.Location === 'Philippines' && row['Reporting year'] === '2026'
        && row['Selected region'] === '' && row['Selected province'] === '' && row['Selected municipality'] === ''));
    const row = label => rows.find(item => item.Indicator === label);
    assert.equal(row('Total Population').Value, '63792');
    assert.equal(row('Households').Value, '18450');
    assert.equal(row('Poverty Rate').Value, '5.77');
    assert.equal(row('Poverty Rate').Unit, 'percent');
    assert.equal(row('Regular').Value, '69');
    assert.equal(row('Primary Health Facilities').Value, '20');
    assert.equal(row('GIDA').Value, '9');
    assert.equal(row('GIDA')['Percentage (%)'], '');
    assert.equal(row('Average household size').Value, '');
    assert.equal(row('Agriculture').Value, '');
});

test('selected municipality and year, partial facility totals, rates and genuine zeroes are preserved', () => {
    const snapshot = { ou: { name: 'Cuyapo', scope: 'municipality' }, period: '2025', values: {
        totalPop: 0, rhuCount: 0, primaryPct: 0, children_0_59: 0, fishing: 1, agriculture: 3,
    } };
    const filters = { region: '0300000000', province: '0304900000', municipality: '0304906000', year: '2025' };
    const { csv, filename } = demographicCsv(snapshot, demographicIndicators(snapshot.values), filters);
    const rows = records(csv);
    assert.equal(filename, 'demographic-socioeconomic_cuyapo_2025.csv');
    assert.ok(rows.every(row => row.Location === 'Cuyapo' && row['Location level'] === 'municipality'
        && row['Reporting year'] === '2025' && row['Selected region'] === 'Region III (Central Luzon)'
        && row['Selected province'] === 'Nueva Ecija' && row['Selected municipality'] === 'Cuyapo'));
    const row = label => rows.find(item => item.Indicator === label);
    assert.equal(row('Total Population').Value, '0');
    assert.equal(row('Children 0-59 months').Value, '');
    assert.equal(row('Children 0-59 months')['Percentage (%)'], '0');
    assert.equal(row('Primary Health Facilities').Value, '0');
    assert.equal(row('Primary Health Facilities')['Percentage (%)'], '0');
    assert.equal(row('Birthing Facilities').Value, '');
    assert.equal(row('Fishing')['Percentage (%)'], '25');
    assert.equal(row('Agriculture')['Percentage (%)'], '75');
    assert.equal(row('Mining')['Percentage (%)'], '');
});

test('spreadsheet-safe CSV handles Unicode, quotes, embedded delimiters, and numeric cells', () => {
    assert.equal(encodeCsv([['Area', 'Value'], ['Peña, "North"\nDistrict', 0], ['  =expression', null],
        ['@location', -5.25], ['\tTown', undefined], ['Normal', Infinity]]),
    '\uFEFFArea,Value\r\n"Peña, ""North""\nDistrict",0\r\n\'  =expression,\r\n\'@location,-5.25\r\n\'\tTown,\r\nNormal,\r\n');
    const { filename } = demographicCsv({ ou: { scope: 'user', name: '../Peña / "North"' }, period: '2025' }, {});
    assert.equal(filename, 'demographic-socioeconomic_pena-north_2025.csv');
});
