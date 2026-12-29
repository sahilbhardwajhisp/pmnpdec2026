import { NO_DATA, displayNumber, displayPercent } from '../../utils/dataAvailability';
import React from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from '../ReportedChart';
import { useNutritionAnalytics } from '../../utils/useNutritionAnalytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const metrics = [
    { label: 'Stunting', count: 'stunted', pct: 'pctStunting', tone: '', color: '#ee5a5a' },
    { label: 'Wasting', count: 'wasted', pct: 'pctWasting', tone: 'warning', color: '#f9a11d' },
    { label: 'Underweight', count: 'underweight', pct: 'pctUnderweight', tone: 'moderate', color: '#ee8523' },
    { label: 'Overweight/Obese', count: 'overweight', pct: 'pctOverweight', tone: 'blue', color: '#349fd5' },
];
const versions = [{ label: 'v1', suffix: '' }, { label: 'v2', suffix: 'V2' }];

const NutritionWidgets = ({ filters = {}, offlineMode }) => {
    const analytics = useNutritionAnalytics(filters, offlineMode);
    const v = analytics.values;
    if (!v) {
        return (
            <div className="key-figures-panel">
                <h3>Key Nutrition Indicators</h3>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    // Keep the existing overview on v1. The two cohorts are not additive.
    const malnutritionData = {
        labels: metrics.map(m => m.label),
        datasets: [{
            label: 'Total Cases (v1)',
            data: metrics.map(m => v[m.count] ?? null),
            backgroundColor: metrics.map(m => m.color),
            borderRadius: 8,
        }],
    };
    return (
        <div className="nutrition-widgets-wrapper">
            <div className="key-figures-panel">
                <h3>Key Nutrition Indicators</h3>
                <p style={{ color: '#555', margin: '0 0 1rem' }}>
                    {analytics.ou.name && `${analytics.ou.name} · `}{filters.year ? 'Reporting year' : 'Latest reported year'}: <strong>{analytics.period}</strong>
                </p>
                {versions.map(({ label, suffix }) => (
                    <section key={label} aria-label={`OPT+ Data (${label})`}>
                        <h4 className="nutrition-version-title">OPT+ Data ({label})</h4>
                        <div className="nutrition-indicators">
                            {metrics.map(m => (
                                <div className={`nutrition-card ${m.tone}`} key={m.count}>
                                    <h5>{m.label} {v[m.pct + suffix] != null && <span className="perc">({displayPercent(v[m.pct + suffix])})</span>}</h5>
                                    <div className="value">{displayNumber(v[m.count + suffix])}</div>
                                    {v[m.count + suffix] != null && v[m.pct + suffix] == null && (
                                        <div className="count">Percentage: {NO_DATA}</div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>
                ))}

                <div className="opt-coverage-row" role="group" aria-label="OPT+ coverage: children aged 0–59 months weighed">
                    {versions.map(({ label, suffix }) => (
                        <div key={label} className={`opt-coverage ${label}`}>
                            OPT+ Coverage ({label}): <strong>{displayNumber(v['optCount' + suffix])}</strong>
                        </div>
                    ))}
                </div>

                <div className="charts-section">
                    <div className="chart-card">
                        <h4>Total Cases by Indicator (v1)</h4>
                        {metrics.some(m => v[m.count] != null) ? (
                            <div className="chart-container">
                                <Bar data={malnutritionData} role="img" aria-label="OPT+ v1 total cases by indicator; values are listed above" options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: {
                                        legend: { display: false },
                                        tooltip: { callbacks: { label: ctx => {
                                            const pct = v[metrics[ctx.dataIndex].pct];
                                            return `${ctx.label}: ${displayNumber(ctx.raw)}${pct == null ? '' : ` (reported prevalence: ${displayPercent(pct)})`}`;
                                        } } },
                                    },
                                    scales: { y: { beginAtZero: true } },
                                }} />
                            </div>
                        ) : <p>{NO_DATA}</p>}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NutritionWidgets;
