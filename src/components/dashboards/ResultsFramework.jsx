import { NO_DATA, displayNumber, displayPercent, isReported } from '../../utils/dataAvailability';
import React, { useMemo } from 'react';
import { PieChart, Pie, Cell, Label } from 'recharts';
import { useResultsFrameworkAnalytics } from '../../utils/useResultsFrameworkAnalytics';

const TARGETS = {
    "PDO 1": 60, "PDO 2": 60, "PDO 3": 50, "PDO 4": 23,
    "Indicator 1.1": 59, "Indicator 1.2": 59, "Indicator 1.3": 50, "Indicator 1.4": 20,
    "Indicator 1.5": 60, "Indicator 1.6": 65, "Indicator 1.7": 60, "Indicator 1.8": 75,
    "Indicator 1.9": 75, "Indicator 1.10": 75, "Indicator 1.11": 60, "Indicator 1.12": 93,
    "Indicator 1.13": 57, "Indicator 1.14": 95, "Indicator 1.15": 50, "Indicator 1.16": 50,
    "Indicator 3.1": 80, "Indicator 3.2": 57, "Indicator 3.3": 100, "Indicator 3.4": 59
};

const INDICATOR_DESCRIPTIONS = {
    "PDO 1": "Percentage of pregnant women who have received complete iron-folic supplements or Multiple Micronutrient supplementation",
    "PDO 2": "Percentage of pregnant women in project areas receiving prescribed antenatal care services from the first trimester of pregnancy",
    "PDO 3": "Percentage of households in participating barangays with convergence of priority nutrition-specific interventions nutrition-sensitive interventions",
    "PDO 4": "Percentage of children 6-23 months of age in project areas who meet age-appropriate minimum adequate diet (MAD)",
    "Indicator 1.1": "Percentage of primary health care facility staff trained on Infant and Young Child Feeding (IYCF), Philippines integrated management of acute malnutrition (PIMAM)",
    "Indicator 1.2": "Percentage of primary health care facility staff trained on Nutrition in Emergencies (NiE) in each barangay",
    "Indicator 1.3": "Percentage of primary health facilities with an agreed package of equipment and supplies for the First 1000 days services according to DOH standards",
    "Indicator 1.4": "Percent of Municipal Local Government Units (MLGUs) with a full complement of health care workers at the primary health care level in line with DOH staffing norms",
    "Indicator 1.5": "Percentage of primary healthcare facilities scoring at least 65% on the Quality Checklist in participating local government units (LGUs)",
    "Indicator 1.6": "Percentage of infants 0–5.9 months of age in project areas who are exclusively breastfed, as an age-appropriate diet",
    "Indicator 1.7": "Percentage who are indigenous people (IPs) who are exclusively breastfed, as an age-appropriate diet",
    "Indicator 1.8": "Percentage of 6–59-month-old children who received Vitamin A within the past six month",
    "Indicator 1.9": "Percentage of 6–11-month-old children who received Vitamin A within the past six month",
    "Indicator 1.10": "Percentage of 12–59-month-old children who received Vitamin A within the past six month",
    "Indicator 1.11": "Percentage of 6–59-month-old children who are IPs who received Vitamin A within the past six month",
    "Indicator 1.12": "Number of participating LGUs (municipality) with approved Local Nutrition Action Plan (LNAP) budgets and expenditures in accordance to plans",
    "Indicator 1.13": "Number of participating LGUs (barangay) with approved Local Nutrition Action Plan (LNAP) budgets and expenditures in accordance to plans",
    "Indicator 1.14": "Number of municipal local government units (LGUs) with at least one mass media nutrition campaign",
    "Indicator 1.15": "Percentage of households with parent/caregiver of children under 5 years old who attended at least one (1) SBC session on nutrition in the last three months",
    "Indicator 1.16": "Percentage of IP households with parent/caregiver of children under 5 years old who attended at least one (1) SBC session on nutrition in the last three months",
    "Indicator 3.1": "Percentage of Registered grievances satisfactorily resolved in line with the Grievance Redress System",
    "Indicator 3.2": "Number of Barangays with updated nutrition information on the status of HHs with pregnant and lactating women and children under 5 years old",
    "Indicator 3.3": "Percentage of Project areas with functional nutrition committee (NC) at the municipal level",
    "Indicator 3.4": "Percentage of Project areas with functional nutrition committee (NC) at the barangay level"
};

