import { NO_DATA } from '../../utils/dataAvailability';
import React, { useState, useEffect } from 'react'; // For pagination state
import { getNestedValue } from '../../utils/helpers';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const DashboardTable = ({ config, data }) => {
    // const renderTable = (headers, renderRow) => (
    //     <table className="data-table">
    //         <thead>
    //             <tr>
    //                 {headers.map((h, i) => <th key={i}>{h}</th>)}
    //             </tr>
    //         </thead>
    //         <tbody>
    //             {data.slice(0, 10).map((item, i) => (
    //                 <tr key={getNestedValue(item, '__id') || i}>
    //                     {renderRow(item)}
    //                 </tr>
    //             ))}
    //             {data.length === 0 && (
    //                 <tr><td colSpan={headers.length} className="no-data" style={{ padding: '2rem', textAlign: 'center' }}>{NO_DATA}</td></tr>
    //             )}
    //         </tbody>
    //     </table>
    // );
    const [currentPage, setCurrentPage] = useState(0);
    const itemsPerPage = 10;

    // Reset to first page if data changes (important for filtering)
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: reset pagination whenever the data source changes
        setCurrentPage(0);
    }, [data]);

    const totalPages = Math.max(1, Math.ceil(data.length / itemsPerPage));

    const handleNext = () => setCurrentPage((prev) => Math.min(prev + 1, totalPages - 1));
    const handlePrev = () => setCurrentPage((prev) => Math.max(prev - 1, 0));

    const currentData = data.slice(
        currentPage * itemsPerPage,
        (currentPage + 1) * itemsPerPage
    );

    const canPrev = currentPage > 0;
    const canNext = currentPage < totalPages - 1;

    // Internal helper to render the UI shell
    const renderTable = (headers, renderRow) => (
        <div className="flex flex-col items-end gap-6 w-full">
            <div className="w-full overflow-x-auto border rounded-lg">
                <table className="data-table w-full border-collapse">
                    <thead>
                        <tr className="border-b bg-gray-50/50">
                            {headers.map((h, i) => (
                                <th 
                                    key={i} 
                                    className="p-4 font-semibold text-gray-700 text-sm uppercase tracking-wider text-left"
                                >
                                    {h}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {currentData.map((item, i) => (
                            <tr key={item.__id || i} className="hover:bg-blue-50/30 transition-colors">
                                {renderRow(item)}
                            </tr>
                        ))}
                        {data.length === 0 && (
                            <tr>
                                <td colSpan={headers.length} className="text-center p-12 text-gray-400 italic">
                                    {NO_DATA}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Controls - Anchored Bottom Right */}
            {data.length > 0 && (
                <div className="pagination-container" style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '12px',
                    background: 'white',
                    padding: '6px 16px',
                    borderRadius: '9999px',
                    border: '1px solid #e5e7eb',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                    marginRight: '0.5rem',
                    marginBottom: '1rem'
                }}>
                    <button
                        disabled={!canPrev}
                        onClick={handlePrev}
                        className="transition-all active:scale-95"
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: canPrev ? 'pointer' : 'not-allowed',
                            color: canPrev ? 'var(--primary-color, #2563eb)' : '#d1d5db',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: canPrev ? 1 : 0.6
                        }}
                    >
                        <ChevronLeft size={20} />
                        <span style={{ marginLeft: '4px', fontSize: '0.75rem', fontWeight: '800' }}>PREV</span>
                    </button>

                    <div style={{ width: '1px', height: '16px', background: '#e5e7eb' }} />

                    <span style={{ 
                        fontWeight: 600, 
                        color: '#4b5563', 
                        fontSize: '0.875rem', 
                        minWidth: '90px', 
                        textAlign: 'center' 
                    }}>
                        {currentPage + 1} <span style={{ color: '#9ca3af', fontWeight: 400 }}>/</span> {totalPages}
                    </span>

                    <div style={{ width: '1px', height: '16px', background: '#e5e7eb' }} />

                    <button
                        disabled={!canNext}
                        onClick={handleNext}
                        className="transition-all active:scale-95"
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: canNext ? 'pointer' : 'not-allowed',
                            color: canNext ? 'var(--primary-color, #2563eb)' : '#d1d5db',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: canNext ? 1 : 0.6
                        }}
                    >
                        <span style={{ marginRight: '4px', fontSize: '0.75rem', fontWeight: '800' }}>NEXT</span>
                        <ChevronRight size={20} />
                    </button>
                </div>
            )}
        </div>
    );


    switch (config.id) {
        case 'nutrition_status':
            return renderTable(
                ['Date Submission','Municipality', 'Year', 'OPT Count', 'Wasted', 'Stunted'],
                (item) => (
                    <>
                        <td>{new Date(getNestedValue(item, '__system.submissionDate')).toLocaleDateString()}</td>
                        <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
                        <td>{getNestedValue(item, 'site_info.year') || '-'}</td>
                        <td>{getNestedValue(item, 'section_opt.opt_count') || 0}</td>
                        <td>{getNestedValue(item, 'section_opt.popwasting_count_npmo') || 0}</td>
                        <td>{getNestedValue(item, 'section_opt.popstunted_count_npmo') || 0}</td>
                        <td>{getNestedValue(item, 'section_opt.underweight_count_npmo') || 0}</td>
                    </>
                )
            );

        // case 'service_delivery':
        //     return renderTable(
        //         ['Municipality', 'Year', 'Deliveries', 'Live Births', 'LBW', 'FBD'],
        //         (item) => (
        //             <>
        //                 <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
        //                 <td>{getNestedValue(item, 'site_info.year') || '-'}</td>
        //                 <td>{getNestedValue(item, 'iycf_indicators.hn_g1') || 0}</td>
        //                 <td>{getNestedValue(item, 'iycf_indicators.hn_h1') || 0}</td>
        //                 <td>{getNestedValue(item, 'iycf_indicators.hn_d1') || 0}</td>
        //                 <td>{getNestedValue(item, 'mcc_indicator.hn_e1') || 0}</td>
        //             </>
        //         )
        //     );

        // case 'leadership_governance':
        //     return renderTable(
        //         ['Municipality', 'Year', 'LNC Status', 'Members', 'LNAP', 'BNC Count'],
        //         (item) => (
        //             <>
        //                 <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
        //                 <td>{getNestedValue(item, 'site_info.year') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_section2_1.lnc_yn') === 'yes' ? '✅ Yes' : '❌ No'}</td>
        //                 <td>{getNestedValue(item, 'grp_section2_1.lnc_num') || '-'}</td>
        //                 <td>{getNestedValue(item, 'section2_2_stat.lnap_mun') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_section2_1.bnc_num') || '-'}</td>
        //             </>
        //         )
        //     );

        // case 'financing':
        //     return renderTable(
        //         ['Municipality', 'Year', 'Budget', 'Utilized'],
        //         (item) => (
        //             <>
        //                 <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
        //                 <td>{getNestedValue(item, 'site_info.year') || '-'}</td>
        //                 <td>₱{(Number(getNestedValue(item, 'grp_economic.hnbudget')) || 0).toLocaleString()}</td>
        //                 <td>₱{(Number(getNestedValue(item, 'grp_economic.hn_utilized')) || 0).toLocaleString()}</td>
        //             </>
        //         )
        //     );

        // case 'human_resource':
        //     return renderTable(
        //         ['Municipality', 'Doctors', 'Nurses', 'Midwives', 'BHWs', 'BNS'],
        //         (item) => (
        //             <>
        //                 <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_hr.doc_num') || 0}</td>
        //                 <td>{getNestedValue(item, 'grp_hr.nurse_num') || 0}</td>
        //                 <td>{getNestedValue(item, 'grp_hr.midwife_num') || 0}</td>
        //                 <td>{getNestedValue(item, 'grp_hr.bhw_num') || 0}</td>
        //                 <td>{getNestedValue(item, 'grp_hr.bns_num') || 0}</td>
        //             </>
        //         )
        //     );

        // case 'equipment_supplies':
        //     return renderTable(
        //         ['Municipality', 'Scales', 'Height Boards', 'MUAC', 'RUTF', 'Vitamin A'],
        //         (item) => (
        //             <>
        //                 <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_equipment.scale_num') || 0}</td>
        //                 <td>{getNestedValue(item, 'grp_equipment.height_board_num') || 0}</td>
        //                 <td>{getNestedValue(item, 'grp_equipment.muac_num') || 0}</td>
        //                 <td>{getNestedValue(item, 'grp_supplies.rutf_avail') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_supplies.vita_avail') || '-'}</td>
        //             </>
        //         )
        //     );

        // case 'data_information_system':
        //     return renderTable(
        //         ['Municipality', 'FHSIS', 'OPT+', 'ECCD-IS', 'Internet', 'Computers'],
        //         (item) => (
        //             <>
        //                 <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_data.fhsis_use') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_data.opt_plus_use') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_data.eccdis_use') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_data.internet_avail') || '-'}</td>
        //                 <td>{getNestedValue(item, 'grp_data.computer_avail') || '-'}</td>
        //             </>
        //         )
        //     );

        // case 'sbcc':
        //     return renderTable(
        //         ['Municipality', 'Year', 'SBCC Plan', 'Implemented', 'Personnel'],
        //         (item) => (
        //             <>
        //                 <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
        //                 <td>{getNestedValue(item, 'site_info.year') || '-'}</td>
        //                 <td>{getNestedValue(item, 'sbc_plan.sbcc_plan') || '-'}</td>
        //                 <td>{getNestedValue(item, 'sbc_plan.sbcc_imp') || '-'}</td>
        //                 <td>{getNestedValue(item, 'hp_personnel.sbcc_person_num') || 0}</td>
        //             </>
        //         )
        //     );

        // case 'stakeholder_partnerships':
        //     return renderTable(
        //         ['Municipality', 'Year', 'CSO Present', 'Partners'],
        //         (item) => (
        //             <>
        //                 <td>{getNestedValue(item, 'site_info.site_name') || getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
        //                 <td>{getNestedValue(item, 'site_info.year') || '-'}</td>
        //                 <td>{getNestedValue(item, 'section_cso.cso_yn') || '-'}</td>
        //                 <td>{getNestedValue(item, 'section_cso.cso_num') || 0}</td>
        //             </>
        //         )
        //     );

        default:
            // Generic Fallback #Submitter Info Table
            return renderTable(
                ['Submission Date', 'Region', 'Province', 'Municipality', 'Year'], 
                (item) => (
                    <>
                        <td>{new Date(getNestedValue(item, '__system.submissionDate')).toLocaleDateString()}</td>
                        <td>{getNestedValue(item, 'site_info.region_label') || '-'}</td>
                        <td>{getNestedValue(item, 'site_info.province_label') || '-'}</td>
                        <td>{getNestedValue(item, 'site_info.municipality_label') || '-'}</td>
                        <td>{getNestedValue(item, 'site_info.year') || '-'}</td>
                        {/* <td>{getNestedValue(item, '__system.submitterName') || '-'}</td> */}
                    </>
                )
            );
    }
};

export default DashboardTable;
