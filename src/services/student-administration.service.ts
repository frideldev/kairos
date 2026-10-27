import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where
} from 'firebase/firestore';
import { auth, db, usersCollection } from '../config/firebase';
import type { Enrollment } from '../types/enrollment.types';
import type { User } from '../types/user.types';
import type { WorldMembership } from '../types/world-membership.types';

const enrollmentsCollection = collection(db, 'enrollments');
const auditCollection = collection(db, 'student_association_audit');

export interface StudentAssociationAudit {
  id: string;
  user_id: string;
  actor_uid: string;
  entity_type: 'world_membership' | 'course_enrollment';
  entity_id: string;
  action: 'activated' | 'deactivated';
  reason: string;
  world_id?: string;
  course_id?: string;
  changed_at: { toDate: () => Date } | null;
}

export interface StudentAdministrationData {
  students: User[];
  worldMemberships: WorldMembership[];
  enrollments: Enrollment[];
  duplicateEnrollmentUserIds: string[];
}

function requireAuthenticatedActor(): string {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) {
    throw new Error('Inicia sesión para cambiar la asociación.');
  }
  return actorUid;
}

function requireReason(reason: string): string {
  const normalizedReason = reason.trim();
  if (normalizedReason.length < 3) {
    throw new Error('Indica un motivo de al menos 3 caracteres para registrar el cambio.');
  }
  return normalizedReason;
}

function writeAudit(
  actorUid: string,
  userId: string,
  entityType: StudentAssociationAudit['entity_type'],
  entityId: string,
  action: StudentAssociationAudit['action'],
  reason: string,
  relatedId: string
) {
  const auditRef = doc(auditCollection);
  return {
    ref: auditRef,
    data: {
      user_id: userId,
      actor_uid: actorUid,
      entity_type: entityType,
      entity_id: entityId,
      action,
      reason,
      ...(entityType === 'world_membership'
        ? { world_id: relatedId }
        : { course_id: relatedId }),
      changed_at: serverTimestamp()
    }
  };
}

