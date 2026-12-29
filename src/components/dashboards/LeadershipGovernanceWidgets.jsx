import { NO_DATA, displayNumber, displayPercent, isReported } from '../../utils/dataAvailability';
import { GOVERNANCE_POLICIES } from '../../../shared/governancePolicies.js';
import React from 'react';
import { Chart as ChartJS, Tooltip, Legend, ArcElement } from 'chart.js';
import { Doughnut } from '../ReportedChart';
import { useLeadershipGovernanceAnalytics } from '../../utils/useLeadershipGovernanceAnalytics';

ChartJS.register(Tooltip, Legend, ArcElement);

function criterion(...figures) {
  if (figures.some(n => n > 0)) return true;
  return figures.every(isReported) ? false : null;
}

const LeadershipGovernanceWidgets = ({ filters = {}, offlineMode }) => {
  const analytics = useLeadershipGovernanceAnalytics(filters, offlineMode);

  if (!analytics.values) {
    return (
      <div className="key-figures-panel">
        <h3>Leadership &amp; Governance</h3>
        <p role="status" style={{ color: '#555', padding: '12px 0' }}>
          {analytics.message || NO_DATA}
        </p>
      </div>
    );
  }

  const s = analytics.values;

  // --- BNC functionality (DHIS2 PINDs: count LGUs reporting each status) ---
  const bncTotal = s.bncCount;
  const bnc = {
    ff: s.bncFull,
    sf: s.bncSubstantial,
    pf: s.bncPartial,
    nf: s.bncNonFunctional,
  };
  const doughnutData = {
    labels: ['Fully Functional', 'Substantially', 'Partially', 'Non-Functional'],
    datasets: [{ data: [bnc.ff, bnc.sf, bnc.pf, bnc.nf], backgroundColor: ['#2e7d32', '#ffa000', '#ff6f00', '#d32f2f'] }],
  };

  // --- LNAP 7-point checklist. Each row maps to a DHIS2 proxy; a row is
  //     "complete" when that proxy > 0 (the DHIS2 governance-program PDEs /
  //     intervention PINDs that stand in for the ODK lnap_score* fields). ---
  const lnapComps = [
    { id: '1', label: 'Nutrition Situation', complete: criterion(s.lgSituationSection) },
    { id: '2', label: 'Nutrition-Specific for F1K', complete: criterion(s.interventionsSpecific) },
    { id: '3', label: 'Nutrition-Sensitive', complete: criterion(s.interventionsSensitive) },
    { id: '4', label: 'Enabling / Governance', complete: criterion(s.lgEnablingGovernance) },
    { id: '5', label: 'Resource Mobilization', complete: criterion(s.lgFundsAllocated) },
    { id: '6', label: 'Budget Source', complete: criterion(s.lgBudgetSource, s.lgBudgetAllocation, s.lgAipResolution) },
    { id: '7', label: 'Baselines & Targets', complete: criterion(s.lnApBaseline, s.lnApTargets) },
  ];
  const lnapCompleteCount = lnapComps.filter((c) => c.complete).length;

  const checklistSummary = lnapComps.every(c => c.complete != null) ? `${lnapCompleteCount}/7` : NO_DATA;
  const hasPolicyCounts = Object.values(s.policyCounts ?? {}).some(isReported);
  const policyLines = hasPolicyCounts ? Object.entries(GOVERNANCE_POLICIES)
    .map(([uid, label]) => `${label}: ${displayNumber(s.policyCounts[uid])}`).join('\n') : NO_DATA;
  const national = analytics.ou?.id === 'DcGhhRsspFX' || analytics.ou?.scope === 'national';

  return (
    <div className="governance-dashboard" style={{ fontFamily: 'sans-serif', color: '#333' }}>
      <div className="key-figures-panel">
        <h3>Key Figures</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginBottom: '20px' }}>
          <StatCard title="Barangay Nutrition Committees" value={displayNumber(bncTotal)} sub={isReported(s.brgyCount) ? `Out of ${displayNumber(s.brgyCount)} Barangays` : null} />
          <StatCard title="7-point Quality Criteria for MNAPs" value={checklistSummary} sub="Quality Components" />
          <StatCard title="Fully Functional BNC" value={displayNumber(bnc.ff)} sub={isReported(s.pctBncFull) ? `Coverage: ${displayPercent(s.pctBncFull, 1)}` : null} />
          <StatCard title="Active PPAs" value={displayNumber(s.interventionCount)} sub="Nutrition Interventions" />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '20px', marginBottom: '20px', marginTop: '1.5rem' }}>
        {/* Radar — kept, shown empty (no DHIS2 12-pillar source) */}
        <Section title="LNC Pillar Performance (12 Indicators)">
          <p className="chart-status">{NO_DATA}</p>
        </Section>

        {/* BNC functionality doughnut */}
        <Section title="Barangay Nutrition Committee Functionality">
          <div style={{ height: '250px' }}>
            <Doughnut data={doughnutData} options={{ maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }} />
          </div>
          <div style={{ marginTop: '15px', fontSize: '12px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            <InfoLine label="Total Barangays with BNC" value={bncTotal} />
            <InfoLine label="Fully Functional" value={bnc.ff} />
            <InfoLine label="Substantially Functional" value={bnc.sf} />
            <InfoLine label="Partially Functional" value={bnc.pf} />
            <InfoLine label="Non-Functional" value={bnc.nf} />
          </div>
        </Section>

        {/* Comparison bar — kept, shown empty (no per-region split in the URL) */}
        <div style={{ gridColumn: '1 / -1' }}>
          <Section title="Performance Comparison">
            <div style={{ height: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: '0.85rem' }}>
              {NO_DATA}
            </div>
          </Section>
        </div>

        {/* Policy counts are observations, not adoption statuses. Reuse the existing text area. */}
        <Section title="National Policies Adoption Status (15 Policies)">
          <div style={{ marginBottom: '15px', fontSize: '12px', display: 'flex', gap: '20px' }}>
            <div><strong>Target{national ? ' (national)' : ''}:</strong> {displayNumber(s.policiesTarget)}</div>
            <div><strong>Not-adopted{national ? ' (national)' : ''}:</strong> {displayNumber(s.policiesNotAdopted)}</div>
          </div>
          <p>Per-policy implementation counts</p>
          <p className="chart-status" style={hasPolicyCounts ? { whiteSpace: 'pre-line', textAlign: 'left', lineHeight: 1.5 } : undefined}>{policyLines}</p>
        </Section>

        {/* LNAP quality checklist — DHIS2 proxies */}
        <Section title="LNAP Quality Components (7-point Criteria)">
          <div style={{ marginBottom: '12px', fontSize: '12px' }}>
            <strong style={{ color: '#2e7d32' }}>Completed: {checklistSummary}</strong>
            <span style={{ color: '#999' }}> · criteria-met indicator: {displayNumber(s.sevenPointCompleted)}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {lnapComps.map((c) => (
              <div
                key={c.id}
                style={{
                  fontSize: '11px', display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '6px', backgroundColor: c.complete ? '#f0f7f0' : '#f9f9f9', borderRadius: '4px',
                }}
              >
                <span style={{ fontSize: '14px', color: c.complete ? '#2e7d32' : '#555' }}>{c.complete == null ? NO_DATA : c.complete ? '✓' : '✗'}</span>
                <span style={{ color: c.complete ? '#2e7d32' : '#999' }}>{c.label}</span>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
};

// Helper components
const StatCard = ({ title, value, sub }) => (
  <div style={{ background: '#fff', padding: '15px', borderRadius: '8px', border: '1px solid #eee', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
    <div style={{ fontSize: '12px', color: '#777', marginBottom: '5px' }}>{title}</div>
    <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{value}</div>
    <div style={{ fontSize: '11px', color: '#999' }}>{sub}</div>
  </div>
);

const Section = ({ title, children }) => (
  <div style={{ background: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #eee' }}>
    <h4 style={{ margin: '0 0 15px 0', fontSize: '14px', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>{title}</h4>
    {children}
  </div>
);

const InfoLine = ({ label, value }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #fafafa' }}>
    <span style={{ color: '#666' }}>{label}</span>
    <span style={{ fontWeight: 'bold' }}>{displayNumber(value)}</span>
  </div>
);

export default LeadershipGovernanceWidgets;
