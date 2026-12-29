import { NO_DATA, displayNumber, displayPercent, sumReported, sharePercent } from '../../utils/dataAvailability';
import React from 'react';
import { useNutritionSpecificAnalytics } from '../../utils/useNutritionSpecificAnalytics';

// Prefer the DHIS2 indicator when present; otherwise the widget-consistent
// share (num / den * 100), same math as the original ODK version.
const pctOf = (indicator, num, den) => indicator ?? sharePercent(num, den);

const NutritionSpecificWidget = ({ filters = {}, offlineMode }) => {
    const analytics = useNutritionSpecificAnalytics(filters, offlineMode);

    // DHIS2-only rendering: when figures are unavailable the whole dashboard
    // shows its empty state (no ODK fallback on this page).
    if (!analytics.values) {
        return (
            <div className="main-content">
                <div className="welcome-banner" style={{ marginBottom: '1.5rem', borderRadius: '8px' }}>
                    <h2>Overview of Nutrition-Specific Services</h2>
                </div>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    const s = analytics.values;
    const totalMNP = s.mnp_num ?? sumReported(s.mnp_6_11, s.mnp_12_23);
    const totalVitA = s.vita_num ?? sumReported(s.vitA_6_11, s.vitA_12_59);
    const totalVitADiarrhea = s.totalVitADiarrhea ?? sumReported(s.vitA_diarrhea_6_11, s.vitA_diarrhea_12_59);
    const pop6_23 = s.pop6_23 ?? sumReported(s.pop611m, s.pop1223m);

    return (
        <div className="main-content">
            <div className="welcome-banner" style={{ marginBottom: '1.5rem', borderRadius: '8px' }}>
                <h2>Overview of Nutrition-Specific Services</h2>
            </div>

            <div className="charts-grid">
                {/* SECTION 1: MATERNAL HEALTH */}
                <div className="chart-card">
                    <h4 style={{ borderBottom: '2px solid #e91e63', paddingBottom: '0.5rem' }}>Maternal Health</h4>
                    <div className="service-grid">
                        <ServiceCard label="Pregnant women with at least 4 Antenatal Care Visits" value={s.preg_anc} type="maternal" percentage={pctOf(s.pctPregAnc, s.preg_anc, s.popPLW)} />
                        <ServiceCard label="Pregnant women who completed Iron Folic Acid Intake" value={s.preg_ifa} type="maternal" percentage={pctOf(s.pctPregIfa, s.preg_ifa, s.popPLW)} />
                        <ServiceCard label="Pregnant women who completed MMS supplements" value={s.preg_mms} type="maternal" percentage={pctOf(s.pctPregMms, s.preg_mms, s.popPLW)} />
                        <ServiceCard label="Post-partum women who completed atleast two checkups" value={s.pp_pnc} type="maternal" percentage={pctOf(s.pctPpPnc, s.pp_pnc, s.popPLW)} />
                        <ServiceCard label="Facility-based Deliveries (FBD)" value={s.faci_birth} type="maternal" percentage={pctOf(s.pctFaciBirth, s.faci_birth, s.popPLW)} />
                        <ServiceCard label="Births attended by skilled health personnel (SHP)" value={s.skilled_births} type="maternal" percentage={pctOf(s.pctSkilledBirths, s.skilled_births, s.popPLW)} />
                    </div>
                </div>

                {/* SECTION 2: FEEDING PRACTICES */}
                <div className="chart-card">
                    <h4 style={{ borderBottom: '2px solid #2196f3', paddingBottom: '0.5rem' }}>Feeding Practices</h4>
                    <div className="service-grid" style={{ marginBottom: '1rem' }}>
                        <ServiceCard label="Exclusive Breastfed 0-5.9 month old infants(EBF)" value={s.ebf_num} type="infant" percentage={pctOf(s.pctEbf, s.ebf_num, s.pop06m)} />
                        <ServiceCard label="Newborns initiated on breastfeeding immediately after birth" value={s.early_init_num} type="infant" percentage={pctOf(s.pctEarlyInit, s.early_init_num, pop6_23)} />
                        <ServiceCard label="Infants who continued breastfeeding and were introduced to complementary feeding" value={s.contfeeding_num} type="infant" percentage={pctOf(s.pctContFeeding, s.contfeeding_num, pop6_23)} />
                    </div>
                    <div className="service-grid" style={{ marginBottom: '1rem' }}>
                        <ServiceCard label="Total Births" value={s.total_births} type="infant" percentage={pctOf(null, s.total_births, s.popPLW)} />
                        <ServiceCard label="Total Live Births" value={s.live_births} type="infant" percentage={pctOf(s.pctLiveBirths, s.live_births, s.popPLW)} />
                    </div>
                </div>
            </div>

            {/* SECTION 3: INFANT & CHILD HEALTH */}
            <div className="key-figures-panel">
                <h3>Infant & Child Health</h3>
                <div className="coverage-section" style={{ marginBottom: '1.5rem', marginTop: '1.5rem' }}>
                    <h4 style={{ borderBottom: '2px solid #4caf50', paddingBottom: '0.5rem' }}>Infant & Child Health</h4>
                    <MultiSegmentProgress
                        label="Deliveries Summary"
                        max={sumReported(s.live_births, s.fetal_deaths)}
                        segments={[
                            { label: 'Full Term', value: s.fullterm, color: '#2e7d32' },
                            { label: 'Pre-term', value: s.preterm, color: '#4caf50' },
                            { label: 'Fetal Deaths', value: s.fetal_deaths, color: '#f44336' },
                        ]}
                    />
                    <ProgressItem label="Low Birth Weight" value={s.lbw_num} max={s.lbw_den} type="infant" />
                    <ProgressItem label="Fully Immunized" value={s.fic_num} max={s.pop_00_12mos} type="infant" />

                    <h4 style={{ borderBottom: '1px solid #eee', paddingBottom: '8px', marginBottom: '15px' }}>Supplementation Coverage</h4>

                    <MultiSegmentProgress
                        label="Micronutrient Powder"
                        max={totalMNP}
                        segments={[
                            { label: '6-11 months', value: s.mnp_6_11, color: '#2e7d32' },
                            { label: '12-23 months', value: s.mnp_12_23, color: '#4caf50' },
                        ]}
                    />
                    <MultiSegmentProgress
                        label="Vitamin A Supplementation"
                        max={totalVitA}
                        segments={[
                            { label: '6-11 months', value: s.vitA_6_11, color: '#1565c0' },
                            { label: '12-59 months', value: s.vitA_12_59, color: '#42a5f5' },
                        ]}
                    />
                    <MultiSegmentProgress
                        label="Vitamin A Supplementation for Diarrhea Cases"
                        max={totalVitADiarrhea}
                        segments={[
                            { label: '6-11 months', value: s.vitA_diarrhea_6_11, color: '#1565c0' },
                            { label: '12-59 months', value: s.vitA_diarrhea_12_59, color: '#42a5f5' },
                        ]}
                    />

                    <h4 style={{ borderBottom: '1px solid #eee', paddingBottom: '8px', marginBottom: '15px' }}>Philippine Integrated Management of Acute Malnutrition (PIMAM) </h4>

                    <MultiSegmentProgress
                        label="Severe Acute Malnutrition Cases"
                        max={s.sam_id}
                        segments={[
                            { label: 'Admitted', value: s.sam_adm, color: '#4caf50' },
                            { label: 'Cured', value: s.sam_cured, color: '#42a5f5' },
                            { label: 'Deaths', value: s.sam_death, color: '#f44336' },
                            { label: 'Defaulter', value: s.sam_defaulter, color: '#ff9800' },
                            { label: 'Non-Cured', value: s.sam_non_cured, color: '#9e9e9e' },
                        ]}
                    />

                    <MultiSegmentProgress
                        label="Moderate Acute Malnutrition Cases"
                        max={s.mam_id}
                        segments={[
                            { label: 'Admitted', value: s.mam_adm, color: '#4caf50' },
                            { label: 'Cured', value: s.mam_cured, color: '#42a5f5' },
                            { label: 'Deaths', value: s.mam_death, color: '#f44336' },
                        ]}
                    />
                </div>
            </div>
        </div>
    );
};

// --- UI Components (unchanged from the original layout) ---

const ServiceCard = ({ label, value, type, percentage }) => (
    <div className={`service-card ${type}`} style={{ padding: '1.25rem', position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {percentage != null && (
            <div className="coverage-perc" style={{ position: 'absolute', top: '10px', right: '10px' }}>
                {displayPercent(percentage, 0)}
            </div>
        )}
        <div className="service-label" style={{ fontSize: '0.65rem', padding: '0 1.3rem 0 0' }}>{label}</div>
        <div className="service-value" style={{ fontSize: '1.2rem', padding: '0 1.3rem 0 0' }}>
            {displayNumber(value)}
        </div>
    </div>
);

const ProgressItem = ({ label, value, max, type }) => {
    const percentage = sharePercent(value, max);
    let fillColor = 'linear-gradient(90deg, #8fbc8f 0%, #6b8e6b 100%)';
    if (type === 'Low Birth Weight') fillColor = 'linear-gradient(90deg, #f48fb1 0%, #e91e63 100%)';
    if (type === 'Fully Immunized') fillColor = 'linear-gradient(90deg, #90caf9 0%, #2196f3 100%)';

    return (
        <div className="progress-item" style={{ marginBottom: '1rem' }}>
            <div className="progress-label" style={{ fontSize: '0.8rem', marginBottom: '0.3rem', color: '#2d3436' }}>{label}</div>
            <div className="progress-bar-container" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="progress-bar" style={{ flex: 1, height: '18px', background: '#e0e0e0', borderRadius: '4px', overflow: 'hidden' }}>
                    <div className="progress-fill" style={{ height: '100%', borderRadius: '4px', width: `${percentage ?? 0}%`, background: fillColor, transition: 'width 0.5s ease' }}></div>
                </div>
                <span className="progress-value" style={{ fontSize: '0.85rem', fontWeight: 600, minWidth: '50px', textAlign: 'right' }}>{displayNumber(value)}</span>
            </div>
        </div>
    );
};

const MultiSegmentProgress = ({ label, segments = [], max }) => {
    const totalValue = sumReported(...segments.map(s => s.value));

    return (
        <div className="progress-item multi" style={{ marginBottom: '1.5rem' }}>
            <div className="progress-label" style={{ marginBottom: '8px', fontWeight: '600', fontSize: '0.8rem' }}>{label}</div>

            <div className="progress-bar-container" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="progress-bar" style={{
                    display: 'flex', flex: 1, background: '#eee', height: '18px', borderRadius: '4px', overflow: 'hidden'
                }}>
                    {segments.map((seg, idx) => {
                        const widthPct = sharePercent(seg.value, max) ?? 0;
                        return (
                            <div
                                key={idx}
                                style={{
                                    width: `${widthPct}%`,
                                    backgroundColor: seg.color,
                                    height: '100%',
                                    transition: 'width 0.4s ease'
                                }}
                            />
                        );
                    })}
                </div>
                <span className="progress-value" style={{ minWidth: '70px', textAlign: 'right', fontWeight: 'bold', fontSize: '0.75rem' }}>
                    {displayNumber(totalValue)}
                </span>
            </div>

            <div className="progress-legend" style={{ display: 'flex', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                {segments.map((seg, idx) => {
                    const segmentPerc = sharePercent(seg.value, totalValue);
                    return (
                        <div key={idx} style={{
                            display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.65rem',
                            background: '#f4f4f4', padding: '2px 6px', borderRadius: '10px'
                        }}>
                            <i style={{ width: '6px', height: '6px', background: seg.color, borderRadius: '50%', display: 'inline-block' }}></i>
                            <span style={{ color: '#444' }}>
                                {seg.label}: <strong>{displayNumber(seg.value)}</strong>{segmentPerc != null && ` (${displayPercent(segmentPerc, 1)})`}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default NutritionSpecificWidget;
