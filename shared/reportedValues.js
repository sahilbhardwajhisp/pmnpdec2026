// DHIS2 sends numeric cells as strings. An empty cell is not a reported zero.
export function numberOrNull(raw) {
    if (typeof raw !== 'number' && !(typeof raw === 'string' && raw.trim())) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

// Sum the reported components only, preserving null if none were reported.
export function sumReported(...values) {
    const reported = values.filter(Number.isFinite);
    return reported.length ? reported.reduce((total, n) => total + n, 0) : null;
}

export function sharePercent(numerator, denominator) {
    return Number.isFinite(numerator) && Number.isFinite(denominator) && denominator > 0
        ? (numerator / denominator) * 100 : null;
}
