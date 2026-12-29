import Dexie from 'dexie';

// --- 1. Database Configuration ---
export const db = new Dexie('PMNP_Database');

/**
 * We use a compound index: [formId+projectId]
 * formId: maps to config.id
 * projectId: maps to ODK project (1, 4) or "global" for GSheet/JSON
 */
db.version(1).stores({
    submissions: '++id, formId, projectId, [formId+projectId]',
    snapshots: 'formId, timestamp'
});

const MAX_AGE = 1000 * 60 * 60 * 24; // 24h

/**
 * Normalizes keys to prevent "DataError: Not a valid key"
 * IndexedDB compound keys cannot contain null or undefined.
 */
const slug = (val) => String(val ?? 'global').trim();

// --- 2. Cache Methods ---

export async function getCachedData(formId, projectId = null) {
    try {
        const fId = slug(formId);
        const pId = slug(projectId);

        // Fetch using the compound index
        const records = await db.submissions
            .where({ formId: fId, projectId: pId })
            .toArray();

        if (records.length === 0) return null;

        // Expiration check (24h)
        const age = Date.now() - records[0].__cachedAt;
        if (age > MAX_AGE) {
            console.warn(`[CACHE EXPIRED] ${fId}:${pId}`);
            return null;
        }

        return records.map(r => r.content);
    } catch (e) {
        console.error('[DEXIE READ FAILED]', e);
        return null;
    }
}

export async function saveToCache(formId, projectId, data) {
    if (!Array.isArray(data) || data.length === 0) return;

    try {
        const fId = slug(formId);
        const pId = slug(projectId);
        const timestamp = Date.now();

        await db.transaction('rw', db.submissions, async () => {
            // Clear existing cache for this specific module/project combo
            await db.submissions.where({ formId: fId, projectId: pId }).delete();

            const entries = data.map(item => ({
                formId: fId,
                projectId: pId,
                __cachedAt: timestamp,
                content: item
            }));

            await db.submissions.bulkAdd(entries);
        });

        console.log(`[DEXIE SAVED] ${fId} | Segment: ${pId} | Count: ${data.length}`);
    } catch (e) {
        console.error('[DEXIE SAVE FAILED]', e);
    }
}

// --- 3. Snapshot UI State ---

export async function saveSnapshot(formId, data) {
    try {
        const fId = slug(formId);
        await db.snapshots.put({ formId: fId, data, timestamp: Date.now() });
    } catch (e) {
        console.error('[SNAPSHOT SAVE FAILED]', e);
    }
}

export async function getSnapshot(formId) {
    try {
        const snapshot = await db.snapshots.get(slug(formId));
        return snapshot ? snapshot.data : null;
    } catch {
        return null;
    }
}