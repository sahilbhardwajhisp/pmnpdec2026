// utils/psgcMapper.js
import * as geo from '../data/geo-data.js';

// 1. Resolve the data from the export
const GEO_DATA = geo.GEO_DATA || {};

// Enhanced normalization for better matching
const norm = (v) => {
    if (!v) return '';
    return String(v)
        .trim()
        .toLowerCase()
        // Remove common prefixes/suffixes
        .replace(/^(province of|city of|municipality of|region|provincial|municipal)\s+/i, '')
        .replace(/\s+(province|city|municipality|region|provincial|municipal)$/i, '')
        // Normalize common variations
        .replace(/&/g, 'and')
        .replace(/ñ/g, 'n')
        .replace(/[^a-z0-9\s]/g, '') // Remove special chars except spaces
        .replace(/\s+/g, ' ') // Normalize multiple spaces
        .trim();
};

// Build comprehensive maps for better matching
const buildMaps = () => {
    const exactMap = {};
    const fuzzyList = [];
    const nameVariations = new Map();

    // Ensure we have the required keys from your geo-data.js
    if (!GEO_DATA.regions || !GEO_DATA.provinces || !GEO_DATA.municipalities) {
        console.error("PSGC Mapper: GEO_DATA structure is missing required keys.", Object.keys(GEO_DATA));
        return { exactMap, fuzzyList, nameVariations };
    }

    // Iterate through regions to link data correctly
    GEO_DATA.regions.forEach(region => {
        const regionName = norm(region.label);
        const regionCode = region.code;

        // Get provinces belonging to this region
        const provinces = GEO_DATA.provinces[regionCode] || [];

        provinces.forEach(province => {
            const provinceName = norm(province.label);
            const provinceCode = province.code;

            // Get municipalities belonging to this region and province
            const munis = (GEO_DATA.municipalities[regionCode] &&
                          GEO_DATA.municipalities[regionCode][provinceCode]) || [];

            munis.forEach(muni => {
                const muniName = norm(muni.label);
                const muniCode = muni.code;

                const key = `${regionName}|${provinceName}|${muniName}`;
                const value = {
                    region: regionCode,
                    province: provinceCode,
                    municipality: muniCode
                };

                exactMap[key] = value;
                fuzzyList.push({
                    regionName,
                    provinceName,
                    muniName,
                    value,
                    originalRegion: region.label,
                    originalProvince: province.label,
                    originalMunicipality: muni.label
                });

                // Store name variations for better matching
                if (!nameVariations.has(muniName)) {
                    nameVariations.set(muniName, []);
                }
                nameVariations.get(muniName).push({
                    region: regionName,
                    province: provinceName,
                    code: muniCode
                });
            });
        });
    });

    return { exactMap, fuzzyList, nameVariations };
};

const { exactMap, fuzzyList, nameVariations } = buildMaps();

// Enhanced matching function for Google Sheet data
export const mapToPSGC = (region, province, municipality, debug = false) => {
    // Skip header rows if they leak into the mapper
    if (norm(region) === 'name of region' || norm(municipality) === 'name of municipality') {
        return null;
    }

    const r = norm(region);
    const p = norm(province);
    const m = norm(municipality);

    if (debug) {
        console.log('[psgcMapper] Input:', { region, province, municipality }, '-> Normalized:', { r, p, m });
    }

    const key = `${r}|${p}|${m}`;

    // 1. Try Exact Match
    if (exactMap[key]) {
        if (debug) console.log('[psgcMapper] ✓ Exact match found:', exactMap[key]);
        return exactMap[key];
    }

    // 2. Try Municipality-Only Match (common in Google Sheets)
    if (nameVariations.has(m)) {
        const variations = nameVariations.get(m);
        if (debug) console.log('[psgcMapper] Found municipality variations:', variations);

        // If we have region/province context, try to match it
        if (r && p) {
            const contextualMatch = variations.find(v =>
                v.region.includes(r) || r.includes(v.region) ||
                v.province.includes(p) || p.includes(v.province)
            );
            if (contextualMatch) {
                if (debug) console.log('[psgcMapper] ✓ Contextual municipality match:', contextualMatch);
                return {
                    region: contextualMatch.region,
                    province: contextualMatch.province,
                    municipality: contextualMatch.code
                };
            }
        }

        // If no context or context doesn't match, take the first variation
        // This is common when municipality names are unique
        if (variations.length === 1) {
            if (debug) console.log('[psgcMapper] ✓ Single municipality match:', variations[0]);
            return {
                region: variations[0].region,
                province: variations[0].province,
                municipality: variations[0].code
            };
        }
    }

    // 3. Try Fuzzy Match with improved logic
    const fuzzyMatch = fuzzyList.find(item => {
        // Municipality match (highest priority)
        const mMatch = item.muniName === m ||
                      item.muniName.includes(m) ||
                      m.includes(item.muniName) ||
                      // Handle common abbreviations
                      (m.length > 3 && item.muniName.includes(m.substring(0, 4))) ||
                      (item.muniName.length > 3 && m.includes(item.muniName.substring(0, 4)));

        // Province match
        const pMatch = !p || // No province specified
                      item.provinceName === p ||
                      item.provinceName.includes(p) ||
                      p.includes(item.provinceName);

        // Region match (lowest priority, often omitted in sheets)
        const rMatch = !r || // No region specified
                      item.regionName === r ||
                      item.regionName.includes(r) ||
                      r.includes(item.regionName);

        return mMatch && pMatch && rMatch;
    });

    if (fuzzyMatch) {
        if (debug) console.log('[psgcMapper] ✓ Fuzzy match found:', fuzzyMatch.value);
        return fuzzyMatch.value;
    }

    // 4. Fallback - return null for PSGC codes so unmapped records aren't filtered by location
    if (debug) {
        console.warn('[psgcMapper] ✗ No match found for:', { region, province, municipality });
        console.log('[psgcMapper] Available municipalities sample:', Array.from(nameVariations.keys()).slice(0, 10));
    }

    return {
        region: null, // Use null so unmapped records don't interfere with PSGC-based filtering
        province: null,
        municipality: null,
        fallback: true
    };
};

