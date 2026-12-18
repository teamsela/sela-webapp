# scripts

## create-interface-tutorial.mts

Sets up the Psalm 1 "Orientation" tutorial listed in the
dashboard sidebar's Tutorials folder (the app's one tutorial; every tutorial
study runs its guided tour, see `src/lib/tutorials/tours.ts`). Adds a
`tutorial` boolean column to `study` (default `false`) if it is missing, then
creates the study with `tutorial = true`, owned by the account that will
look after the tutorial. Uses `DATABASE_URL` from `.env.local` / `.env`. Dry
run unless `--apply` is given; re-running finds the existing tutorial instead
of creating a duplicate.

```bash
npm run tutorial:create -- --owner user_2abc...            # dry run
npm run tutorial:create -- --owner user_2abc... --apply
npm run tutorial:create -- --owner-from-tutorial --apply  # same owner as an existing tutorial
```

The Psalm 23 "Interface Tutorial" has been retired. To take it off the
Tutorials list (it becomes an ordinary study of its owner, who can delete it
from My Studies):

```bash
npm run tutorial:create -- --unlist-psalm-23            # dry run
npm run tutorial:create -- --unlist-psalm-23 --apply
```

Needs Node 22.18+ (runs TypeScript directly); on older Node use
`npx tsx scripts/create-interface-tutorial.mts ...`.

## loadtest-study.js

Load test for the "New Study" (`createStudy`) and "Copy to My Studies"
(`cloneStudy`) paths in `src/lib/actions.ts`.

Both actions do the same three things: a Clerk `currentUser()` call, one
`INSERT INTO study`, and then `redirect('/study/<id>/edit')`. The redirect is
part of the click — the user is not done until the edit page has rendered — so
the tool measures the whole chain, including the `fetchPassageData()` queries
the edit page runs.

```bash
# the full click, swept across concurrency levels
node scripts/loadtest-study.js --scenario clone-full --concurrency 2,4,6,8,12,16,24

# isolate one component
node scripts/loadtest-study.js --scenario insert  --concurrency 1,6,12   # the INSERT only
node scripts/loadtest-study.js --scenario passage --concurrency 1,6,12   # the edit-page read only
node scripts/loadtest-study.js --scenario clerk   --concurrency 1,6,12   # Clerk BAPI only

# simulate N Vercel instances, each with its own pool (staging only)
node scripts/loadtest-study.js --scenario connections --concurrency 2,4,6 --pool-max 5

node scripts/loadtest-study.js --cleanup-only
```

### Options

| flag | default | meaning |
| --- | --- | --- |
| `--scenario` | `clone-full` | `create`, `clone`, `insert`, `passage`, `clone-full`, `clerk`, `connections` |
| `--concurrency` | `1,2,4,6,8,12` | comma-separated virtual-user counts to sweep |
| `--runs` | `3` | requests per virtual user per level |
| `--pool-max` | `PG_POOL_MAX` or `3` | matches `src/db.ts` |
| `--connection-timeout` | `5000` | matches `src/db.ts` |
| `--max-connections` | `30` | hard cap for the `connections` scenario |
| `--commit` | off | persist inserted rows (then delete them) instead of rolling back |
| `--json` | off | dump raw results |

### Safety

Writes run inside a transaction that is **rolled back** by default, so the
`study` table is left untouched while the INSERT still really executes (WAL, row
locks, index maintenance, connection hold time). `--commit` persists rows; they
are tagged `owner = 'loadtest_<runId>'` and deleted when the run finishes.
`--cleanup-only` purges leftovers from an interrupted run.

The `connections` scenario deliberately consumes connections and can lock real
users out of a live database. Point it at a staging branch.

### Reading the output

- **req/s flattening while p50 keeps climbing** is the saturation knee: past that
  point extra users buy latency, not throughput.
- **poolWait** separates "the database is slow" from "we ran out of
  connections". `src/db.ts` sets no `connectionTimeoutMillis`, so in production
  an exhausted pool hangs rather than erroring.
- **pgActive / pgPar** are sampled from `pg_stat_activity`. `pgPar` counts
  parallel workers: a query that needs them consumes three backends, not one.

## add-performance-indexes.js

Creates the indexes the hot read path needs and runs `ANALYZE` on the reference
tables, which had never had statistics collected. All statements are
`CREATE INDEX CONCURRENTLY ... IF NOT EXISTS`, so it is safe against a live
database and safe to re-run.

```bash
node scripts/add-performance-indexes.js
node scripts/add-performance-indexes.js --drop   # reverse
```

## pausal/derive_word_choice.py

Generates `PAUSAL_WORD_CHOICE` in `src/lib/pausalForms.ts`: for each entry of
Revell's pausal-forms catalogue whose accent falls on more than one word of
the verse, it picks the word whose vowels deviate from the normal (contextual)
pointing of that form. "Normal" is measured over the whole Hebrew Bible
(OSHB: WLC with lemma + morphology) by comparing words that carry a
conjunctive accent with words that carry etnachta or silluq. It prints a
validation against Revell's own list, the evidence for every candidate, and
the table to paste. Downloads the 39 OSHB book files (about 28 MB) into
`.cache/oshb` on first run (or the directory given as the first argument).

```bash
python3 scripts/pausal/derive_word_choice.py
```

## semantic-domains/

Builds `data/semantic-domains/` (CSV tables of SDBH semantic domains, senses and
their Bible occurrences) from the UBS open-licence Hebrew dictionary. See
`scripts/semantic-domains/README.md`.
