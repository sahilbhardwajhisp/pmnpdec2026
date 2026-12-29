/** Nutrition-Sensitive Services: the supplied 27 counts, plus the existing separate rate report.
 * GET /api/dhis2/nutrition-sensitive[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Returns { source, period, ou, values }. All Years shows one annual snapshot, not a sum of years.
 */
import { serveAnnualCountReport } from '../server/annual-count-report.js';

// In source URL order. Overall households and barangays are not among these count indicators.
const COUNT_FIELDS = {
    // Water, sanitation, and hygiene (households, except ZOD which counts barangays).
    'fphU0NAtkgR.HlJJyiMIh1X': 'wash_safe_water',
    'fphU0NAtkgR.SS7MDP3v5RQ': 'wash_sanitation_mgt',
    'fphU0NAtkgR.iebrkflrw0T': 'wash_safe_drinking',
    'fphU0NAtkgR.UeQ49z8anB2': 'wash_zod_barangays',
    'fphU0NAtkgR.ZA2VQE52hN7': 'wash_safe_water_l1',
    'fphU0NAtkgR.fX5s05HJtgt': 'wash_safe_water_l2',
    'fphU0NAtkgR.yvv1fo7OY1Y': 'wash_safe_water_l3',
    'fphU0NAtkgR.spYnowoKiCP': 'wash_bs_flush_septic',
    'fphU0NAtkgR.hMlvnzAuv3G': 'wash_bs_flush_sewer',
    'fphU0NAtkgR.OvY7TbOsL2u': 'wash_bs_vip',

    // ECCD and 4Ps. The 2–<5 total is reported directly; the other age bands overlap.
    'fphU0NAtkgR.clwNjmJ5EDJ': 'eccd_enrolled_total',
    'fphU0NAtkgR.snsFgDvtA3B': 'eccd_2_4y',
    'fphU0NAtkgR.kvn4nSowiCM': 'eccd_4_5y',
    'fphU0NAtkgR.tZifAEWlaqA': 'eccd_3_5y',
    'fphU0NAtkgR.TZyPi41YulY': 'eccd_daycare_brgy',
    'fphU0NAtkgR.pLxuQ2VUQjW': 'ffg_4ps_female',
    'fphU0NAtkgR.ajJcR6AiJwp': 'fcu_4ps_children',
    'fphU0NAtkgR.xdMuEHnQGkx': 'eccd_improved',
    'fphU0NAtkgR.pIm3mxggm0D': 'eccd_CDW',
    'fphU0NAtkgR.YEvi1lHGbsk': 'hhip4pspop_fhis',

    // Indigenous Peoples services: ANC, PNC, and ip_eccdm count women; the others count households.
    'fphU0NAtkgR.OleD2RBOTIF': 'ip_hh_pmnp',
    'fphU0NAtkgR.imKNcu0pGil': 'ip_anc',
    'fphU0NAtkgR.iLQRtijtr3t': 'ip_pnc',
    'fphU0NAtkgR.DHJbIxSIZ8N': 'ip_iycf',
    'fphU0NAtkgR.aUPxLCYsrxu': 'ip_ms',
    'fphU0NAtkgR.Im63QR7oeSZ': 'ip_eccdm',
    'fphU0NAtkgR.zJy8gbMuhx9': 'ip_eccdc',
};

const AVG_FIELDS = {
    gsBpHeOWL0b: 'pctWaterSupply', G7GWt4GyabL: 'pctSanitation', yskHIZfPBGI: 'pctSafeDrinking',
    NemKrJlzLNw: 'pctZodBrgy', CEOdQKiLDqW: 'pctL1', LM5jVLeTcnx: 'pctL2', g7zIveQf62e: 'pctL3',
    kbcIamJFF5s: 'pctSeptic', Du775iydpIZ: 'pctSewer', yZqNc0R4tcS: 'pctVip',
    aofpz2wE63w: 'pctEccEnroll', tcjeZznjZEb: 'pctEcc2to4', cqxt4IUdb6X: 'pctEcc4to5', Vu2n82XE3eg: 'pctEcc3to5',
    xs72RLNLhLJ: 'pctMunIPCoverage', dWHdSSJqD9B: 'pctIphhPmnp',
};

export function serveNutritionSensitive(req, res, config) {
    return serveAnnualCountReport(req, res, config, {
        label: 'Nutrition-Sensitive Services', envPrefix: 'DHIS2_NUTRITION_SENSITIVE', countFields: COUNT_FIELDS, rateFields: AVG_FIELDS,
    });
}
