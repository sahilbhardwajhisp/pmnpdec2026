import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { getAllFormsOrdered } from '../data/forms-config';

const Sidebar = () => {
    const forms = getAllFormsOrdered();
    const location = useLocation();

    // 1. Define your main top-level menu items
    const mainMenuItems = [
        'demographic_socioeconomic',
        'nutrition_status',
        'service_delivery',
        'leadership_governance',
        'financing',
        'human_resource',
        'equipment_supplies',
        'data_information_system',
        'sbcc',
        'stakeholder_partnerships',
        'results_framework'
    ];

    // 2. Define exactly which IDs belong to which sub-menu
    const equipmentSubItemIds = [
        'hanging_scale', 'digital_scale', 'length_board', 
        'height_board', 'child_muac', 'adult_muac'
    ];
    
    const serviceSubItemIds = [
        'nutrition_specific', 
        'nutrition_sensitive'
    ];

    // 3. Create the filtered lists
    const equipmentTools = forms.filter(f => equipmentSubItemIds.includes(f.id));
    const serviceTools = forms.filter(f => serviceSubItemIds.includes(f.id));

    const equipmentForm = forms.find(f => f.id === 'equipment_supplies');
    const serviceForm = forms.find(f => f.id === 'service_delivery');
    
    // 4. Logic to determine if a section is "expanded" or "active"
    const isEquipmentActive = 
        (equipmentForm && location.pathname.includes(equipmentForm.htmlFile)) || 
        equipmentTools.some(tool => location.pathname.includes(tool.htmlFile));

    const isServiceActive = 
        (serviceForm && location.pathname.includes(serviceForm.htmlFile)) || 
        serviceTools.some(tool => location.pathname.includes(tool.htmlFile));

    return (
        <div className="quick-links-panel">
            <h3>QUICK LINKS</h3>
            {forms.filter(f => mainMenuItems.includes(f.id)).map(form => {
                const isActive = location.pathname.includes(form.htmlFile);
                const isEquipmentHeader = form.id === 'equipment_supplies';
                const isServiceHeader = form.id === 'service_delivery';

                // Determine if this specific button should look "active"
                const activeClass = (isActive || (isEquipmentHeader && isEquipmentActive) || (isServiceHeader && isServiceActive)) 
                    ? "quick-link-btn active" 
                    : "quick-link-btn";

                return (
                    <React.Fragment key={form.id}>
                        <NavLink to={`/${form.htmlFile}`} className={activeClass}>
                            {form.name}
                        </NavLink>

                        {/* SERVICE DELIVERY SUB-MENU */}
                        {isServiceHeader && isServiceActive && (
                            <div className="sub-menu-animate">
                                <div className="sub-menu-box-cut">
                                    {serviceTools.map(subForm => (
                                        <NavLink
                                            key={subForm.id}
                                            to={`/${subForm.htmlFile}`}
                                            className={({ isActive: isSubActive }) =>
                                                isSubActive ? "quick-link-btn active sub-item" : "quick-link-btn sub-item"
                                            }
                                        >
                                            {subForm.name}
                                        </NavLink>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* EQUIPMENT SUB-MENU */}
                        {isEquipmentHeader && isEquipmentActive && (
                            <div className="sub-menu-animate">
                                <div className="sub-menu-box-cut">
                                    {equipmentTools.map(subForm => (
                                        <NavLink
                                            key={subForm.id}
                                            to={`/${subForm.htmlFile}`}
                                            className={({ isActive: isSubActive }) =>
                                                isSubActive ? "quick-link-btn active sub-item" : "quick-link-btn sub-item"
                                            }
                                        >
                                            {subForm.name}
                                        </NavLink>
                                    ))}
                                </div>
                            </div>
                        )}
                    </React.Fragment>
                );
            })}
        </div>
    );
};

export default Sidebar;