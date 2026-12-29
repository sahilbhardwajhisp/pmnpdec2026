// Forms Configuration - All PMNP LANA Forms
// This file contains metadata for all dashboard forms

// export const FORMS_CONFIG = {
//     'demographic_socioeconomic': {
//         id: 'demographic_socioeconomic',
//         name: 'Demographic & Socioeconomic',
//         endpoint: 'PMNP_LANA_demographic_socioeconomic.svc',
//         description: 'Demographic and socioeconomic profile data',
//         htmlFile: 'index.html'
//     },
//     'nutrition_status': {
//         id: 'nutrition_status',
//         name: 'Nutrition Status',
//         endpoint: 'PMNP_LANA_nutrition_status.svc',
//         description: 'Nutrition status assessment data',
//         htmlFile: 'nutrition-status.html'
//     },
//     'service_delivery': {
//         id: 'service_delivery',
//         name: 'Service Delivery',
//         endpoint: 'PMNP_LANA_service_delivery.svc',
//         description: 'Service delivery information',
//         htmlFile: 'service-delivery.html'
//     },
//     'leadership_governance': {
//         id: 'leadership_governance',
//         name: 'Leadership & Governance',
//         endpoint: 'PMNP_LANA_leadership_governance.svc',
//         description: 'Leadership and governance data',
//         htmlFile: 'leadership-governance.html'
//     },
//     'financing': {
//         id: 'financing',
//         name: 'Financing',
//         endpoint: 'PMNP_LANA_financing.svc',
//         description: 'Financing and budget information',
//         htmlFile: 'financing.html'
//     },
//     'human_resource': {
//         id: 'human_resource',
//         name: 'Human Resource & Workforce',
//         endpoint: 'PMNP_LANA_human_resouce_workforce.svc',
//         description: 'Human resource and workforce data',
//         htmlFile: 'human-resource.html'
//     },
//     'equipment_supplies': {
//         id: 'equipment_supplies',
//         name: 'Equipment & Supplies',
//         endpoint: 'PMNP_LANA_equipment_supplies.svc',
//         description: 'Equipment and supplies information',
//         htmlFile: 'equipment-supplies.html'
//     },
//     'data_information_system': {
//         id: 'data_information_system',
//         name: 'Data & Information Systems',
//         endpoint: 'PMNP_LANA_data_information_system.svc',
//         description: 'Data and information systems on nutrition',
//         htmlFile: 'data-information-system.html'
//     },
//     'sbcc': {
//         id: 'sbcc',
//         name: 'Social & Behavior Change',
//         endpoint: 'PMNP_LANA_sbcc.svc',
//         description: 'Social and behavior change communication',
//         htmlFile: 'sbcc.html'
//     },
//     'stakeholder_partnerships': {
//         id: 'stakeholder_partnerships',
//         name: 'Stakeholder Partnerships',
//         endpoint: 'PMNP_LANA_stakeholder_partnerships.svc',
//         description: 'Stakeholder partnerships data',
//         htmlFile: 'stakeholder-partnerships.html'
//     },
//     'hanging_scale': {
//         id: 'hanging_scale',
//         name: 'Hanging Scale Assessment',
//         endpoint: 'PMNP_LANA_Hanging_Scale.svc',
//         description: 'Functionality assessment of hanging scale',
//         htmlFile: 'hanging-scale.html'
//     },
//     'digital_scale': {
//         id: 'digital_scale',
//         name: 'Digital Scale Assessment',
//         endpoint: 'PMNP_LANA_Digital_Scale.svc',
//         description: 'Functionality assessment of digital weighing scale',
//         htmlFile: 'digital-scale.html'
//     },
//     'length_board': {
//         id: 'length_board',
//         name: 'Length Board/Infantometer Assessment',
//         endpoint: 'PMNP_LANA_LengthBoard_Infantometer.svc',
//         description: 'Functionality assessment of length board and infantometer',
//         htmlFile: 'length-board.html'
//     },
//     'height_board': {
//         id: 'height_board',
//         name: 'Height Board Assessment',
//         endpoint: 'PMNP_LANA_Height_Board.svc',
//         description: 'Functionality assessment of height board',
//         htmlFile: 'height-board.html'
//     },
//     'child_muac': {
//         id: 'child_muac',
//         name: 'Child MUAC Assessment',
//         endpoint: 'PMNP_LANA_CHILD_MUAC.svc',
//         description: 'Functionality assessment of child MUAC',
//         htmlFile: 'child-muac.html'
//     },
//     'adult_muac': {
//         id: 'adult_muac',
//         name: 'Adult MUAC Assessment',
//         endpoint: 'PMNP_LANA_Adult_MUAC.svc',
//         description: 'Functionality assessment of adult MUAC',
//         htmlFile: 'adult-muac.html'
//     }
// };
// Forms Configuration - Updated for Historical & Live Data Integration
export const FORMS_CONFIG = {
    'demographic_socioeconomic': {
        number: 1,
        id: 'demographic_socioeconomic',
        name: 'Demographic & Socioeconomic',
        endpoint: 'PMNP_LANA_demographic_socioeconomic.svc',
        backupPath: 'PMNP_LANA_demographic_socioeconomic/PMNP_LANA_demographic_socioeconomic.csv',
        description: 'Demographic and socioeconomic profile data',
        htmlFile: 'index.html'
    },
    'nutrition_status': {
        number: 2,
        id: 'nutrition_status',
        name: 'Nutrition Status',
        endpoint: 'PMNP_LANA_nutrition_status.svc',
        backupPath: 'PMNP_LANA_nutrition_status/PMNP_LANA_nutrition_status.csv',
        description: 'Nutrition status assessment data',
        htmlFile: 'nutrition-status.html'
    },
    'service_delivery': {
        number: 3,
        id: 'service_delivery',
        name: 'Service Delivery',
        endpoint: 'PMNP_LANA_service_delivery.svc',
        backupPath: 'PMNP_LANA_service_delivery/PMNP_LANA_service_delivery.csv',
        description: 'Service delivery information',
        htmlFile: 'service-delivery.html'
    },
    'nutrition_specific': {
        number: 3.1,
        id: 'nutrition_specific',
        name: 'Nutrition-Specific',
        endpoint: 'PMNP_LANA_service_delivery.svc',
        backupPath: 'PMNP_LANA_service_delivery/PMNP_LANA_service_delivery.csv',
        description: 'Service delivery information',
        htmlFile: 'nutrition_specific.html'
    },
        'nutrition_sensitive': {
        number: 3.2,
        id: 'nutrition_sensitive',
        name: 'Nutrition-Sensitive',
        endpoint: 'PMNP_LANA_service_delivery.svc',
        backupPath: 'PMNP_LANA_service_delivery/PMNP_LANA_service_delivery.csv',
        description: 'Service delivery information',
        htmlFile: 'nutrition_sensitive.html'
    },
    'leadership_governance': {
        number: 4,
        id: 'leadership_governance',
        name: 'Leadership & Governance',
        endpoint: 'PMNP_LANA_leadership_governance.svc',
        backupPath: 'PMNP_LANA_leadership_governance/PMNP_LANA_leadership_governance.csv',
        description: 'Leadership and governance data',
        htmlFile: 'leadership-governance.html'
    },
    'financing': {
        number: 5,
        id: 'financing',
        name: 'Financing',
        endpoint: 'PMNP_LANA_financing.svc',
        backupPath: 'PMNP_LANA_financing/PMNP_LANA_financing.csv',
        description: 'Financing and budget information',
        htmlFile: 'financing.html'
    },
    'human_resource': {
        number: 6,
        id: 'human_resource',
        name: 'Human Resource & Workforce',
        endpoint: 'PMNP_LANA_human_resouce_workforce.svc',
        backupPath: 'PMNP_LANA_human_resource_workforce/PMNP_LANA_human_resource_workforce.csv',
        description: 'Human resource and workforce data',
        htmlFile: 'human-resource.html'
    },
    'equipment_supplies': {
        number: 7,
        id: 'equipment_supplies',
        name: 'Equipment & Supplies',
        endpoint: 'PMNP_LANA_equipment_supplies.svc',
        backupPath: 'PMNP_LANA_equipment_supplies/PMNP_LANA_equipment_supplies.csv',
        description: 'Equipment and supplies information',
        htmlFile: 'equipment-supplies.html'
    },
    'data_information_system': {
        number: 8,
        id: 'data_information_system',
        name: 'Data & Information Systems',
        endpoint: 'PMNP_LANA_data_information_system.svc',
        backupPath: 'PMNP_LANA_data_information_system/PMNP_LANA_data_information_system.csv',
        description: 'Data and information systems on nutrition',
        htmlFile: 'data-information-system.html'
    },
    'sbcc': {
        number: 9,
        id: 'sbcc',
        name: 'Social & Behavior Change',
        endpoint: 'PMNP_LANA_sbcc.svc',
        backupPath: 'PMNP_LANA_sbcc/PMNP_LANA_sbcc.csv',
        description: 'Social and behavior change communication',
        htmlFile: 'sbcc.html'
    },
    'stakeholder_partnerships': {
        number: 10,
        id: 'stakeholder_partnerships',
        name: 'Stakeholder Partnerships',
        endpoint: 'PMNP_LANA_stakeholder_partnerships.svc',
        backupPath: 'PMNP_LANA_stakeholder_partnerships/PMNP_LANA_stakeholder_partnerships.csv',
        description: 'Stakeholder partnerships data',
        htmlFile: 'stakeholder-partnerships.html'
    },
    'hanging_scale': {
        number: 11,
        id: 'hanging_scale',
        name: 'Hanging Scale Assessment',
        endpoint: 'PMNP_LANA_Hanging_Scale.svc',
        backupPath: 'PMNP_LANA_Hanging_Scale/PMNP_LANA_Hanging_Scale.csv',
        description: 'Functionality assessment of hanging scale',
        htmlFile: 'hanging-scale.html'
    },
    'digital_scale': {
        number: 12,
        id: 'digital_scale',
        name: 'Digital Scale Assessment',
        endpoint: 'PMNP_LANA_Digital_Scale.svc',
        backupPath: 'PMNP_LANA_Digital_Scale/PMNP_LANA_Digital_Scale.csv',
        description: 'Functionality assessment of digital weighing scale',
        htmlFile: 'digital-scale.html'
    },
    'length_board': {
        number: 13,
        id: 'length_board',
        name: 'Length Board/Infantometer Assessment',
        endpoint: 'PMNP_LANA_LengthBoard_Infantometer.svc',
        backupPath: 'PMNP_LANA_LengthBoard_Infantometer/PMNP_LANA_LengthBoard_Infantometer.csv',
        description: 'Functionality assessment of length board and infantometer',
        htmlFile: 'length-board.html'
    },
    'height_board': {
        number: 14,
        id: 'height_board',
        name: 'Height Board Assessment',
        endpoint: 'PMNP_LANA_Height_Board.svc',
        backupPath: 'PMNP_LANA_Height_Board/PMNP_LANA_Height_Board.csv',
        description: 'Functionality assessment of height board',
        htmlFile: 'height-board.html'
    },
    'child_muac': {
        number: 15,
        id: 'child_muac',
        name: 'Child MUAC Assessment',
        endpoint: 'PMNP_LANA_CHILD_MUAC.svc',
        backupPath: 'PMNP_LANA_CHILD_MUAC/PMNP_LANA_CHILD_MUAC.csv',
        description: 'Functionality assessment of child MUAC',
        htmlFile: 'child-muac.html'
    },
    'adult_muac': {
        number: 16,
        id: 'adult_muac',
        name: 'Adult MUAC Assessment',
        endpoint: 'PMNP_LANA_Adult_MUAC.svc',
        backupPath: 'PMNP_LANA_Adult_MUAC/PMNP_LANA_Adult_MUAC.csv',
        description: 'Functionality assessment of adult MUAC',
        htmlFile: 'adult-muac.html'
    },
    'results_framework': {
        number: 17,
        id: 'results_framework',
        name: 'Results Framework',
        endpoint: '',
        backupPath: '',
        description: 'Results Framework indicators reported through DHIS2',
        htmlFile: 'results-framework.html'
    }
    
};

