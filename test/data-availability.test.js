import assert from 'node:assert/strict';
import test from 'node:test';
import { numberOrNull, sharePercent, sumReported } from '../shared/reportedValues.js';
import { analyticsState, displayNumber, displayPercent, hasReportedData, NO_DATA } from '../src/utils/dataAvailability.js';
import { serveDataInformationSystem } from '../API/data-information-system.js';
import { serveDemographicSocioEconomic } from '../API/demographic-socio-economic.js';
import { serveEquipmentSupplies } from '../API/equipment-supplies.js';
import { serveFinancing } from '../API/financing.js';
import { serveHumanResourceWorkforce } from '../API/human-resource-workforce.js';
import { serveLeadershipGovernance } from '../API/leadership-governance.js';
import { serveNutritionSensitive } from '../API/nutrition-sensitive.js';
import { serveNutritionSpecific } from '../API/nutrition-specific.js';
import { serveNutritionStatus } from '../API/nutrition-status.js';
import { serveResultsFramework } from '../API/results-framework.js';
import { serveServiceDelivery } from '../API/service-delivery.js';
import { serveSocialBehaviorChange } from '../API/social-behavior-change.js';
import { serveStakeholderPartnerships } from '../API/stakeholder-partnership.js';

const url = '/api/example?year=2025';
const ou = { scope: 'national', name: 'Philippines' };

test('blank cells are missing, not zero; ratios require a reported numerator and positive denominator', () => {
    assert.equal(NO_DATA, 'No Available Data');
    for (const raw of ['', '  ', null, undefined, false, true, [], 'invalid', Infinity, NaN]) {
        assert.equal(numberOrNull(raw), null);
    }
    for (const raw of [0, '0', ' 0.00 ']) assert.equal(numberOrNull(raw), 0);
    assert.equal(sumReported(null, undefined), null);
    assert.equal(sumReported(null, 0), 0);
    assert.equal(sumReported(1, null, 2), 3);
    assert.equal(sharePercent(null, 20), null);
    assert.equal(sharePercent(5, 0), null);
    assert.equal(sharePercent(0, 20), 0);
    assert.equal(displayNumber(null), NO_DATA);
    assert.equal(displayPercent(null), NO_DATA);
    assert.equal(displayNumber(0), '0');
    assert.equal(displayPercent(0), '0%');
});

test('filter changes, failures, empty responses, and successful zeroes are distinct', () => {
    const result = { url, period: '2025', ou, values: { tools: { digital_scale: { total: 0 } } } };
    assert.deepEqual(analyticsState(null, result), { message: NO_DATA });
    assert.deepEqual(analyticsState(url, null), { message: 'Loading DHIS2 figures…' });
    assert.deepEqual(analyticsState(url + '&scope=region', result), { message: 'Loading DHIS2 figures…' });
    assert.deepEqual(analyticsState(url, { url, error: true }), { message: 'DHIS2 is unavailable.' });
    for (const fields of [{ values: {} }, { period: null }, { ou: null }, { values: { tools: { count: null } } }]) {
        assert.deepEqual(analyticsState(url, { ...result, ...fields }), { message: NO_DATA });
    }
    assert.equal(analyticsState(url, result).values, result.values);
});

// Exercise the production handlers without making any network requests. Fixtures supply
// only the requested indicators and use the same analytics columns as the gateway.
function fixture(t, handler) {
    let cell;
    t.mock.method(globalThis, 'fetch', async input => {
        const q = new URL(input).searchParams;
        const ids = q.getAll('dimension').find(d => d.startsWith('dx:')).slice(3).split(';');
        const rows = ids.flatMap((id, index) => {
            const raw = cell(id, index, q.get('aggregationType'));
            return raw === undefined ? [] : [[id, '2025', 'DcGhhRsspFX', raw, null, null]];
        });
        return Response.json({ headers: ['dx', 'pe', 'ou', 'value', 'numerator', 'denominator'].map(name => ({ name })), rows });
    });
    return async (cells = {}) => {
        cell = typeof cells === 'function' ? cells : id => cells[id];
        const res = { writeHead(status) { this.status = status; }, end(body) { this.body = JSON.parse(body); } };
        await handler({ method: 'GET', url }, res, {
            DHIS2_BASE_URL: 'https://fixture.invalid/api', DHIS2_USERNAME: 'fixture', DHIS2_PASSWORD: 'fixture',
            DHIS2_DEMOGRAPHICS_BASE_URL: 'https://fixture.invalid/app/api',
            DHIS2_DATA_INFORMATION_SYSTEM_BASE_URL: 'https://fixture.invalid/app/api',
            DHIS2_LEADERSHIP_GOVERNANCE_BASE_URL: 'https://fixture.invalid/app/api',
            DHIS2_NUTRITION_SENSITIVE_BASE_URL: 'https://fixture.invalid/api',
            DHIS2_NUTRITION_STATUS_BASE_URL: 'https://fixture.invalid/app/api',
            DHIS2_SERVICE_DELIVERY_BASE_URL: 'https://fixture.invalid/api',
        });
        assert.equal(res.status, 200);
        return res.body;
    };
}

