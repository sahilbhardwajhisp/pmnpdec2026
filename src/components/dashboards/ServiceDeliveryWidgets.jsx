import { NO_DATA, displayNumber, displayPercent, isReported, sharePercent } from '../../utils/dataAvailability';
import React, { useState } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from '../ReportedChart';
import { useServiceDeliveryAnalytics } from '../../utils/useServiceDeliveryAnalytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

// Prefer the DHIS2 indicator when present; otherwise the widget-consistent
// share (num / den * 100), same math as the original ODK version.
const pctOf = (indicator, num, den) => indicator ?? sharePercent(num, den);

const ServiceDeliveryWidgets = ({ filters = {}, offlineMode }) => {
    const [activeTab, setActiveTab] = useState('maternal');
    const analytics = useServiceDeliveryAnalytics(filters, offlineMode);
    return <ServiceDeliveryView analytics={analytics} year={filters.year} activeTab={activeTab} onTabChange={setActiveTab} />;
};

export const ServiceDeliveryView = ({ analytics, year, activeTab, onTabChange }) => {
    // DHIS2-only rendering: when figures are unavailable the whole dashboard
    // shows its empty state (no ODK fallback on this page).
    if (!analytics.values) {
        return (
            <div className="key-figures-panel">
                <h3>Service Delivery Indicators</h3>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    const s = analytics.values;

    const maxMaternal = Math.max(1, ...[s.ifaComplete, s.mmsComplete, s.calciumComplete].filter(isReported));
    const maxInfant = Math.max(1, ...[s.va611, s.va1259, s.mnp6_11, s.mnp_12_23].filter(isReported));

    const maternalChartData = {
        labels: ['Deliveries', 'Live Births', 'LBW', 'FBD'],
        datasets: [{
            label: 'Count',
            data: [s.deliveries, s.liveBirths, s.lbw, s.fbd],
            backgroundColor: ['#e91e63', '#9c27b0', '#673ab7', '#3f51b5'],
            borderRadius: 6
        }]
    };

    const pimamChartData = {
        labels: ['SAM Cases', 'SAM Cured', 'MAM Cases', 'MAM Cured'],
        datasets: [{
            label: 'Count',
            data: [s.samCases, s.samCured, s.mamCases, s.mamCured],
            backgroundColor: ['#f44336', '#4caf50', '#ff9800', '#8bc34a'],
            borderRadius: 6
        }]
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } }
    };

    return (
        <>
            <div className="key-figures-panel">
                <h3>Service Delivery Indicators · {analytics.ou.name} · {year ? 'Reporting year' : 'Latest reported year'}: {analytics.period}</h3>

                <div className="tabs" style={{ display: 'flex', borderBottom: '2px solid #eee', marginBottom: '1.5rem' }}>
                    <TabButton active={activeTab === 'maternal'} onClick={() => onTabChange('maternal')}>Maternal Services</TabButton>
                    <TabButton active={activeTab === 'infant'} onClick={() => onTabChange('infant')}>Infant & Child Services</TabButton>
                    <TabButton active={activeTab === 'pimam'} onClick={() => onTabChange('pimam')}>PIMAM</TabButton>
                </div>

                {activeTab === 'maternal' && (
                    <div className="tab-content active">
                        <div className="service-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                            <ServiceCard label="Total Deliveries" value={s.deliveries} type="maternal" />
                            <ServiceCard label="Live Births" value={s.liveBirths} type="maternal" percentage={pctOf(s.pctLiveBirths, s.liveBirths, s.deliveries)} />
                            <ServiceCard label="Low Birth Weight" value={s.lbw} type="maternal" percentage={pctOf(s.pctLbw, s.lbw, s.deliveries)} />
                            <ServiceCard label="Facility-Based Delivery" value={s.fbd} type="maternal" percentage={pctOf(s.pctFbd, s.fbd, s.deliveries)} />
                        </div>

                        <div className="progress-section" style={{ marginTop: '1.5rem' }}>
                            <h4 style={{ fontSize: '1rem', marginBottom: '1rem', color: '#2d3436' }}>Maternal Supplementation</h4>
                            <ProgressItem label="Iron and folic acid (pregnant women)" value={s.ifaComplete} max={maxMaternal} type="maternal" />
                            <ProgressItem label="Multiple micronutrient supplements (pregnant women)" value={s.mmsComplete} max={maxMaternal} type="maternal" />
                            <ProgressItem label="Calcium (pregnant women)" value={s.calciumComplete} max={maxMaternal} type="maternal" />
                        </div>

                        <div className="charts-section">
                        <div className="charts-grid">
                            <div className="chart-card">
                                <h4>Maternal Services Overview</h4>
                                <div className="chart-container">
                                    <Bar data={maternalChartData} options={options} />
                                </div>
                            </div>
                        </div>
                        </div>
                    </div>
                )}

                {activeTab === 'infant' && (
                    <div className="tab-content active">
                        <div className="service-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                            <ServiceCard label="Breastfeeding initiation" value={s.earlyBF} type="infant" percentage={s.pctEarlyBf} />
                            <ServiceCard label="Exclusive Breastfeeding (6 months)" value={s.exclusiveBF} type="infant" percentage={s.pctEbf} />
                            <ServiceCard label="Complementary feeding with breastfeeding from 6 months" value={s.continued1yr} type="infant" percentage={s.pctContFeeding} />
                        </div>

                        <div className="progress-section" style={{ marginTop: '1.5rem' }}>
                            <h4 style={{ fontSize: '1rem', marginBottom: '1rem', color: '#2d3436' }}>Micronutrient Supplementation</h4>
                            <ProgressItem label="Vitamin A (6-11 months)" value={s.va611} max={maxInfant} type="infant" />
                            <ProgressItem label="Vitamin A (12-59 months)" value={s.va1259} max={maxInfant} type="infant" />
                            <ProgressItem label="MNP (6-11 months)" value={s.mnp6_11} max={maxInfant} type="infant" />
                            <ProgressItem label="MNP (12-23 months)" value={s.mnp_12_23} max={maxInfant} type="infant" />
                        </div>
                    </div>
                )}

                {activeTab === 'pimam' && (
                    <div className="tab-content active">
                        <div className="service-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                            <ServiceCard label="SAM Admissions" value={s.samAdm} desc="Severe Acute Malnutrition" type="pimam" percentage={pctOf(s.pctSamAdm, s.samAdm, s.samCases)} />
                            <ServiceCard label="SAM Cured" value={s.samCured} type="pimam" percentage={pctOf(s.pctSamCured, s.samCured, s.samAdm)} />
                            <ServiceCard label="MAM Admissions" value={s.mamAdm} desc="Moderate Acute Malnutrition" type="pimam" percentage={pctOf(s.pctMamAdm, s.mamAdm, s.mamCases)} />
                            <ServiceCard label="MAM Cured" value={s.mamCured} type="pimam" percentage={pctOf(s.pctMamCured, s.mamCured, s.mamAdm)} />
                        </div>


                        <div className="charts-section">
                            <div className="charts-grid">
                                <div className="chart-card">
                                    <h4>PIMAM Performance</h4>
                                    <div className="chart-container">
                                        <Bar data={pimamChartData} options={options} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
};

const TabButton = ({ active, onClick, children }) => (
    <button
        onClick={onClick}
        style={{
            padding: '0.75rem 1.5rem',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.9rem',
            fontWeight: active ? '600' : '500',
            color: active ? 'var(--primary-color)' : 'var(--text-light)',
            borderBottom: active ? '3px solid var(--primary-color)' : '3px solid transparent',
            transition: 'all 0.2s',
        }}
    >
        {children}
    </button>
);

const ServiceCard = ({ label, value, desc, type, percentage }) => {
    const colors = {
        maternal: '#e91e63',
        infant: '#2196f3',
        pimam: '#ff9800',
        default: 'var(--primary-color)'
    };

    const borderColor = colors[type] || colors.default;

    return (
        <div className="service-card" style={{
            position: 'relative',
            background: '#f9f9f9',
            borderRadius: '8px',
            padding: '1rem',
            textAlign: 'center',
            border: '1px solid #eee',
            borderLeft: `4px solid ${borderColor}`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center'
        }}>
            {percentage != null && (
                <div className="coverage-perc" style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    fontSize: '0.7rem',
                    fontWeight: '600',
                    color: 'black'
                }}>
                    {displayPercent(percentage, 2)}
                </div>
            )}

            <div className="service-label" style={{ fontSize: '0.75rem', color: '#636e72', padding: '0 2.3rem 0 0' }}>
                {label}
            </div>

            <div className="service-value" style={{ fontSize: '1.5rem', fontWeight: '700', color: '#2d3436', padding: '0 2.3rem 0 0'  }}>
                {displayNumber(value)}
            </div>

            {desc && (
                <div className="service-desc" style={{ fontSize: '0.7rem', color: '#999', marginTop: '0.25rem' }}>
                    {desc}
                </div>
            )}
        </div>
    );
};

const ProgressItem = ({ label, value, max, type }) => {
    const percentage = sharePercent(value, max);
    let fillColor = 'linear-gradient(90deg, #8fbc8f 0%, #6b8e6b 100%)';
    if (type === 'maternal') fillColor = 'linear-gradient(90deg, #f48fb1 0%, #e91e63 100%)';
    if (type === 'infant') fillColor = 'linear-gradient(90deg, #90caf9 0%, #2196f3 100%)';

    return (
        <div className="progress-item" style={{ marginBottom: '1rem' }}>
            <div className="progress-label" style={{ fontSize: '0.8rem', marginBottom: '0.3rem', color: '#2d3436' }}>{label}</div>
            <div className="progress-bar-container" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="progress-bar" style={{ flex: 1, height: '20px', background: '#e0e0e0', borderRadius: '4px', overflow: 'hidden' }}>
                    <div className="progress-fill" style={{ height: '100%', borderRadius: '4px', width: `${percentage ?? 0}%`, background: fillColor, transition: 'width 0.5s ease' }}></div>
                </div>
                <span className="progress-value" style={{ fontSize: '0.85rem', fontWeight: 600, minWidth: '50px', textAlign: 'right' }}>{displayNumber(value)}</span>
            </div>
        </div>
    );
};

export default ServiceDeliveryWidgets;
