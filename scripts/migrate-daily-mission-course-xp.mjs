import { pathToFileURL } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldPath, getFirestore } from 'firebase-admin/firestore';
import { assertProductionApplyConfirmed } from './migration-safety.mjs';

const PRODUCTION_PROJECT_ID = 'kairos-bcc81';
const PAGE_SIZE = 400;
const BATCH_SIZE = 300;

function isTimestamp(value) {
  return Boolean(
    value &&
    typeof value.toMillis === 'function' &&
    Number.isFinite(value.toMillis())
  );
}

function migrationEntryId(completionId) {
  return `legacy_daily_${completionId}`;
}

export function buildDailyMissionCourseXPMigrationPlan({
  completions,
  existingEntries
}) {
  const existingById = new Map(existingEntries.map(entry => [entry.id, entry]));
  const entries = [];
  const excluded = [];
  const conflicts = [];
  let alreadyReconciled = 0;

  for (const completion of completions) {
    const status = completion.approval_status;
    if (!['approved', 'auto_approved'].includes(status)) {
      excluded.push({ completion_id: completion.id, reason: 'not-approved' });
      continue;
    }

    if (
      typeof completion.xp_earned !== 'number' ||
      !Number.isSafeInteger(completion.xp_earned) ||
      completion.xp_earned <= 0
    ) {
      excluded.push({ completion_id: completion.id, reason: 'no-positive-xp' });
      continue;
    }

    if (
      typeof completion.user_id !== 'string' ||
      !completion.user_id ||
      typeof completion.course_id !== 'string' ||
      !completion.course_id ||
      typeof completion.daily_mission_id !== 'string' ||
      !completion.daily_mission_id
    ) {
      conflicts.push(`La completitud ${completion.id} no tiene estudiante, curso o misión.`);
      continue;
    }

    const eventId = migrationEntryId(completion.id);
    const representedEntries = new Map();
    const deterministicEntry = existingById.get(eventId);
    const previousEvent = existingById.get(completion.course_xp_event_id);
    if (deterministicEntry) representedEntries.set(deterministicEntry.id, deterministicEntry);
    if (previousEvent) representedEntries.set(previousEvent.id, previousEvent);
    existingEntries
      .filter(entry =>
        entry.source_type === 'daily_mission' &&
        entry.source_id === completion.id
      )
      .forEach(entry => representedEntries.set(entry.id, entry));

    if (representedEntries.size > 1) {
      conflicts.push(`La completitud ${completion.id} tiene varios eventos en el libro.`);
      continue;
    }

    const representedEntry = representedEntries.values().next().value;
    if (representedEntry) {
      if (
        representedEntry.source_type !== 'daily_mission' ||
        representedEntry.source_id !== completion.id ||
        representedEntry.student_id !== completion.user_id ||
        representedEntry.course_id !== completion.course_id ||
        representedEntry.delta !== completion.xp_earned
      ) {
        conflicts.push(`El evento existente de ${completion.id} tiene datos diferentes.`);
        continue;
      }
      alreadyReconciled += 1;
      continue;
    }

    const createdAt = completion.approved_at ??
      completion.completed_at ??
      completion.created_at;
    if (!isTimestamp(createdAt)) {
      conflicts.push(`La completitud ${completion.id} no tiene una fecha válida.`);
      continue;
    }

    entries.push({
      id: eventId,
      student_id: completion.user_id,
      course_id: completion.course_id,
      delta: completion.xp_earned,
      source_type: 'daily_mission',
      source_id: completion.id,
      actor_id: completion.approved_by || completion.user_id,
      created_at: createdAt
    });
  }

  return { entries, alreadyReconciled, excluded, conflicts };
}

async function readAllPages(query) {
  const documents = [];
  let lastDocument = null;
  while (true) {
    let page = query.orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
    if (lastDocument) page = page.startAfter(lastDocument);
    const snapshot = await page.get();
    documents.push(...snapshot.docs.map(document => ({
      id: document.id,
      ...document.data()
    })));
    if (snapshot.size < PAGE_SIZE) return documents;
    lastDocument = snapshot.docs[snapshot.docs.length - 1];
  }
}

