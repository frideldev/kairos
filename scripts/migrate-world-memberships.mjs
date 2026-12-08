import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldPath, FieldValue, getFirestore } from 'firebase-admin/firestore';

const WORLD_CATEGORIES = new Set(['educativo', 'emprendimiento']);
const PAGE_SIZE = 400;
const BATCH_SIZE = 450;
const PRODUCTION_PROJECT_ID = 'kairos-bcc81';

function enrollmentTime(value) {
  if (typeof value?.toMillis === 'function') {
    return value.toMillis();
  }
  if (typeof value?.seconds === 'number') {
    return value.seconds * 1000 + (value.nanoseconds ?? 0) / 1_000_000;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
}

export function buildWorldMembershipMigrationPlan({
  worlds,
  users,
  memberships,
  courses = [],
  enrollments = [],
  courseMemberships = [],
  categoryAssignments,
  preserveInactiveMemberships = []
}) {
  const worldById = new Map(worlds.map(world => [world.id, world]));
  const courseById = new Map(courses.map(course => [course.id, course]));
  const userById = new Map(users.map(user => [user.id, user]));
  const userIds = new Set(users.map(user => user.id));
  const membershipByPath = new Map(
    memberships.map(membership => [
      `${membership.path_world_id ?? membership.world_id}/${membership.path_user_id ?? membership.user_id}`,
      membership
    ])
  );
  const worldCategoryUpdates = [];
  const membershipCreates = [];
  const courseMembershipCreates = [];
  const preservedInactiveMemberships = [];
  const conflicts = [];
  let skippedUsers = 0;
  const preserveInactiveKeys = new Set();

  for (const membership of preserveInactiveMemberships) {
    if (
      !membership ||
      typeof membership.user_id !== 'string' ||
      typeof membership.world_id !== 'string'
    ) {
      conflicts.push('Excepción de membresía inactiva mal formada.');
      continue;
    }

    const key = `${membership.world_id}/${membership.user_id}`;
    if (preserveInactiveKeys.has(key)) {
      conflicts.push(`Excepción de membresía inactiva duplicada: ${key}`);
      continue;
    }
    preserveInactiveKeys.add(key);

    const user = userById.get(membership.user_id);
    const existing = membershipByPath.get(key);
    if (
      !user ||
      user.world_id !== membership.world_id ||
      user.is_active === false ||
      !existing ||
      existing.user_id !== membership.user_id ||
      existing.world_id !== membership.world_id ||
      existing.role !== user.role ||
      existing.is_active !== false
    ) {
      conflicts.push(`La excepción no corresponde a una membresía inactiva válida: ${key}`);
      continue;
    }

    preservedInactiveMemberships.push({
      user_id: membership.user_id,
      world_id: membership.world_id
    });
  }

  for (const [worldId, category] of Object.entries(categoryAssignments)) {
    if (!worldById.has(worldId)) {
      conflicts.push(`Categoría asignada a un mundo inexistente: ${worldId}`);
    } else if (!WORLD_CATEGORIES.has(category)) {
      conflicts.push(`Categoría inválida para el mundo ${worldId}`);
    } else if (
      worldById.get(worldId).category &&
      worldById.get(worldId).category !== category
    ) {
      conflicts.push(`La categoría existente no coincide para el mundo ${worldId}`);
    }
  }

  for (const world of worlds) {
    if (world.category && !WORLD_CATEGORIES.has(world.category)) {
      conflicts.push(`Categoría inválida en el mundo ${world.id}`);
      continue;
    }

    if (!world.category) {
      const category = categoryAssignments[world.id];
      if (!WORLD_CATEGORIES.has(category)) {
        conflicts.push(`Falta clasificación explícita para el mundo ${world.id}`);
      } else {
        worldCategoryUpdates.push({ world_id: world.id, category });
      }
    }
  }

  for (const user of users) {
    if (!user.world_id || user.role === 'admin') {
      skippedUsers += 1;
      continue;
    }

    if (!['estudiante', 'docente'].includes(user.role)) {
      conflicts.push(`Rol inválido para el usuario ${user.id}`);
      continue;
    }

    const world = worldById.get(user.world_id);
    if (!world) {
      conflicts.push(`El usuario ${user.id} referencia un mundo inexistente`);
      continue;
    }

    if (!world.category && !WORLD_CATEGORIES.has(categoryAssignments[world.id])) {
      continue;
    }

    const expectedMembership = {
      user_id: user.id,
      world_id: world.id,
      role: user.role,
      is_active: user.is_active !== false
    };
    const existing = membershipByPath.get(`${world.id}/${user.id}`);

    if (!existing) {
      membershipCreates.push(expectedMembership);
      continue;
    }

    if (
      existing.user_id !== expectedMembership.user_id ||
      existing.world_id !== expectedMembership.world_id ||
      existing.role !== expectedMembership.role ||
      existing.is_active !== expectedMembership.is_active
    ) {
      if (
        preserveInactiveKeys.has(`${world.id}/${user.id}`) &&
        existing.user_id === expectedMembership.user_id &&
        existing.world_id === expectedMembership.world_id &&
        existing.role === expectedMembership.role &&
        existing.is_active === false &&
        expectedMembership.is_active === true
      ) {
        continue;
      }
      conflicts.push(`La membresía existente no coincide para el usuario ${user.id}`);
    }
  }

  const activeEnrollmentPairs = new Map();
  for (const enrollment of enrollments) {
    if (enrollment.is_active !== true) {
      continue;
    }
    if (
      !enrollment.user_id ||
      !enrollment.course_id ||
      !userIds.has(enrollment.user_id) ||
      !courseById.has(enrollment.course_id)
    ) {
      conflicts.push(`Matrícula activa incompleta o huérfana: ${enrollment.id}`);
      continue;
    }
    const key = `${enrollment.user_id}/${enrollment.course_id}`;
    const user = userById.get(enrollment.user_id);
    if (preserveInactiveKeys.has(`${user?.world_id}/${enrollment.user_id}`)) {
      conflicts.push(
        `La matrícula activa ${key} contradice una membresía de mundo preservada inactiva.`
      );
      continue;
    }
    const existingEnrollment = activeEnrollmentPairs.get(key);
    if (
      !existingEnrollment ||
      enrollmentTime(enrollment.enrolled_at) < enrollmentTime(existingEnrollment.enrolled_at)
    ) {
      activeEnrollmentPairs.set(key, {
      user_id: enrollment.user_id,
      course_id: enrollment.course_id,
        is_active: true,
        enrolled_at: enrollment.enrolled_at
      });
    }
  }

  const existingCourseMemberships = new Map(
    courseMemberships.map(membership => [
      `${membership.path_user_id}/${membership.path_course_id}`,
      membership
    ])
  );

  for (const [key, membership] of existingCourseMemberships) {
    if (membership.is_active === true && !activeEnrollmentPairs.has(key)) {
      conflicts.push(`La matrícula canónica activa no tiene una matrícula legada activa para ${key}`);
    }
  }

  for (const [key, expectedMembership] of activeEnrollmentPairs) {
    const existing = existingCourseMemberships.get(key);
    if (!existing) {
      courseMembershipCreates.push(expectedMembership);
      continue;
    }
    if (
      existing.user_id !== expectedMembership.user_id ||
      existing.course_id !== expectedMembership.course_id ||
      existing.is_active !== true
    ) {
      conflicts.push(`La matrícula existente no coincide para ${key}`);
    }
  }

  return {
    worldCategoryUpdates,
    membershipCreates,
    courseMembershipCreates,
    preservedInactiveMemberships,
    skippedUsers,
    conflicts
  };
}

async function readAllPages(collectionRef) {
  const documents = [];
  let lastDocument = null;

  while (true) {
    let page = collectionRef
      .orderBy(FieldPath.documentId())
      .limit(PAGE_SIZE);
    if (lastDocument) {
      page = page.startAfter(lastDocument);
    }

    const snapshot = await page.get();
    documents.push(...snapshot.docs.map(document => ({
      id: document.id,
      ...document.data()
    })));

    if (snapshot.size < PAGE_SIZE) {
      return documents;
    }
    lastDocument = snapshot.docs[snapshot.docs.length - 1];
  }
}

export async function readMemberships(db) {
  const documents = [];
  let lastDocument = null;

  while (true) {
    let page = db
      .collectionGroup('members')
      .orderBy(FieldPath.documentId())
      .limit(PAGE_SIZE);
    if (lastDocument) {
      page = page.startAfter(lastDocument);
    }

    const snapshot = await page.get();
    documents.push(...snapshot.docs.flatMap(document => {
      const worldId = document.ref.parent.parent?.id;
      return worldId
        ? [{
            ...document.data(),
            path_user_id: document.id,
            path_world_id: worldId
          }]
        : [];
    }));

    if (snapshot.size < PAGE_SIZE) {
      return documents;
    }
    lastDocument = snapshot.docs[snapshot.docs.length - 1];
  }
}

export async function readCourseMemberships(db) {
  const documents = [];
  let lastDocument = null;

  while (true) {
    let page = db
      .collectionGroup('courses')
      .orderBy(FieldPath.documentId())
      .limit(PAGE_SIZE);
    if (lastDocument) {
      page = page.startAfter(lastDocument);
    }

    const snapshot = await page.get();
    documents.push(...snapshot.docs.flatMap(document => {
      const userRef = document.ref.parent.parent;
      if (userRef?.parent.id !== 'course_memberships') {
        return [];
      }
      return [{
        ...document.data(),
        path_user_id: userRef.id,
        path_course_id: document.id
      }];
    }));

    if (snapshot.size < PAGE_SIZE) {
      return documents;
    }
    lastDocument = snapshot.docs[snapshot.docs.length - 1];
  }
}

function parseArguments(args) {
  const options = {
    apply: false,
    confirmProduction: false
  };

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--apply') {
      options.apply = true;
    } else if (argument === '--confirm-production') {
      options.confirmProduction = true;
    } else if (
      argument === '--project' ||
      argument === '--categories' ||
      argument === '--preserve-inactive-memberships'
    ) {
      const value = args[index + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Falta el valor para ${argument}`);
      }
      const optionName = {
        '--project': 'projectId',
        '--categories': 'categoriesPath',
        '--preserve-inactive-memberships': 'preserveInactiveMembershipsPath'
      }[argument];
      options[optionName] = value;
      index += 1;
    } else if (argument === '--help') {
      options.help = true;
    } else {
      throw new Error(`Argumento no reconocido: ${argument}`);
    }
  }

  return options;
}

async function applyPlan(db, plan) {
  for (const update of plan.worldCategoryUpdates) {
    const worldRef = db.collection('worlds').doc(update.world_id);
    await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(worldRef);
      if (!snapshot.exists) {
        throw new Error(`El mundo ${update.world_id} dejó de existir durante la migración.`);
      }
      const currentCategory = snapshot.get('category');
      if (currentCategory && currentCategory !== update.category) {
        throw new Error(`La categoría del mundo ${update.world_id} cambió desde la simulación.`);
      }
      if (!currentCategory) {
        transaction.update(worldRef, {
          category: update.category,
          updated_at: FieldValue.serverTimestamp()
        });
      }
    });
  }

  for (let offset = 0; offset < plan.membershipCreates.length; offset += BATCH_SIZE) {
    const batch = db.batch();
    const memberships = plan.membershipCreates.slice(offset, offset + BATCH_SIZE);
    for (const membership of memberships) {
      const memberRef = db
        .collection('worlds')
        .doc(membership.world_id)
        .collection('members')
        .doc(membership.user_id);
      batch.create(memberRef, {
        ...membership,
        created_at: FieldValue.serverTimestamp(),
        updated_at: FieldValue.serverTimestamp()
      });
    }
    await batch.commit();
  }

  for (let offset = 0; offset < plan.courseMembershipCreates.length; offset += BATCH_SIZE) {
    const batch = db.batch();
    const memberships = plan.courseMembershipCreates.slice(offset, offset + BATCH_SIZE);
    for (const membership of memberships) {
      const membershipRef = db
        .collection('course_memberships')
        .doc(membership.user_id)
        .collection('courses')
        .doc(membership.course_id);
      batch.create(membershipRef, {
        ...membership,
        enrolled_at: membership.enrolled_at ?? FieldValue.serverTimestamp(),
        updated_at: FieldValue.serverTimestamp()
      });
    }
    await batch.commit();
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(
      'Uso: node scripts/migrate-world-memberships.mjs --project <id> --categories <json> [--preserve-inactive-memberships <json>] [--apply] [--confirm-production]'
    );
    console.log('Sin --apply solo muestra una simulación; nunca cambia datos.');
    return;
  }

  if (!options.projectId || !options.categoriesPath) {
    throw new Error('Se requieren --project y --categories; revisa --help.');
  }
  if (options.projectId === PRODUCTION_PROJECT_ID && !options.confirmProduction) {
    throw new Error('Para el proyecto de producción también se requiere --confirm-production.');
  }

  const categoryAssignments = JSON.parse(
    await readFile(options.categoriesPath, 'utf8')
  );
  const preserveInactiveMemberships = options.preserveInactiveMembershipsPath
    ? JSON.parse(await readFile(options.preserveInactiveMembershipsPath, 'utf8'))
    : [];
  if (
    !categoryAssignments ||
    typeof categoryAssignments !== 'object' ||
    Array.isArray(categoryAssignments)
  ) {
    throw new Error('El archivo de categorías debe ser un objeto JSON de worldId a categoría.');
  }
  if (!Array.isArray(preserveInactiveMemberships)) {
    throw new Error('Las excepciones de membresía deben ser un arreglo JSON de user_id y world_id.');
  }

  const app = initializeApp({
    credential: applicationDefault(),
    projectId: options.projectId
  });
  const db = getFirestore(app);

  const [worlds, users, memberships, courses, enrollments, courseMemberships] = await Promise.all([
    readAllPages(db.collection('worlds')),
    readAllPages(db.collection('users')),
    readMemberships(db),
    readAllPages(db.collection('courses')),
    readAllPages(db.collection('enrollments')),
    readCourseMemberships(db)
  ]);
  const plan = buildWorldMembershipMigrationPlan({
    worlds,
    users,
    memberships,
    courses,
    enrollments,
    courseMemberships,
    categoryAssignments,
    preserveInactiveMemberships
  });

  console.log(JSON.stringify({
    projectId: options.projectId,
    mode: options.apply ? 'apply' : 'dry-run',
    worldCategoryUpdates: plan.worldCategoryUpdates.length,
    membershipCreates: plan.membershipCreates.length,
    courseMembershipCreates: plan.courseMembershipCreates.length,
    preservedInactiveMemberships: plan.preservedInactiveMemberships.length,
    skippedUsers: plan.skippedUsers,
    conflicts: plan.conflicts
  }, null, 2));

  if (plan.conflicts.length > 0) {
    throw new Error('La migración tiene conflictos; no se aplicaron cambios.');
  }

  if (!options.apply) {
    return;
  }

  await applyPlan(db, plan);
  const [
    verifiedWorldsData,
    verifiedUsersData,
    verifiedMembershipsData,
    verifiedCoursesData,
    verifiedEnrollmentsData,
    verifiedCourseMembershipsData
  ] = await Promise.all([
    readAllPages(db.collection('worlds')),
    readAllPages(db.collection('users')),
    readMemberships(db),
    readAllPages(db.collection('courses')),
    readAllPages(db.collection('enrollments')),
    readCourseMemberships(db)
  ]);
  const verifiedPlan = buildWorldMembershipMigrationPlan({
    worlds: verifiedWorldsData,
    users: verifiedUsersData,
    memberships: verifiedMembershipsData,
    courses: verifiedCoursesData,
    enrollments: verifiedEnrollmentsData,
    courseMemberships: verifiedCourseMembershipsData,
    categoryAssignments,
    preserveInactiveMemberships
  });
  if (
    verifiedPlan.conflicts.length > 0 ||
    verifiedPlan.worldCategoryUpdates.length > 0 ||
    verifiedPlan.membershipCreates.length > 0 ||
    verifiedPlan.courseMembershipCreates.length > 0
  ) {
    throw new Error('La verificación posterior detectó categorías o membresías pendientes.');
  }
  console.log(JSON.stringify({
    verifiedWorlds: verifiedWorldsData.length,
    verifiedWorldMemberships: verifiedMembershipsData.length,
    verifiedActiveCourseMemberships:
      verifiedCourseMembershipsData.filter(item => item.is_active === true).length,
    conflicts: verifiedPlan.conflicts
  }, null, 2));
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
