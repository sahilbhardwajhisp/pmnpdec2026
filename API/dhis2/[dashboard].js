/**
 * Vercel API function serving the DHIS2 dashboard routes.
 *
 * Mirrors proxy.js's /api/dhis2/* routing, but as a single Node function.
 * Credentials come from Vercel's environment variables (DHIS2_BASE_URL,
 * DHIS2_USERNAME, DHIS2_PASSWORD) — the same keys the repo .env holds —
 * and are never sent to the browser.
 */
import { serveDemographicSocioEconomic } from '../../API/demographic-socio-economic.js';
import { serveNutritionStatus } from '../../API/nutrition-status.js';
import { serveHumanResourceWorkforce } from '../../API/human-resource-workforce.js';
import { serveFinancing } from '../../API/financing.js';
import { serveDataInformationSystem } from '../../API/data-information-system.js';
import { serveNutritionSensitive } from '../../API/nutrition-sensitive.js';
import { serveStakeholderPartnerships } from '../../API/stakeholder-partnership.js';
import { serveSocialBehaviorChange } from '../../API/social-behavior-change.js';
import { serveNutritionSpecific } from '../../API/nutrition-specific.js';
import { serveServiceDelivery } from '../../API/service-delivery.js';
import { serveEquipmentSupplies } from '../../API/equipment-supplies.js';
import { serveLeadershipGovernance } from '../../API/leadership-governance.js';
import { serveResultsFramework } from '../../API/results-framework.js';

const HANDLERS = {
  'demographic-socio-economic': serveDemographicSocioEconomic,
  'nutrition-status': serveNutritionStatus,
  'human-resource-workforce': serveHumanResourceWorkforce,
  financing: serveFinancing,
  'data-information-system': serveDataInformationSystem,
  'nutrition-sensitive': serveNutritionSensitive,
  'stakeholder-partnerships': serveStakeholderPartnerships,
  'social-behavior-change': serveSocialBehaviorChange,
  'nutrition-specific': serveNutritionSpecific,
  'service-delivery': serveServiceDelivery,
  'equipment-supplies': serveEquipmentSupplies,
  'leadership-governance': serveLeadershipGovernance,
  'results-framework': serveResultsFramework,
};

export default async function handler(req, res) {
  const dashboard = new URL(req.url, 'http://localhost').pathname
    .split('/')
    .filter(Boolean)
    .pop();
  const serve = HANDLERS[dashboard];
  if (!serve) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unknown dashboard route' }));
    return;
  }
  await serve(req, res, process.env);
}
