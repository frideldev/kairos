import { pathToFileURL } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldPath, getFirestore } from 'firebase-admin/firestore';
import { assertProductionApplyConfirmed } from './migration-safety.mjs';

const PRODUCTION_PROJECT_ID = 'kairos-bcc81';
const PAGE_SIZE = 400;

function hasValidPendingFormerStudents(data) {
  return (
    !Object.hasOwn(data, 'pending_former_student_ids') ||
    Array.isArray(data.pending_former_student_ids)
  );
}

function isValidMissionAudience(data) {
  if (!['course', 'selected'].includes(data.audience_type) ||
      typeof data.audience_ready !== 'boolean') {
    return false;
  }
  if (data.audience_type === 'course') {
    if (data.audience_ready) {
      return (
        !Object.hasOwn(data, 'pending_student_ids') &&
        !Object.hasOwn(data, 'pending_former_student_ids')
      );
    }
    return (
      (!Object.hasOwn(data, 'pending_student_ids') ||
        Array.isArray(data.pending_student_ids)) &&
      hasValidPendingFormerStudents(data)
    );
  }
  if (data.audience_ready) {
    return (
      !Object.hasOwn(data, 'pending_student_ids') &&
      !Object.hasOwn(data, 'pending_former_student_ids')
    );
  }
  return (
    Array.isArray(data.pending_student_ids) &&
    data.pending_student_ids.length > 0 &&
    hasValidPendingFormerStudents(data)
  );
}

function isValidTaskAudience(data) {
  if (!['inherit', 'selected'].includes(data.audience_type) ||
      typeof data.audience_ready !== 'boolean' ||
      !hasValidPendingFormerStudents(data)) {
    return false;
  }
  if (data.audience_type === 'inherit') {
    return (
      !Object.hasOwn(data, 'pending_student_ids') ||
      Array.isArray(data.pending_student_ids)
    );
  }
  if (data.audience_ready) {
    return (
      !Object.hasOwn(data, 'pending_student_ids') &&
      !Object.hasOwn(data, 'pending_former_student_ids')
    );
  }
  return (
    Array.isArray(data.pending_student_ids) &&
    data.pending_student_ids.length > 0
  );
}

export function buildMissionTaskAudiencePlan({ missions, tasks }) {
  const missionUpdates = [];
  const taskUpdates = [];
  const conflicts = [];
  const missionCourseIds = new Map(
    missions.map(mission => [mission.id, mission.course_id])
  );

  for (const mission of missions) {
    const hasAudienceData = [
      'audience_type',
      'audience_ready',
      'pending_student_ids',
      'pending_former_student_ids'
    ].some(field => Object.hasOwn(mission, field));
    if (!hasAudienceData) {
      missionUpdates.push(mission.id);
    } else if (!isValidMissionAudience(mission)) {
      conflicts.push(`La misión ${mission.id} tiene una audiencia parcial o inválida.`);
    }
  }

  for (const task of tasks) {
    const courseId = missionCourseIds.get(task.mission_id);
    if (typeof courseId !== 'string' || !courseId) {
      conflicts.push(`La tarea ${task.id} no tiene una misión válida.`);
      continue;
    }

    const hasAudienceData = [
      'audience_type',
      'audience_ready',
      'pending_student_ids',
      'pending_former_student_ids'
    ].some(field => Object.hasOwn(task, field));
    if (!hasAudienceData) {
      taskUpdates.push({ id: task.id, course_id: courseId, migrateAudience: true });
      continue;
    }
    if (!isValidTaskAudience(task)) {
      conflicts.push(`La tarea ${task.id} tiene una audiencia parcial o inválida.`);
      continue;
    }
    if (task.course_id !== courseId) {
      taskUpdates.push({ id: task.id, course_id: courseId, migrateAudience: false });
    }
  }

  return {
    missionCount: missions.length,
    taskCount: tasks.length,
    missionUpdates,
    taskUpdates,
    conflicts
  };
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

async function applyMigration(db, plan) {
  for (const missionId of plan.missionUpdates) {
    const reference = db.collection('missions').doc(missionId);
    await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists) {
        throw new Error(`La misión ${missionId} dejó de existir durante la migración.`);
      }
      const current = snapshot.data();
      const hasAudienceType = Object.hasOwn(current, 'audience_type');
      const hasAudienceReady = Object.hasOwn(current, 'audience_ready');
      if (!hasAudienceType && !hasAudienceReady) {
        transaction.update(reference, {
          audience_type: 'course',
          audience_ready: true
        });
      } else if (!isCompleteMissionAudience(current)) {
        throw new Error(`La audiencia de la misión ${missionId} cambió desde la simulación.`);
      }
    });
  }

  for (const update of plan.taskUpdates) {
    const reference = db.collection('tasks').doc(update.id);
    await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists) {
        throw new Error(`La tarea ${update.id} dejó de existir durante la migración.`);
      }
      const missionId = snapshot.get('mission_id');
      if (typeof missionId !== 'string' || !missionId) {
        throw new Error(`La tarea ${update.id} dejó de tener una misión válida.`);
      }
      const mission = await transaction.get(db.collection('missions').doc(missionId));
      if (!mission.exists || mission.get('course_id') !== update.course_id) {
        throw new Error(`La tarea ${update.id} o su curso cambió desde la simulación.`);
      }
      const current = snapshot.data();
      const hasAudienceData = [
        'audience_type',
        'audience_ready',
        'pending_student_ids',
        'pending_former_student_ids'
      ].some(field => Object.hasOwn(current, field));
      const fields = { course_id: update.course_id };
      if (!hasAudienceData) {
        if (!update.migrateAudience) {
          throw new Error(`La audiencia de la tarea ${update.id} cambió desde la simulación.`);
        }
        fields.audience_type = 'inherit';
        fields.audience_ready = true;
      } else if (!isValidTaskAudience(current)) {
        throw new Error(`La audiencia de la tarea ${update.id} cambió desde la simulación.`);
      }
      transaction.update(reference, fields);
    });
  }
}

async function readPlan(db) {
  const [missions, tasks] = await Promise.all([
    readAllPages(db.collection('missions')),
    readAllPages(db.collection('tasks'))
  ]);
  return buildMissionTaskAudiencePlan({ missions, tasks });
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(
      'Uso: node scripts/migrate-mission-task-audiences.mjs --project <id> [--apply] [--confirm-production]'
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
  const plan = await readPlan(db);
  console.log(JSON.stringify({
    projectId: options.projectId,
    mode: options.apply ? 'apply' : 'dry-run',
    missions: plan.missionCount,
    legacyMissions: plan.missionUpdates.length,
    tasks: plan.taskCount,
    legacyOrMisattributedTasks: plan.taskUpdates.length,
    conflicts: plan.conflicts
  }, null, 2));
  if (!options.apply) return;
  if (plan.conflicts.length > 0) {
    throw new Error('No se aplica mientras existan audiencias inconsistentes.');
  }

  await applyMigration(db, plan);
  const after = await readPlan(db);
  if (
    after.conflicts.length > 0 ||
    after.missionUpdates.length > 0 ||
    after.taskUpdates.length > 0
  ) {
    throw new Error('La verificación posterior detectó audiencias sin migrar o inconsistentes.');
  }
  console.log(JSON.stringify({
    verifiedMissions: after.missionCount,
    verifiedTasks: after.taskCount,
    migratedMissions: plan.missionUpdates.length,
    migratedOrCorrectedTasks: plan.taskUpdates.length
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
