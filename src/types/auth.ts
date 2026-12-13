export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  photoUri?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  royalPoints?: number;
  role: 'member';
  createdAt?: unknown;
  updatedAt?: unknown;
  lastLoginAt?: unknown;
}

export interface UpdateAccountPayload {
  email: string;
  phone?: string;
  photoUri?: string | null;
  emailVerified?: boolean;
  phoneVerified?: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthSession {
  uid: string;
  email: string | null;
  displayName: string | null;
  profile: UserProfile | null;
}
