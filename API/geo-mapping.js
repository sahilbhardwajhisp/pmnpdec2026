/**
 * Region filter -> DHIS2 organisation unit mapping (shared by all API modules).
 *
 * The app's region filter uses PSGC codes (src/data/geo-data.js), but the region
 * nodes in this DHIS2 instance do not carry those PSGC codes — a level+code
 * lookup against organisationUnits.json returns nothing, so selecting a region
 * used to yield an empty dashboard. This map hard-codes each PSGC region code
 * to the DHIS2 org unit UID taken from the instance's organisationUnits list.
 *
 * To roll this out to another dashboard, import REGION_OU_MAP in its
 * resolveOu() and return the mapped entry when scope === 'region'
 * (see API/demographic-socio-economic.js).
 *
 * 1900000000 (BARMM) is intentionally absent: the instance has no BARMM region
 * node yet. Once one is created and linked, add it here.
 */
export const REGION_OU_MAP = {
    '0300000000': { id: 'spXTh9hs5dz', name: 'Region III (Central Luzon)' },
    '0400000000': { id: 'g6OKJ39e5pV', name: 'Region IV-A (Calabarzon)' },
    // The app calls this "MIMAROPA Region" (PSGC 17…); DHIS2 has it as
    // "Region IV-B (Mimaropa)", so it can only be mapped by UID.
    '1700000000': { id: 'P2cGU4ONQ4p', name: 'Region IV-B (Mimaropa)' },
    '0900000000': { id: 'znR5iUoZ8Ql', name: 'Region IX (Zamboanga Peninsula)' },
    '0500000000': { id: 'kbhtXImEkFR', name: 'Region V (Bicol)' },
    '0600000000': { id: 'yf6NQpWFfWG', name: 'Region VI (Western Visayas)' },
    '0700000000': { id: 'GBS2VLfCzaU', name: 'Region VII (Central Visayas)' },
    '0800000000': { id: 'TjpdF3jzRCM', name: 'Region VIII (Eastern Visayas)' },
    '1000000000': { id: 'NEvFicY3NsS', name: 'Region X (Northern Mindanao)' },
    '1100000000': { id: 'WUaHfX4rTWE', name: 'Region XI (Davao Region)' },
    '1200000000': { id: 'ROABO86LJAF', name: 'Region XII (Soccsksargen)' },
    '1600000000': { id: 'v70IgUHgZYD', name: 'Region XIII (Caraga)' },
};

/**
 * Look up the DHIS2 org unit for a PSGC region code, tolerant of the 9/10-digit
 * leading-zero variants the frontend may send.
 */
export function regionOuByCode(code) {
    const padded = String(code || '').padStart(10, '0');
    const mapped = REGION_OU_MAP[padded];
    return mapped ? { ...mapped, scope: 'region' } : null;
}
