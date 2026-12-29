import { NO_DATA, displayPercent, isReported, sharePercent } from '../../utils/dataAvailability';
import React from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement } from 'chart.js';
import { Bar, Doughnut } from '../ReportedChart';
import { useFinancingAnalytics } from '../../utils/useFinancingAnalytics';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

const FinancingWidgets = ({ filters = {}, offlineMode }) => {
    const analytics = useFinancingAnalytics(filters, offlineMode);

    // DHIS2-only rendering: when figures are unavailable the whole dashboard
    // shows its empty state (no ODK fallback on this page).
    if (!analytics.values) {
        return (
            <div className="key-figures-panel">
                <h3>Health and Nutrition Budget</h3>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    const v = analytics.values;
    const { totalLnap, totalAip, totalExpended } = v;
    const remainingObligation = v.remainingObligation ?? (totalAip != null && totalExpended != null ? Math.max(0, totalAip - totalExpended) : null);
    const utilizationRate = v.utilizationRate ?? sharePercent(totalExpended, totalAip);
    const formatPHP = val => isReported(val)
        ? new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(val) : NO_DATA;

    const budgetChartData = {
        labels: ['Allocation (LNAP)', 'Obligation (AIP)', 'Expenditure'],
        datasets: [{
            label: 'PHP Amount',
            data: [totalLnap, totalAip, totalExpended],
            backgroundColor: ['#4caf50', '#ff9800', '#2196f3'],
            borderRadius: 6
        }]
    };

    const distributionData = {
        labels: ['Expended', 'Remaining Obligation'],
        datasets: [{
            data: [totalExpended, remainingObligation != null ? Math.max(0, remainingObligation) : null],
            backgroundColor: ['#2196f3', '#eceff1']
        }]
    };

    return (
        <>
            <div className="key-figures-panel">
                <h3>Health and Nutrition Budget
</h3>
                <div className="indicators-row"></div>
                <div style={{ padding: '10px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginBottom: '25px' }}>
                        <BudgetCard title="Total Allocation" color="green">
                            {formatPHP(totalLnap)}
                        </BudgetCard>
                        <BudgetCard title="Total Obligation" color="orange">
                            {formatPHP(totalAip)}
                        </BudgetCard>
                        <BudgetCard title="Total Expenditure" color="blue">
                            {formatPHP(totalExpended)}
                        </BudgetCard>
                        <BudgetCard title="Utilization Rate" color="blue">
                            {displayPercent(utilizationRate, 1)}
                        </BudgetCard>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '20px', marginTop: '1.5rem' }}>
                <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
                    <h4 style={{ fontSize: '0.9rem', marginBottom: '15px', color: '#666' }}>Budget Lifecycle Aggregate</h4>
                    <div style={{ height: '300px' }}>
                        <Bar data={budgetChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
                    </div>
                </div>

                <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
                    <h4 style={{ fontSize: '0.9rem', marginBottom: '15px', color: '#666' }}>Expenditure vs. Obligation</h4>
                    <div style={{ height: '250px' }}>
                        <Doughnut data={distributionData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }} />
                    </div>
                </div>
            </div>
        </>
    );
};

const BudgetCard = ({ title, color, children }) => {
    const gradients = {
        green: 'linear-gradient(135deg, #66bb6a, #43a047)',
        blue: 'linear-gradient(135deg, #42a5f5, #1e88e5)',
        orange: 'linear-gradient(135deg, #ffa726, #fb8c00)'
    };

    return (
        <div style={{
            background: gradients[color] || gradients.green,
            borderRadius: '12px',
            padding: '1.5rem 1rem',
            color: 'white',
            textAlign: 'center',
            boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
        }}>
            <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.9, marginBottom: '0.5rem' }}>{title}</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{children}</div>
        </div>
    );
};

export default FinancingWidgets;
