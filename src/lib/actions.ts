'use server';

import { redirect } from 'next/navigation';
import { unstable_cache } from 'next/cache';
import { currentUser, clerkClient } from '@clerk/nextjs/server';

import { db } from '../db';
import { classroomStudy, hebBible, lemmaLink, motifLink, stepbibleTbesh, study } from '../schema';
import { and, or, ilike, like, eq, asc, desc, count, gte, lte, gt, lt, SQL, sql } from 'drizzle-orm';

import { nanoid } from 'nanoid';

import { parsePassageInfo, PassageInfo } from './utils';
import { StudyData, PassageData, PassageStaticData, StudyMetadata, WordProps, FetchStudiesResult, DEMO_STUDY_ID, LayerData } from './data';
import { transliterateHebrew } from './transliterate';
import { sanitizeStudyNotes } from './richText';
import { readGuestPassage, type GuestWork } from './guestStudy';

const SORT_COLUMNS = {
  name: study.name,
  passage: study.passage,
  createdAt: study.createdAt,
  updatedAt: study.updatedAt,
  public: study.public
} as const;

const STEP_BIBLE_SELECT_COLUMNS = [
  "Hebrew",
  "Transliteration",
  "Gloss",
  "Meaning",
  "Morph",
  "eStrong",
  "dStrong",
  "uStrong",
] as const;

const PAGINATION_SIZE = 10;

const formatStrongNumberForDisplay = (value: string) => {
  const normalized = value.trim().toUpperCase();
  return normalized.replace(/([0-9])([A-Z]+)$/, '$1');
};


/*
  Server-side write guard. Server actions are directly invocable by any signed-in
  client, so gating the UI is not enough: every action that mutates an existing
  study must confirm the caller owns it. Returns true only when the current user
  is the study's owner. Queries just the owner column to keep the check cheap.
*/
async function isStudyOwner(studyId: string): Promise<boolean> {
  const user = await currentUser();
  if (!user) return false;

  const row = await db
    .select({ owner: study.owner })
    .from(study)
    .where(eq(study.id, studyId))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  return !!row && row.owner === user.id;
}

export async function fetchStudyById(studyId: string) {
  try {
    const row = await db
      .select()
      .from(study)
      .where(eq(study.id, studyId))
      .limit(1)
      .then((rows) => rows[0] ?? null);

    const result: StudyData = {
      id: studyId,
      name: row?.name || "",
      owner: row?.owner || "",
      book: row?.book || "",
      passage: row?.passage || "",
      public: row?.public || false,
      model: row?.model || false,
      scriptura: row?.scriptura || false,
      tutorial: row?.tutorial || false,
      metadata: (row?.metadata as StudyMetadata) || { words: {} },
      //layers: (row?.layers as LayerData[]) || { },
      notes: row?.notes || "",
    };

    return result;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch study record.');
  }
}

export async function updateStudyName(id: string, studyName: string) {
  if (id === DEMO_STUDY_ID && !(await isStudyOwner(id))) return;
  if (!(await isStudyOwner(id))) {
    return { message: 'Unauthorized: You do not have permission to modify this study.' };
  }
  try {
    const result = await db
      .update(study)
      .set({ name: studyName })
      .where(eq(study.id, id))
      .returning({ id: study.id });

    if (result.length === 0) {
      return { message: 'Database Error: Study not found.' };
    }
  } catch (error) {
    return { message: 'Database Error: Failed to update study name.' };
  }
}

export async function updateStudyNotes(id: string, content: string) {
  if (id === DEMO_STUDY_ID && !(await isStudyOwner(id))) return;
  if (!(await isStudyOwner(id))) {
    return { message: 'Unauthorized: You do not have permission to modify this study.' };
  }
  try {
    await db
      .update(study)
      .set({ notes: content, updatedAt: new Date().toISOString() })
      .where(eq(study.id, id));
  } catch (error) {
    return { message: 'Database Error: Failed to update study notes.' };
  }
}

export async function updatePublic(studyId: string, publicAccess: boolean) {
  if (!(await isStudyOwner(studyId))) {
    return { message: 'Unauthorized: You do not have permission to modify this study.' };
  }
  try {
    await db
      .update(study)
      .set({ public: publicAccess })
      .where(eq(study.id, studyId));
  } catch (error) {
    return { message: 'Database Error: Failed to update study public access.' };
  }
}

export async function updateStar(studyId: string, isStarred: boolean) {
  if (!(await isStudyOwner(studyId))) {
    return { message: 'Unauthorized: You do not have permission to modify this study.' };
  }
  try {
    await db
      .update(study)
      .set({ starred: isStarred })
      .where(eq(study.id, studyId));
  } catch (error) {
    return { message: 'Database Error: Failed to update study starred status.' };
  }
}

export async function updateMetadataInDb(studyId: string, studyMetadata: StudyMetadata) {
  "use server";

  if (studyId === DEMO_STUDY_ID && !(await isStudyOwner(studyId))) return;
  if (!(await isStudyOwner(studyId))) {
    return { message: 'Unauthorized: You do not have permission to modify this study.' };
  }

  try {
    const metadataJson = JSON.stringify(studyMetadata);
    if (metadataJson)
    {
      await db
        .update(study)
        .set({ metadata: studyMetadata, updatedAt: new Date().toISOString() })
        .where(eq(study.id, studyId));
    }
  } catch (error) {
    return { message: 'Database Error: Failed to update study metadata.' };
  }
}

export async function deleteStudy(studyId: string) {
  if (!(await isStudyOwner(studyId))) {
    return { message: 'Unauthorized: You do not have permission to delete this study.' };
  }
  try {
    const result = await db
      .delete(study)
      .where(eq(study.id, studyId))
      .returning({ id: study.id });

    if (result.length === 0) {
      return { message: 'Database Error: Study not found.' };
    }
  } catch (error) {
    return { message: 'Database Error: Failed to delete study.' };
  }
  try {
    await db.delete(classroomStudy).where(eq(classroomStudy.studyId, studyId));
  } catch (error) {
    console.error('Failed to remove classroom links for deleted study:', (error as Error).message);
  }
}

