import { NO_DATA, displayNumber, isReported } from '../../utils/dataAvailability';
import React from 'react';
import { useSbccAnalytics } from '../../utils/useSbccAnalytics';


// DHIS2 field keys in display order (matches the ODK widget's sections).
const CHANNELS = [
    { key: 'chanFlipChart', label: 'Flip charts' },
    { key: 'chanBrochures', label: 'Brochures/Pamphlets' },
    { key: 'chanVideo', label: 'Video presentations' },
    { key: 'chanInfomercials', label: 'Infomercials' },
    { key: 'chanRadio', label: 'Radio announcements' },
    { key: 'chanPosters', label: 'Posters' },
    { key: 'chanOthers', label: 'Others' },
];

const SAMPLES = [
    { key: 'sampIyfcCounselling', label: 'IYCF counselling cards' },
    { key: 'sampImmunizationCards', label: 'Immunization cards' },
    { key: 'sampFirst1000Days', label: 'First 1000 Days cards' },
    { key: 'sampPinggangPinoy', label: 'Pinggang Pinoy' },
    { key: 'sampMuslimGuidelines', label: 'Nutritional Guidelines (Muslim)' },
    { key: 'sampOtherMaterials', label: 'Others' },
];

const SBCCWidgets = ({ filters = {}, offlineMode }) => {
    const analytics = useSbccAnalytics(filters, offlineMode);

    // DHIS2-only rendering: when figures are unavailable the whole dashboard
    // shows its empty state (no ODK fallback on this page).
    if (!analytics.values) {
        return (
            <div className="key-figures-panel">
                <h3>Social &amp; Behavior Change Communication</h3>
                <p role="status" style={{ color: '#555', padding: '12px 0' }}>
                    {analytics.message || NO_DATA}
                </p>
            </div>
        );
    }

    const v = analytics.values;

    const cards = [
        { title: 'LGUs with Plan', value: v.planLgus, total: v.planRespondents, icon: '📋', color: '#4e73df', subtext: 'LGUs with approved SBCC/HP plan' },
        { title: 'Implementation', value: v.implementationLgus, total: v.implementationRespondents, icon: '🚀', color: '#1cc88a', subtext: 'LGUs implementing the plan' },
        { title: 'Coordination', value: v.coordinationLgus, total: v.coordinationRespondents, icon: '🤝', color: '#f6c23e', subtext: 'LGUs with coordination mechanisms' },
        { title: 'Evaluation', value: v.evaluationLgus, total: v.evaluationRespondents, icon: '📊', color: '#e84a5f', subtext: 'LGUs with M&E in the plan' },
        { title: 'Staff Trained', value: v.trainedPersonnel, total: v.hpPersonnel, icon: '🎓', color: '#36b9cc', subtext: 'of HP personnel trained' },
        { title: 'Reach/Coverage', value: v.caregiversReach, icon: '📢', color: '#f6c23e', subtext: 'Caregivers reached (4Ps FDS)' },
    ];

    const visibleChannels = CHANNELS.filter(c => isReported(v[c.key]));
    const visibleSamples = SAMPLES.filter(s => isReported(v[s.key]));

    return (
        <>
            <div className="key-figures-panel">
                <h3>
                    Social &amp; Behavior Change Communication
</h3>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                    {cards.map(card => (
                        <SBCCCard key={card.title} {...card} />
                    ))}
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                <div className="chart-card">
                    <h4>Communication Channels/Types</h4>
                    {visibleChannels.length > 0 ? visibleChannels.map(c => (
                        <div key={c.key} style={rowStyle}>
                            <span>{c.label}</span>
                            <span style={badgeStyle}>{displayNumber(v[c.key])} LGUs</span>
                        </div>
                    )) : (
                        <p style={{ color: '#858796', fontSize: '0.9rem' }}>{NO_DATA}</p>
                    )}
                </div>

                <div className="chart-card">
                    <h4>Available Counselling Samples</h4>
                    {visibleSamples.length > 0 ? visibleSamples.map(s => (
                        <div key={s.key} style={rowStyle}>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                {v[s.key] > 0 && <span style={{ color: '#1cc88a', marginRight: '8px' }}>✓</span>}
                                <span>{s.label}</span>
                            </div>
                            <span style={{ fontWeight: 'bold', color: '#5a5c69' }}>{displayNumber(v[s.key])} LGUs</span>
                        </div>
                    )) : (
                        <p style={{ color: '#858796', fontSize: '0.9rem' }}>{NO_DATA}</p>
                    )}
                </div>
            </div>
        </>
    );
};

// --- Helper Components ---

const SBCCCard = ({ title, value, total, subtext, icon, color }) => (
    <div style={{ ...cardStyle, borderLeft: `4px solid ${color}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 'bold', color, textTransform: 'uppercase', marginBottom: '5px' }}>{title}</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#5a5c69' }}>
                    {displayNumber(value)} {total != null ? <small style={{ fontSize: '0.9rem', color: '#b7b9cc' }}>/ {total}</small> : ''}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#858796', marginTop: '4px' }}>{subtext}</div>
            </div>
            <div style={{ fontSize: '2rem', opacity: 0.3 }}>{icon}</div>
        </div>
    </div>
);

const cardStyle = { background: '#fff', padding: '1.25rem', borderRadius: '8px', boxShadow: '0 0.15rem 1.75rem 0 rgba(58, 59, 69, 0.15)' };
const rowStyle = { display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f8f9fc', fontSize: '0.85rem', color: '#5a5c69' };
const badgeStyle = { backgroundColor: '#eaecf4', padding: '2px 8px', borderRadius: '10px', fontSize: '0.75rem', fontWeight: 'bold' };

export default SBCCWidgets;
