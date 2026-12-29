import React from 'react';
import NutritionWidgets from './NutritionWidgets';
import DemographicWidgets from './DemographicWidgets';

// Service Delivery & Sub-Widgets
import ServiceDeliveryWidgets from './ServiceDeliveryWidgets';
import NutritionSpecificWidget from './NutritionSpecificWidget'; // New
import NutritionSensitiveWidget from './NutritionSensitiveWidget'; // New

import LeadershipGovernanceWidgets from './LeadershipGovernanceWidgets';
import FinancingWidgets from './FinancingWidgets';
import HumanResourceWidgets from './HumanResourceWidgets';
import EquipmentSupplyWidgets from './EquipmentSupplyWidgets';
import DataInformationSystemWidgets from './DataInformationSystemWidgets';
import SBCCWidgets from './SBCCWidgets';
import StakeholderPartnershipWidgets from './StakeholderPartnershipWidgets';
import AssessmentToolWidgets from './AssessmentToolWidgets';
import ResultsFramework from './ResultsFramework';

const DashboardWidgets = ({ config, filters, offlineMode, actionsTarget }) => {
    switch (config.id) {
        case 'nutrition_status':
            return <NutritionWidgets filters={filters} offlineMode={offlineMode} />;
        case 'demographic_socioeconomic':
            return <DemographicWidgets filters={filters} offlineMode={offlineMode} actionsTarget={actionsTarget} />;
        
        // --- Service Delivery Section ---
        case 'service_delivery':
            return <ServiceDeliveryWidgets filters={filters} offlineMode={offlineMode} />;
        case 'nutrition_specific':
            return <NutritionSpecificWidget filters={filters} offlineMode={offlineMode} />;
        case 'nutrition_sensitive':
            return <NutritionSensitiveWidget filters={filters} offlineMode={offlineMode} />;
        // --------------------------------
            
        case 'leadership_governance':
            return <LeadershipGovernanceWidgets filters={filters} offlineMode={offlineMode} />;
        case 'financing':
            return <FinancingWidgets filters={filters} offlineMode={offlineMode} />;
        case 'human_resource':
            return <HumanResourceWidgets filters={filters} offlineMode={offlineMode} />;
        case 'equipment_supplies':
            return <EquipmentSupplyWidgets filters={filters} offlineMode={offlineMode} />;
        case 'data_information_system':
            return <DataInformationSystemWidgets filters={filters} offlineMode={offlineMode} />;
        case 'sbcc':
            return <SBCCWidgets filters={filters} offlineMode={offlineMode} />;
        case 'stakeholder_partnerships':
            return <StakeholderPartnershipWidgets filters={filters} offlineMode={offlineMode} />;
        case 'results_framework':
            return <ResultsFramework filters={filters || {}} offlineMode={offlineMode} />;

        // Assessment Tools (DHIS2-only, via the shared equipment-supplies module)
        case 'hanging_scale':
        case 'digital_scale':
        case 'length_board':
        case 'height_board':
        case 'child_muac':
        case 'adult_muac':
            return <AssessmentToolWidgets config={config} filters={filters} offlineMode={offlineMode} />;

        default:
            return (
                <div className="key-figures-panel">
                    <h3>Key Figures</h3>
                    <p role="status">No dashboard is configured for this form.</p>
                </div>
            );
    }
};

export default DashboardWidgets;
