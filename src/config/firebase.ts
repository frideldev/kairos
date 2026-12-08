import { connectFirestoreEmulator, getFirestore, collection, Timestamp, serverTimestamp } from 'firebase/firestore';
import type { CollectionReference, DocumentData } from 'firebase/firestore';
import app from './firebase-app';
import { auth } from './firebase-auth';

export { auth };

// Initialize Firestore
export const db = getFirestore(app);

export const isFirestoreEmulatorEnabled =
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

if (isFirestoreEmulatorEnabled) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

// Collection references
export const worldsCollection = collection(db, 'worlds') as CollectionReference<DocumentData>;
export const usersCollection = collection(db, 'users') as CollectionReference<DocumentData>;
export const coursesCollection = collection(db, 'courses') as CollectionReference<DocumentData>;
export const missionsCollection = collection(db, 'missions') as CollectionReference<DocumentData>;
export const tasksCollection = collection(db, 'tasks') as CollectionReference<DocumentData>;
export const progressCollection = collection(db, 'progress') as CollectionReference<DocumentData>;
export const syndicatesCollection = collection(db, 'syndicates') as CollectionReference<DocumentData>;
export const badgesCollection = collection(db, 'badges') as CollectionReference<DocumentData>;
export const stagesCollection = collection(db, 'stages') as CollectionReference<DocumentData>;

// Timestamp helpers
export { Timestamp, serverTimestamp };

export const toTimestamp = (date: Date | Timestamp): Timestamp => {
  return date instanceof Timestamp ? date : Timestamp.fromDate(date);
};

export const toDate = (timestamp: Timestamp | null | undefined): Date | null => {
  return timestamp ? timestamp.toDate() : null;
};

export default app;
