import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';
import { getAllFormsOrdered } from '../src/data/forms-config.js';

test('every tab renders its DHIS2 widget and navigation before any data has loaded', async t => {
    const vite = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)), configFile: false, envDir: false,
        appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true }, esbuild: { jsx: 'automatic' },
    });
    t.after(() => vite.close());
    const { default: Page } = await vite.ssrLoadModule('/src/pages/GenericDashboard.jsx');

    // Server rendering never runs fetch effects. The widget's own pending state must
    // already be visible, rather than a page skeleton that waits for another source.
    for (const form of getAllFormsOrdered()) {
        const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/${form.htmlFile}`] },
            createElement(Page, { config: form })));
        assert.match(html, /<p\b[^>]*role="status"[^>]*>Loading DHIS2 figures…<\/p>/, form.id);
        assert.match(html, /class="quick-links-panel"/, form.id);
    }
});