/**
 * Gauge card. `value` is the DHIS2 (total numerator / total denominator)
 * percentage, or null when the selection has no count pair for this
 * gauge — the card then renders its empty state. The ODK targets,
 * descriptions and target badge are kept as-is.
 */
const GaugeChart = ({ title, value, target, description, numerator, denominator }) => {
    const hasData = isReported(value);
    const clamped = hasData ? Math.max(0, Math.min(value, 100)) : 0;
    const percentOfTarget = target > 0 ? (clamped / target) * 100 : 0;

    const statusColor = useMemo(() => {
        if (!hasData) return "#d1d5db";
        if (percentOfTarget >= 100) return "#22c55e";
        if (percentOfTarget >= 50) return "#f97316";
        return "#ef4444";
    }, [hasData, percentOfTarget]);

    const chartData = [
        { value: clamped },
        { value: Math.max(0, 100 - clamped) }
    ];

    return (
        <div className="gauge-card" style={{
            textAlign: 'center', position: 'relative', padding: '28px 12px 12px 12px',
            background: 'white', borderRadius: '12px', border: '1px solid #f3f4f6',
            display: 'flex', flexDirection: 'column', height: '100%',
            opacity: hasData ? 1 : 0.65
        }}>
            {/* Target Badge */}
            <div style={{
                position: 'absolute', top: 0, right: 0,
                backgroundColor: '#e8f5e9', color: '#2e7d32',
                padding: '4px 8px', borderRadius: '0 12px 0 8px',
                fontSize: '0.6rem', fontWeight: 'bold', zIndex: 10
            }}>
                <span style={{ opacity: 0.8, fontSize: '0.5rem', display: 'block' }}>TARGET</span>
                <span>{target}%</span>
            </div>

            <h4 style={{ fontSize: '0.8rem', fontWeight: '700', color: '#374151', margin: '0 0 4px 0', paddingRight: '40px' }}>
                {title}
            </h4>

            <div style={{
                fontSize: '0.65rem', fontStyle: 'italic', color: '#6b7280',
                lineHeight: '1.3', textAlign: 'left', minHeight: '2.6rem',
                display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden'
            }}>
                {description}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', height: '100px', overflow: 'hidden', marginTop: '-20px' }}>
                {hasData ? <PieChart width={200} height={100}>
                    <Pie
                        data={chartData} cx="50%" cy="100%" startAngle={180} endAngle={0}
                        innerRadius="70%" outerRadius="100%" dataKey="value" stroke="none"
                    >
                        <Cell fill={statusColor} />
                        <Cell fill="#f3f4f6" />
                        <Label value={displayPercent(value, 1)} position="center" dy={-10}
                            style={{ fontSize: hasData ? '.95rem' : '.8rem', fontWeight: '900', fill: hasData ? '#1f2937' : '#9ca3af' }}
                        />
                    </Pie>
                </PieChart> : <p className="chart-status">{NO_DATA}</p>}
            </div>

            {/* Numerator / Denominator Display */}
            {(numerator != null || denominator != null) && (
                <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px dashed #f3f4f6', fontSize: '0.7rem', color: '#6b7280' }}>
                    {numerator != null && denominator != null
                        ? <><strong>{displayNumber(numerator)}</strong> / <strong>{displayNumber(denominator)}</strong></>
                        : numerator != null
                            ? <><strong>{displayNumber(numerator)}</strong> (count)</>
                            : <>Denominator: <strong>{displayNumber(denominator)}</strong></>}
                </div>
            )}
        </div>
    );
};

