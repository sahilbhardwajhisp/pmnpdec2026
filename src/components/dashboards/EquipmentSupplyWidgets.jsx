import { NO_DATA, displayPercent, isReported } from '../../utils/dataAvailability';
import React from 'react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip,
  Legend, ArcElement, PointElement, LineElement, RadialLinearScale
} from 'chart.js';
import { Bar, Doughnut, Pie, PolarArea } from '../ReportedChart';
import { useEquipmentSuppliesAnalytics } from '../../utils/useEquipmentSuppliesAnalytics';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, Title, Tooltip,
  Legend, ArcElement, PointElement, LineElement, RadialLinearScale
);


/**
 * Equipment & Supplies dashboard — DHIS2-only.
 *
 * Keeps the original ODK section layout (compliance cards, equipment
 * summary, calibration, commodity inventory, job-aid availability, and the
 * 3-bucket stock-out strategies) but every figure now comes from
 * API/equipment-supplies.js. When the call is unavailable the whole
 * dashboard shows its empty state (no ODK fallback).
 */
const EquipmentSupplyWidgets = ({ filters = {}, offlineMode }) => {
  const analytics = useEquipmentSuppliesAnalytics(filters, offlineMode);

  if (!analytics.values) {
    return (
      <div className="key-figures-panel">
        <h3>Equipment and Supplies Monitoring</h3>
        <p role="status" style={{ color: '#555', padding: '12px 0' }}>
          {analytics.message || NO_DATA}
        </p>
      </div>
    );
  }

  const s = analytics.values;

  // --- Compliance cards: direct % indicators (DHIS2 AVERAGE) ---
  const complianceCards = [
    { title: 'Anthropometric Equipment Tracking', pct: s.pctTrackAnthro, color: '#3498db' },
    { title: 'Supply inventory', pct: s.pctSupplyInv, color: '#e67e22' },
    { title: 'Job Aid Availability', pct: s.pctJaidAvail, color: '#9b59b6' },
    { title: 'Calibration', pct: s.pctCalibration, color: '#27ae60' },
  ];

  // --- Anthropometric equipment summary.
  //     Keeps the ODK 6-row chart; maps the six DHIS2 equipment PDEs to the
  //     six ODK labels. All six have a DHIS2 source, so none is left empty.
  const equipmentRows = [
    { label: 'Hanging Scales', qty: s.eqHangingScales },
    { label: 'Digital Scales', qty: s.eqDigitalScales },
    { label: 'Adult Scales', qty: null }, // no DHIS2 source in the provided URLs -> shown empty
    { label: 'Adult Ht Boards', qty: s.eqHeightBoards },
    { label: 'Child Ht Boards', qty: s.eqLengthBoards },
    { label: 'Adult MUAC', qty: s.eqAdultMuac },
    { label: 'Child MUAC', qty: s.eqChildMuac },
  ];

  // --- Calibration frequency (DHIS2 PIND counts) ---
  const calibFreq = [
    { label: '6 Months', value: s.calib6mo },
    { label: 'Yearly', value: s.calibYearly },
    { label: '3 Years', value: s.calib3yr },
    { label: '5 Years', value: s.calib5yr },
  ].filter((d) => isReported(d.value));

  // --- Commodity inventory (% facilities with stock; DHIS2 AVERAGE %) ---
  const commodityRows = [
    { label: 'BF Kits', value: s.stockBfKit },
    { label: 'Deworming', value: s.stockDeworming },
    { label: 'IFA', value: s.stockIfa },
    { label: 'MNP', value: s.stockMnp },
    { label: 'MMS', value: s.stockMms },
    { label: 'RUSF', value: s.stockRusf },
    { label: 'RUTF', value: s.stockRutf },
    { label: 'Vit A 100k', value: s.stockVa100 },
    { label: 'Vit A 200k', value: s.stockVa200 },
  ];

  // --- Job aid availability (DHIS2 PDE unit totals) ---
  const jobAidRows = [
    { label: 'CGS Tables', value: s.jaidCgs },
    { label: 'Weight Charts', value: s.jaidWtCharts },
    { label: 'Pregnancy Booklets', value: s.jaidPregnancy },
    { label: 'IYCF Cards', value: s.jaidIycf },
    { label: 'Pinggang Pinoy', value: s.jaidPinggang },
    { label: 'Nutri Guidelines', value: s.jaidNutriGuidelines },
  ];

  // --- Stock-out resolution strategies: keep the ODK 3 buckets, mapped to
  //     DHIS2 PIND groups (commodity-* → Anthropometric; Nutrition-Supplies-*/
  //     supply-* → Nutrition Supplies; job-aid-* → Job Aids). ---
  const mitigation = {
    anthro: [
      { label: 'LGU Purchase', value: s.mitAnthroPurchase },
      { label: 'Provincial Req', value: s.mitAnthroProvinceReq },
      { label: 'CSO/NGO', value: s.mitAnthroCsoNgo },
      { label: 'Alliances', value: s.mitAnthroAlliances },
      { label: 'Waiting', value: s.mitAnthroWaiting },
      { label: 'No Action', value: s.mitAnthroNoAction },
    ],
    supp: [
      { label: 'LGU Purchase', value: s.mitSuppliesPurchase },
      { label: 'CSO/NGO', value: s.mitSuppliesCsoNgo },
      { label: 'Alliances', value: s.mitSuppliesAlliances },
    ],
    jaid: [
      { label: 'Alliances', value: s.mitJaidAlliances },
      { label: 'No Action', value: s.mitJaidNoAction },
      { label: 'Provincial Req', value: s.mitJaidProvinceReq },
      { label: 'Waiting', value: s.mitJaidWaiting },
    ],
  };
  const categoryLabels = { anthro: 'Anthropometric Tools', supp: 'Nutrition Supplies', jaid: 'Job Aids' };

  const cardStyle = { background: '#fff', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 10px rgba(0,0,0,0.08)' };

  return (
    <>
      <div className="key-figures-panel">
        <h3>Equipment and Supplies Monitoring</h3>
        <div className="coverage-grid">
          {complianceCards.map((c) => (
            <ComplianceCard key={c.title} title={c.title} pct={c.pct} color={c.color} />
          ))}
        </div>
      </div>

      {/* Row 2: Equipment Totals & Calibration Frequency */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', marginBottom: '30px', marginTop: '1.5rem' }}>
        <div style={cardStyle}>
          <h4 style={{ margin: '0 0 15px 0', textAlign: 'center' }}>Anthropometric Equipment Summary</h4>
          <div style={{ height: '300px' }}>
            <Bar
              data={{
                labels: equipmentRows.map((i) => i.label),
                datasets: [{ label: 'Total Units Available', data: equipmentRows.map((i) => i.qty), backgroundColor: '#1abc9c' }],
              }}
              options={{ maintainAspectRatio: false, plugins: { legend: { display: false } } }}
            />
          </div>
        </div>
        <div style={cardStyle}>
          <h4 style={{ margin: '0 0 15px 0', textAlign: 'center' }}>Calibration Frequency</h4>
          <div style={{ height: '300px' }}>
            {calibFreq.length > 0 ? (
              <PolarArea
                data={{
                  labels: calibFreq.map((d) => d.label),
                  datasets: [{ data: calibFreq.map((d) => d.value), backgroundColor: ['#74b9ff', '#81ecec', '#fab1a0', '#ffeaa7'] }],
                }}
                options={{ maintainAspectRatio: false }}
              />
            ) : (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: '0.85rem' }}>{NO_DATA}</div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Supply Coverage & Job Aids */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1.5fr', gap: '20px', marginBottom: '30px' }}>
        <div style={cardStyle}>
          <h4 style={{ margin: '0 0 15px 0', textAlign: 'center' }}>Commodity Inventory (% Facilities with Stock)</h4>
          <div style={{ height: '350px' }}>
            <Bar
              data={{
                labels: commodityRows.map((i) => i.label),
                datasets: [{ label: 'Coverage %', data: commodityRows.map((i) => i.value), backgroundColor: '#0984e3' }],
              }}
              options={{ indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } } }}
            />
          </div>
        </div>
        <div style={cardStyle}>
          <h4 style={{ margin: '0 0 15px 0', textAlign: 'center' }}>Job Aids Availability</h4>
          <div style={{ height: '350px' }}>
            <Doughnut
              data={{
                labels: jobAidRows.map((i) => i.label),
                datasets: [{ data: jobAidRows.map((i) => i.value), backgroundColor: ['#fdcb6e', '#e17055', '#d63031', '#e84393', '#6c5ce7', '#00b894'] }],
              }}
              options={{
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: { padding: 10, boxWidth: 12 },
                  },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Stock-out Resolution Strategies (3 ODK buckets, best-mapped to DHIS2 PINDs) */}
      <div style={cardStyle}>
        <h4 style={{ margin: '0 0 20px 0', textAlign: 'center' }}>Stock-out Resolution Strategies (By Category)</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
          {['anthro', 'supp', 'jaid'].map((cat) => {
            const entries = mitigation[cat].filter((e) => isReported(e.value));
            return (
              <div key={cat} style={{ background: '#f1f2f6', padding: '15px', borderRadius: '8px' }}>
                <div style={{
                  fontWeight: 'bold', fontSize: '0.85rem', marginBottom: '10px',
                  textTransform: 'uppercase', color: '#2d3436',
                  borderBottom: '2px solid #00b894', paddingBottom: '5px',
                }}>
                  {categoryLabels[cat]}
                </div>
                {entries.length === 0 ? (
                  <div style={{ fontSize: '0.75rem', color: '#b2bec3', fontStyle: 'italic' }}>{NO_DATA}</div>
                ) : (
                  entries.map((e) => (
                    <div key={e.label} style={{
                      display: 'flex', justifyContent: 'space-between',
                      padding: '6px 0', fontSize: '0.8rem', borderBottom: '1px solid #dfe6e9',
                    }}>
                      <span>{e.label}</span>
                      <span style={{ fontWeight: 'bold', color: '#0984e3' }}>{e.value}</span>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};

const ComplianceCard = ({ title, pct, color }) => {
  const p = pct == null ? null : Number(pct);
  const yes = p;
  const no = p == null ? null : Math.max(0, 100 - p);
  return (
    <div style={{ background: '#fff', padding: '15px', borderRadius: '12px', textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
      <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#636e72', marginBottom: '10px' }}>{title.toUpperCase()}</div>
      {p != null && <div style={{ height: '80px' }}>
        <Pie
          data={{
            labels: ['Covered', 'Not Covered'],
            datasets: [{ data: [yes, no], backgroundColor: [color, '#dfe6e9'] }],
          }}
          options={{ maintainAspectRatio: false, plugins: { legend: { display: false } } }}
        />
      </div>}
      <div style={{ marginTop: '10px', fontSize: '0.9rem', fontWeight: 'bold', color }}>{displayPercent(p, 1)}</div>
    </div>
  );
};

export default EquipmentSupplyWidgets;
