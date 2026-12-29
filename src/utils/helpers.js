export const getNestedValue = (obj, path) => {
    if (!obj || !path) return null;
    
    // 1. Try the standard nested path (site_info.municipality)
    const dottedValue = path.split('.').reduce((acc, part) => acc && acc[part], obj);
    if (dottedValue !== undefined && dottedValue !== null) return dottedValue;

    // 2. Try the CSV flattened path (site_info-municipality)
    const hyphenatedPath = path.replace(/\./g, '-');
    if (obj[hyphenatedPath] !== undefined) return obj[hyphenatedPath];

    // 3. Try the leaf name (municipality)
    const parts = path.split('.');
    const leafName = parts[parts.length - 1];
    if (obj[leafName] !== undefined) return obj[leafName];

    return null;
};

export const applyGlobalFilters = (array, currentFilters) => {
    // GUARD 1: If data is missing
    if (!array || !Array.isArray(array)) return [];
    
    // GUARD 2: If filters are missing, return raw data
    if (!currentFilters) return array;

    return array.filter(item => {
        // Extract values using our robust helper
        const region = getNestedValue(item, 'site_info.region_label') || getNestedValue(item, 'site_info.region') || item.region;
        const province = getNestedValue(item, 'site_info.province_label') || getNestedValue(item, 'site_info.province') || item.province;
        const municipality = getNestedValue(item, 'site_info.municipality_label') || getNestedValue(item, 'site_info.municipality') || item.municipality;
        const year = getNestedValue(item, 'site_info.year') || item.year;

        // MATCHING LOGIC
        // We use String(...).trim() to prevent mismatching due to types or hidden spaces
        if (currentFilters.region_label && String(region).trim() !== String(currentFilters.region_label).trim()) {
            return false;
        }
        if (currentFilters.province_label && String(province).trim() !== String(currentFilters.province_label).trim()) {
            return false;
        }
        if (currentFilters.municipality_label && String(municipality).trim() !== String(currentFilters.municipality_label).trim()) {
            return false;
        }
        if (currentFilters.year && String(year).trim() !== String(currentFilters.year).trim()) {
            return false;
        }

        return true;
    });
};

