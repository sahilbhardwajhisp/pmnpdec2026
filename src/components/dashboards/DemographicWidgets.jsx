import { NO_DATA, displayNumber, displayPercent, isReported, sharePercent } from '../../utils/dataAvailability';
import { demographicIndicators, demographicCsv } from '../../utils/demographicIndicators';
import { downloadCsv } from '../../utils/csvDownload';
import React from 'react';
import { createPortal } from 'react-dom';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement } from 'chart.js';
import { Bar, Doughnut } from '../ReportedChart';
import { useDemographicAnalytics } from '../../utils/useDemographicAnalytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

const populationColors = ['#4caf50', '#2196f3', '#9c27b0', '#ff9800'];
const [green, blue, purple, orange] = populationColors;
const facilityColors = [[green, blue], [green, orange], [purple, blue]];

function chartData(items, backgroundColor, options = {}) {
    return {
        labels: items.map(i => i.label),
        datasets: [{ ...options, backgroundColor, data: items.map(i => i.value), reportedPercentages: items.map(i => i.percent) }],
    };
}

const tooltipPercentageCallback = ({ dataset, dataIndex, label, raw }) => {
    const percent = dataset.reportedPercentages[dataIndex];
    return `${label}: ${displayNumber(raw)}${percent != null ? ` (${displayPercent(percent)})` : ''}`;
};

