import { useEffect, useState } from 'react';
import { analyticsState } from './dataAvailability';
import { CONFIG } from '../config/config';

/**
 * Fetch the DHIS2-driven figures for the Equipment & Supplies dashboard
 * and its six per-tool functionality sub-dashboards
 * (hanging_scale, digital_scale, length_board, height_board, child_muac,
 * adult_muac).
 *
 * Calls the API/equipment-supplies.js module route (served by proxy.js /
 * the Vite dev server). The dashboards render DHIS2 values only — when the
 * call fails or the selected scope has no reported figures, they show an
 * empty state instead of ODK records.
 *
 * The response's `values.tools` is keyed by sub-dashboard id, so a per-tool
 * page reads `values.tools[config.id]` from the same fetch.
 *
 * Returns:
 *   { message }                   — offline / training view (no DHIS2 fetch)
 *   { message }                   — loading, error, or empty scope
 *   { values, period, ou, message } — success
 */
export function useEquipmentSuppliesAnalytics(filters, offlineMode) {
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
        ? `${CONFIG.PROXY_SERVER}/api/dhis2/equipment-supplies?${query}`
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
