import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  type UserCredential
} from 'firebase/auth';
import { FEATURE_FLAGS } from '../config/features';
import { auth, db, usersCollection } from '../config/firebase';
import { accessCfService } from './access-cf.service';
import type { Invitation, CreateInvitationData } from '../types/invitation.types';
import type { UserRole } from '../types/user.types';
import { worldService } from './world.service';

const invitationsCollection = collection(db, 'invitations');
const legacyEnrollmentsCollection = collection(db, 'enrollments');
const INVITATION_LIFETIME_DAYS = 14;
const MAX_INVITATION_LIFETIME_DAYS = 30;

export interface CreatedInvitation {
  invitation: Invitation;
  url: string;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function createToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token)
  );
  return Array.from(new Uint8Array(digest), value =>
    value.toString(16).padStart(2, '0')
  ).join('');
}

function currentActor(): { uid: string; email: string } {
  const currentUser = auth.currentUser;
  const email = currentUser?.email ? normalizeEmail(currentUser.email) : '';
  if (!currentUser || !email) {
    throw new Error('Inicia sesión con una cuenta de correo para gestionar invitaciones.');
  }
  return { uid: currentUser.uid, email };
}

function toInvitation(id: string, data: Record<string, unknown>): Invitation {
  return { ...data, id } as Invitation;
}

function invitationUrl(token: string): string {
  return new URL(`/invitacion/${token}`, window.location.origin).toString();
}