export async function createStudy(passage: string, book: string) {
  const user = await currentUser();

  let newId: string | null = null;

  if (user) {
    try {
      const [record] = await db
        .insert(study)
        .values({
          id: "rec_" + nanoid(20),
          name: "Untitled Study",
          passage: passage,
          book: book,
          owner: user.id,
          metadata: { words: {} },
          public: false,
          model: false,
          starred: false,
          scriptura: false,
          tutorial: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        })
        .returning({ id: study.id });

        newId = record?.id ?? null;
    } catch (error) {
      return { message: 'Database Error: Failed to Create Study.' };
    }

    if (newId)
      redirect('/study/' + newId.replace(/^rec_/, '') + '/edit');
  }
}

/*
  Copy a study into the signed-in user's studies.

  Only the study's id is trusted from the client for what is copied from: the
  book, passage and name limits come from the stored study, and the visitor
  must be allowed to read it (their own, or a shared one). In practice mode the
  visitor copies their own work on a tutorial, so the client's metadata and
  notes are taken, but the notes are sanitized exactly like /api/noteSync does
  and both are size-capped. Returns an error message, or redirects on success.
*/
const MAX_CLONE_JSON_BYTES = 2_000_000;

export async function cloneStudy(originalStudy: StudyData, newName: string) {
  const user = await currentUser();
  if (!user) return { message: 'Sign in to copy this study.' };

  if (typeof originalStudy?.id !== 'string') return { message: 'This study could not be copied.' };
  let source: StudyData;
  try {
    source = await fetchStudyById(originalStudy.id);
  } catch {
    return { message: 'Database Error: Failed to Clone Study.' };
  }
  if (!source.owner) return { message: 'This study no longer exists.' };
  const readable =
    source.owner === user.id || source.id === DEMO_STUDY_ID ||
    source.public || source.model || source.scriptura || source.tutorial;
  if (!readable) return { message: 'Unauthorized: You cannot copy this study.' };

  // Practice work on a tutorial travels with the copy; anything else is copied as stored.
  const useClientWork = source.tutorial;
  let metadata = source.metadata;
  let notes = source.notes;
  if (useClientWork) {
    try {
      const metadataJson = JSON.stringify(originalStudy.metadata ?? {});
      if (metadataJson.length > MAX_CLONE_JSON_BYTES) return { message: 'This study is too large to copy.' };
      metadata = JSON.parse(metadataJson);
      notes = originalStudy.notes ? sanitizeStudyNotes(originalStudy.notes) : '';
      if (notes.length > MAX_CLONE_JSON_BYTES) return { message: 'This study is too large to copy.' };
    } catch {
      return { message: 'This study could not be copied.' };
    }
  }

  const name = (typeof newName === 'string' ? newName.trim() : '').slice(0, 200) || `Copy of ${source.name}`;
  let newId: string | null = null;

  try {
    const [record] = await db
      .insert(study)
      .values({
        id: "rec_" + nanoid(20),
        name,
        book: source.book,
        passage: source.passage,
        owner: user.id,
        metadata,
        notes,
        public: false,
        model: false,
        starred: false,
        scriptura: false,
        tutorial: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
      .returning({ id: study.id });

    newId = record?.id ?? null;
  } catch (error) {
    return { message: 'Database Error: Failed to Clone Study.' };
  }

  if (!newId) return { message: 'Database Error: Failed to Clone Study.' };
  redirect('/study/' + newId.replace(/^rec_/, '') + '/edit');
}

/*
  Store a guest's work as a new study of the user who has just signed in.
  Everything comes from the client, so it is checked like cloneStudy's.
  Returns the new study's id for its address (without "rec_"), or an error.
*/
export async function saveGuestStudy(work: GuestWork): Promise<{ id: string } | { message: string }> {
  const user = await currentUser();
  if (!user) return { message: 'Sign in to save this study.' };

  const guestPassage = readGuestPassage(work ?? {});
  if (!guestPassage) return { message: 'This study could not be saved.' };

  let metadata: StudyMetadata;
  let notes: string;
  try {
    const metadataJson = JSON.stringify(work.metadata);
    notes = work.notes ? sanitizeStudyNotes(work.notes) : '';
    if (metadataJson.length > MAX_CLONE_JSON_BYTES || notes.length > MAX_CLONE_JSON_BYTES) {
      return { message: 'This study is too large to save.' };
    }
    metadata = JSON.parse(metadataJson);
    if (!metadata.words || typeof metadata.words !== 'object') return { message: 'This study could not be saved.' };
  } catch {
    return { message: 'This study could not be saved.' };
  }

  const id = nanoid(20);
  const now = new Date().toISOString();
  try {
    await db.insert(study).values({
      id: "rec_" + id,
      name: "Untitled Study",
      ...guestPassage,
      owner: user.id,
      metadata,
      notes,
      public: false,
      model: false,
      starred: false,
      scriptura: false,
      tutorial: false,
      createdAt: now,
      updatedAt: now
    });
  } catch (error) {
    console.error('Database Error:', error);
    return { message: 'Database Error: Failed to save your study.' };
  }
  return { id };
}

export async function fetchPublicStudies(query: string, currentPage: number, sortKey: any, sortAsc: boolean) {
  const searchResult: FetchStudiesResult = { records: [], totalPages: 1 };

  const user = await currentUser();

  const filter = and(
    eq(study.model, false),
    eq(study.public, true),
    or(
      ilike(study.name, `%${query}%`),
      ilike(study.book, `%${query}%`),
      like(study.passage, `%${query}%`),
    )
  );

  const sortColumn = SORT_COLUMNS[sortKey as keyof typeof SORT_COLUMNS] ?? study.createdAt;
  const sortOrder = sortAsc ? asc(sortColumn) : desc(sortColumn);

  const [rows, totalCount] = await Promise.all([
    db
      .select()
      .from(study)
      .where(filter)
      .orderBy(sortOrder)
      .limit(PAGINATION_SIZE)
      .offset((currentPage - 1) * PAGINATION_SIZE),

    db
      .select({ count: count() })
      .from(study)
      .where(filter)
      .then((res) => res[0].count),
  ]);

  // collect unique owner ids
  const uniqueIds = new Set<string>();
  rows.forEach((row) => {
    if (row.owner) uniqueIds.add(row.owner);
  });

  // fetch owner info from Clerk
  const ownerIds = Array.from(uniqueIds);
  const users = ownerIds.length > 0
    ? (await (await clerkClient()).users.getUserList({ userId: ownerIds })).data
    : [];

  const userMap = new Map(users.map((u) => [u.id, u]));

  rows.map((row) => {
    searchResult.records.push({
      id: row.id,
      name: row.name ?? "",
      owner: user?.id,
      ownerDisplayName: user?.id === row.owner
        ? "me"
        : `${userMap.get(row.owner ?? "")?.firstName} ${userMap.get(row.owner ?? "")?.lastName}`,
      ownerAvatarUrl: userMap.get(row.owner ?? "")?.imageUrl,
      book: row.book ?? "",
      passage: row.passage ?? "",
      public: row.public ?? false,
      starred: row.starred ?? false,
      lastUpdated: row.updatedAt ? new Date(row.updatedAt) : undefined,
      createdAt: row.createdAt ? new Date(row.createdAt) : undefined,
      metadata: row.metadata as StudyMetadata,
      //layers: row.layers as LayerData[],
      notes: row.notes ?? "",
    });
  });

  searchResult.totalPages = Math.ceil(totalCount / PAGINATION_SIZE);

  return searchResult;
}

export async function fetchRecentStudies(
  query: string,
  currentPage: number,
  sortKey: keyof typeof study,
  sortAsc: boolean
) {
  let searchResult: FetchStudiesResult = { records: [], totalPages: 1 };

  const user = await currentUser();

  const filter = and(
    eq(study.owner, user?.id ?? ''),
    or(
      ilike(study.name, `%${query}%`),
      ilike(study.book, `%${query}%`),
      like(study.passage, `%${query}%`),  // passage uses $contains (case-sensitive) in original
    )
  );

  const sortColumn = SORT_COLUMNS[sortKey as keyof typeof SORT_COLUMNS] ?? study.createdAt;
  const sortOrder = sortAsc ? asc(sortColumn) : desc(sortColumn);

  const [rows, totalCount] = await Promise.all([
    db
      .select()
      .from(study)
      .where(filter)
      .orderBy(sortOrder)
      .limit(PAGINATION_SIZE)
      .offset((currentPage - 1) * PAGINATION_SIZE),

    db
      .select({ count: count() })
      .from(study)
      .where(filter)
      .then((res) => res[0].count),
  ]);

  rows.map((row) => {
    searchResult.records.push({
      id: row.id,
      name: row.name ?? "",
      owner: user?.id,
      book: row.book ?? "",
      passage: row.passage ?? "",
      public: row.public ?? false,
      starred: row.starred ?? false,
      scriptura: row.scriptura ?? false,
      tutorial: row.tutorial ?? false,
      lastUpdated: row.updatedAt ? new Date(row.updatedAt) : undefined,
      createdAt: row.createdAt ? new Date(row.createdAt) : undefined,
      metadata: row.metadata as StudyMetadata,
      //layers: row.layers as LayerData[],
      notes: row.notes ?? "",
    });
  });

  searchResult.totalPages = Math.ceil(totalCount / PAGINATION_SIZE);

  return searchResult;
}

export async function fetchModelStudies(query: string, currentPage: number, sortKey: any, sortAsc: boolean) {
  const PAGINATION_SIZE = 10;

  const searchResult: FetchStudiesResult = { records: [], totalPages: 1 };

  const user = await currentUser();

  const filter = and(
    eq(study.model, true),
    or(
      ilike(study.name, `%${query}%`),
      ilike(study.book, `%${query}%`),
      like(study.passage, `%${query}%`),
    )
  );

  const sortColumn = SORT_COLUMNS[sortKey as keyof typeof SORT_COLUMNS] ?? study.createdAt;
  const sortOrder = sortAsc ? asc(sortColumn) : desc(sortColumn);

  const [rows, totalCount] = await Promise.all([
    db
      .select()
      .from(study)
      .where(filter)
      .orderBy(sortOrder)
      .limit(PAGINATION_SIZE)
      .offset((currentPage - 1) * PAGINATION_SIZE),

    db
      .select({ count: count() })
      .from(study)
      .where(filter)
      .then((res) => res[0].count),
  ]);

  rows.map((row) => {
    searchResult.records.push({
      id: row.id,
      name: row.name ?? "",
      owner: user?.id,
      book: row.book ?? "",
      passage: row.passage ?? "",
      public: row.public ?? false,
      starred: row.starred ?? false,
      lastUpdated: row.updatedAt ? new Date(row.updatedAt) : undefined,
      createdAt: row.createdAt ? new Date(row.createdAt) : undefined,
      metadata: row.metadata as StudyMetadata,
      //layers: row.layers as LayerData[],
      notes: row.notes ?? "",
    });
  });

  searchResult.totalPages = Math.ceil(totalCount / PAGINATION_SIZE);

  return searchResult;
}

export type TutorialStudySummary = {
  id: string;
  name: string;
  book: string;
  passage: string;
};

/*
  Studies flagged tutorial = true, for the dashboard sidebar's Tutorials
  folder. Tutorials are a short, curated list, so there is no paging or search.
  Tutorial pages are public, signed in or not (see middleware and the view
  page's access check), so this list is not secret either.
*/
export async function fetchTutorialStudies(): Promise<TutorialStudySummary[]> {
  try {
    const rows = await db
      .select({ id: study.id, name: study.name, book: study.book, passage: study.passage })
      .from(study)
      .where(eq(study.tutorial, true))
      .orderBy(asc(study.createdAt));

    return rows.map((row) => ({
      id: row.id,
      name: row.name ?? "Tutorial",
      book: row.book ?? "",
      passage: row.passage ?? "",
    }));
  } catch (error) {
    console.error('Database Error:', error);
    return [];
  }
}

export async function fetchScripturaStudies(query: string, currentPage: number, sortKey: any, sortAsc: boolean) {
  const PAGINATION_SIZE = 10;

  const searchResult: FetchStudiesResult = { records: [], totalPages: 1 };

  const user = await currentUser();

  const filter = and(
    eq(study.scriptura, true),
    or(
      ilike(study.name, `%${query}%`),
      ilike(study.book, `%${query}%`),
      like(study.passage, `%${query}%`),
    )
  );

  const sortColumn = SORT_COLUMNS[sortKey as keyof typeof SORT_COLUMNS] ?? study.createdAt;
  const sortOrder = sortAsc ? asc(sortColumn) : desc(sortColumn);

  const [rows, totalCount] = await Promise.all([
    db
      .select()
      .from(study)
      .where(filter)
      .orderBy(sortOrder)
      .limit(PAGINATION_SIZE)
      .offset((currentPage - 1) * PAGINATION_SIZE),

    db
      .select({ count: count() })
      .from(study)
      .where(filter)
      .then((res) => res[0].count),
  ]);

  rows.map((row) => {
    searchResult.records.push({
      id: row.id,
      name: row.name ?? "",
      owner: user?.id,
      book: row.book ?? "",
      passage: row.passage ?? "",
      public: row.public ?? false,
      starred: row.starred ?? false,
      lastUpdated: row.updatedAt ? new Date(row.updatedAt) : undefined,
      createdAt: row.createdAt ? new Date(row.createdAt) : undefined,
      metadata: row.metadata as StudyMetadata,
      //layers: row.layers as LayerData[],
      notes: row.notes ?? "",
    });
  });

  searchResult.totalPages = Math.ceil(totalCount / PAGINATION_SIZE);

  return searchResult;
}
const createPassageRangeCondition = (passageInfo: PassageInfo): SQL => {
  const bookValue = passageInfo.book ?? "psalms";

  if (passageInfo.startChapter === passageInfo.endChapter) {
    return and(
      eq(hebBible.book, bookValue),
      eq(hebBible.chapter, passageInfo.startChapter),
      gte(hebBible.verse, passageInfo.startVerse),
      lte(hebBible.verse, passageInfo.endVerse)
    ) as SQL;
  }

  const chapterConditions: SQL[] = [
    and(
      eq(hebBible.chapter, passageInfo.startChapter),
      gte(hebBible.verse, passageInfo.startVerse)
    ) as SQL,
    and(
      eq(hebBible.chapter, passageInfo.endChapter),
      lte(hebBible.verse, passageInfo.endVerse)
    ) as SQL,
  ];

  if (passageInfo.endChapter - passageInfo.startChapter > 1) {
    chapterConditions.push(
      and(
        gt(hebBible.chapter, passageInfo.startChapter),
        lt(hebBible.chapter, passageInfo.endChapter)
      ) as SQL
    );
  }

  return and(eq(hebBible.book, bookValue), or(...chapterConditions)) as SQL;
};

/*
  The reference-data half of a study page: the Hebrew text for a passage plus
  its motif links and StepBible lexicon entries.

  Split out of fetchPassageData so it can be cached. It is a pure function of
  (book, passage) - nothing in here reads the study row - and heb_bible,
  motif, lexicon and stepbible_tbesh are immutable reference data, so
  the same passage produces the same result for every user, forever.
*/
async function loadBibleData(book: string, passage: string): Promise<WordProps[]> {
  const bibleData: WordProps[] = [];
  const passageInfo = parsePassageInfo(passage, book);

  if (passageInfo instanceof Error) {
    return bibleData;
  }
  // root data (~0.5 MB) is loaded only when a passage is, not with every server action in this module
  const { isCompoundWord, lookupRoot } = await import('./roots');

  const passageCondition = createPassageRangeCondition(passageInfo);

  // Build a query with the OHB hebUnicode column if it exists, else fall back without it.
  const buildPassageQuery = (includeHebUnicode: boolean) =>
    db
      .select({
        hebId: hebBible.hebId,
        chapter: hebBible.chapter,
        verse: hebBible.verse,
        strongNumber: hebBible.strongNumber,
        wlcWord: hebBible.wlcWord,
        ...(includeHebUnicode ? { hebUnicode: hebBible.hebUnicode } : {}),
        gloss: hebBible.gloss,
        ETCBCgloss: hebBible.ETCBCgloss,
        morphology: hebBible.morphology,
        BSBnewLine: hebBible.BSBnewLine,
        BSBstanzaBreak: hebBible.BSBstanzaBreak,
        motifCategories: motifLink.categories,
        motifLemma: lemmaLink.lemma,
      })
      .from(hebBible)
      .leftJoin(motifLink, eq(hebBible.motifLinkId, motifLink.id))
      .leftJoin(lemmaLink, eq(motifLink.lemmaLinkId, lemmaLink.id))
      .where(passageCondition)
      .orderBy(asc(hebBible.hebId));

  let passageContent: Awaited<ReturnType<typeof buildPassageQuery>>;
  try {
    passageContent = await buildPassageQuery(true);
  } catch (queryErr: unknown) {
    const msg = queryErr instanceof Error ? queryErr.message : String(queryErr);
    if (msg.includes("hebUnicode") || msg.includes("column")) {
      // hebUnicode column doesn't exist yet — fall back without it
      passageContent = await buildPassageQuery(false) as typeof passageContent;
    } else {
      throw queryErr;
    }
  }

  const uniqueStrongNumbers = new Set<number>();
  passageContent.forEach((word) => {
    if (word.strongNumber) {
      uniqueStrongNumbers.add(word.strongNumber);
    }
  });

  type StepBibleWordInfo = Pick<typeof stepbibleTbesh.$inferSelect, (typeof STEP_BIBLE_SELECT_COLUMNS)[number]> & {
    preferredStrong?: string;
  };

  const stepBibleMap = new Map<number, StepBibleWordInfo>();

  const getStrongSuffix = (strongNumber: number) => {
    const [, fractional] = strongNumber.toString().split(".");
    let alphabetIndex = -1;

    if (fractional) {
      const cleanedFraction = fractional.replace(/0+$/, "");
      const numericValue = parseInt(cleanedFraction, 10);

      if (Number.isFinite(numericValue) && numericValue > 0) {
        alphabetIndex = numericValue - 1;
      }
    }

    if (alphabetIndex < 0 || alphabetIndex >= 26) {
      const fractionalPortion = Math.abs(strongNumber - Math.trunc(strongNumber));
      const approximatedIndex = Math.round(fractionalPortion * 10) - 1;

      if (approximatedIndex >= 0 && approximatedIndex < 26) {
        alphabetIndex = approximatedIndex;
      }
    }

    if (alphabetIndex < 0 || alphabetIndex >= 26) {
      return "";
    }

    return String.fromCharCode("a".charCodeAt(0) + alphabetIndex);
  };

  const formatStrongCode = (strongNumber: number) => {
    const base = Math.trunc(strongNumber).toString().padStart(4, "0");
    const suffix = getStrongSuffix(strongNumber);
    return `H${base}${suffix}`;
  };

  const getStrongCodeVariants = (strongNumber: number) => {
    const truncated = Math.trunc(strongNumber);
    const numeric = truncated.toString();
    const suffix = getStrongSuffix(strongNumber);

    const baseCodes = [`H${numeric}`, `H${numeric.padStart(4, "0")}`, `H${numeric.padStart(5, "0")}`];

    const suffixedCodes = suffix
      ? baseCodes.map((code) => `${code}${suffix}`)
      : [];

    return Array.from(new Set([...suffixedCodes, ...baseCodes]));
  };

  const normalizeStrongCode = (code: string) => code.trim().toUpperCase();

  const getStrongNumericValue = (code?: string) => {
    if (!code) {
      return undefined;
    }

    const numericMatch = code.toUpperCase().match(/H?0*(\d{1,5})/);

    if (!numericMatch) {
      return undefined;
    }

    return parseInt(numericMatch[1], 10);
  };

  const selectPreferredStrong = (
    codes: Array<string | undefined>,
    baseStrong?: number,
    fallback?: string
  ) => {
    const trimmedCodes = codes
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value && value.length > 0));

    if (trimmedCodes.length === 0) {
      return fallback;
    }

    if (baseStrong === undefined) {
      return trimmedCodes[0];
    }

    const matchingCodes = trimmedCodes.filter(
      (value) => getStrongNumericValue(value) === baseStrong
    );

    if (matchingCodes.length === 0) {
      return trimmedCodes[0];
    }

    return matchingCodes.sort((a, b) => b.length - a.length)[0];
  };

  const createStepBibleWordInfo = (
    record: Pick<typeof stepbibleTbesh.$inferSelect, (typeof STEP_BIBLE_SELECT_COLUMNS)[number]>,
    normalizedCode: string,
    baseStrong?: number
  ): StepBibleWordInfo => {
    const { Hebrew, Transliteration, Gloss, Meaning, Morph, eStrong, dStrong, uStrong } = record;

    const strongCodes: Array<string | undefined> = [
      eStrong ?? undefined,
      dStrong ?? undefined,
      uStrong ?? undefined,
    ];

    const preferredStrong =
      selectPreferredStrong(strongCodes, baseStrong, normalizedCode) ?? normalizedCode;

    return {
      Hebrew,
      Transliteration,
      Gloss,
      Meaning,
      Morph,
      eStrong,
      dStrong,
      uStrong,
      preferredStrong,
    };
  };

  type StepBibleColumn = "eStrong" | "dStrong" | "uStrong";
  type StepBibleMatchType = "equals" | "startsWith";
  type StepBibleRecord = Pick<typeof stepbibleTbesh.$inferSelect, (typeof STEP_BIBLE_SELECT_COLUMNS)[number]>;

  const STEP_BIBLE_CODE_BATCH_SIZE = 500;
  const STEP_BIBLE_COLUMN_ORDER: StepBibleColumn[] = ["eStrong", "dStrong", "uStrong"];

  const stepBibleSelect = {
    Hebrew: stepbibleTbesh.Hebrew,
    Transliteration: stepbibleTbesh.Transliteration,
    Gloss: stepbibleTbesh.Gloss,
    Meaning: stepbibleTbesh.Meaning,
    Morph: stepbibleTbesh.Morph,
    eStrong: stepbibleTbesh.eStrong,
    dStrong: stepbibleTbesh.dStrong,
    uStrong: stepbibleTbesh.uStrong,
  };

  const chunkValues = <T,>(values: T[], size: number) => {
    const chunks: T[][] = [];

    for (let i = 0; i < values.length; i += size) {
      chunks.push(values.slice(i, i + size));
    }

    return chunks;
  };

  const fetchStepBibleCandidates = async (
    codes: string[],
    matchType: StepBibleMatchType
  ): Promise<StepBibleRecord[]> => {
    const normalizedCodes = Array.from(
      new Set(
        codes
          .map(normalizeStrongCode)
          .filter((code) => code.length > 0)
      )
    );

    if (normalizedCodes.length === 0) {
      return [];
    }

    const records: StepBibleRecord[] = [];

    for (const codeBatch of chunkValues(normalizedCodes, STEP_BIBLE_CODE_BATCH_SIZE)) {
      const patterns = codeBatch.map((code) => `${code}%`);
      const codeArray = sql`ARRAY[${sql.join(codeBatch.map((code) => sql`${code}`), sql`, `)}]::text[]`;
      const patternArray = sql`ARRAY[${sql.join(patterns.map((pattern) => sql`${pattern}`), sql`, `)}]::text[]`;
      const whereClause = matchType === "equals"
        ? sql`(
            ${stepbibleTbesh.eStrong} = ANY(${codeArray})
            OR ${stepbibleTbesh.dStrong} = ANY(${codeArray})
            OR ${stepbibleTbesh.uStrong} = ANY(${codeArray})
          )`
        : sql`(
            ${stepbibleTbesh.eStrong} LIKE ANY(${patternArray})
            OR ${stepbibleTbesh.dStrong} LIKE ANY(${patternArray})
            OR ${stepbibleTbesh.uStrong} LIKE ANY(${patternArray})
          )`;

      const batchRecords = await db
        .select(stepBibleSelect)
        .from(stepbibleTbesh)
        .where(whereClause);

      records.push(...batchRecords);
    }

    return records;
  };

  const findStepBibleRecord = (
    candidates: StepBibleRecord[],
    column: StepBibleColumn,
    code: string,
    matchType: StepBibleMatchType,
    baseStrong: number
  ) => {
    const normalizedCode = normalizeStrongCode(code);

    if (!normalizedCode) {
      return undefined;
    }

    return candidates.find((record) => {
      const columnValue = record[column]?.trim();

      if (getStrongNumericValue(columnValue) !== baseStrong) {
        return false;
      }

      const normalizedColumnValue = normalizeStrongCode(columnValue ?? "");

      return matchType === "equals"
        ? normalizedColumnValue === normalizedCode
        : normalizedColumnValue.startsWith(normalizedCode);
    });
  };

  const selectStepBibleRecord = (
    candidates: StepBibleRecord[],
    strongNumber: number,
    matchType: StepBibleMatchType
  ) => {
    const strongCodes = getStrongCodeVariants(strongNumber);
    const baseStrong = Math.trunc(strongNumber);

    for (const code of strongCodes) {
      for (const column of STEP_BIBLE_COLUMN_ORDER) {
        const record = findStepBibleRecord(candidates, column, code, matchType, baseStrong);

        if (record) {
          return createStepBibleWordInfo(record, normalizeStrongCode(code), baseStrong);
        }
      }
    }

    return undefined;
  };

  const uniqueStrongNumberList = Array.from(uniqueStrongNumbers);
  const strongCodesForNumbers = (strongNumbers: number[]) =>
    Array.from(new Set(strongNumbers.flatMap(getStrongCodeVariants)));

  const exactCandidates = await fetchStepBibleCandidates(
    strongCodesForNumbers(uniqueStrongNumberList),
    "equals"
  );
  const unresolvedStrongNumbers: number[] = [];

  uniqueStrongNumberList.forEach((strongNumber) => {
    const preferredRecord = selectStepBibleRecord(exactCandidates, strongNumber, "equals");

    if (!preferredRecord) {
      unresolvedStrongNumbers.push(strongNumber);
      return;
    }

    stepBibleMap.set(strongNumber, preferredRecord);
  });

  if (unresolvedStrongNumbers.length > 0) {
    const prefixCandidates = await fetchStepBibleCandidates(
      strongCodesForNumbers(unresolvedStrongNumbers),
      "startsWith"
    );

    unresolvedStrongNumbers.forEach((strongNumber) => {
      const preferredRecord = selectStepBibleRecord(prefixCandidates, strongNumber, "startsWith");

      if (preferredRecord) {
        stepBibleMap.set(strongNumber, preferredRecord);
      }
    });
  }

  // The wlcWord column may store Hebrew text as HTML numeric entities
  // (e.g. "&#1497;&#1463;" instead of "יַ") depending on the database branch.
  // Decode them to actual Unicode so React renders Hebrew glyphs, not entity strings.
  const decodeHtmlEntities = (str: string | null | undefined): string => {
    if (!str) return "";
    return str.replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(parseInt(code, 10))
    );
  };

  // nth occurrence of each Strong's number within its verse, used to resolve homonym roots
  const verseStrongCounts = new Map<string, number>();
  let previousWord: WordProps | undefined;
  passageContent.forEach(word => {
    let hebWord = {} as WordProps;
    hebWord.wordId = word.hebId || 0;
    hebWord.chapter = word.chapter || 0;
    hebWord.verse = word.verse || 0;
    hebWord.strongNumber = word.strongNumber || 0;
    hebWord.wlcWord = decodeHtmlEntities(word.wlcWord);
    hebWord.gloss = word.gloss?.trim() || "";
    hebWord.ETCBCgloss = word.ETCBCgloss || "";
    hebWord.morphology = word.morphology?.trim() || "";
    hebWord.showVerseNum = false;
    hebWord.newLine = (word.BSBnewLine) || false;
    hebWord.BSBnewLine = (word.BSBnewLine) || false;
    hebWord.newVerse = false;
    hebWord.BSBstanzaBreak = (word.BSBstanzaBreak) || false;

    const verseStrongKey = `${hebWord.chapter}|${hebWord.verse}|${hebWord.strongNumber}`;
    const nthInVerse = verseStrongCounts.get(verseStrongKey) ?? 0;
    verseStrongCounts.set(verseStrongKey, nthInVerse + 1);
    const rootInfo = lookupRoot(passageInfo.book ?? book, hebWord.chapter, hebWord.verse, hebWord.strongNumber, nthInVerse);

    // a dictionary word written as several words (אַל־תַּשְׁחֵת) has one row per part: the later parts
    // continue the same occurrence rather than repeat it
    // a name written as several words (בֵּית לֶחֶם) likewise, judged on the name's own dictionary form
    const isCompound =
      isCompoundWord(hebWord.strongNumber) || (Boolean(rootInfo.isName) && /[\s־]/.test(rootInfo.lemma?.trim() ?? ""));
    const continuesCompound = Boolean(
      previousWord &&
        isCompound &&
        (!rootInfo.isName || previousWord.motifData?.isName) &&
        previousWord.strongNumber === hebWord.strongNumber &&
        previousWord.chapter === hebWord.chapter &&
        previousWord.verse === hebWord.verse
    );

    hebWord.motifData = {
      // BDB dictionary form when available (the legacy lexicon lemma is misaligned for some entries)
      lemma: rootInfo.lemma || word.motifLemma || "",
      lemmaGloss: rootInfo.lemmaGloss,
      lemmaQualifier: rootInfo.lemmaQualifier,
      categories: word.motifCategories || [],
      root: rootInfo.root,
      isName: rootInfo.isName,
      nameGroup: rootInfo.nameGroup,
      member: rootInfo.member,
      compoundPart: continuesCompound || undefined,
    };
    previousWord = hebWord;

    const wordInfo = word.strongNumber ? stepBibleMap.get(word.strongNumber) : undefined;
    const defaultStrong = word.strongNumber ? formatStrongCode(word.strongNumber) : "";

    const extractStrongCode = (value: string | null | undefined) => {
      if (!value) {
        return "";
      }

      const trimmed = value.trim();
      const match = trimmed.match(/H\d{3,5}[A-Za-z]?/i);

      if (!match) {
        return trimmed.toUpperCase();
      }

      const matched = match[0];
      const head = matched.slice(0, 1).toUpperCase();
      const rest = matched.slice(1);
      return `${head}${rest}`;
    };

    const cleanGlossValue = (value: string | null | undefined) => {
      if (!value) {
        return "";
      }

      const trimmed = value.trim();
      if (!trimmed) {
        return "";
      }

      const colonIndex = trimmed.indexOf(":");
      if (colonIndex === -1) {
        return trimmed;
      }

      return trimmed.slice(0, colonIndex).trim();
    };

    const cleanMeaningValue = (value: string | null | undefined) => {
      if (!value) {
        return "";
      }

      const trimmed = value.trim();
      if (!trimmed) {
        return "";
      }

      const lower = trimmed.toLowerCase();
      const colonIndex = trimmed.indexOf(":");
      const brIndex = lower.indexOf("<br");

      if (colonIndex !== -1 && brIndex !== -1 && colonIndex < brIndex) {
        const afterBreak = trimmed.slice(brIndex);
        const withoutFirstBreak = afterBreak.replace(/^<br\s*\/?>(\s*)?/i, "");
        return withoutFirstBreak.trim();
      }

      return trimmed;
    };

    const preferredMorphology = (() => {
      const hebMorph = word.morphology?.trim();
      if (hebMorph && hebMorph.length > 0) {
        return hebMorph;
      }
      const stepMorph = wordInfo?.Morph?.trim();
      return stepMorph && stepMorph.length > 0 ? stepMorph : "";
    })();

    const hebrewWord = (() => {
      // Use StepBible Hebrew as primary source — it is the lexical/dictionary citation form
      // (without context-specific prefixes/suffixes), appropriate for word information display.
      const stepBibleHebrew = wordInfo?.Hebrew?.trim();
      if (stepBibleHebrew && stepBibleHebrew.length > 0) {
        return stepBibleHebrew;
      }
      // Fall back to WLC passage text if no lexical form is available.
      const wlcHebrew = hebWord.wlcWord?.trim();
      return wlcHebrew && wlcHebrew.length > 0 ? wlcHebrew : "";
    })();

    const gloss = (() => {
      const stepBibleGloss = wordInfo?.Gloss?.trim();
      if (stepBibleGloss && stepBibleGloss.length > 0) {
        return stepBibleGloss;
      }
      const passageGloss = hebWord.gloss?.trim();
      return passageGloss && passageGloss.length > 0 ? passageGloss : "";
    })();

    hebWord.morphology = preferredMorphology;
    const strongValue =
      extractStrongCode(wordInfo?.preferredStrong) ||
      extractStrongCode(wordInfo?.eStrong) ||
      extractStrongCode(wordInfo?.dStrong) ||
      extractStrongCode(wordInfo?.uStrong) ||
      defaultStrong;

    const strongNumberForDisplay = strongValue
      ? formatStrongNumberForDisplay(strongValue)
      : "";

    // Passage transliteration: transliterates the actual passage text (with prefixes/suffixes)
    // from heb_bible. H3068 is always "a.do.nai" (qere perpetuum).
    // Used by the passage display in transliteration mode — separate from wordInformation.
    // The Hebrew it was made from is kept so letter highlights (PGN Hebrew Affixes)
    // can be mapped onto the transliteration.
    let passageTransliterationSource: string | undefined;
    const passageTransliteration = (() => {
      if (Math.trunc(word.strongNumber || 0) === 3068) {
        return "a.do.nai";
      }
      const ohbText = decodeHtmlEntities(word.hebUnicode);
      if (ohbText && ohbText.length > 0) {
        const isHebrew = /[\u05D0-\u05EA]/.test(ohbText);
        const result = isHebrew ? transliterateHebrew(ohbText) : ohbText;
        if (result) {
          if (isHebrew) passageTransliterationSource = ohbText;
          return result;
        }
      }
      passageTransliterationSource = hebWord.wlcWord;
      return transliterateHebrew(hebWord.wlcWord) || "";
    })();
    hebWord.passageTransliteration = passageTransliteration;
    if (passageTransliterationSource) {
      hebWord.passageTransliterationSource = passageTransliterationSource;
    }

    // Word information transliteration: uses the lexical/dictionary form (StepBible).
    // H3068 is always "a.do.nai".
    let transliteration = "";
    if (Math.trunc(word.strongNumber || 0) === 3068) {
      transliteration = "a.do.nai";
    } else {
      transliteration = transliterateHebrew(hebrewWord) || wordInfo?.Transliteration?.trim() || "";
    }

    hebWord.wordInformation = {
      hebrew: hebrewWord,
      transliteration,
      gloss: cleanGlossValue(gloss),
      morphology: preferredMorphology,
      strongsNumber: strongNumberForDisplay,
      meaning: cleanMeaningValue(wordInfo?.Meaning),
    };

    bibleData.push(hebWord);
  })

  return bibleData;
}

