import { useEffect, useState } from 'react';
import { analyticsState } from './dataAvailability';
import { CONFIG } from '../config/config';

/**
 * Fetch the DHIS2-driven figures for the Results Framework dashboard
 * (previously Google-Sheet-fed — now the last non-DHIS2 page converted).
 *
 * Calls the API/results-framework.js module route (served by proxy.js /
 * the Vite dev server). The dashboard renders DHIS2 values only — when
 * the call fails or the selected scope has no reported figures, it shows
 * an empty state instead of GSheet/ODK records.
 *
 * `values.gauges` is keyed by the widget's TARGET key ("PDO 1",
 * "Indicator 1.1", …) as { value, numerator, denominator } — value is
 * null for gauges without a count pair at the selected scope (the widget
 * renders their empty state).
 *
 * Returns:
 *   { message }                   — offline / training view (no DHIS2 fetch)
 *   { message }                   — loading, error, or empty scope
 *   { values, period, ou, message } — success
 */
export function useResultsFrameworkAnalytics(filters, offlineMode) {
    const [result, setResult] = useState(null);

    const query = new URLSearchParams();
    const scope = ['municipality', 'province', 'region'].find(key => filters[key]);
    if (scope) {
        query.set('scope', scope);
        query.set('code', filters[scope]);
    }
    if (filters.year) query.set('year', filters.year);

    const enabled = !offlineMode && filters.real_training !== '00';
    const url = enabled
        ? `${CONFIG.PROXY_SERVER}/api/dhis2/results-framework?${query}`
        : null;

    useEffect(() => {
        if (!url) return;
        const controller = new AbortController();
        async function load() {
            try {
                const response = await fetch(url, { signal: controller.signal });
                if (!response.ok) throw new Error('DHIS2 request failed');
                const body = await response.json();
                if (!controller.signal.aborted) {
                    setResult({ url, period: body.period, values: body.ou ? body.values : null, ou: body.ou });
                }
            } catch {
                if (!controller.signal.aborted) setResult({ url, error: true });
            }
        }
        load();
        return () => controller.abort();
    }, [url]);

    return analyticsState(url, result);
}