const ResultsFramework = ({ filters = {}, offlineMode }) => {
    const analytics = useResultsFrameworkAnalytics(filters, offlineMode);

    const clusters = useMemo(() => {
        const out = {
            "Outcome Indicators (PDO)": [],
            "Component 1: Primary Health Care": [],
            "Component 3: Monitoring & Evaluation": []
        };

        if (!analytics.values?.gauges) return out;

        const BARMM_ID = "1900000000";
        const isBARMM = filters.region === BARMM_ID;

        const barmmWhitelist = [
            "PDO 1", "PDO 2", "Indicator 1.1", "Indicator 1.2", "Indicator 1.6",
            "Indicator 1.8", "Indicator 1.9", "Indicator 1.10", "Indicator 1.12",
            "Indicator 1.14", "Indicator 3.1", "Indicator 3.3"
        ];

        const BARMM_TARGET_OVERRIDES = {
            "PDO 1": 28, "PDO 2": 20, "Indicator 1.1": 50, "Indicator 1.2": 50, "Indicator 1.6": 20,
            "Indicator 1.8": 50, "Indicator 1.9": 50, "Indicator 1.10": 50, "Indicator 1.12": 60,
            "Indicator 1.14": 60, "Indicator 3.1": 80, "Indicator 3.3": 60
        };

        Object.keys(TARGETS).forEach(key => {
            if (isBARMM && !barmmWhitelist.includes(key)) return;

            const g = analytics.values.gauges[key] || {};
            const chartData = {
                label: key,
                value: g.value, // null -> the gauge's empty state
                numerator: g.numerator,
                denominator: g.denominator,
                target: (isBARMM && BARMM_TARGET_OVERRIDES[key]) ? BARMM_TARGET_OVERRIDES[key] : TARGETS[key],
                description: (isBARMM && key === "Indicator 1.6")
                    ? "Percentage of Newborns who were initiated on breastfeeding within 1 hour after birth (BARMM Specific Indicator)"
                    : INDICATOR_DESCRIPTIONS[key]
            };

            if (key.startsWith("PDO")) out["Outcome Indicators (PDO)"].push(chartData);
            else if (key.startsWith("Indicator 1")) out["Component 1: Primary Health Care"].push(chartData);
            else if (key.startsWith("Indicator 3")) out["Component 3: Monitoring & Evaluation"].push(chartData);
        });

        return out;
    }, [analytics.values, filters.region]);

    // Only indicators visible for the selected region count, not their configured targets.
    const hasVisibleFigure = Object.values(clusters).some(indicators => indicators.some(
        g => [g.value, g.numerator, g.denominator].some(isReported)
    ));
    if (!hasVisibleFigure) {
        return (
            <div style={{ padding: '20px', backgroundColor: '#f9fafb' }}>
                <div className="key-figures-panel">
                    <h3>Results Framework</h3>
                    <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                        {analytics.values ? NO_DATA : analytics.message || NO_DATA}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div style={{ padding: '20px', backgroundColor: '#f9fafb' }}>
            <header style={{ padding: '16px 24px', background: 'white', borderRadius: '16px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #e5e7eb' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800' }}>
                    {filters.region === "1900000000" ? "BARMM Results Framework" : !filters.region ? "National Results Framework" : "Regional Results Framework"}
                </h2>
            </header>

            {Object.entries(clusters).map(([clusterName, indicators]) => (
                indicators.length > 0 && (
                    <section key={clusterName} style={{ marginBottom: '30px' }}>
                        <h3 style={{ fontSize: '0.9rem', color: '#6b7280', textTransform: 'uppercase', borderBottom: '1px solid #e5e7eb', paddingBottom: '8px', marginBottom: '15px' }}>{clusterName}</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
                            {indicators.map(ind => (
                                <GaugeChart key={ind.label} title={ind.label} value={ind.value} target={ind.target} description={ind.description} numerator={ind.numerator} denominator={ind.denominator} />
                            ))}
                        </div>
                    </section>
                )
            ))}
        </div>
    );
};

export default ResultsFramework;
