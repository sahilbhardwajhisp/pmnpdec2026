export { sumReported, sharePercent } from '../../shared/reportedValues.js';

export const NO_DATA = 'No Available Data';
export const isReported = Number.isFinite;

// Look at values, not field names, labels, the selected year, or other metadata.
export function hasReportedData(values) {
    if (isReported(values)) return true;
    return values != null && typeof values === 'object' && Object.values(values).some(hasReportedData);
}

const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const displayNumber = value => isReported(value) ? numbers.format(value) : NO_DATA;
export const displayPercent = (value, digits) => isReported(value)
    ? `${digits == null ? displayNumber(value) : value.toFixed(digits)}%` : NO_DATA;

// Used by every analytics hook. In particular, a stale result for the previous
// filter is pending, not an empty response for the current filter.
export function analyticsState(url, result) {
    if (!url) return { message: NO_DATA };
    if (result?.url !== url) return { message: 'Loading DHIS2 figures…' };
    if (result.error) return { message: 'DHIS2 is unavailable.' };
    if (!result.period || !result.ou || !hasReportedData(result.values)) return { message: NO_DATA };

    const scope = result.ou.scope === 'national' ? 'Nationwide' : result.ou.name || '';
    return { values: result.values, ou: result.ou, period: result.period, message: `DHIS2 · ${scope} · ${result.period}` };
}
