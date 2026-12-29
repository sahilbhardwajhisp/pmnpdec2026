import React, { useState, useEffect, useMemo } from 'react';
import { GEO_DATA } from '../data/geo-data';

const Filters = ({ onFilterChange, currentModule, actionsRef }) => {
    const [regionCode, setRegionCode] = useState('');
    const [provinceCode, setProvinceCode] = useState('');
    const [municipalityCode, setMunicipalityCode] = useState('');
    const [year, setYear] = useState('');
    const [quarter, setQuarter] = useState('');

    // Sync with parent using PSGC codes
    useEffect(() => {
        onFilterChange({
            region: regionCode,
            province: provinceCode,
            municipality: municipalityCode,
            year: year,
            quarter: quarter
        });
    }, [regionCode, provinceCode, municipalityCode, year, quarter, onFilterChange]);

    // Memoized Quarters list
    const quarters = useMemo(() => [
        { value: '1', label: 'Q1 (Jan-Mar)' },
        { value: '2', label: 'Q2 (Apr-Jun)' },
        { value: '3', label: 'Q3 (Jul-Sep)' },
        { value: '4', label: 'Q4 (Oct-Dec)' }
    ], []);

    const regions = useMemo(() => GEO_DATA.regions, []);

    const years = useMemo(() => {
        const currentYear = new Date().getFullYear();
        const startYear = 2022;
        const yearList = [];
        for (let y = currentYear; y >= startYear; y--) {
            yearList.push(y);
        }
        return yearList;
    }, []);

    // Get available provinces based on region code
    const availableProvinces = useMemo(() => {
        if (regionCode) {
            return GEO_DATA.provinces[regionCode] || [];
        }
        return [];
    }, [regionCode]);

    // Get available municipalities based on region and province codes
    const availableMunicipalities = useMemo(() => {
        if (regionCode && provinceCode) {
            const ms = GEO_DATA.municipalities[regionCode]?.[provinceCode] || [];
            return [...ms].sort((a, b) => a.label.localeCompare(b.label));
        }
        return [];
    }, [regionCode, provinceCode]);

    // Ensure municipality selection is valid when available options change
    useEffect(() => {
        if (municipalityCode && availableMunicipalities.length > 0) {
            const isValidSelection = availableMunicipalities.some(m => m.code === municipalityCode);
            if (!isValidSelection) {
                // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: clear an invalid municipality when the option list changes
                setMunicipalityCode(''); // Clear invalid municipality selection
            }
        }
    }, [availableMunicipalities, municipalityCode]);

    // Explicit handler functions to ensure proper state management
    const handleRegionChange = (newRegionCode) => {
        setRegionCode(newRegionCode);
        setProvinceCode(''); // Clear province when region changes
        setMunicipalityCode(''); // Clear municipality when region changes
    };

    const handleProvinceChange = (newProvinceCode) => {
        setProvinceCode(newProvinceCode);
        // Explicitly clear municipality when province changes to prevent stale selections
        setMunicipalityCode('');
    };

    const handleMunicipalityChange = (newMunicipalityCode) => {
        setMunicipalityCode(newMunicipalityCode);
    };

    return (
        <nav className="filter-section">
            <div className="filter-label">Filter options:</div>
            <div className="filters-container">
                {/* Region Select */}
                <div className="filter-group">
                    <label htmlFor="regionFilter">Region</label>
                    <select 
                        id="regionFilter" 
                        className="filter-input" 
                        value={regionCode} 
                        onChange={(e) => handleRegionChange(e.target.value)}
                    >
                        <option value="">All Regions</option>
                        {regions.map(r => (
                            <option key={r.code} value={r.code}>{r.label}</option>
                        ))}
                    </select>
                </div>

                {/* Province Select */}
                <div className="filter-group">
                    <label htmlFor="provinceFilter">Province</label>
                    <select 
                        id="provinceFilter" 
                        className="filter-input" 
                        value={provinceCode} 
                        onChange={(e) => handleProvinceChange(e.target.value)}
                    >
                        <option value="">All Provinces</option>
                        {availableProvinces.map(p => (
                            <option key={p.code} value={p.code}>{p.label}</option>
                        ))}
                    </select>
                </div>

                {/* Municipality Select */}
                <div className="filter-group">
                    <label htmlFor="municipalityFilter">Municipality</label>
                    <select 
                        id="municipalityFilter" 
                        className="filter-input" 
                        value={municipalityCode} 
                        onChange={(e) => handleMunicipalityChange(e.target.value)}
                    >
                        <option value="">All Municipalities</option>
                        {availableMunicipalities.map(m => (
                            <option key={m.code} value={m.code}>{m.label}</option>
                        ))}
                    </select>
                </div>

                {/* Year Select */}
                <div className="filter-group">
                    <label htmlFor="yearFilter">Year</label>
                    <select id="yearFilter" className="filter-input" value={year} onChange={e => setYear(e.target.value)}>
                        <option value="">All Years</option>
                        {years.map(y => (
                            <option key={y} value={y}>{y}</option>
                        ))}
                    </select>
                </div>

                {/* Quarter Select - Only visible for Results Framework */}
                {currentModule === 'results_framework' && (
                    <div className="filter-group">
                        <label htmlFor="quarterFilter">Quarter</label>
                        <select 
                            id="quarterFilter" 
                            className="filter-input" 
                            value={quarter} 
                            onChange={e => setQuarter(e.target.value)}
                        >
                            <option value="">All Quarters</option>
                            {quarters.map(q => (
                                <option key={q.value} value={q.value}>{q.label}</option>
                            ))}
                        </select>
                    </div>
                )}

                <button
                    onClick={() => {
                        setRegionCode('');
                        setProvinceCode('');
                        setMunicipalityCode('');
                        setYear('');
                        setQuarter('');
                    }}
                    className="filter-input"
                    style={{ marginTop: 'auto', background: '#ffebee', borderColor: '#ef5350', color: '#c62828', width: 'auto' }}
                    title="Clear all filters"
                >
                    Clear Filters
                </button>
                {actionsRef && <span className="filter-action-slot" ref={actionsRef} />}
            </div>
        </nav>
    );
};

export default Filters;