/*
  Cached passage lookup.

  Uses the Next.js Data Cache rather than a module-level Map because the load
  pattern that hurts is a burst - several people opening study pages at the same
  moment - and those requests land on different instances, so an in-process
  cache would miss on every one of them. The Data Cache is shared across
  instances and survives cold starts.

  revalidate: false because the underlying tables never change. If the Hebrew
  Bible or lexicon tables are ever reloaded, call revalidateTag('bible-data').

  Entries are well inside the 2MB-per-entry limit: the largest passage anyone
  has a study for (Psalm 119, 1064 words) serializes to ~870KB.
*/
const getBibleData = unstable_cache(
  loadBibleData,
  ['bible-data'],
  { revalidate: false, tags: ['bible-data'] }
);

/*
  The Hebrew text and reference data for a passage, without any study. Open to
  guests (see app/guest): it only reads public reference tables.
*/
export async function fetchBibleData(book: string, passage: string): Promise<WordProps[]> {
  const bibleData = await getBibleData(book, passage);
  if (!bibleData.length) return bibleData;

  // Semantic domains are added after the cache (cheap in-memory lookup), so
  // passages cached before the data existed get them too.
  const { withSemanticDomains } = await import('./semanticDomains');
  const passageInfo = parsePassageInfo(passage, book);
  return withSemanticDomains(bibleData, (passageInfo instanceof Error ? undefined : passageInfo.book) ?? book);
}

