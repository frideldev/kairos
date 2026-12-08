import { pathToFileURL } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldPath, FieldValue, getFirestore } from 'firebase-admin/firestore';

const PRODUCTION_PROJECT_ID = 'kairos-bcc81';
const PAGE_SIZE = 400;

const membershipKey = (userId, courseId) => `${userId}/${courseId}`;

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

async function readNestedMemberships(db, collectionGroupName, parentCollectionName) {
  const documents = [];
  let lastDocument = null;
  while (true) {
    let page = db.collectionGroup(collectionGroupName)
      .orderBy(FieldPath.documentId())
      .limit(PAGE_SIZE);
    if (lastDocument) page = page.startAfter(lastDocument);
    const snapshot = await page.get();
    documents.push(...snapshot.docs.flatMap(document => {
      const ownerRef = document.ref.parent.parent;
      if (ownerRef?.parent.id !== parentCollectionName) return [];
      const ownerId = ownerRef.id;
      return [{
        ...document.data(),
        path_user_id: ownerId,
        path_course_id: document.id
      }];
    }));
    if (snapshot.size < PAGE_SIZE) return documents;
    lastDocument = snapshot.docs[snapshot.docs.length - 1];
  }
}

export function buildCourseTeamMigrationPlan({
  users,
  teams,
  courses,
  courseMemberships,
  teamMemberships
}) {
  const userById = new Map(users.map(user => [user.id, user]));
  const teamById = new Map(teams.map(team => [team.id, team]));
  const courseById = new Map(courses.map(course => [course.id, course]));
  const enrollmentByPair = new Map(courseMemberships.map(enrollment => [
    membershipKey(enrollment.path_user_id, enrollment.path_course_id),
    enrollment
  ]));
  const membershipByPair = new Map();
  const activeMembershipCountByTeam = new Map();
  const membershipUserIdsByTeam = new Map();
  const conflicts = [];
  const assignments = [];

  for (const membership of teamMemberships) {
    const key = membershipKey(membership.path_user_id, membership.path_course_id);
    if (
      membership.user_id !== membership.path_user_id ||
      membership.course_id !== membership.path_course_id ||
      membershipByPair.has(key)
    ) {
      conflicts.push(`Membresía de Team duplicada o con ruta inconsistente: ${key}`);
      continue;
    }
    membershipByPair.set(key, membership);
    const team = teamById.get(membership.syndicate_id);
    if (!team || team.course_id !== membership.path_course_id) {
      conflicts.push(`La membresía ${key} apunta a un Team inexistente o de otro curso.`);
      continue;
    }
    if (membership.is_active === true) {
      activeMembershipCountByTeam.set(
        team.id,
        (activeMembershipCountByTeam.get(team.id) || 0) + 1
      );
      const user = userById.get(membership.path_user_id);
      const enrollment = enrollmentByPair.get(key);
      if (!user || user.role !== 'estudiante' || user.is_active !== true) {
        conflicts.push(`La membresía activa ${key} no corresponde a un estudiante activo.`);
      }
      if (!enrollment || enrollment.is_active !== true) {
        conflicts.push(`La membresía activa ${key} no tiene matrícula activa.`);
      }
    }
    const userIds = membershipUserIdsByTeam.get(team.id) || new Set();
    userIds.add(membership.path_user_id);
    membershipUserIdsByTeam.set(team.id, userIds);
  }

  for (const user of users) {
    if (!user.syndicate_id || user.role !== 'estudiante' || user.is_active === false) continue;

    const team = teamById.get(user.syndicate_id);
    if (!team) {
      conflicts.push(`El estudiante ${user.id} apunta a un Team inexistente.`);
      continue;
    }
    const course = courseById.get(team.course_id);
    if (!course) {
      conflicts.push(`El Team ${team.id} apunta a un curso inexistente.`);
      continue;
    }
    if (team.is_active !== true) continue;

    const key = membershipKey(user.id, team.course_id);
    const enrollment = enrollmentByPair.get(key);
    if (!enrollment || enrollment.is_active !== true) {
      conflicts.push(`El estudiante ${user.id} no tiene matrícula activa en ${team.course_id}.`);
      continue;
    }

    const existing = membershipByPair.get(key);
    if (existing) {
      if (existing.is_active !== true || existing.syndicate_id !== team.id) {
        conflicts.push(`La pertenencia actual del estudiante ${user.id} contradice su Team histórico.`);
      }
      continue;
    }

    assignments.push({
      user_id: user.id,
      course_id: team.course_id,
      syndicate_id: team.id
    });
    activeMembershipCountByTeam.set(
      team.id,
      (activeMembershipCountByTeam.get(team.id) || 0) + 1
    );
    const userIds = membershipUserIdsByTeam.get(team.id) || new Set();
    userIds.add(user.id);
    membershipUserIdsByTeam.set(team.id, userIds);
  }

  for (const team of teams) {
    const memberCount = activeMembershipCountByTeam.get(team.id) || 0;
    if (
      typeof team.max_members === 'number' &&
      Number.isInteger(team.max_members) &&
      memberCount > team.max_members
    ) {
      conflicts.push(`El Team ${team.id} excede su cupo: ${memberCount}/${team.max_members}.`);
    }
  }

  return {
    assignments,
    teamMemberCounts: teams.map(team => ({
      team_id: team.id,
      course_id: team.course_id,
      member_count: activeMembershipCountByTeam.get(team.id) || 0,
      previous_member_count: team.member_count
    })),
    conflicts,
    preservedTeamXP: teams.map(team => ({ team_id: team.id, total_xp: team.total_xp ?? 0 }))
  };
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

async function applyCourseTeamMigration(db, plan) {
  if (plan.conflicts.length > 0) {
    throw new Error('No se aplica la migración mientras existan conflictos.');
  }

  const courses = new Map(
    (await readAllPages(db.collection('courses'))).map(course => [course.id, course])
  );
  const activeCourses = new Set(plan.teamMemberCounts
    .filter(team => courses.get(team.course_id)?.modules?.teams !== false)
    .map(team => team.course_id));
  if (activeCourses.size > 0) {
    throw new Error(
      `Desactiva Teams explícitamente antes de migrar estos cursos: ${[...activeCourses].join(', ')}.`
    );
  }

  for (const assignment of plan.assignments) {
    await db.runTransaction(async transaction => {
      const userRef = db.collection('users').doc(assignment.user_id);
      const teamRef = db.collection('syndicates').doc(assignment.syndicate_id);
      const enrollmentRef = db.collection('course_memberships')
        .doc(assignment.user_id).collection('courses').doc(assignment.course_id);
      const membershipRef = db.collection('course_team_memberships')
        .doc(assignment.user_id).collection('course_teams').doc(assignment.course_id);
      const [user, team, enrollment, membership] = await Promise.all([
        transaction.get(userRef),
        transaction.get(teamRef),
        transaction.get(enrollmentRef),
        transaction.get(membershipRef)
      ]);

      if (membership.exists) {
        const data = membership.data();
        if (data.is_active === true && data.syndicate_id === assignment.syndicate_id) return;
        throw new Error(`La membresía de ${assignment.user_id} cambió desde la simulación.`);
      }
      if (
        !user.exists ||
        user.get('role') !== 'estudiante' ||
        user.get('is_active') !== true ||
        user.get('syndicate_id') !== assignment.syndicate_id ||
        !team.exists ||
        team.get('course_id') !== assignment.course_id ||
        team.get('is_active') !== true ||
        !enrollment.exists ||
        enrollment.get('is_active') !== true
      ) {
        throw new Error(`Los datos de ${assignment.user_id} cambiaron desde la simulación.`);
      }

      const historyRef = membershipRef.collection('history').doc();
      const timestamp = FieldValue.serverTimestamp();
      transaction.create(membershipRef, {
        user_id: assignment.user_id,
        course_id: assignment.course_id,
        syndicate_id: assignment.syndicate_id,
        is_active: true,
        created_at: timestamp,
        joined_at: timestamp,
        updated_at: timestamp,
        updated_by: 'course-team-migration',
        last_event_id: historyRef.id
      });
      transaction.create(historyRef, {
        id: historyRef.id,
        user_id: assignment.user_id,
        course_id: assignment.course_id,
        action: 'joined',
        from_syndicate_id: null,
        to_syndicate_id: assignment.syndicate_id,
        actor_id: 'course-team-migration',
        created_at: timestamp
      });
    });
  }

  for (const team of plan.teamMemberCounts) {
    await db.runTransaction(async transaction => {
      const teamRef = db.collection('syndicates').doc(team.team_id);
      const teamSnapshot = await transaction.get(teamRef);
      if (!teamSnapshot.exists || teamSnapshot.get('course_id') !== team.course_id) {
        throw new Error(`El Team ${team.team_id} cambió desde la simulación.`);
      }
      transaction.update(teamRef, {
        member_count: team.member_count,
        updated_at: FieldValue.serverTimestamp()
      });
    });
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(
      'Uso: node scripts/migrate-course-team-memberships.mjs --project <id> [--apply] [--confirm-production]'
    );
    console.log('La ejecución normal solo simula. Aplicar requiere conflictos resueltos y Teams desactivado.');
    return;
  }
  if (!options.projectId) throw new Error('Se requiere --project; revisa --help.');
  if (options.projectId === PRODUCTION_PROJECT_ID && !options.confirmProduction) {
    throw new Error('Para producción también se requiere --confirm-production.');
  }

  const app = initializeApp({
    credential: applicationDefault(),
    projectId: options.projectId
  });
  const db = getFirestore(app);
  const [users, teams, courses, courseMemberships, teamMemberships] = await Promise.all([
    readAllPages(db.collection('users')),
    readAllPages(db.collection('syndicates')),
    readAllPages(db.collection('courses')),
    readNestedMemberships(db, 'courses', 'course_memberships'),
    readNestedMemberships(db, 'course_teams', 'course_team_memberships')
  ]);
  const plan = buildCourseTeamMigrationPlan({
    users,
    teams,
    courses,
    courseMemberships,
    teamMemberships
  });
  console.log(JSON.stringify({
    projectId: options.projectId,
    mode: options.apply ? 'apply' : 'dry-run',
    proposedMemberships: plan.assignments.length,
    teamMemberCounts: plan.teamMemberCounts,
    preservedTeamXP: plan.preservedTeamXP,
    conflicts: plan.conflicts
  }, null, 2));
  if (!options.apply) return;
  await applyCourseTeamMigration(db, plan);
  const [verifiedUsers, verifiedTeams, verifiedCourses, verifiedCourseMemberships, verifiedTeamMemberships] =
    await Promise.all([
      readAllPages(db.collection('users')),
      readAllPages(db.collection('syndicates')),
      readAllPages(db.collection('courses')),
      readNestedMemberships(db, 'courses', 'course_memberships'),
      readNestedMemberships(db, 'course_teams', 'course_team_memberships')
    ]);
  const verifiedPlan = buildCourseTeamMigrationPlan({
    users: verifiedUsers,
    teams: verifiedTeams,
    courses: verifiedCourses,
    courseMemberships: verifiedCourseMemberships,
    teamMemberships: verifiedTeamMemberships
  });
  const expectedMembershipCounts = new Map(
    plan.teamMemberCounts.map(team => [team.team_id, team.member_count])
  );
  const verificationFailed =
    verifiedPlan.conflicts.length > 0 ||
    verifiedPlan.assignments.length > 0 ||
    verifiedPlan.teamMemberCounts.some(team =>
      team.member_count !== expectedMembershipCounts.get(team.team_id)
    ) ||
    plan.preservedTeamXP.some(previous =>
      verifiedPlan.preservedTeamXP.find(current => current.team_id === previous.team_id)?.total_xp !==
        previous.total_xp
    );
  if (verificationFailed) {
    throw new Error('La verificación posterior detectó membresías, contadores o XP inconsistentes.');
  }
  console.log(JSON.stringify({
    verifiedTeams: verifiedPlan.teamMemberCounts.length,
    verifiedMemberships: verifiedTeamMemberships.filter(item => item.is_active === true).length,
    preservedTeamXP: verifiedPlan.preservedTeamXP,
    conflicts: verifiedPlan.conflicts
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
