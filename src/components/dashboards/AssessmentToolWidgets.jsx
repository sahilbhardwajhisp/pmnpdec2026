import { NO_DATA, displayNumber, displayPercent, isReported, hasReportedData, sharePercent } from '../../utils/dataAvailability';
import React from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title } from 'chart.js';
import { Pie, Bar } from '../ReportedChart';
import { useEquipmentSuppliesAnalytics } from '../../utils/useEquipmentSuppliesAnalytics';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);


/**
 * Per-tool functionality assessment dashboard (hanging_scale, digital_scale,
 * length_board, height_board, child_muac, adult_muac) — DHIS2-only.
 *
 * Reads this page's slice from the shared Equipment & Supplies module:
 * `values.tools[config.id]` (see API/equipment-supplies.js). Keeps the
 * original ODK layout: availability/coverage cards, functional/defective/
 * total cards, functionality pie, and defect-reasons bar. Note the DHIS2
 * functional/defective figures count reporting LGUs (program indicators),
 * while Total Equipment is the equipment PDE total.
 */
const AssessmentToolWidgets = ({ config, filters = {}, offlineMode }) => {
    const analytics = useEquipmentSuppliesAnalytics(filters, offlineMode);

    // Never put a no-data headline above a loading or error message. Equipment
    // from a different tool is not evidence of data for the selected tool.
    const tool = analytics.values?.tools?.[config.id];
    if (!hasReportedData(tool)) {
        return (
            <div className="key-figures-panel">
                <h3>{config.name}</h3>
                <p role="status">{analytics.values ? NO_DATA : analytics.message || NO_DATA}</p>
            </div>
        );
    }

    const { functional, defective } = tool;
    const defectEntries = Object.entries(tool.defects ?? {}).filter(([, n]) => isReported(n));

    const pieOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'bottom' },
            tooltip: {
                callbacks: {
                    label: ({ raw, label }) => {
                        const pct = isReported(functional) && isReported(defective)
                            ? sharePercent(raw, functional + defective) : null;
                        return `${label}: ${displayNumber(raw)}${pct == null ? '' : ` (${displayPercent(pct, 1)})`}`;
                    },
                },
            },
        },
    };
    const barOptions = {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        plugins: {
            legend: { display: false },
            tooltip: {
                callbacks: {
                    label: ({ label, raw }) => `${label}: ${displayNumber(raw)}`,
                },
            },
        },
    };

    const statusChartData = {
        labels: ['Functional', 'Defective'],
        datasets: [{ data: [functional, defective], backgroundColor: ['#10b981', '#ef4444'] }],
    };
    const defectChartData = {
        labels: defectEntries.map(([label]) => label),
        datasets: [{ label: 'Affected Units', data: defectEntries.map(([, n]) => n), backgroundColor: '#f87171', borderRadius: 4 }],
    };

    return (
        <div className="animate-fade-in">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '10px', border: '1px solid #bae6fd' }}>
                    <small style={{ color: '#0369a1', fontWeight: 'bold' }}>AVAILABILITY RATE</small>
                    <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#0c4a6e' }}>{displayPercent(tool.pctFunctional, 1)}</div>
                </div>
                <div style={{ background: '#fff7ed', padding: '1rem', borderRadius: '10px', border: '1px solid #fed7aa' }}>
                    <small style={{ color: '#9a3412', fontWeight: 'bold' }}>COVERAGE STATUS</small>
                    <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#7c2d12' }}>{displayPercent(tool.coverage, 1)}</div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <div style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', padding: '1rem', color: '#fff', borderRadius: '10px' }}>
                    <h4 style={{ fontSize: '0.8rem', margin: 0 }}>Functional Equipment</h4>
                    <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>
                        {displayNumber(functional)}
                        {tool.pctFunctional != null && <span style={{ fontSize: '1rem', opacity: 0.8 }}>({displayPercent(tool.pctFunctional, 1)})</span>}
                    </div>
                </div>
                <div style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', padding: '1rem', color: '#fff', borderRadius: '10px' }}>
                    <h4 style={{ fontSize: '0.8rem', margin: 0 }}>Defective Equipment</h4>
                    <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>
                        {displayNumber(defective)}
                        {tool.pctDefective != null && <span style={{ fontSize: '1rem', opacity: 0.8 }}>({displayPercent(tool.pctDefective, 1)})</span>}
                    </div>
                </div>
                <div style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', padding: '1rem', color: '#fff', borderRadius: '10px' }}>
                    <h4 style={{ fontSize: '0.8rem', margin: 0 }}>Total Equipment</h4>
                    <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{displayNumber(tool.total)}</div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                <div style={{ background: '#fff', padding: '1rem', borderRadius: '8px', height: '300px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                    <Pie data={statusChartData} options={{ ...pieOptions, plugins: { ...pieOptions.plugins, title: { display: true, text: 'Functionality Distribution' } } }} />
                </div>
                <div style={{ background: '#fff', padding: '1rem', borderRadius: '8px', height: '300px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                    <Bar data={defectChartData} options={{ ...barOptions, plugins: { ...barOptions.plugins, title: { display: true, text: 'Reasons for Defect' } } }} />
                </div>
            </div>
        </div>
    );
};

export default AssessmentToolWidgets;
