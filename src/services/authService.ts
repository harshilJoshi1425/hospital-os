import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, getSecondaryAuth, isFirebaseConfigured } from '../firebase/config';
import { AuthSession, UserRole } from '../types';

export const AUTH_DOMAIN = 'cancercarefoundationrajkot.org';

export interface RoleRecord {
  role: UserRole | 'device';
  bedId?: string;
  nodeId?: string;
  email?: string;
}

export const normalizeBedToken = (value: string): string => {
  const clean = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const digits = clean.replace(/\D/g, '');
  return digits ? String(parseInt(digits, 10)) : clean;
};

export const bedEmail = (bedId: string): string =>
  `bed${bedId.padStart(2, '0')}@family.${AUTH_DOMAIN}`;

export const deviceEmail = (nodeId: string): string =>
  `esp32-${nodeId.toLowerCase()}@device.${AUTH_DOMAIN}`;

/** Firebase Email/Password requires >= 6 characters; short 4-digit bed PINs are safely prefixed. */
export const toFirebaseBedPassword = (pin: string): string => {
  const trimmed = pin.trim() || '1234';
  return trimmed.length >= 6 ? trimmed : `CCF-${trimmed}`;
};

export const resolveLoginEmail = (role: UserRole, identifier: string): string => {
  const raw = identifier.trim().toLowerCase();
  if (raw.includes('@')) return raw;

  if (role === 'clinical') {
    if (raw === 'doctor' || raw === 'nurse' || raw === 'clinical' || raw === 'staff') {
      return `clinical@${AUTH_DOMAIN}`;
    }
    return `${raw}@${AUTH_DOMAIN}`;
  }

  if (role === 'admin') {
    if (raw === 'admin' || raw === 'office' || raw === 'reception') {
      return `admin@${AUTH_DOMAIN}`;
    }
    return `${raw}@${AUTH_DOMAIN}`;
  }

  const token = normalizeBedToken(raw);
  return bedEmail(token || '1');
};

export const fetchUserRole = async (uid: string): Promise<RoleRecord | null> => {
  if (!db || !isFirebaseConfigured()) return null;
  const snap = await getDoc(doc(db, 'userRoles', uid));
  if (!snap.exists()) return null;
  const data = snap.data() as Record<string, unknown>;
  const role = data.role;
  if (role !== 'admin' && role !== 'clinical' && role !== 'family' && role !== 'device') {
    return null;
  }
  return {
    role,
    bedId: typeof data.bedId === 'string' ? data.bedId : undefined,
    nodeId: typeof data.nodeId === 'string' ? data.nodeId : undefined,
    email: typeof data.email === 'string' ? data.email : undefined,
  };
};

export const authService = {
  isAvailable: (): boolean => isFirebaseConfigured() && auth !== null && db !== null,

  getCurrentUser: (): User | null => auth?.currentUser ?? null,

  observeAuth: (callback: (user: User | null) => void): Unsubscribe | null => {
    if (!auth || !isFirebaseConfigured()) return null;
    return onAuthStateChanged(auth, callback);
  },

  signInRole: async (params: {
    role: UserRole;
    identifier: string;
    password: string;
    displayName: string;
    staffTitle?: string;
    expectedBedId?: string;
  }): Promise<AuthSession> => {
    if (!auth || !db || !isFirebaseConfigured()) {
      throw new Error('Firebase Authentication is not configured.');
    }

    const email = resolveLoginEmail(params.role, params.identifier);
    const credential =
      params.role === 'family' ? toFirebaseBedPassword(params.password) : params.password;

    const userCred = await signInWithEmailAndPassword(auth, email, credential);
    const roleRec = await fetchUserRole(userCred.user.uid);

    if (!roleRec || roleRec.role === 'device') {
      await signOut(auth);
      throw new Error(
        'This account is missing a valid HospitalOS portal role. Ask Admin to run setup:auth.'
      );
    }

    if (roleRec.role !== params.role) {
      await signOut(auth);
      throw new Error(
        `This credential belongs to the ${roleRec.role.toUpperCase()} portal, not ${params.role.toUpperCase()}.`
      );
    }

    const bedId = params.role === 'family' ? roleRec.bedId || params.expectedBedId : undefined;
    if (params.role === 'family' && params.expectedBedId && bedId !== params.expectedBedId) {
      await signOut(auth);
      throw new Error('Bed assignment mismatch on this credential.');
    }

    return {
      role: params.role,
      displayName: params.displayName,
      bedId,
      staffTitle: params.staffTitle,
    };
  },

  signOut: async (): Promise<void> => {
    if (!auth) return;
    await signOut(auth);
  },

  /**
   * Provisions or updates a bed's Family Portal Firebase Auth password without signing out
   * the currently logged-in Admin or Clinical staff member.
   */
  syncBedFamilyAccount: async (
    bedId: string,
    newPin: string,
    previousPin?: string
  ): Promise<{ ok: boolean; reason?: string }> => {
    if (!db || !auth?.currentUser) {
      return { ok: false, reason: 'No authenticated staff session' };
    }
    const secAuth = getSecondaryAuth();
    if (!secAuth) return { ok: false, reason: 'Secondary auth unavailable' };

    const email = bedEmail(bedId);
    const newPass = toFirebaseBedPassword(newPin);
    const oldCandidates = Array.from(
      new Set([
        toFirebaseBedPassword(previousPin || '1234'),
        toFirebaseBedPassword('1234'),
        newPass,
      ])
    );

    try {
      let targetUid: string | null = null;
      try {
        const created = await createUserWithEmailAndPassword(secAuth, email, newPass);
        targetUid = created.user.uid;
      } catch (err: any) {
        if (err?.code !== 'auth/email-already-in-use') {
          throw err;
        }
        for (const candidate of oldCandidates) {
          try {
            const existing = await signInWithEmailAndPassword(secAuth, email, candidate);
            targetUid = existing.user.uid;
            if (candidate !== newPass) {
              await updatePassword(existing.user, newPass);
            }
            break;
          } catch {
            // Try next candidate PIN
          }
        }
      } finally {
        await signOut(secAuth).catch(() => {});
      }

      if (!targetUid) {
        return {
          ok: false,
          reason: `Could not verify previous PIN for ${email}. Run npm run setup:auth if out of sync.`,
        };
      }

      await setDoc(
        doc(db, 'userRoles', targetUid),
        {
          role: 'family',
          bedId,
          email,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return { ok: true };
    } catch (err: any) {
      console.error('[Auth] Failed to sync family account:', err);
      return { ok: false, reason: err?.message ?? 'Family auth sync failed' };
    }
  },
};
