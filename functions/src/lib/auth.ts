import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { db } from './firebase-admin';

export type UserRole = 'admin' | 'docente' | 'estudiante';

export interface AuthenticatedCaller {
  uid: string;
  role: UserRole;
  worldId: string | null;
}

function isUserRole(value: unknown): value is UserRole {
  return value === 'admin' || value === 'docente' || value === 'estudiante';
}

export function requireAuth(request: CallableRequest<unknown>): string {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Autenticación requerida');
  }
  return request.auth.uid;
}

export async function getCallerContext(request: CallableRequest<unknown>): Promise<AuthenticatedCaller> {
  const uid = requireAuth(request);
  const token = request.auth?.token;

  if (isUserRole(token?.role)) {
    const claimWorldId = typeof token.worldId === 'string' && token.worldId.length > 0
      ? token.worldId
      : null;
    return { uid, role: token.role, worldId: claimWorldId };
  }

  const userSnapshot = await db.collection('users').doc(uid).get();
  if (!userSnapshot.exists) {
    throw new HttpsError('permission-denied', 'Perfil de usuario no encontrado');
  }

  const data = userSnapshot.data();
  if (data?.is_active === false) {
    throw new HttpsError('permission-denied', 'Cuenta de usuario inactiva');
  }
  if (!isUserRole(data?.role)) {
    throw new HttpsError('permission-denied', 'Rol de usuario no válido');
  }

  return {
    uid,
    role: data.role,
    worldId: typeof data.world_id === 'string' && data.world_id.length > 0 ? data.world_id : null
  };
}

export async function requireRole(
  request: CallableRequest<unknown>,
  allowedRoles: readonly UserRole[]
): Promise<AuthenticatedCaller> {
  const caller = await getCallerContext(request);
  if (!allowedRoles.includes(caller.role)) {
    throw new HttpsError('permission-denied', 'No tienes permisos para ejecutar esta acción');
  }
  return caller;
}
