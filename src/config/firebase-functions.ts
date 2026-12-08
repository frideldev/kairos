import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import app from './firebase-app';

const FUNCTIONS_REGION = import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1';

export const functions = getFunctions(app, FUNCTIONS_REGION);

if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}
