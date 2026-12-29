import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { serveDemographicSocioEconomic } from './API/demographic-socio-economic.js';
import { serveNutritionStatus } from './API/nutrition-status.js';
import { serveHumanResourceWorkforce } from './API/human-resource-workforce.js';
import { serveFinancing } from './API/financing.js';
import { serveDataInformationSystem } from './API/data-information-system.js';
import { serveNutritionSensitive } from './API/nutrition-sensitive.js';
import { serveStakeholderPartnerships } from './API/stakeholder-partnership.js';
import { serveSocialBehaviorChange } from './API/social-behavior-change.js';
import { serveNutritionSpecific } from './API/nutrition-specific.js';
import { serveServiceDelivery } from './API/service-delivery.js';
import { serveEquipmentSupplies } from './API/equipment-supplies.js';
import { serveLeadershipGovernance } from './API/leadership-governance.js';
import { serveResultsFramework } from './API/results-framework.js';
import { serveOdkProxy } from './server/odk-proxy.js';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'dhis2-demographics',
      configureServer(server) {
        const env = loadEnv(server.config.mode, server.config.envDir, 'DHIS2_');
        server.middlewares.use((req, res, next) => {
          const pathname = req.url.split('?')[0];
          if (pathname === '/api/dhis2/demographic-socio-economic') {
            return serveDemographicSocioEconomic(req, res, env);
          }
          if (pathname === '/api/dhis2/nutrition-status') {
            return serveNutritionStatus(req, res, env);
          }
          if (pathname === '/api/dhis2/human-resource-workforce') {
            return serveHumanResourceWorkforce(req, res, env);
          }
          if (pathname === '/api/dhis2/financing') {
            return serveFinancing(req, res, env);
          }
          if (pathname === '/api/dhis2/data-information-system') {
            return serveDataInformationSystem(req, res, env);
          }
          if (pathname === '/api/dhis2/nutrition-sensitive') {
            return serveNutritionSensitive(req, res, env);
          }
          if (pathname === '/api/dhis2/stakeholder-partnerships') {
            return serveStakeholderPartnerships(req, res, env);
          }
          if (pathname === '/api/dhis2/social-behavior-change') {
            return serveSocialBehaviorChange(req, res, env);
          }
          if (pathname === '/api/dhis2/nutrition-specific') {
            return serveNutritionSpecific(req, res, env);
          }
          if (pathname === '/api/dhis2/service-delivery') {
            return serveServiceDelivery(req, res, env);
          }
          if (pathname === '/api/dhis2/equipment-supplies') {
            return serveEquipmentSupplies(req, res, env);
          }
          if (pathname === '/api/dhis2/leadership-governance') {
            return serveLeadershipGovernance(req, res, env);
          }
          if (pathname === '/api/dhis2/results-framework') {
            return serveResultsFramework(req, res, env);
          }
          // ODK Central route: without this, Vite serves the root proxy.js
          // source as a JS module and the app's res.json() throws.
          if (pathname === '/proxy') {
            return serveOdkProxy(req, res);
          }
          next();
        });
      }
    }
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
  if (!id.includes('node_modules/')) return;
  const pkg = id.split('node_modules/').pop();
  if (pkg.startsWith('chart.js/') || pkg.startsWith('react-chartjs-2/')) {
    return 'vendor-charts';
  }
  return 'vendor';
},
        },
      },
    },
    chunkSizeWarningLimit: 800, // Optional: Increase limit since we are splitting anyway
  },
);
