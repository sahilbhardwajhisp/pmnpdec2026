/** Service Delivery: one annual count snapshot, with independently reported percentages.
 * GET /api/dhis2/service-delivery[?year=YYYY&scope=region|province|municipality&code=<PSGC>]
 * Returns { source, period, ou, values }. Only the server contacts DHIS2.
 */
import { serveAnnualCountReport } from '../server/annual-count-report.js';

// Exact dx order from the supplied count report. Do not append demographic denominators.
const COUNT_FIELDS = {
    'fphU0NAtkgR.l2y7l70HypI': 'deliveries', 'fphU0NAtkgR.oZ1caF6u01l': 'liveBirths',
    'fphU0NAtkgR.HWvoYYiVdFv': 'lbw', 'fphU0NAtkgR.xcUNfnwAZVs': 'fbd',
    'fphU0NAtkgR.Yvi6OllWmx4': 'ifaComplete', 'fphU0NAtkgR.y4dhMlV6pPW': 'mmsComplete',
    'fphU0NAtkgR.kYYN001WZ2n': 'calciumComplete', 'fphU0NAtkgR.qMLIRxf6dK6': 'earlyBF',
    'fphU0NAtkgR.QXtTz3ceu5U': 'exclusiveBF',
    'fphU0NAtkgR.S9fRHnAzgSR': 'continued1yr', // Legacy response key: complementary feeding with breastfeeding from six months.
    'fphU0NAtkgR.OzWoJQgOqSh': 'va611', 'fphU0NAtkgR.ZHFtC8HOIl9': 'va1259',
    'fphU0NAtkgR.WhmY8E41YdD': 'mnp6_11', 'fphU0NAtkgR.YXzbiknQJxd': 'mnp_12_23',
    'fphU0NAtkgR.cLdNXDVgYYR': 'samAdm', 'fphU0NAtkgR.nYGL01mAZLn': 'samCured',
    'fphU0NAtkgR.pnXiozj6qJW': 'mamAdm', 'fphU0NAtkgR.Fn1ttzWMPPq': 'mamCured',
    'fphU0NAtkgR.T6N5tbEFJHb': 'samCases', 'fphU0NAtkgR.YwOFciVkIXL': 'mamCases',
};

// The existing percentage report is separate; its indicators never supply count values.
const AVG_FIELDS = {
    XISlXGclASa: 'pctLiveBirths', FPMNkPeABko: 'pctLbw', HEkJRhAopoP: 'pctFbd',
    mtBQ8YG5q1C: 'pctEarlyBf', W1e61gxLOYx: 'pctEbf', HFrZ0DpMBK7: 'pctContFeeding',
    bvxu2R90NFp: 'pctSamAdm', mzue4vY0bph: 'pctSamCured', x2hsFL0bHMJ: 'pctMamAdm', UItF9ZqDUQ1: 'pctMamCured',
};

export function serveServiceDelivery(req, res, config) {
    return serveAnnualCountReport(req, res, config, {
        label: 'Service Delivery', envPrefix: 'DHIS2_SERVICE_DELIVERY', countFields: COUNT_FIELDS, rateFields: AVG_FIELDS,
    });
}
