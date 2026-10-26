import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { 
  getFirestore, 
  collection, 
  Timestamp,
  serverTimestamp 
} from "firebase/firestore";
import type { 
  CollectionReference, 
  DocumentData 
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication
export const auth = getAuth(app);

// Initialize Firestore
export const db = getFirestore(app);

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