export async function fetchPassageData(studyId: string) {
  try {
    const currentStudy = await db
      .select()
      .from(study)
      .where(eq(study.id, studyId))
      .limit(1)
      .then((rows) => rows[0] ?? null);

    const studyData: StudyData = {
      id: studyId,
      name: currentStudy?.name || "",
      owner: currentStudy?.owner || "",
      book: currentStudy?.book || "",
      passage: currentStudy?.passage || "",
      public: currentStudy?.public || false,
      model: currentStudy?.model || false,
      scriptura: currentStudy?.scriptura || false,
      tutorial: currentStudy?.tutorial || false,
      metadata: (currentStudy?.metadata as StudyMetadata) || {},
      notes: currentStudy?.notes || ""
    };

    // The study row is per-user and mutable, so it is never cached. Only the
    // passage's reference data goes through getBibleData.
    const book = currentStudy?.book || 'psalms';
    const passage = currentStudy?.passage || '';
    const bibleData = currentStudy ? await fetchBibleData(book, passage) : [];

    const passageData: PassageStaticData = { study: studyData, bibleData };
    return passageData;
  }
  catch (error) {
    console.error('Database Error', error);
    throw new Error('Failed to fetch passage data by study id');
  }
}

export async function fetchESVTranslation(book: string, chapter: number, verse: number) {

  const ESV_API_KEY = process.env.ESV_API_KEY;
  const normalizedBook = (book || 'psalms').trim().toLowerCase();
  const esvBookNameMap: Record<string, string> = {
    genesis: 'Genesis',
    exodus: 'Exodus',
    leviticus: 'Leviticus',
    numbers: 'Numbers',
    deuteronomy: 'Deuteronomy',
    joshua: 'Joshua',
    judges: 'Judges',
    ruth: 'Ruth',
    firstSamuel: '1 Samuel',
    secondSamuel: '2 Samuel',
    firstKings: '1 Kings',
    secondKings: '2 Kings',
    firstChronicles: '1 Chronicles',
    secondChronicles: '2 Chronicles',
    ezra: 'Ezra',
    nehemiah: 'Nehemiah',
    esther: 'Esther',
    job: 'Job',
    psalms: 'Psalm',
    proverbs: 'Proverbs',
    ecclesiastes: 'Ecclesiastes',
    songs: 'Song of Solomon',
    isaiah: 'Isaiah',
    jeremiah: 'Jeremiah',
    lamentations: 'Lamentations',
    ezekiel: 'Ezekiel',
    daniel: 'Daniel',
    hosea: 'Hosea',
    joel: 'Joel',
    amos: 'Amos',
    obadiah: 'Obadiah',
    jonah: 'Jonah',
    micah: 'Micah',
    nahum: 'Nahum',
    habakkuk: 'Habakkuk',
    zephaniah: 'Zephaniah',
    haggai: 'Haggai',
    zechariah: 'Zechariah',
    malachi: 'Malachi'
  };
  const formatBookName = (value: string) =>
    value
      .split(/[\s_-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  const queryBook = esvBookNameMap[normalizedBook] ?? (formatBookName(normalizedBook) || 'Psalm');

  const esvApiEndpoint = new URL('https://api.esv.org/v3/passage/text/?');
  esvApiEndpoint.searchParams.append('q', `${queryBook}+${chapter}:${verse}`);
  esvApiEndpoint.searchParams.append('include-headings', 'false');
  esvApiEndpoint.searchParams.append('include-footnotes', 'false');
  esvApiEndpoint.searchParams.append('include-verse-numbers', 'false');
  esvApiEndpoint.searchParams.append('include-short-copyright', 'false');
  esvApiEndpoint.searchParams.append('include-passage-references', 'false');

  try {
    const response = await fetch(esvApiEndpoint, {
      headers: {
        'Authorization': 'Token ' + ESV_API_KEY
      },
    })
  
    const data = await response.json();
    return Object.hasOwn(data, 'passages') ? data.passages[0] : "";
  } catch (error) {
    throw new Error('Failed to fetch passage text from ESV API endpoint (error ' + error);
  }
};
