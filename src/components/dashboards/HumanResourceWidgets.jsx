import { NO_DATA, displayNumber, isReported, sumReported } from '../../utils/dataAvailability';
import React, { useState } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement } from 'chart.js';
import { Bar, Doughnut } from '../ReportedChart';
import { useHumanResourceAnalytics } from '../../utils/useHumanResourceAnalytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);


// Trainings present in the DHIS2 pull: HSP PDE, CHW PDE, combined indicator.
const TRAININGS = [
    { name: 'IYCF', hsp: 'iycfHsp', chw: 'iycfChw', total: 'iycfTotal', color: '#FF6384' },
    { name: 'UHC Primary Care', hsp: 'uhcpcwHsp', chw: null, total: null, color: '#36A2EB' },
    { name: 'IMCI', hsp: 'imciHsp', chw: 'imciChw', total: 'imciTotal', color: '#FFCE56' },
    { name: 'PIMAM', hsp: 'pimamHsp', chw: 'pimamChw', total: 'pimamTotal', color: '#4BC0C0' },
    { name: 'Nutrition in Emergencies', hsp: 'nieHsp', chw: 'nieChw', total: 'nieTotal', color: '#9966FF' },
    { name: 'Community Mobilization', hsp: 'tcnsdHsp', chw: 'tcnsdChw', total: 'tcnsdTotal', color: '#FF9F40' },
    { name: 'OHG / IPCS per Life Stages', hsp: 'ohgHsp', chw: 'ohgChw', total: null, color: '#FF6B6B' },
    { name: 'ECCD Level 1', hsp: 'eccd1Hsp', chw: 'eccd1Chw', total: 'eccd1Total', color: '#C9CBCF' },
    { name: 'ECCD Level 2', hsp: 'eccd2Hsp', chw: 'eccd2Chw', total: 'eccd2Total', color: '#4D5360' },
];

const LCE_TRAININGS = [
    { key: 'lceRecent3yr', label: 'LCE/HSP trained in last 3 years' },
    { key: 'lceNutritionMgmt', label: 'Nutrition Management' },
    { key: 'lceShepherding', label: 'Shepherding' },
    { key: 'lceLhearn', label: 'LHEARN' },
    { key: 'lceLnap', label: 'LNAP to CDP' },
    { key: 'lceHlgp', label: 'HLGP' },
    { key: 'lceUhc', label: 'UHC Course' },
    { key: 'lceSbc', label: 'SBC Planning & Budgeting' },
];

