#!/usr/bin/env node
/*
  Creates the table that holds which study is the sample study (see sampleStudy in
  src/schema.ts). IF NOT EXISTS, so it is safe to re-run. Until it has run, the
  sample stays on the default study and can't be changed.

  Usage:  node scripts/create-sample-study-table.js
*/

require('dotenv').config({ path: '.env.local', quiet: true });
require('dotenv').config({ path: '.env', quiet: true });

const { Client } = require('pg');

const STATEMENTS = [
  // The CHECK allows a single row, so there is only ever one sample study.
  `CREATE TABLE IF NOT EXISTS sample_study (
     id            text PRIMARY KEY CHECK (id = 'current'),
     "studyId"     text NOT NULL,
     "chosenBy"    text,
     "updatedTime" text
   )`,
];

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set');
    process.exit(1);
  }
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    for (const sql of STATEMENTS) {
      console.log(sql.split('\n')[0]);
      await client.query(sql);
    }
    console.log('done');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
