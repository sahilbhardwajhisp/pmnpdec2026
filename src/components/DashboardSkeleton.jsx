import React from 'react';
import Sidebar from './Sidebar';

const DashboardSkeleton = () => {
    return (
        <div className="content-grid">
            <Sidebar />

            <div className="dashboard-main">
                {/* Key Figures Skeleton */}
                <div className="key-figures-panel" style={{ marginBottom: '1.5rem', background: 'white', borderRadius: '8px', padding: '1.5rem', boxShadow: 'var(--card-shadow)' }}>
                    <div className="skeleton" style={{ width: '200px', height: '24px', marginBottom: '1.5rem' }}></div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem' }}>
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} style={{
                                background: '#f8f9fa',
                                padding: '1rem',
                                borderRadius: '8px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.8rem'
                            }}>
                                <div className="skeleton" style={{ width: '60%', height: '16px' }}></div>
                                <div className="skeleton" style={{ width: '80%', height: '32px' }}></div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Charts Skeleton */}
                <div className="charts-grid" style={{ marginBottom: '1.5rem' }}>
                    <div className="chart-card">
                        <div className="skeleton" style={{ width: '50%', height: '24px', marginBottom: '1.5rem' }}></div>
                        <div className="skeleton skeleton-chart"></div>
                    </div>
                    <div className="chart-card">
                        <div className="skeleton" style={{ width: '50%', height: '24px', marginBottom: '1.5rem' }}></div>
                        <div className="skeleton skeleton-chart"></div>
                    </div>
                </div>

                {/* Table Skeleton */}
                <div className="data-section">
                    <div className="data-header">
                        <div className="skeleton" style={{ width: '200px', height: '24px', background: 'rgba(255,255,255,0.3)' }}></div>
                    </div>
                    <div className="data-table-wrapper" style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                            {[1, 2, 3, 4, 5].map(i => (
                                <div key={i} className="skeleton" style={{ height: '30px' }}></div>
                            ))}
                        </div>
                        {[1, 2, 3, 4, 5].map(i => (
                            <div key={i} className="skeleton-table-row" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                <div className="skeleton" style={{ height: '20px', width: '100%' }}></div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DashboardSkeleton;