// ... keep your existing helper functions below, they still work!

// Helper function to get form config by ID
export function getFormConfig(formId) {
    return FORMS_CONFIG[formId] || null;
}

// Helper function to get all forms
export function getAllForms() {
    return Object.values(FORMS_CONFIG);
}

// Get ordered list of all forms (including demographic)
export function getAllFormsOrdered() {
    // Get all forms except demographic (since we'll add it first)
    const otherForms = getAllForms().filter(f => f.id !== 'demographic_socioeconomic');

    const forms = [
        { id: 'demographic_socioeconomic', name: 'Demographic & Socioeconomic', endpoint: 'PMNP_LANA_demographic_socioeconomic.svc', description: 'Demographic and socioeconomic profile data', htmlFile: 'index.html' },
        ...otherForms
    ];
    return forms;
}

// Get current form index and navigation info
export function getFormNavigation(currentFormIdOrFile) {
    const allForms = getAllFormsOrdered();
    let currentIndex = -1;

    // Try to find by ID first
    currentIndex = allForms.findIndex(f => f.id === currentFormIdOrFile);

    // If not found, try by HTML file name
    if (currentIndex === -1) {
        const fileName = currentFormIdOrFile.split('/').pop();
        currentIndex = allForms.findIndex(f => f.htmlFile === fileName || f.htmlFile === currentFormIdOrFile);
    }

    // If still not found, try by endpoint
    if (currentIndex === -1) {
        currentIndex = allForms.findIndex(f => f.endpoint === currentFormIdOrFile);
    }

    // Last resort: try to detect from current page URL
    if (currentIndex === -1 && typeof window !== 'undefined') {
        const currentPage = window.location.pathname.split('/').pop() || 'index.html';
        currentIndex = allForms.findIndex(f => f.htmlFile === currentPage);
    }

    if (currentIndex === -1) {
        console.warn('Could not find form navigation for:', currentFormIdOrFile);
        return null;
    }

    return {
        current: allForms[currentIndex],
        previous: currentIndex > 0 ? allForms[currentIndex - 1] : null,
        next: currentIndex < allForms.length - 1 ? allForms[currentIndex + 1] : null,
        index: currentIndex + 1,
        total: allForms.length
    };
}

