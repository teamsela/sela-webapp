/*
  Give a study a new owner.

  Dry run by default: prints the study and what would change, writes nothing.
  Add --apply to make the change. Uses DATABASE_URL (from the environment,
  else .env.local / .env), so point it at the right database first.

  Usage:
    node scripts/set-study-owner.mts <study id> <new owner user id>
    node scripts/set-study-owner.mts <study id> <new owner user id> --apply

  (The study id is the part of the URL after /study/; "rec_" is optional.)
*/

import { parseArgs } from "node:util";

import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ path: ".env", quiet: true });

const { values: args, positionals } = parseArgs({
  options: { apply: { type: "boolean", default: false } },
  allowPositionals: true,
});

const [rawId, newOwner] = positionals;
if (!rawId || !newOwner) {
  console.error("Usage: node scripts/set-study-owner.mts <study id> <new owner user id> [--apply]");
  process.exit(1);
}
if (!/^user_[A-Za-z0-9]+$/.test(newOwner)) {
  console.error(`"${newOwner}" doesn't look like a Clerk user id (user_...).`);
  process.exit(1);
}
const studyId = rawId.startsWith("rec_") ? rawId : `rec_${rawId}`;

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const host = (() => {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.pathname}`;
  } catch {
    return "(unparseable DATABASE_URL)";
  }
})();

const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  console.log(`Database: ${host}\n`);
  const { rows } = await client.query(
    `select xata_id as id, name, owner, book, passage from study where xata_id = $1`,
    [studyId]
  );
  const s = rows[0];
  if (!s) {
    console.log(`✗ No study ${studyId} in this database. Nothing changed.`);
    process.exitCode = 1;
  } else {
    console.log(`Study ${studyId}: ${s.name} (${s.book} ${s.passage})`);
    console.log(`  owner now:  ${s.owner}`);
    console.log(`  new owner:  ${newOwner}`);

    if (s.owner === newOwner) {
      console.log("\nAlready owned by that user. Nothing to do.");
    } else if (!args.apply) {
      console.log("\nDry run: nothing written. Add --apply to change the owner.");
    } else {
      // Only if the owner is still what was just read.
      const res = await client.query(
        `update study set owner = $1 where xata_id = $2 and owner is not distinct from $3`,
        [newOwner, studyId, s.owner]
      );
      console.log(res.rowCount === 1 ? "\n✓ Owner changed." : "\n✗ Not changed: the study changed while this ran. Run it again.");
    }
  }
} finally {
  await client.end();
}
