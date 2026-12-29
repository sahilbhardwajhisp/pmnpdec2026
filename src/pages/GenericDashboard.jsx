import React, { useMemo, useState } from 'react';
import Layout from '../components/Layout';
import Filters from '../components/Filters';
import Sidebar from '../components/Sidebar';
import Pagination from '../components/Pagination';
import DashboardWidgets from '../components/dashboards/DashboardWidgets';

const GenericDashboard = ({ config }) => {
    const [filterValues, setFilterValues] = useState({
        region: '',
        province: '',
        municipality: '',
        year: '',
        quarter: ''
    });
    // A widget can put an action beside the filters without fetching its figures twice.
    const [actionsTarget, setActionsTarget] = useState(null);
    const hasCsvExport = config.id === 'demographic_socioeconomic';
    // The analytics widgets expect '01' for official data; it is not a user preference.
    const filters = useMemo(() => ({ ...filterValues, real_training: '01' }), [filterValues]);

    return (
        <Layout footerContent={<Pagination currentFormId={config.id} />}>
            <Filters onFilterChange={setFilterValues} currentModule={config.id}
                actionsRef={hasCsvExport ? setActionsTarget : undefined} />

            <div className="welcome-banner" style={{ display: 'flex', alignItems: 'center', minHeight: '3rem', textAlign: 'start' }}>
                <h2>{config.name}</h2>
            </div>

            <main className="main-content">
                <div className="content-grid">
                    <Sidebar />
                    <div className="dashboard-main">
                        {/* Each widget loads its own DHIS2 figures. Keep optional records off this path. */}
                        <DashboardWidgets config={config} filters={filters} actionsTarget={actionsTarget} />
                    </div>
                </div>
            </main>
        </Layout>
    );
};

export default GenericDashboard;
