import { sharePercent, sumReported } from '../../shared/reportedValues.js';
import { encodeCsv } from './csvDownload.js';
import { GEO_DATA } from '../data/geo-data.js';

// The cards, charts and export use these same labelled measures. A missing count or
// percentage is not a zero. Only the income charts compute shares from their counts.
export function demographicIndicators(v) {
    const measure = (label, value, unit, percent = null) => ({ label, value, unit, percent });
    const group = (label, items) => ({ label, items });
    const facility = (label, percent, items) => ({
        ...measure(label, sumReported(...items.map(i => i.value)), 'facilities', percent), items,
    });
    const income = entries => {
        const total = sumReported(...entries.map(([, n]) => n));
        return entries.map(([label, n]) => measure(label, n, 'count', sharePercent(n, total)));
    };
    return {
        key: group('Key Figures', [
            measure('Total Population', v.totalPop, 'people'),
            measure('Households', v.totalHH, 'households'),
            measure('Average household size', v.avgHh, 'people per household'),
            measure('Total Barangays', v.totalBrgys, 'barangays'),
            measure('Poverty Rate', v.avgPoverty, 'percent'),
        ]),
        groups: group('Population Groups', [
            measure('Children 0-59 months', v.pop059, 'people', v.children_0_59),
            measure('Pregnant/Lactating', v.popPLW, 'people', v.pregnant_lactating),
            measure('Indigenous People', v.popIP, 'people', v.indigenous),
            measure('Women 10-49 y/o', v.popWRA, 'people', v.women_10_49),
        ]),
        facilities: group('Health Facilities', [
            facility('Primary Health Facilities', v.primaryPct, [
                measure('Rural Health Units', v.rhuCount, 'facilities', v.rhuPct),
                measure('Barangay Health Stations', v.bhsCount, 'facilities', v.bhsPct),
            ]),
            facility('Birthing Facilities', v.birthingPct, [
                measure('PhilHealth Accredited', v.phlCount, 'facilities', v.phlPct),
                measure('Non-PhilHealth Accredited', v.nonphlCount, 'facilities', v.nonphlPct),
            ]),
            facility('Early Childhood Care and Development', v.childhoodPct, [
                measure('Early Childhood Development', v.edcCount, 'facilities', v.edcPct),
                measure('Day Care', v.dccCount, 'facilities', v.dccPct),
            ]),
        ]),
        barangays: group('Barangay Classification', [
            measure('Regular', v.regularIndicator, 'barangays', v.regularPct),
            measure('Island', v.brgyIsland, 'barangays', v.brgyIslandPct),
            measure('Mountainous', v.brgyMount, 'barangays', v.brgyMountPct),
            measure('GIDA', v.brgyGida, 'barangays', v.brgyGidaPct),
            measure('High-risk', v.brgyHrisk, 'barangays', v.brgyHriskPct),
        ]),
        ages: group('Population Distribution of Children 0-4 years of Age', [
            measure('0-6m', v.pop06m, 'people', v.pop06mPct),
            measure('6-11m', v.pop611m, 'people', v.pop611mPct),
            measure('12-23m', v.pop1223m, 'people', v.pop1223mPct),
            measure('2-3y', v.pop24m, 'people', v.pop24mPct),
            measure('4y', v.pop4yr, 'people', v.pop4yrPct),
        ]),
        classes: group('Income Classification', income([
            ['1st', v.income1], ['2nd', v.income2], ['3rd', v.income3], ['4th', v.income4], ['5th', v.income5],
        ])),
        sources: group('Income Source', income([
            ['Agriculture', v.agriculture], ['Fishing', v.fishing], ['Mining', v.mining], ['Tourism', v.tourism], ['Others', v.otherIncome],
        ])),
    };
}

export function demographicCsv({ ou, period }, sections, { region, province, municipality } = {}) {
    const rows = [['Location', 'Location level', 'Selected region', 'Selected province', 'Selected municipality',
        'Reporting year', 'Section', 'Indicator', 'Value', 'Unit', 'Percentage (%)']];
    // Parent selections disambiguate towns of the same name. For the default view,
    // only the resolved OU and effective year apply (not a guessed national label).
    const labelFor = (options, code) => options?.find(option => option.code === code)?.label ?? code ?? '';
    const context = [ou.name, ou.scope === 'user' ? 'assigned area' : ou.scope,
        labelFor(GEO_DATA.regions, region), labelFor(GEO_DATA.provinces[region], province),
        labelFor(GEO_DATA.municipalities[region]?.[province], municipality), period];
    const add = (section, item) => rows.push([...context, section, item.label, item.value, item.unit, item.percent]);
    for (const { label, items } of Object.values(sections)) {
        for (const item of items) {
            add(label, item);
            for (const child of item.items ?? []) add(`${label} / ${item.label}`, child);
        }
    }
    const slug = (ou.name || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').slice(0, 72).replace(/^-|-$/g, '') || 'area';
    return { filename: `demographic-socioeconomic_${slug}_${period}.csv`, csv: encodeCsv(rows) };
}
