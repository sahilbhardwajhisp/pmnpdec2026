#!/usr/bin/env node
/**
 * Migrate Cuyapo data from year 2024 to 2023
 * Updates site_info.year and related year fields for Cuyapo records
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DATA_DIR = path.join(__dirname, '../src/data/combined');
const MUNICIPALITY = 'Cuyapo';
const FROM_YEAR = '2024';
const TO_YEAR = '2023';

function updateRecord(record) {
  const site = record.site_info || {};
  if (site.municipality_label !== MUNICIPALITY) return false;
  if (site.year !== FROM_YEAR) return false;

  let changed = false;

  // Update site_info.year
  if (site.year === FROM_YEAR) {
    site.year = TO_YEAR;
    changed = true;
  }

  // Update site_info.auto_date if it starts with 2024
  if (site.auto_date && String(site.auto_date).startsWith('2024')) {
    site.auto_date = site.auto_date.replace('2024', '2023');
    changed = true;
  }

  // Update sd_info.datayear_cph if present and 2024
  const sd = record.sd_info || {};
  if (sd.datayear_cph === FROM_YEAR) {
    sd.datayear_cph = TO_YEAR;
    changed = true;
  }

  return changed;
}

function processFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(content);

  if (!Array.isArray(data)) {
    console.log(`  Skipped (not an array): ${path.basename(filePath)}`);
    return { count: 0, data: null };
  }

  let count = 0;
  for (const record of data) {
    if (updateRecord(record)) count++;
  }
  return { count, data: count > 0 ? data : null };
}

function main() {
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
  let totalUpdated = 0;
  const updatedFiles = [];

  console.log(`Migrating Cuyapo data from ${FROM_YEAR} to ${TO_YEAR}...\n`);

  for (const file of files) {
    const filePath = path.join(DATA_DIR, file);
    const { count, data } = processFile(filePath);
    if (count > 0 && data) {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
      totalUpdated += count;
      updatedFiles.push({ file, count });
    }
  }

  if (updatedFiles.length === 0) {
    console.log('No Cuyapo 2024 records found.');
    return;
  }

  console.log('Updated files:');
  updatedFiles.forEach(({ file, count }) => console.log(`  ${file}: ${count} record(s)`));
  console.log(`\nTotal: ${totalUpdated} record(s) migrated.`);
}

main();
