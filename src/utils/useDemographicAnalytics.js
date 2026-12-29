import { useEffect, useState } from 'react';
import { analyticsState } from './dataAvailability';
import { CONFIG } from '../config/config';

/**
 * Fetch the DHIS2-driven figures for the Demographic & Socioeconomic dashboard.
 *
 * Calls the API/demographic-socio-economic.js module route (served by
 * proxy.js / the Vite dev server). The dashboard renders DHIS2 values only —
 * when the call fails or the selected scope has no reported figures, the
 * widget shows an empty state instead of falling back to ODK records.
 *
 * Returns:
 *   {}                          — offline / training view (no DHIS2 fetch)
 *   { message }                 — loading, error, or empty scope
 *   { values, period, ou, message } — success
 */
export function useDemographicAnalytics(filters, offlineMode) {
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
        ? `${CONFIG.PROXY_SERVER}/api/dhis2/demographic-socio-economic?${query}`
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
