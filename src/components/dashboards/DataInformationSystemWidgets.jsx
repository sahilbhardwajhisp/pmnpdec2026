import { NO_DATA, displayNumber, displayPercent, sharePercent } from '../../utils/dataAvailability';
import React from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from '../ReportedChart';
import { useDataInformationAnalytics } from '../../utils/useDataInformationAnalytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);


const DataInformationSystemWidgets = ({ filters = {}, offlineMode }) => {
    const analytics = useDataInformationAnalytics(filters, offlineMode);

    // DHIS2-only rendering: when figures are unavailable the whole dashboard
    // shows its empty state (no ODK fallback on this page).
    if (!analytics.values) {
        return (
            <div className="key-figures-panel">
                <h3>IT Infrastructure Checklist</h3>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    const v = analytics.values;
    // With only one inventory category reported, its share is unknown, not 100%.
    const withNetPct = sharePercent(v.pcWithNet, v.totalPCs);
    const withoutNetPct = sharePercent(v.pcWithoutNet, v.totalPCs);

    const systems = [
        { label: 'FHSIS', yes: v.fhsisYes, responding: v.fhsisRespondingLguCount },
        { label: 'OPT+', yes: v.optYes, responding: v.optRespondingLguCount },
        { label: 'PMNP', yes: v.pmnpYes, responding: v.pmnpRespondingLguCount },
        { label: 'MELLPI', yes: v.mellpiYes, responding: v.mellpiRespondingLguCount },
        { label: 'iClinicSys', yes: v.iclinicsysYes, responding: v.iclinicsysRespondingLguCount },
        { label: 'Others', yes: v.othersysYes, responding: v.othersysRespondingLguCount },
    ];

    const locationData = {
        labels: ['PC w/ Internet', 'PC w/o Internet', 'Printers', 'Standby Generators', 'Emergency Lights'],
        datasets: [
            {
                label: 'BHS Qty',
                data: [v.pcWithNetBhs, v.pcWithoutNetBhs, v.printersBhs, v.generatorsBhs, v.emergencyLightsBhs],
                backgroundColor: '#4e73df'
            },
            {
                label: 'MNAO Qty',
                data: [v.pcWithNetMnao, v.pcWithoutNetMnao, v.printersMnao, v.generatorsMnao, v.emergencyLightsMnao],
                backgroundColor: '#1cc88a'
            }
        ]
    };

    return (
        <>
            <div className="key-figures-panel">
                <h3>IT Infrastructure Checklist</h3>
                <p style={{ fontSize: '0.85rem', color: '#858796', marginBottom: '1.5rem' }}>
                    Inventory Summary of Data Information Systems · {analytics.ou.name} · {filters.year ? 'Reporting year' : 'Latest reported year'}: {analytics.period}
                </p>
                <div className="coverage-section">
                    <div className="coverage-grid">
                        <div className="coverage-item">
                            <div className="coverage-label">PC with Internet</div>
                            <div className="coverage-value">{displayNumber(v.pcWithNet)}</div>
                            {withNetPct != null && <div className="coverage-perc">{displayPercent(withNetPct)}</div>}
                        </div>
                        <div className="coverage-item">
                            <div className="coverage-label">PC without Internet</div>
                            <div className="coverage-value">{displayNumber(v.pcWithoutNet)}</div>
                            {withoutNetPct != null && <div className="coverage-perc">{displayPercent(withoutNetPct)}</div>}
                        </div>
                        <div className="coverage-item">
                            <div className="coverage-label">Licensed Office Software</div>
                            <div className="coverage-value" title="Number of Yes responses, not number of licenses">{displayNumber(v.licensedOfficeSoftware)}</div>
                        </div>
                    </div>
                    <div className="coverage-grid" style={{ marginTop: '.5rem' }}>
                        <div className="coverage-item">
                            <div className="coverage-label">Emergency Lights</div>
                            <div className="coverage-value">{displayNumber(v.emergencyLights)}</div>
                        </div>
                        <div className="coverage-item">
                            <div className="coverage-label">Standby Generators</div>
                            <div className="coverage-value">{displayNumber(v.generators)}</div>
                        </div>
                        <div className="coverage-item">
                            <div className="coverage-label">Printers</div>
                            <div className="coverage-value">{displayNumber(v.printers)}</div>
                        </div>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginTop: '1.5rem', marginBottom: '1.5rem' }}>
                <div className="chart-card">
                    <h4>Location Presence: BHS vs. MNAO</h4>
                    <div style={{ height: '300px' }}>
                        <Bar
                            data={locationData}
                            options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                scales: { y: { beginAtZero: true } }
                            }}
                        />
                    </div>
                </div>

                <div className="chart-card">
                    <h4>System Implementation Summary</h4>
                    {systems.map(sys => (
                        <SummaryRow key={sys.label} label={`${sys.label} Present`} count={sys.yes} total={sys.responding} />
                    ))}
                </div>
            </div>
        </>
    );
};

const SummaryRow = ({ label, count, total }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #e3e6f0' }}>
        <span style={{ fontSize: '0.9rem', color: '#5a5c69' }}>{label}</span>
        <span style={{ fontSize: '0.9rem', fontWeight: 'bold', color: count == null ? '#555' : count > 0 ? '#1cc88a' : '#e74a3b' }}>
            {displayNumber(count)}{total != null ? ` / ${total}` : ''}
        </span>
    </div>
);

export default DataInformationSystemWidgets;