function parseArguments(args) {
  const options = { apply: false, confirmProduction: false };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--apply') options.apply = true;
    else if (argument === '--confirm-production') options.confirmProduction = true;
    else if (argument === '--help') options.help = true;
    else if (argument === '--project') {
      const value = args[index + 1];
      if (!value || value.startsWith('--')) throw new Error('Falta el valor para --project.');
      options.projectId = value;
      index += 1;
    } else {
      throw new Error(`Argumento no reconocido: ${argument}`);
    }
  }
  return options;
}

async function applyMigration(db, entries) {
  for (const entry of entries) {
    const reference = db.collection('course_xp_ledger').doc(entry.id);
    await db.runTransaction(async transaction => {
      const sourceQuery = db.collection('course_xp_ledger')
        .where('source_id', '==', entry.source_id);
      const [existing, matchingSources] = await Promise.all([
        transaction.get(reference),
        transaction.get(sourceQuery)
      ]);
      if (existing.exists) {
        if (
          existing.get('student_id') !== entry.student_id ||
          existing.get('course_id') !== entry.course_id ||
          existing.get('delta') !== entry.delta ||
          existing.get('source_id') !== entry.source_id
        ) {
          throw new Error(`El evento ${entry.id} existe con datos diferentes.`);
        }
        return;
      }
      const source = matchingSources.docs.find(document =>
        document.get('source_type') === entry.source_type
      );
      if (source) {
        if (
          source.get('student_id') !== entry.student_id ||
          source.get('course_id') !== entry.course_id ||
          source.get('delta') !== entry.delta
        ) {
          throw new Error(`El origen ${entry.source_id} ya tiene un evento inconsistente.`);
        }
        return;
      }
      const { id, ...data } = entry;
      transaction.create(reference, data);
    });
  }
}

async function verifyMigration(db, entries) {
  for (let offset = 0; offset < entries.length; offset += BATCH_SIZE) {
    const chunk = entries.slice(offset, offset + BATCH_SIZE);
    const snapshots = await db.getAll(...chunk.map(entry =>
      db.collection('course_xp_ledger').doc(entry.id)
    ));
    snapshots.forEach((snapshot, index) => {
      const expected = chunk[index];
      if (
        !snapshot.exists ||
        snapshot.get('student_id') !== expected.student_id ||
        snapshot.get('course_id') !== expected.course_id ||
        snapshot.get('delta') !== expected.delta ||
        snapshot.get('source_type') !== expected.source_type ||
        snapshot.get('source_id') !== expected.source_id
      ) {
        throw new Error(`No se pudo verificar el evento reconciliado ${expected.id}.`);
      }
    });
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(
      'Uso: node scripts/migrate-daily-mission-course-xp.mjs --project <id> [--apply] [--confirm-production]'
    );
    console.log('Sin --apply solo simula. Aplicar en producción requiere --confirm-production.');
    return;
  }
  if (!options.projectId) throw new Error('Se requiere --project; revisa --help.');
  assertProductionApplyConfirmed({
    projectId: options.projectId,
    productionProjectId: PRODUCTION_PROJECT_ID,
    apply: options.apply,
    confirmProduction: options.confirmProduction
  });

  const app = initializeApp({
    credential: applicationDefault(),
    projectId: options.projectId
  });
  const db = getFirestore(app);
  const [completions, existingEntries] = await Promise.all([
    readAllPages(db.collection('daily_mission_completions')),
    readAllPages(db.collection('course_xp_ledger'))
  ]);
  const plan = buildDailyMissionCourseXPMigrationPlan({
    completions,
    existingEntries
  });
  console.log(JSON.stringify({
    projectId: options.projectId,
    mode: options.apply ? 'apply' : 'dry-run',
    eligibleEntries: plan.entries.length,
    totalXP: plan.entries.reduce((total, entry) => total + entry.delta, 0),
    alreadyReconciled: plan.alreadyReconciled,
    excludedCount: plan.excluded.length,
    conflicts: plan.conflicts
  }, null, 2));
  if (!options.apply) return;
  if (plan.conflicts.length > 0) {
    throw new Error('No se aplica mientras existan completitudes con datos inconsistentes.');
  }
  await applyMigration(db, plan.entries);
  await verifyMigration(db, plan.entries);
  console.log(JSON.stringify({
    verifiedEntries: plan.entries.length,
    verifiedXP: plan.entries.reduce((total, entry) => total + entry.delta, 0),
    balancesChanged: false
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
