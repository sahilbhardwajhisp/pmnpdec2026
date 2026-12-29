import React from 'react';
import { FileText, MapPin, Calendar } from 'lucide-react';

const StatsGrid = ({ total, municipalitiesCount, lastUpdated }) => {
    return (
        <div className="indicators-row">
            <div className="indicator-card">
                <div className="indicator-name">Total Submissions</div>
                <div className="indicator-value">{total}</div>
            </div>

            <div className="indicator-card">
                <div className="indicator-name">Municipalities</div>
                <div className="indicator-value">{municipalitiesCount}</div>
            </div>

            <div className="indicator-card">
                <div className="indicator-name">Last Updated</div>
                <div className="indicator-value" style={{ fontSize: '1.2rem' }}>{lastUpdated}</div>
            </div>
        </div>
    );
};

export default StatsGrid;
