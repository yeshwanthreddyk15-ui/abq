import { NativeModules } from 'react-native';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateEmail,
  updateProfile,
  verifyBeforeUpdateEmail,
  type User,
} from '@react-native-firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from '@react-native-firebase/firestore';
import type {
  LoginPayload,
  RegisterPayload,
  UpdateAccountPayload,
  UserProfile,
} from '../types';
import {
  getFirebaseAuth,
  getFirestoreDb,
  USERS_COLLECTION,
} from './firebase';
import { INITIAL_ROYAL_POINTS } from './paymentService';

interface FirebaseErrorLike {
  code?: string;
  message?: string;
}

/**
 * Maps Firebase Auth and Firestore error codes to human-readable messages.
 */
export function mapFirebaseError(error: unknown): string {
  const err = error as FirebaseErrorLike | null;
  const code = err?.code ?? '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    case 'firestore/permission-denied':
    case 'permission-denied':
      return 'Firestore permission denied. Check your Firestore security rules.';
    case 'firestore/unavailable':
    case 'unavailable':
      return 'Firestore is temporarily unavailable. Please try again shortly.';
    default:
      return err?.message?.trim() || 'Something went wrong. Please try again.';
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function buildUserDocRef(uid: string) {
  return doc(getFirestoreDb(), USERS_COLLECTION, uid);
}

/**
 * Registers a new user with Firebase Email/Password Auth and stores their profile in Firestore.
 */
export async function registerWithEmail(
  payload: RegisterPayload,
): Promise<UserProfile> {
  const fullName = payload.fullName.trim();
  const email = normalizeEmail(payload.email);
  const phone = payload.phone?.trim() ?? '';

  const auth = getFirebaseAuth();
  const credential = await createUserWithEmailAndPassword(
    auth,
    email,
    payload.password,
  );

  await updateProfile(credential.user, { displayName: fullName });

  const profileData: UserProfile = {
    uid: credential.user.uid,
    fullName,
    email,
    phone,
    emailVerified: Boolean(payload.emailVerified),
    phoneVerified: Boolean(phone && payload.phoneVerified),
    royalPoints: INITIAL_ROYAL_POINTS,
    role: 'member',
  };

  await setDoc(buildUserDocRef(credential.user.uid), {
    ...profileData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  });

  return profileData;
}

/**
 * Signs in an existing user with Email/Password Auth and syncs their Firestore profile.
 */
export async function loginWithEmail(
  payload: LoginPayload,
): Promise<UserProfile> {
  const email = normalizeEmail(payload.email);
  const auth = getFirebaseAuth();
  const credential = await signInWithEmailAndPassword(
    auth,
    email,
    payload.password,
  );

  const user = credential.user;
  const userRef = buildUserDocRef(user.uid);
  const existingSnapshot = await getDoc(userRef);
  const existingData = existingSnapshot.exists()
    ? (existingSnapshot.data() as Partial<UserProfile> | undefined)
    : undefined;

  const syncedProfile: UserProfile = {
    uid: user.uid,
    fullName:
      existingData?.fullName?.trim() ||
      user.displayName?.trim() ||
      email.split('@')[0] ||
      'Guest',
    email: existingData?.email || user.email || email,
    phone: existingData?.phone ?? '',
    emailVerified: existingData?.emailVerified ?? Boolean(user.emailVerified),
    phoneVerified: existingData?.phoneVerified ?? Boolean(user.phoneNumber),
    royalPoints:
      typeof existingData?.royalPoints === 'number'
        ? Math.max(0, Math.floor(existingData.royalPoints))
        : INITIAL_ROYAL_POINTS,
    ...(existingData?.photoUri ? { photoUri: existingData.photoUri } : {}),
    role: existingData?.role ?? 'member',
  };

  await setDoc(
    userRef,
    {
      ...syncedProfile,
      ...(existingSnapshot.exists() ? {} : { createdAt: serverTimestamp() }),
      updatedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    },
    { merge: true },
  );

  return syncedProfile;
}

/**
 * Fetches the user profile document from Firestore for a given UID.
 */
export async function fetchUserProfile(
  uid: string,
): Promise<UserProfile | null> {
  const snapshot = await getDoc(buildUserDocRef(uid));
  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data() as Partial<UserProfile> | undefined;
  return {
    uid,
    fullName: data?.fullName?.trim() || 'Guest',
    email: data?.email ?? '',
    phone: data?.phone ?? '',
    photoUri: data?.photoUri || undefined,
    emailVerified: data?.emailVerified ?? false,
    phoneVerified: data?.phoneVerified ?? false,
    royalPoints:
      typeof data?.royalPoints === 'number'
        ? Math.max(0, Math.floor(data.royalPoints))
        : INITIAL_ROYAL_POINTS,
    role: data?.role ?? 'member',
    createdAt: data?.createdAt,
    updatedAt: data?.updatedAt,
    lastLoginAt: data?.lastLoginAt,
  };
}

/**
 * Opens Android gallery/photo picker via native ProfilePhotoModule and returns a persisted file URI,
 * or null if the user cancelled selection.
 */
export async function pickProfilePhoto(): Promise<string | null> {
  const nativePicker = NativeModules.ProfilePhotoModule as
    | { pickProfilePhoto?: () => Promise<string> }
    | undefined;
  if (!nativePicker?.pickProfilePhoto) {
    throw new Error(
      'Photo picker is unavailable. Rebuild the app to enable profile photos.',
    );
  }
  try {
    const uri = await nativePicker.pickProfilePhoto();
    return uri || null;
  } catch (error) {
    const code = (error as FirebaseErrorLike | null)?.code;
    if (code === 'CANCELLED') {
      return null;
    }
    throw error;
  }
}

/**
 * Updates the user's contact email (Gmail), phone number, and profile photo URI
 * in Firestore (and Firebase Auth when applicable).
 */
export async function updateUserAccountDetails(
  currentProfile: UserProfile,
  payload: UpdateAccountPayload,
): Promise<{ profile: UserProfile; notice?: string }> {
  const nextEmail = normalizeEmail(payload.email);
  const nextPhone = payload.phone?.trim() ?? '';
  const nextPhotoUri =
    payload.photoUri === null
      ? undefined
      : payload.photoUri ?? currentProfile.photoUri;
  let notice: string | undefined;

  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;

  if (currentUser) {
    if (nextPhotoUri !== currentProfile.photoUri && typeof updateProfile === 'function') {
      await updateProfile(currentUser, {
        photoURL: nextPhotoUri ?? null,
      }).catch(() => {});
    }

    const currentAuthEmail = normalizeEmail(
      currentUser.email || currentProfile.email || '',
    );
    if (nextEmail && nextEmail !== currentAuthEmail) {
      try {
        if (typeof updateEmail === 'function') {
          await updateEmail(currentUser, nextEmail);
        }
      } catch (error) {
        const code = (error as FirebaseErrorLike | null)?.code ?? '';
        if (code === 'auth/operation-not-allowed') {
          if (typeof verifyBeforeUpdateEmail === 'function') {
            await verifyBeforeUpdateEmail(currentUser, nextEmail).catch(
              () => {},
            );
          }
          notice = `Verification link sent to ${nextEmail}. Contact Gmail & details updated in your profile.`;
        } else if (code === 'auth/requires-recent-login') {
          notice =
            'Gmail & phone saved to your ABQ profile. Sign out and back in if you also want to change your login email.';
        } else {
          throw new Error(mapFirebaseError(error));
        }
      }
    }
  }

  const nextEmailVerified =
    payload.emailVerified ?? currentProfile.emailVerified ?? false;
  const nextPhoneVerified = nextPhone
    ? payload.phoneVerified ?? currentProfile.phoneVerified ?? false
    : false;

  const nextProfile: UserProfile = {
    ...currentProfile,
    email: nextEmail,
    phone: nextPhone,
    photoUri: nextPhotoUri,
    emailVerified: nextEmailVerified,
    phoneVerified: nextPhoneVerified,
  };

  await setDoc(
    buildUserDocRef(currentProfile.uid),
    {
      email: nextEmail,
      phone: nextPhone,
      photoUri: nextPhotoUri ?? null,
      emailVerified: nextEmailVerified,
      phoneVerified: nextPhoneVerified,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  return { profile: nextProfile, notice };
}

/**
 * Persists the user's updated Royal Points balance in Cloud Firestore.
 */
export async function updateUserRoyalPoints(
  uid: string,
  royalPoints: number,
): Promise<void> {
  if (!uid || uid === 'guest') {
    return;
  }
  await setDoc(
    buildUserDocRef(uid),
    {
      royalPoints: Math.max(0, Math.floor(royalPoints)),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

/**
 * Sends a Firebase password reset email.
 */
export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getFirebaseAuth(), normalizeEmail(email));
}

/**
 * Signs the current user out of Firebase Auth.
 */
export async function logoutUser(): Promise<void> {
  await signOut(getFirebaseAuth());
}

/**
 * Subscribes to Firebase Auth state changes and returns an unsubscribe callback.
 */
export function subscribeToAuthState(
  listener: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(getFirebaseAuth(), listener);
}