const handlers = [serveDataInformationSystem, serveDemographicSocioEconomic, serveEquipmentSupplies, serveFinancing,
    serveHumanResourceWorkforce, serveLeadershipGovernance, serveNutritionSensitive, serveNutritionSpecific,
    serveNutritionStatus, serveResultsFramework, serveServiceDelivery, serveSocialBehaviorChange, serveStakeholderPartnerships];
for (const handler of handlers) {
    test(`${handler.name}: no rows and blank cells are empty; a single reported zero is data`, async t => {
        const run = fixture(t, handler);
        for (const cells of [{}, (_id, i) => [null, '', ' \t ', 'invalid', false][i % 5]]) {
            const body = await run(cells);
            assert.equal(body.period, null);
            assert.equal(hasReportedData(body.values), false);
            assert.deepEqual(analyticsState(url, { url, ...body }), { message: NO_DATA });
        }
        const body = await run((_id, i) => i === 0 ? '0' : undefined);
        assert.equal(body.period, '2025');
        assert.equal(analyticsState(url, { url, ...body }).values, body.values);
    });
}

test('the equipment API never fills an unreported tool with another tool’s counts', async t => {
    const run = fixture(t, serveEquipmentSupplies);
    const { values: { tools } } = await run({ 'fphU0NAtkgR.GGmQzR31YFY': '6', jAXVJtr09V1: '0' });
    assert.equal(hasReportedData(tools.hanging_scale), false);
    assert.equal(tools.digital_scale.total, 6);
    assert.equal(tools.digital_scale.functional, null);
    assert.equal(tools.digital_scale.defective, 0);
    assert.deepEqual(tools.digital_scale.defects, { 'No power/battery': 0 });
});

test('a Results Framework denominator alone is a count, not a zero percentage', async t => {
    const run = fixture(t, serveResultsFramework);
    const { values: { gauges } } = await run({
        'fphU0NAtkgR.jcEG7nAT8EB': '20', 'fphU0NAtkgR.IpRqMpkj0sK': '0', u994PZkCFej: '4',
        CAS7fELXCx2: '0', DAwxcNWsCpd: '0',
    });
    assert.deepEqual(gauges['PDO 1'], { value: null, numerator: null, denominator: 20 });
    assert.deepEqual(gauges['PDO 2'], { value: 0, numerator: 0, denominator: 20 });
    assert.deepEqual(gauges['Indicator 1.2'], { value: null, numerator: 0, denominator: 0 });
    assert.deepEqual(gauges['Indicator 1.3'], { value: null, numerator: 4, denominator: null });
    assert.deepEqual(gauges['Indicator 1.5'], { value: null, numerator: null, denominator: null });
});

test('population alone does not imply zero staff, zero trainings, or zero staffing rates', async t => {
    const run = fixture(t, serveHumanResourceWorkforce);
    const cells = { 'fphU0NAtkgR.d6zc8wIlQsC': '1000' };
    const { values } = await run(cells);
    for (const key of ['chwTrained', 'chwTotal', 'bhwPer1000', 'hspPer1000']) assert.equal(values[key], null);
    const zero = await run({ ...cells, 'fphU0NAtkgR.ewUzBDrfo9K': '0', BL2yp3fcm8K: '0' });
    assert.equal(zero.values.bhwPer1000, 0);
    assert.equal(zero.values.hspPer1000, 0);
});

test('a budget alone does not imply zero expenditure; an explicitly reported utilization is preserved', async t => {
    const run = fixture(t, serveFinancing);
    const cells = { 'fphU0NAtkgR.xAAAOLh8aOF': '100' };
    const { values } = await run((id, _i, agg) => agg === 'COUNT' ? ' ' : cells[id]);
    assert.equal(values.reportingLguCount, undefined);
    assert.equal(values.utilizationRate, undefined);
    assert.equal(values.remainingObligation, undefined);
    const zero = await run({ ...cells, 'fphU0NAtkgR.XWkS5zqDO8K': '0' });
    assert.equal(zero.values.utilizationRate, 0);
    assert.equal(zero.values.remainingObligation, 100);
    assert.equal((await run({ D9wSEca1kPX: '0' })).values.utilizationRate, 0);
});
