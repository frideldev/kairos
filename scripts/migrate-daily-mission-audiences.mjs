import { pathToFileURL } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldPath, getFirestore } from 'firebase-admin/firestore';
import { assertProductionApplyConfirmed } from './migration-safety.mjs';

const PRODUCTION_PROJECT_ID = 'kairos-bcc81';
const PAGE_SIZE = 400;

function isValidAudience(data) {
  if (data.audience_type === 'course') {
    return (
      typeof data.audience_ready === 'boolean' &&
      !Object.hasOwn(data, 'pending_student_ids')
    );
  }
  if (data.audience_type !== 'selected' || typeof data.audience_ready !== 'boolean') {
    return false;
  }
  if (data.audience_ready) return !Object.hasOwn(data, 'pending_student_ids');
  return (
    Array.isArray(data.pending_student_ids) &&
    data.pending_student_ids.length > 0
  );
}

export function buildDailyMissionAudiencePlan(missions) {
  const updates = [];
  const conflicts = [];

  for (const mission of missions) {
    const hasAudienceData = ['audience_type', 'audience_ready', 'pending_student_ids']
      .some(field => Object.hasOwn(mission, field));
    if (!hasAudienceData) {
      updates.push(mission.id);
    } else if (!isValidAudience(mission)) {
      conflicts.push(`La misión ${mission.id} tiene una audiencia parcial o inválida.`);
    }
  }

  return { total: missions.length, updates, conflicts };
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

async function applyMigration(db, missionIds) {
  for (const missionId of missionIds) {
    const reference = db.collection('daily_missions').doc(missionId);
    await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists) {
        throw new Error(`La misión ${missionId} dejó de existir durante la migración.`);
      }

      const current = snapshot.data();
      const hasAudienceData = ['audience_type', 'audience_ready', 'pending_student_ids']
        .some(field => Object.hasOwn(current, field));
      if (!hasAudienceData) {
        transaction.update(reference, {
          audience_type: 'course',
          audience_ready: true
        });
      } else if (!isValidAudience(current)) {
        throw new Error(`La audiencia de la misión ${missionId} cambió desde la simulación.`);
      }
    });
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(
      'Uso: node scripts/migrate-daily-mission-audiences.mjs --project <id> [--apply] [--confirm-production]'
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
  const missions = await readAllPages(db.collection('daily_missions'));
  const plan = buildDailyMissionAudiencePlan(missions);
  console.log(JSON.stringify({
    projectId: options.projectId,
    mode: options.apply ? 'apply' : 'dry-run',
    missions: plan.total,
    legacyMissions: plan.updates.length,
    conflicts: plan.conflicts
  }, null, 2));
  if (!options.apply) return;
  if (plan.conflicts.length > 0) {
    throw new Error('No se aplica mientras existan audiencias inconsistentes.');
  }

  await applyMigration(db, plan.updates);
  const after = buildDailyMissionAudiencePlan(
    await readAllPages(db.collection('daily_missions'))
  );
  if (after.conflicts.length > 0 || after.updates.length > 0) {
    throw new Error('La verificación posterior detectó audiencias sin migrar o inconsistentes.');
  }
  console.log(JSON.stringify({
    verifiedMissions: after.total,
    migratedMissions: plan.updates.length
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
