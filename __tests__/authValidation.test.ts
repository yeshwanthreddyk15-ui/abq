jest.mock('@react-native-firebase/app', () => ({
  getApp: jest.fn(() => ({ name: '[DEFAULT]' })),
}));
jest.mock('@react-native-firebase/auth', () => ({
  getAuth: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  onAuthStateChanged: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  updateProfile: jest.fn(),
}));
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  doc: jest.fn(),
  getDoc: jest.fn(),
  serverTimestamp: jest.fn(),
  setDoc: jest.fn(),
}));

import {
  mapFirebaseError,
} from '../src/services/authService';
import {
  validateEmail,
  validateFullName,
  validateOptionalPhone,
  validatePassword,
} from '../src/utils';

describe('validation helpers', () => {
  it('validates email addresses', () => {
    expect(validateEmail('')).toBe('Email address is required.');
    expect(validateEmail('not-an-email')).toBe('Enter a valid email address.');
    expect(validateEmail('guest@example.com')).toBeUndefined();
  });

  it('validates passwords', () => {
    expect(validatePassword('')).toBe('Password is required.');
    expect(validatePassword('12345')).toBe(
      'Password must be at least 6 characters.',
    );
    expect(validatePassword('123456')).toBeUndefined();
  });

  it('validates full names and optional phones', () => {
    expect(validateFullName(' ')).toBe('Full name is required.');
    expect(validateFullName('A')).toBe('Name must be at least 2 characters.');
    expect(validateFullName('Aarav Sharma')).toBeUndefined();

    expect(validateOptionalPhone('')).toBeUndefined();
    expect(validateOptionalPhone('123')).toBe(
      'Enter a valid phone number or leave blank.',
    );
    expect(validateOptionalPhone('+1 202 555 0100')).toBeUndefined();
  });
});

describe('mapFirebaseError', () => {
  it('maps known Firebase Auth and Firestore error codes', () => {
    expect(mapFirebaseError({ code: 'auth/invalid-credential' })).toBe(
      'Incorrect email or password. Please try again.',
    );
    expect(mapFirebaseError({ code: 'auth/email-already-in-use' })).toBe(
      'An account with this email already exists.',
    );
    expect(mapFirebaseError({ code: 'firestore/permission-denied' })).toBe(
      'Firestore permission denied. Check your Firestore security rules.',
    );
  });
});
