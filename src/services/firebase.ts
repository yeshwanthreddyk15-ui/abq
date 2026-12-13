import { getApp, type FirebaseApp } from '@react-native-firebase/app';
import { getAuth, type Auth } from '@react-native-firebase/auth';
import { getFirestore, type Firestore } from '@react-native-firebase/firestore';

export const USERS_COLLECTION = 'users';
export const RESERVATIONS_COLLECTION = 'reservations';

/**
 * Returns the default Firebase App configured via native google-services.json.
 */
export function getFirebaseApp(): FirebaseApp {
  return getApp();
}

/**
 * Returns the Firebase Auth instance for the default app.
 */
export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}

/**
 * Returns the Cloud Firestore instance for the default app.
 */
export function getFirestoreDb(): Firestore {
  return getFirestore(getFirebaseApp());
}
