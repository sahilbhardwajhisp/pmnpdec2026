import { NO_DATA, displayNumber, displayPercent } from '../../utils/dataAvailability';
import React from 'react';
import { useNutritionSensitiveAnalytics } from '../../utils/useNutritionSensitiveAnalytics';

const NutritionSensitiveWidget = ({ filters = {}, offlineMode }) => {
    const analytics = useNutritionSensitiveAnalytics(filters, offlineMode);
    return <NutritionSensitiveView analytics={analytics} year={filters.year} />;
};

export const NutritionSensitiveView = ({ analytics, year }) => {

    // DHIS2-only rendering: when figures are unavailable the whole dashboard
    // shows its empty state (no ODK fallback on this page).
    if (!analytics.values) {
        return (
            <div className="key-figures-panel">
                <h3>Overview of Nutrition-Sensitive Services</h3>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    const v = analytics.values;

    return (
        <div className="main-content">
            <div className="welcome-banner" style={{ marginBottom: '1.5rem', borderRadius: '8px' }}>
                <h2>Overview of Nutrition-Sensitive Services</h2>
                <p>{analytics.ou.name} · {year ? 'Reporting year' : 'Latest reported year'}: {analytics.period}</p>
            </div>

            <div className="charts-grid" style={{ gridTemplateColumns: '1fr' }}>
                {/* SECTION 1: WASH */}
                <div className="chart-card">
                    <h4 style={{ borderBottom: '2px solid var(--success)', paddingBottom: '0.5rem' }}>Water, Sanitation, and Hygiene (WASH) &amp; Environmental Health</h4>
                    <div className="service-grid" style={{ marginTop: '1rem', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                        <ServiceCard label="Households with a safe water supply" value={v.wash_safe_water} type="infant" percentage={v.pctWaterSupply} />
                        <ServiceCard label="Households with safely managed sanitation" value={v.wash_sanitation_mgt} type="infant" percentage={v.pctSanitation} />
                        <ServiceCard label="Households with safely managed drinking water" value={v.wash_safe_drinking} type="infant" percentage={v.pctSafeDrinking} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                        <ServiceCard label="Zero Open Defecation (ZOD) Barangays" value={v.wash_zod_barangays} type="infant" percentage={v.pctZodBrgy} />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                        <CountGroupCard title="Households by water source level" items={[
                            { label: 'Level 1 (Point Source)', val: v.wash_safe_water_l1, pct: v.pctL1 },
                            { label: 'Level 2 (Communal Faucet System)', val: v.wash_safe_water_l2, pct: v.pctL2 },
                            { label: 'Level 3 (Waterworks System)', val: v.wash_safe_water_l3, pct: v.pctL3 }
                        ]} />
                        <CountGroupCard title="Households by sanitation type" items={[
                            { label: 'Flush toilet with septic tank', val: v.wash_bs_flush_septic, pct: v.pctSeptic },
                            { label: 'Flush toilet connected to sewer', val: v.wash_bs_flush_sewer, pct: v.pctSewer },
                            { label: 'Ventilated improved pit latrine', val: v.wash_bs_vip, pct: v.pctVip }
                        ]} />
                    </div>
                </div>

                {/* SECTION 2: ECCD & 4PS */}
                <div className="chart-card">
                    <h4 style={{ borderBottom: '2px solid var(--orange-header)', paddingBottom: '0.5rem' }}>Social Protection (ECCD &amp; 4Ps)</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginTop: '1rem' }}>
                        <CountGroupCard title="ECCD Enrollment" items={[
                            { label: 'Total enrolled (ages 2 to <5)', val: v.eccd_enrolled_total, pct: v.pctEccEnroll },
                            { label: 'Ages 2 to <4', val: v.eccd_2_4y, pct: v.pctEcc2to4 },
                            { label: 'Ages 4 to <5', val: v.eccd_4_5y, pct: v.pctEcc4to5 },
                            { label: 'Ages 3 to <5', val: v.eccd_3_5y, pct: v.pctEcc3to5 }
                        ]} />
                        <CountGroupCard title="Program Reach" items={[
                            { label: 'Barangays with day care centers', val: v.eccd_daycare_brgy },
                            { label: '4Ps female grantees with children under 5', val: v.ffg_4ps_female },
                            { label: '4Ps children under 5', val: v.fcu_4ps_children }
                        ]} />
                        <CountGroupCard title="Infrastructure & Personnel" items={[
                            { label: 'Renovated day care centers', val: v.eccd_improved },
                            { label: 'Barangays with child development workers', val: v.eccd_CDW },
                            { label: 'Indigenous households in 4Ps', val: v.hhip4pspop_fhis }
                        ]} />
                    </div>
                </div>

                {/* SECTION 3: IP SERVICES */}
                <div className="chart-card">
                    <h4 style={{ borderBottom: '2px solid var(--accent-color)', paddingBottom: '0.5rem' }}>Indigenous Peoples Services</h4>
                    <div className="service-grid" style={{ marginTop: '1rem', gridTemplateColumns: 'repeat(2, 1fr)' }}>
                        <ServiceCard label="Municipal IP Coverage" value={v.pctMunIPCoverage} type="maternal" format={displayPercent} />
                        <ServiceCard label="Indigenous households benefiting from PMNP" value={v.ip_hh_pmnp} type="maternal" percentage={v.pctIphhPmnp} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                        <CountGroupCard title="Health Access" items={[
                            { label: 'Women with access to antenatal care', val: v.ip_anc },
                            { label: 'Women with access to postnatal care', val: v.ip_pnc },
                            { label: 'Households with access to IYCF services', val: v.ip_iycf }
                        ]} />
                        <CountGroupCard title="Other Support" items={[
                            { label: 'Households with micronutrient supplementation', val: v.ip_ms },
                            { label: 'Women with access to ECCD services', val: v.ip_eccdm },
                            { label: 'Households with access to ECCD services', val: v.ip_eccdc }
                        ]} />
                    </div>
                </div>
            </div>
        </div>
    );
};

const ServiceCard = ({ label, value, type, percentage, format = displayNumber }) => (
    <div className={`service-card ${type}`} style={{ padding: '1.25rem', position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {percentage != null && (
            <div className="coverage-perc" style={{ position: 'absolute', top: '10px', right: '10px' }}>
                {displayPercent(percentage)}
            </div>
        )}
        <div className="service-label" style={{ fontSize: '0.75rem', fontWeight: '600', paddingRight: '40px' }}>{label}</div>
        <div className="service-value" style={{ fontSize: '2rem', marginTop: '0.5rem', color: 'var(--primary-dark)' }}>
            {format(value)}
        </div>
    </div>
);

// The count report contains no coverage denominators. Only show a rate when DHIS2 reports it.
const CountGroupCard = ({ title, items }) => (
    <div style={{
        padding: '1rem',
        background: 'var(--bg-light)',
        borderRadius: '8px',
        border: '1px solid var(--border-color)',
        height: '100%',
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
    }}>
        <h5 style={{
            margin: '0 0 0.75rem 0',
            color: 'var(--text-light)',
            fontSize: '0.75rem',
            borderBottom: '1px solid var(--border-color)',
            paddingBottom: '6px',
            textTransform: 'uppercase',
            letterSpacing: '0.5px'
        }}>
            {title}
        </h5>
        {items.map(({ label, val, pct }) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text-dark)' }}>{label}</span>
                <span style={{ fontWeight: '700', color: 'var(--primary-dark)' }}>
                    {displayNumber(val)}{pct != null ? ` (${displayPercent(pct)})` : ''}
                </span>
            </div>
        ))}
    </div>
);

export default NutritionSensitiveWidget;