export const invitationService = {
  async create(data: CreateInvitationData): Promise<CreatedInvitation> {
    const actor = currentActor();
    const email = normalizeEmail(data.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Ingresa un correo válido para la invitación.');
    }
    if (data.role !== 'estudiante' && data.role !== 'docente') {
      throw new Error('El rol de la invitación no es válido.');
    }

    const expiresInDays = data.expires_in_days ?? INVITATION_LIFETIME_DAYS;
    if (
      !Number.isInteger(expiresInDays) ||
      expiresInDays < 1 ||
      expiresInDays > MAX_INVITATION_LIFETIME_DAYS
    ) {
      throw new Error(`La invitación debe vencer entre 1 y ${MAX_INVITATION_LIFETIME_DAYS} días.`);
    }

    if (FEATURE_FLAGS.USE_CF_INVITATIONS) {
      const created = await accessCfService.createInvitation({
        email,
        role: data.role,
        ...(data.role === 'docente' ? { worldId: data.world_id } : { courseId: data.course_id }),
        expiresInDays
      });
      return {
        invitation: {
          id: created.invitationId,
          email,
          role: data.role,
          world_id: created.worldId,
          ...(created.courseId ? { course_id: created.courseId } : {}),
          created_by: actor.uid,
          created_at: Timestamp.now(),
          expires_at: Timestamp.fromMillis(created.expiresAtMs),
          status: 'pending'
        } as Invitation,
        url: invitationUrl(created.token)
      };
    }

    const isAdmin = await this.isAdmin(actor.uid);
    if (data.role === 'docente' && !isAdmin) {
      throw new Error('Solo Admin puede invitar docentes.');
    }

    let worldId: string;
    let courseId: string | undefined;
    let courseName: string | undefined;
    if (data.role === 'docente') {
      const world = await worldService.getById(data.world_id);
      if (!world || world.is_active !== true) {
        throw new Error('El mundo no existe o está inactivo.');
      }
      worldId = data.world_id;
    } else {
      const courseSnapshot = await getDoc(doc(db, 'courses', data.course_id));
      if (!courseSnapshot.exists() || courseSnapshot.data().is_active !== true) {
        throw new Error('El curso no existe o está inactivo.');
      }
      const course = courseSnapshot.data();
      if (
        !isAdmin &&
        course.docente_id !== actor.uid
      ) {
        throw new Error('Solo puedes invitar estudiantes a tus cursos.');
      }
      worldId = course.world_id;
      courseId = data.course_id;
      courseName = course.name;
    }

    const existingUser = await getDocs(query(usersCollection, where('email', '==', email)));
    if (!existingUser.empty) {
      const existingRole = existingUser.docs[0].data().role as UserRole;
      if (existingRole !== data.role) {
        throw new Error(
          `Esta cuenta ya tiene el rol ${existingRole}; no se puede cambiar el rol global mediante una invitación.`
        );
      }
    }
    const ownInvitations = await getDocs(isAdmin
      ? query(invitationsCollection)
      : query(invitationsCollection, where('created_by', '==', actor.uid))
    );
    if (ownInvitations.docs.some(invitation => {
      const current = invitation.data();
      return current.email === email &&
        current.role === data.role &&
        current.world_id === worldId &&
        current.course_id === courseId &&
        current.status === 'pending' &&
        current.expires_at.toMillis() > Date.now();
    })) {
      throw new Error(data.role === 'docente'
        ? 'Ya existe una invitación pendiente para este correo y mundo.'
        : 'Ya existe una invitación pendiente para este correo y curso.');
    }

    const token = createToken();
    const tokenHash = await hashToken(token);
    const invitationRef = doc(invitationsCollection, tokenHash);
    const expiresAt = Timestamp.fromDate(
      new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
    );
    const invitationData = {
      email,
      role: data.role,
      world_id: worldId,
      ...(courseId ? { course_id: courseId, course_name: courseName } : {}),
      created_by: actor.uid,
      created_at: serverTimestamp(),
      expires_at: expiresAt,
      status: 'pending'
    };
    await setDoc(invitationRef, invitationData);

    return {
      invitation: {
        id: tokenHash,
        ...invitationData,
        created_at: Timestamp.now()
      } as Invitation,
      url: invitationUrl(token)
    };
  },

  async isAdmin(userId: string): Promise<boolean> {
    const user = await getDoc(doc(usersCollection, userId));
    return user.exists() && user.data().role === 'admin';
  },

  async listForCurrentUser(): Promise<Invitation[]> {
    const actor = currentActor();
    const admin = await this.isAdmin(actor.uid);
    const snapshot = await getDocs(admin
      ? query(invitationsCollection)
      : query(invitationsCollection, where('created_by', '==', actor.uid))
    );
    return snapshot.docs
      .map(invitation => toInvitation(invitation.id, invitation.data()))
      .sort((left, right) => right.created_at.toMillis() - left.created_at.toMillis());
  },

  async revoke(invitationId: string): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_INVITATIONS) {
      await accessCfService.revokeInvitation(invitationId);
      return;
    }

    const actor = currentActor();
    const invitationRef = doc(invitationsCollection, invitationId);
    await runTransaction(db, async transaction => {
      const invitation = await transaction.get(invitationRef);
      if (!invitation.exists()) {
        throw new Error('No se encontró la invitación.');
      }
      if (invitation.data().status !== 'pending') {
        throw new Error('Solo se pueden revocar invitaciones pendientes.');
      }
      transaction.update(invitationRef, {
        status: 'revoked',
        revoked_by: actor.uid,
        revoked_at: serverTimestamp(),
        updated_at: serverTimestamp()
      });
    });
  },

  async getForCurrentUser(token: string): Promise<Invitation> {
    const actor = currentActor();
    const tokenHash = await hashToken(token);
    const invitationRef = doc(invitationsCollection, tokenHash);
    const snapshot = await getDoc(invitationRef);
    if (!snapshot.exists()) {
      throw new Error('El enlace de invitación no es válido o fue revocado.');
    }
    const invitation = toInvitation(snapshot.id, snapshot.data());
    if (invitation.email !== actor.email) {
      throw new Error(`Esta invitación está dirigida a ${invitation.email}. Inicia sesión con ese correo.`);
    }
    if (invitation.status === 'revoked') {
      throw new Error('Esta invitación fue revocada.');
    }
    if (invitation.expires_at.toMillis() <= Date.now()) {
      throw new Error('Esta invitación venció. Solicita un nuevo enlace.');
    }
    if (
      invitation.status === 'accepted' &&
      invitation.accepted_by !== actor.uid
    ) {
      throw new Error('Esta invitación ya fue utilizada por otra cuenta.');
    }
    return invitation;
  },

  async authenticateAndAccept(
    token: string,
    credentials: { email: string; password: string; name?: string; createAccount: boolean }
  ): Promise<{ credential: UserCredential; invitation: Invitation }> {
    const normalizedEmail = normalizeEmail(credentials.email);
    const credential = credentials.createAccount
      ? await createUserWithEmailAndPassword(
          auth,
          normalizedEmail,
          credentials.password
        )
      : await signInWithEmailAndPassword(
          auth,
          normalizedEmail,
          credentials.password
        );
    const invitation = await this.getForCurrentUser(token);
    await this.accept(token, credentials.name?.trim() || '');
    return { credential, invitation };
  },

  async accept(token: string, name: string): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_INVITATIONS) {
      await accessCfService.acceptInvitation(token, name);
      return;
    }

    const actor = currentActor();
    const tokenHash = await hashToken(token);
    const invitationRef = doc(invitationsCollection, tokenHash);
    const userRef = doc(usersCollection, actor.uid);

    await runTransaction(db, async transaction => {
      const [invitationSnapshot, userSnapshot] = await Promise.all([
        transaction.get(invitationRef),
        transaction.get(userRef)
      ]);
      if (!invitationSnapshot.exists()) {
        throw new Error('El enlace de invitación no existe.');
      }
      const invitation = invitationSnapshot.data();
      if (invitation.email !== actor.email) {
        throw new Error(`Esta invitación está dirigida a ${invitation.email}.`);
      }
      if (invitation.status === 'accepted') {
        if (invitation.accepted_by === actor.uid) return;
        throw new Error('Esta invitación ya fue utilizada por otra cuenta.');
      }
      if (invitation.status !== 'pending' || invitation.expires_at.toMillis() <= Date.now()) {
        throw new Error('La invitación está revocada o vencida.');
      }

      const expectedRole = invitation.role as Exclude<UserRole, 'admin'>;
      const courseId = typeof invitation.course_id === 'string'
        ? invitation.course_id
        : undefined;
      let userData: Record<string, unknown>;
      if (userSnapshot.exists()) {
        userData = userSnapshot.data();
        if (userData.role !== expectedRole) {
          throw new Error(
            `Tu cuenta ya tiene el rol ${String(userData.role)}; no es posible aceptar una invitación de otro rol global.`
          );
        }
      } else {
        if (name.trim().length < 2) {
          throw new Error('Ingresa tu nombre para crear el perfil.');
        }
        userData = {
          email: actor.email,
          name: name.trim(),
          role: expectedRole,
          world_id: invitation.world_id,
          invitation_id: tokenHash,
          ...(expectedRole === 'estudiante'
            ? { invitation_course_id: courseId }
            : { invitation_world_id: invitation.world_id }),
          is_active: true,
          xp_total: 0,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp()
        };
      }

      const worldRef = doc(db, 'worlds', invitation.world_id);
      const worldMembershipRef = doc(
        db,
        'worlds',
        invitation.world_id,
        'members',
        actor.uid
      );
      const courseMembershipRef = doc(
        db,
        'course_memberships',
        actor.uid,
        'courses',
        courseId ?? '__no_course__'
      );
      const [worldSnapshot, worldMembershipSnapshot, courseMembershipSnapshot] =
        await Promise.all([
          transaction.get(worldRef),
          transaction.get(worldMembershipRef),
          courseId
            ? transaction.get(courseMembershipRef)
            : Promise.resolve(null)
        ]);
      if (!worldSnapshot.exists() || worldSnapshot.data().is_active !== true) {
        throw new Error('El mundo de esta invitación ya no está activo.');
      }

      if (!userSnapshot.exists()) {
        transaction.set(userRef, userData);
      }

      const worldMembershipData = {
        user_id: actor.uid,
        world_id: invitation.world_id,
        role: expectedRole,
        is_active: true,
        last_invitation_id: tokenHash,
        created_at: worldMembershipSnapshot.data()?.created_at ?? serverTimestamp(),
        updated_at: serverTimestamp()
      };
      if (worldMembershipSnapshot.exists()) {
        if (worldMembershipSnapshot.data().role !== expectedRole) {
          throw new Error('Existe una membresía inactiva o con un rol incompatible en este mundo.');
        }
        transaction.update(worldMembershipRef, {
          is_active: true,
          last_invitation_id: tokenHash,
          updated_at: serverTimestamp()
        });
      } else {
        transaction.set(worldMembershipRef, worldMembershipData);
      }

      if (expectedRole === 'estudiante') {
        if (!courseId || !courseMembershipSnapshot) {
          throw new Error('La invitación de estudiante debe indicar un curso.');
        }
        const now = serverTimestamp();
        transaction.set(courseMembershipRef, {
          user_id: actor.uid,
          course_id: courseId,
          invitation_id: tokenHash,
          is_active: true,
          enrolled_at: courseMembershipSnapshot.data()?.enrolled_at ?? now,
          updated_at: now
        }, { merge: true });
        transaction.set(doc(legacyEnrollmentsCollection), {
          user_id: actor.uid,
          course_id: courseId,
          world_id: invitation.world_id,
          role: expectedRole,
          invitation_id: tokenHash,
          is_active: true,
          enrolled_at: now,
          updated_at: now
        });
      }

      transaction.update(invitationRef, {
        status: 'accepted',
        accepted_by: actor.uid,
        accepted_at: serverTimestamp(),
        updated_at: serverTimestamp()
      });
    });
  }
};