const HumanResourceWidgets = ({ filters = {}, offlineMode }) => {
    const analytics = useHumanResourceAnalytics(filters, offlineMode);
    const [selectedFilter, setSelectedFilter] = useState('all');

    // DHIS2-only rendering: when figures are unavailable the whole dashboard
    // shows its empty state (no ODK fallback on this page).
    if (!analytics.values) {
        return (
            <div className="key-figures-panel">
                <h3>Workforce Summary</h3>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    const v = analytics.values;
    const staffChartData = {
        labels: ['Doctors', 'Nurses', 'Midwives', 'MedTech', 'Pharmacists', 'Nutritionists', 'BHWs'],
        datasets: [{
            data: [v.docs, v.nurses, v.midwives, v.medtech, v.pharma, v.nutritionist, v.bhws],
            backgroundColor: ['#e91e63', '#2196f3', '#9c27b0', '#8e24aa', '#ff9800', '#673ab7', '#4caf50']
        }]
    };

    const employmentDough = {
        labels: ['Permanent', 'Contractual', 'DOH/Other'],
        datasets: [{ data: [v.permanent, v.contractual, v.doh], backgroundColor: ['#2ecc71', '#f39c12', '#e74c3c'] }]
    };

    const staffByStatusData = {
        labels: ['Docs', 'Nurses', 'Midwives', 'MedTech', 'Pharma', 'Nutri'],
        datasets: [
            { label: 'Permanent', data: [v.docsPerm, v.nursesPerm, v.midwivesPerm, v.medtechPerm, v.pharmaPerm, v.nutritionistPerm], backgroundColor: '#2ecc71' },
            { label: 'Contractual', data: [v.docsContractual, v.nursesContractual, v.midwivesContractual, v.medtechContractual, v.pharmaContractual, v.nutritionistContractual], backgroundColor: '#f39c12' },
            { label: 'DOH/Other', data: [v.docsDoh, v.nursesDoh, v.midwivesDoh, v.medtechDoh, v.pharmaDoh, v.nutritionistDoh], backgroundColor: '#e74c3c' }
        ]
    };

    const groupedTrainingData = {
        labels: TRAININGS.map(t => t.name),
        datasets: [
            { label: 'HSP', data: TRAININGS.map(t => v[t.hsp]), backgroundColor: '#4caf50' },
            { label: 'CHW', data: TRAININGS.map(t => v[t.chw]), backgroundColor: '#2196f3' }
        ]
    };

    const getTrainingStatusData = () => {
        const rows = TRAININGS.filter(t => selectedFilter === 'all' ||
            (selectedFilter === 'hsp' && v[t.hsp] != null) ||
            (selectedFilter === 'chw' && t.chw && v[t.chw] != null));
        return {
            labels: rows.map(t => t.name),
            datasets: [{
                label: selectedFilter === 'hsp' ? 'HSP Trained' : selectedFilter === 'chw' ? 'CHW Trained' : 'Total Trained',
                data: rows.map(t => selectedFilter === 'hsp' ? v[t.hsp]
                    : selectedFilter === 'chw' ? v[t.chw]
                    : v[t.total] ?? sumReported(v[t.hsp], v[t.chw])),
                backgroundColor: selectedFilter === 'all' ? rows.map(t => t.color) : '#FF6B6B'
            }]
        };
    };

    const lceData = {
        labels: LCE_TRAININGS.map(t => t.label),
        datasets: [{
            label: 'Leadership Trained',
            data: LCE_TRAININGS.map(t => v[t.key]),
            backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40', '#C9CBCF', '#4D5360']
        }]
    };

    const chwTrainingStatus = {
        labels: ['Trained', 'Untrained'],
        datasets: [{ data: [v.chwTrained, v.chwUntrained], backgroundColor: ['#4caf50', '#ccc'] }]
    };

    const barOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } };
    const doughOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } };

    const staffCards = [
        { title: 'Doctors', value: v.docs, color: '#e91e63' },
        { title: 'Nurses', value: v.nurses, color: '#2196f3' },
        { title: 'Midwives', value: v.midwives, color: '#9c27b0' },
        { title: 'MedTech', value: v.medtech, color: '#8e24aa' },
        { title: 'Pharmacists', value: v.pharma, color: '#ff9800' },
        { title: 'Nutritionists', value: v.nutritionist, color: '#673ab7' },
        { title: 'BHWs', value: v.bhws, color: '#4caf50' },
        { title: 'Total Staff', value: v.totalStaff, color: '#3498db' },
    ];

    return (
        <div style={{ padding: '1.5rem' }}>
            <div className="key-figures-panel">
                <h3 style={{ marginBottom: '0.25rem' }}>Workforce Summary
</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginTop: '1rem' }}>
                    {staffCards.map(card => (
                        <StaffCard key={card.title} title={card.title} count={card.value} color={card.color} />
                    ))}
                </div>

                <div style={{ marginTop: '1.5rem' }}>
                    <h4 style={{ fontSize: '1rem', marginBottom: '1rem' }}>Training Metrics (Total Trained)</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                        {TRAININGS.filter(t => t.total).map(t => (
                            <TrainingItem key={t.name} label={`${t.name} Trained`} value={v[t.total]} />
                        ))}
                        <TrainingItem label="UHC Primary Care Trained (HSP)" value={v.uhcpcwHsp} />
                        <TrainingItem label="Health & Nutrition Governance" value={v.governanceTotal} highlight />
                    </div>
                </div>

                <div style={{ marginTop: '1.5rem', padding: '1rem', background: '#f5f5f5', borderRadius: '8px' }}>
                    <h4 style={{ fontSize: '1rem', marginBottom: '1rem' }}>Nutrition Program Staff Status</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
                        <div style={{ background: '#fff', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid #FF6B6B' }}>
                            <h5 style={{ margin: 0, color: '#333', fontSize: '0.9rem' }}>Nutrition Action Officer (NAO)</h5>
                            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#FF6B6B', margin: '0.5rem 0' }}>{displayNumber(v.naoNum)}</div>
                            <div style={{ fontSize: '0.85rem', color: '#666' }}>
                                <div>Full-time: <strong>{displayNumber(v.naoFulltime)}</strong></div>
                                <div>Years in Service: {displayNumber(v.naoYears)}</div>
                                <div>NAO Office: {displayNumber(v.naoOffice)}</div>
                            </div>
                        </div>
                        <div style={{ background: '#fff', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid #4ECDC4' }}>
                            <h5 style={{ margin: 0, color: '#333', fontSize: '0.9rem' }}>Nutrition Program Coordinator (NPC)</h5>
                            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#4ECDC4', margin: '0.5rem 0' }}>{displayNumber(v.npcNum)}</div>
                            <div style={{ fontSize: '0.85rem', color: '#666' }}>
                                <div>Full-time: <strong>{displayNumber(v.npcFulltime)}</strong></div>
                                <div>Years in Service: {displayNumber(v.npcYears)}</div>
                                <div>NPC Office: {displayNumber(v.npcOffice)}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                <ChartCard title="Staff Distribution">
                    <Bar data={staffChartData} options={barOptions} />
                </ChartCard>
                <ChartCard title="Employment Status">
                    <Doughnut data={employmentDough} options={doughOptions} />
                </ChartCard>
                <ChartCard title="Staff by Status">
                    <Bar data={staffByStatusData} options={{ ...barOptions, scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } }, plugins: { legend: { display: true } } }} />
                </ChartCard>
                <ChartCard title="Training: HSP vs CHW">
                    <Bar data={groupedTrainingData} options={{ ...barOptions, plugins: { legend: { display: true } } }} />
                </ChartCard>
            </div>

            <div style={{ marginTop: '2rem', background: '#fff', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h4 style={{ margin: 0 }}>Training Status by Health Worker Type</h4>
                    <select
                        value={selectedFilter}
                        onChange={e => setSelectedFilter(e.target.value)}
                        style={{ padding: '0.5rem 1rem', borderRadius: '6px', border: '1px solid #ddd', fontSize: '1rem', cursor: 'pointer', background: '#f9f9f9' }}
                    >
                        <option value="all">All Health Workers</option>
                        <option value="hsp">HSP Only</option>
                        <option value="chw">CHW Only</option>
                    </select>
                </div>
                <div style={{ height: '350px' }}>
                    <Bar data={getTrainingStatusData()} options={{ ...barOptions, plugins: { legend: { display: true } } }} />
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                <ChartCard title="LCE/HSP Leadership Training">
                    <Bar data={lceData} options={barOptions} />
                </ChartCard>
                <ChartCard title="CHW Training Coverage">
                    <Doughnut data={chwTrainingStatus} options={doughOptions} />
                </ChartCard>
            </div>

            <div style={{ background: '#f0f7ff', padding: '1.5rem', borderRadius: '12px', marginTop: '1.5rem', border: '2px solid #4ECDC4' }}>
                <h4 style={{ margin: '0 0 1rem 0', color: '#0066cc' }}>Health & Nutrition Governance Training Summary</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
                    <GovernanceCard title="LCE/Leaders Trained" count={v.governanceTotal} subtitle="Health and Nutrition Governance" icon="👥" />
                    <GovernanceCard title="HSP Trained (HLGP)" count={v.lceHlgp} subtitle="Health Leadership Governance Program" icon="🏥" />
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
                <RatioCard title="HSP per 1,000 pop" value={v.hspPer1000} sub={isReported(v.population) ? `Pop: ${displayNumber(v.population)}` : ''} />
                <RatioCard title="BHW per 1,000 pop" value={v.bhwPer1000} sub={v.population > 0 ? `BHWs: ${displayNumber(v.bhws)}` : ''} />
            </div>
        </div>
    );
};

const StaffCard = ({ title, count, color }) => (
    <div style={{ background: '#f9f9f9', borderRadius: '8px', padding: '1rem', textAlign: 'center', borderLeft: `4px solid ${color}`, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
        <h4 style={{ fontSize: '0.8rem', color: '#636e72', margin: 0 }}>{title}</h4>
        <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#2d3436' }}>{displayNumber(count)}</div>
    </div>
);

const ChartCard = ({ title, children }) => (
    <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
        <h4 style={{ marginBottom: '1rem' }}>{title}</h4>
        <div style={{ height: '280px' }}>{children}</div>
    </div>
);

const RatioCard = ({ title, value, sub }) => (
    <div style={{ padding: '1rem', borderRadius: 8, background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.04)', border: '1px solid #f0f0f0' }}>
        <h5 style={{ margin: 0, color: '#666', fontSize: '0.85rem' }}>{title}</h5>
        <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{displayNumber(value)}</div>
        {sub && <div style={{ color: '#999', fontSize: '0.75rem', marginTop: '0.25rem' }}>{sub}</div>}
    </div>
);

const TrainingItem = ({ label, value, highlight }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid #eee', background: highlight ? '#fffde7' : 'transparent' }}>
        <span style={{ fontWeight: highlight ? 600 : 400 }}>{label}</span>
        <span style={{ fontWeight: 700, color: highlight ? '#f57f17' : '#2d3436' }}>{displayNumber(value)}</span>
    </div>
);

const GovernanceCard = ({ title, count, subtitle, icon }) => (
    <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', border: '2px solid #4ECDC4', textAlign: 'center' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>{icon}</div>
        <h5 style={{ margin: 0, color: '#0066cc', fontSize: '1rem' }}>{title}</h5>
        <div style={{ fontSize: '2rem', fontWeight: 700, color: '#4ECDC4', margin: '0.5rem 0' }}>{displayNumber(count)}</div>
        <p style={{ fontSize: '0.85rem', color: '#666', margin: 0 }}>{subtitle}</p>
    </div>
);

export default HumanResourceWidgets;