const DemographicWidgets = ({ filters = {}, offlineMode, actionsTarget }) => {
    const analytics = useDemographicAnalytics(filters, offlineMode);
    const sections = analytics.values ? demographicIndicators(analytics.values) : null;
    // Render in the filter bar, but bind to this exact widget snapshot. A pending,
    // empty or failed request has no sections, so the previous view can't be exported.
    const exportAction = actionsTarget && createPortal(
        <button type="button" className="filter-input csv-export" disabled={!sections}
            title={sections ? `Download figures for ${analytics.ou.name}, ${analytics.period}` : analytics.message}
            onClick={() => { if (sections) downloadCsv(demographicCsv(analytics, sections, filters)); }}>
            Export filtered CSV
        </button>, actionsTarget);

    // DHIS2-only rendering: when figures are unavailable the whole dashboard
    // shows its empty state (no ODK fallback on this page).
    if (!analytics.values) {
        return (
            <div className="key-figures-panel">
                {exportAction}
                <h3>Key Figures</h3>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    const v = analytics.values;
    const brgyData = chartData(sections.barangays.items, [...populationColors, '#f44336']);
    const incScrData = chartData(sections.sources.items, ['#4caf50', '#2196f3', '#795548', '#9c27b0', '#607d8b']);
    const incClassData = chartData(sections.classes.items, ['#2e7d32', '#4caf50', '#8bc34a', '#fbc02d', '#f57c00']);
    const popData = chartData(sections.ages.items, 'rgba(76, 175, 80, 0.8)', { label: 'Population', borderRadius: 6 });

    return (
        <>
            {exportAction}
            <div className="key-figures-panel">
                <h3>{sections.key.label}</h3>
                <div className="indicators-row">
                    <div className="indicator-card">
                        <div className="indicator-name">Total Population</div>
                        <div className="indicator-value">{displayNumber(v.totalPop)}</div>
                        <div className="indicator-sub">Population reported for {analytics.period}</div>
                    </div>
                    <div className="indicator-card">
                        <div className="indicator-name">Households</div>
                        <div className="indicator-value">{displayNumber(v.totalHH)}</div>
                        <div className="indicator-sub">{v.avgHh != null ? `Avg ${displayNumber(v.avgHh)} / HH` : NO_DATA}</div>
                    </div>
                    <div className="indicator-card">
                        <div className="indicator-name">Total Barangays</div>
                        <div className="indicator-value">{displayNumber(v.totalBrgys)}</div>
                        <div className="indicator-sub">
                            {v.brgyGida != null ? `${displayNumber(v.brgyGida)} GIDA` : NO_DATA}{v.brgyGidaPct != null && ` · ${displayPercent(v.brgyGidaPct)}`}
                        </div>
                    </div>
                    <div className="indicator-card">
                        <div className="indicator-name">Poverty Rate</div>
                        <div className="indicator-value" style={{ color: '#d32f2f' }}>{displayPercent(v.avgPoverty)}</div>
                        <div className="indicator-sub">Poverty Incidence</div>
                    </div>
                </div>

                <div className="coverage-section">
                    <h4>{sections.groups.label}</h4>
                    <div className="coverage-grid">
                        {sections.groups.items.map(({ label, value, percent }, i) => (
                            <div className="coverage-item demographic-group" key={label}
                                style={{ '--group-accent': populationColors[i] }}>
                                <div className="coverage-label">{label}</div>
                                <div className="coverage-value">{displayNumber(value)}</div>
                                {percent != null && <div className="coverage-perc">{displayPercent(percent)}</div>}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="coverage-section" style={{ marginTop: '1.5rem' }}>
                    <h4 style={{ borderBottom: '1px solid #eee', paddingBottom: '8px', marginBottom: '15px' }}>{sections.facilities.label}</h4>
                    {sections.facilities.items.map((item, i) => (
                        <FacilityBreakdown key={item.label} item={item} colors={facilityColors[i]} />
                    ))}
                </div>
            </div>

            <div className="charts-section">
                <div className="charts-grid">
                    <div className="chart-card">
                        <h4>{sections.barangays.label}</h4>
                        <div className="chart-container">
                            <Doughnut
                                data={brgyData}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: {
                                        legend: { position: 'right' },
                                        tooltip: { callbacks: { label: tooltipPercentageCallback } }
                                    }
                                }}
                            />
                        </div>
                    </div>

                    <div className="chart-card">
                        <h4>{sections.ages.label}</h4>
                        <div className="chart-container">
                            <Bar
                                data={popData}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: {
                                        legend: { display: false },
                                        tooltip: { callbacks: { label: tooltipPercentageCallback } }
                                    },
                                    scales: { y: { beginAtZero: true } }
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="charts-section">
                <div className="charts-grid">
                    <div className="chart-card">
                        <h4>{sections.classes.label}</h4>
                        <div className="chart-container">
                            <Bar
                                data={incClassData}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: {
                                        legend: { display: false },
                                        tooltip: { callbacks: { label: tooltipPercentageCallback } }
                                    },
                                    scales: { y: { beginAtZero: true } }
                                }}
                            />
                        </div>
                    </div>

                    <div className="chart-card">
                        <h4>{sections.sources.label}</h4>
                        <div className="chart-container">
                            <Doughnut
                                data={incScrData}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: {
                                        legend: { position: 'right' },
                                        tooltip: { callbacks: { label: tooltipPercentageCallback } }
                                    }
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

const FacilityBreakdown = ({ item: { label, items: segments, value: totalValue, percent: totalPercent }, colors }) => {
    // Never mix reported rates with calculated shares, or turn a partial count into a full bar.
    const hasRates = segments.some(({ percent }) => isReported(percent));
    const completeCounts = segments.every(({ value }) => isReported(value) && value >= 0);
    const basis = hasRates ? 'Reported percentages' : completeCounts ? 'By count' : null;

    return (
        <section className="progress-item multi" style={{ marginBottom: '1.5rem' }}>
            <div className="progress-label facility-heading">
                <h5>{label}</h5>
                {basis && <small>{basis}</small>}
            </div>

            <div className="progress-bar-container" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {basis ? (
                    <div className="progress-bar combined-bg" aria-hidden="true">
                        {segments.map(({ label: segmentLabel, value, percent }, idx) => {
                            const width = hasRates ? (percent ?? 0) : (sharePercent(value, totalValue) ?? 0);
                            return <span key={segmentLabel} style={{ width: `${Math.max(0, width)}%`, backgroundColor: colors[idx] }} />;
                        })}
                    </div>
                ) : <span className="facility-no-breakdown">Not enough data for a breakdown</span>}
                <span className="progress-value" style={{ minWidth: '85px', textAlign: 'right', fontWeight: 'bold' }}>
                    {displayNumber(totalValue)}{totalPercent != null && ` (${displayPercent(totalPercent)})`}
                </span>
            </div>

            <div className="progress-legend" style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                {segments.map((seg, idx) => {
                    const segmentPerc = seg.percent;
                    return (
                        <div key={seg.label} style={{
                            display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.7rem',
                            background: '#f4f4f4', padding: '2px 8px', borderRadius: '12px'
                        }}>
                            <i style={{ width: '8px', height: '8px', background: colors[idx], borderRadius: '50%', display: 'inline-block' }}></i>
                            <span style={{ color: '#444' }}>
                                {seg.label}: <strong>{displayNumber(seg.value)}</strong>{segmentPerc != null && ` (${displayPercent(segmentPerc)})`}
                            </span>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};

export default DemographicWidgets;
