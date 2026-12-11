/*
  Why can't someone see a tutorial? Read-only: it changes nothing.

  Looks up a study in the database the app uses (DATABASE_URL from
  .env.local / .env) and prints what /study/<id>/view will do with it: the
  flags the view page checks, the passage text it loads, and every study
  flagged as a tutorial. With --user it also works out what that signed-in
  user gets (the same checks as src/app/study/[id]/view/page.tsx).

  Usage:
    node scripts/check-tutorial-access.mts bx4mE7Nx8C5FMLF700yx
    node scripts/check-tutorial-access.mts bx4mE7Nx8C5FMLF700yx --user user_2abc...

  (The study id is the part of the URL after /study/; "rec_" is optional.
  A user id is on the user's page in the Clerk dashboard.)
*/

import { parseArgs } from "node:util";

import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ path: ".env", quiet: true });

const { values: args, positionals } = parseArgs({
  options: { user: { type: "string" } },
  allowPositionals: true,
});

const raw = positionals[0];
if (!raw) {
  console.error("Usage: node scripts/check-tutorial-access.mts <study id> [--user user_...]");
  process.exit(1);
}
const studyId = raw.startsWith("rec_") ? raw : `rec_${raw}`;
const link = (id: string) => `/study/${id.replace(/^rec_/, "")}/view`;

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (.env.local or .env).");
  process.exit(1);
}
// Which database, without the password.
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

  const cols = await client.query<{ column_name: string }>(
    `select column_name from information_schema.columns where table_name = 'study'`
  );
  const has = new Set(cols.rows.map((r) => r.column_name));
  if (!has.has("tutorial")) {
    console.log("✗ The study table has no `tutorial` column in this database.");
    console.log("  Run: node scripts/create-interface-tutorial.mts --owner-from-tutorial --apply\n");
  }

  const tutorialCol = has.has("tutorial") ? "tutorial" : "false as tutorial";
  const { rows } = await client.query(
    `select xata_id as id, name, owner, book, passage, public, model, scriptura, ${tutorialCol},
            "createdTime" as created
       from study where xata_id = $1`,
    [studyId]
  );
  const s = rows[0];

  if (!s) {
    console.log(`✗ No study ${studyId} in this database. The page 404s for everyone.`);
    console.log("  (Is this the same database the deployed site uses?)");
  } else {
    console.log(`Study ${studyId}  (${link(studyId)})`);
    console.log(`  name:      ${s.name}`);
    console.log(`  passage:   ${s.book} ${s.passage}`);
    console.log(`  owner:     ${s.owner}`);
    console.log(`  tutorial:  ${s.tutorial}`);
    console.log(`  public:    ${s.public}   model: ${s.model}   scriptura: ${s.scriptura}`);
    console.log(`  created:   ${s.created}`);

    const words = await client.query<{ n: string }>(
      `select count(*) as n from heb_bible where book = $1 and chapter = $2`,
      [s.book || "psalms", Number(s.passage)]
    );
    console.log(`  passage words in heb_bible: ${words.rows[0]?.n}`);

    const shared = !!(s.public || s.model || s.scriptura || s.tutorial);
    console.log("");
    if (!s.tutorial) {
      console.log("✗ tutorial is not true, so nobody gets the guided tour here.");
      console.log(shared ? "  Other users get the plain read-only view." : "  Other users get a 404 (not shared).");
    } else {
      console.log("✓ tutorial = true: every signed-in or signed-out visitor other than the");
      console.log("  owner should get practice mode with the guided tour (owner: add ?practice=1).");
    }

    if (args.user) {
      const u = args.user;
      console.log(`\nFor user ${u}:`);
      if (u === s.owner) {
        console.log(s.tutorial ? "  owner → redirected to /edit (use ?practice=1 for the tour)" : "  owner → redirected to /edit");
      } else if (s.tutorial) {
        console.log("  not the owner → practice mode with the guided tour");
      } else if (shared) {
        console.log("  not the owner → plain read-only view (no tour)");
      } else {
        console.log("  not the owner → 404, unless the study is shared to a classroom they are in");
      }
    }
  }

  const tutorials = has.has("tutorial")
    ? await client.query(
        `select xata_id as id, name, owner, book, passage from study where tutorial = true order by "createdTime"`
      )
    : { rows: [] };
  console.log(`\nStudies flagged tutorial in this database: ${tutorials.rows.length}`);
  for (const t of tutorials.rows) {
    console.log(`  ${t.id}  ${t.name}  (${t.book} ${t.passage}, owner ${t.owner})  ${link(t.id)}`);
  }
} finally {
  await client.end();
}