export const studentAdministrationService = {
  async getOverview(): Promise<StudentAdministrationData> {
    const [usersSnapshot, membershipsSnapshot, enrollmentsSnapshot, canonicalSnapshot] =
      await Promise.all([
        getDocs(query(usersCollection, where('role', '==', 'estudiante'))),
        getDocs(collectionGroup(db, 'members')),
        getDocs(enrollmentsCollection),
        getDocs(collectionGroup(db, 'courses'))
      ]);

    const worldMemberships = membershipsSnapshot.docs.flatMap(member => {
      const worldRef = member.ref.parent.parent;
      if (worldRef?.parent.id !== 'worlds' || member.data().role !== 'estudiante') {
        return [];
      }
      return [{
        ...member.data(),
        id: `${worldRef.id}/${member.id}`
      } as WorldMembership];
    });
    const legacyEnrollments = enrollmentsSnapshot.docs.map(enrollment => ({
        id: enrollment.id,
        ...enrollment.data()
      } as Enrollment));
    const canonicalEnrollments = canonicalSnapshot.docs.flatMap(enrollment => {
        if (enrollment.ref.parent.parent?.parent.id !== 'course_memberships') {
          return [];
        }
        return [{
          ...enrollment.data(),
          id: enrollment.id
        } as Enrollment];
        });
    const activeLegacyCounts = new Map<string, number>();
    legacyEnrollments.filter(enrollment => enrollment.is_active).forEach(enrollment => {
      const key = `${enrollment.user_id}/${enrollment.course_id}`;
      activeLegacyCounts.set(key, (activeLegacyCounts.get(key) ?? 0) + 1);
    });
    const duplicateEnrollmentUserIds = [...activeLegacyCounts]
      .filter(([, count]) => count > 1)
      .map(([key]) => key.split('/')[0]);
    const enrollmentByAssociation = new Map<string, Enrollment>();
    [...legacyEnrollments, ...canonicalEnrollments].forEach(enrollment => {
      const key = `${enrollment.user_id}/${enrollment.course_id}`;
      const previous = enrollmentByAssociation.get(key);
      const enrollmentIsCanonical = enrollment.id === enrollment.course_id;
      const previousIsCanonical = previous?.id === previous?.course_id;
      if (
        !previous ||
        (enrollment.is_active && !previous.is_active) ||
        (enrollment.is_active === previous.is_active &&
          enrollmentIsCanonical && !previousIsCanonical)
      ) {
        enrollmentByAssociation.set(key, enrollment);
      }
    });

    return {
      students: usersSnapshot.docs.map(user => ({
        id: user.id,
        ...user.data()
      } as User)),
      worldMemberships,
      enrollments: [...enrollmentByAssociation.values()],
      duplicateEnrollmentUserIds
    };
  },

  async getAuditHistory(userId: string): Promise<StudentAssociationAudit[]> {
    const snapshot = await getDocs(query(
      auditCollection,
      where('user_id', '==', userId)
    ));
    return snapshot.docs
      .map(entry => ({ id: entry.id, ...entry.data() } as StudentAssociationAudit))
      .sort((left, right) =>
        (right.changed_at?.toDate().getTime() ?? 0) -
        (left.changed_at?.toDate().getTime() ?? 0)
      );
  },

  async setWorldMembershipActive(
    userId: string,
    worldId: string,
    isActive: boolean,
    reason: string
  ): Promise<void> {
    const actorUid = requireAuthenticatedActor();
    const normalizedReason = requireReason(reason);
    const membershipRef = doc(db, 'worlds', worldId, 'members', userId);
    const audit = writeAudit(
      actorUid,
      userId,
      'world_membership',
      `${worldId}/${userId}`,
      isActive ? 'activated' : 'deactivated',
      normalizedReason,
      worldId
    );

    await runTransaction(db, async transaction => {
      const membership = await transaction.get(membershipRef);
      if (isActive) {
        const [user, world] = await Promise.all([
          transaction.get(doc(usersCollection, userId)),
          transaction.get(doc(db, 'worlds', worldId))
        ]);
        if (!user.exists() || user.data().role !== 'estudiante') {
          throw new Error('No se encontró un perfil de estudiante válido.');
        }
        if (!world.exists() || world.data().is_active !== true) {
          throw new Error('Solo se puede agregar estudiantes a mundos activos.');
        }
      }
      if (!membership.exists()) {
        if (!isActive) {
          throw new Error('No existe la membresía que se intenta desactivar.');
        }
        transaction.set(membershipRef, {
          user_id: userId,
          world_id: worldId,
          role: 'estudiante',
          is_active: true,
          last_admin_audit_id: audit.ref.id,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp()
        });
      } else {
        if (membership.data().role !== 'estudiante') {
          throw new Error('La asociación seleccionada no pertenece a una membresía de estudiante.');
        }
        if (membership.data().is_active === isActive) {
          throw new Error('La membresía ya tiene ese estado.');
        }
        transaction.update(membershipRef, {
          is_active: isActive,
          last_admin_audit_id: audit.ref.id,
          updated_at: serverTimestamp()
        });
      }
      transaction.set(audit.ref, audit.data);
    });
  },

  async setCourseEnrollmentActive(
    userId: string,
    courseId: string,
    isActive: boolean,
    reason: string
  ): Promise<void> {
    const actorUid = requireAuthenticatedActor();
    const actorSnapshot = await getDoc(doc(usersCollection, actorUid));
    if (isActive && actorSnapshot.data()?.role !== 'admin') {
      throw new Error('Solo Admin puede reactivar matrículas; el docente propietario solo puede retirar estudiantes de su curso.');
    }
    const normalizedReason = requireReason(reason);
    const membershipRef = doc(db, 'course_memberships', userId, 'courses', courseId);
    const audit = writeAudit(
      actorUid,
      userId,
      'course_enrollment',
      `${userId}/${courseId}`,
      isActive ? 'activated' : 'deactivated',
      normalizedReason,
      courseId
    );
    const courseRef = doc(db, 'courses', courseId);
    const userRef = doc(usersCollection, userId);
    const activeLegacyQuery = query(
      enrollmentsCollection,
      where('user_id', '==', userId),
      where('course_id', '==', courseId),
      where('is_active', '==', true)
    );
    const activeLegacySnapshot = await getDocs(activeLegacyQuery);

    await runTransaction(db, async transaction => {
      const [membership, course, user] = await Promise.all([
        transaction.get(membershipRef),
        transaction.get(courseRef),
        transaction.get(userRef)
      ]);
      const legacyEnrollments = await Promise.all(
        activeLegacySnapshot.docs.map(enrollment => transaction.get(enrollment.ref))
      );

      if (!user.exists() || user.data().role !== 'estudiante') {
        throw new Error('No se encontró un perfil de estudiante válido.');
      }
      if (!course.exists() || course.data().is_active !== true) {
        throw new Error('Solo se puede matricular a estudiantes en cursos activos.');
      }

      const worldMembershipRef = doc(
        db,
        'worlds',
        course.data().world_id,
        'members',
        userId
      );
      const worldMembership = await transaction.get(worldMembershipRef);
      if (isActive && (!worldMembership.exists() ||
          worldMembership.data().is_active !== true ||
          worldMembership.data().role !== 'estudiante')) {
        throw new Error('Agrega primero al estudiante como miembro activo del mundo del curso.');
      }

      const hasActiveLegacy = legacyEnrollments.some(enrollment =>
        enrollment.exists() && enrollment.data().is_active === true
      );
      const alreadyActive = membership.data()?.is_active === true || hasActiveLegacy;
      if (alreadyActive === isActive) {
        throw new Error(isActive
          ? 'El estudiante ya tiene una matrícula activa en este curso.'
          : 'No existe una matrícula activa para desactivar.');
      }

      const now = serverTimestamp();
      if (isActive) {
        transaction.set(membershipRef, {
          user_id: userId,
          course_id: courseId,
          is_active: true,
          last_admin_audit_id: audit.ref.id,
          enrolled_at: membership.data()?.enrolled_at ?? now,
          updated_at: now
        });
        if (!hasActiveLegacy) {
          transaction.set(doc(enrollmentsCollection), {
            user_id: userId,
            course_id: courseId,
            is_active: true,
            last_admin_audit_id: audit.ref.id,
            enrolled_at: now,
            updated_at: now
          });
        }
      } else {
        if (membership.exists()) {
          transaction.update(membershipRef, {
            is_active: false,
            last_admin_audit_id: audit.ref.id,
            updated_at: now
          });
        } else {
          transaction.set(membershipRef, {
            user_id: userId,
            course_id: courseId,
            is_active: false,
            last_admin_audit_id: audit.ref.id,
            enrolled_at: now,
            updated_at: now
          });
        }
        legacyEnrollments.forEach(enrollment => {
          if (!enrollment.exists() || enrollment.data().is_active !== true) return;
          transaction.update(enrollment.ref, {
            is_active: false,
            last_admin_audit_id: audit.ref.id,
            updated_at: now
          });
        });
      }

      transaction.set(audit.ref, audit.data);
    });
  }
};
