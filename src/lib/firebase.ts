import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, type User } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';

const firebaseConfig = {
	apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY,
	authDomain: import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN,
	projectId: import.meta.env.PUBLIC_FIREBASE_PROJECT_ID,
	storageBucket: import.meta.env.PUBLIC_FIREBASE_STORAGE_BUCKET,
	messagingSenderId: import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
	appId: import.meta.env.PUBLIC_FIREBASE_APP_ID,
};

export const firebaseEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let app: FirebaseApp | undefined;
if (firebaseEnabled) {
	app = getApps()[0] ?? initializeApp(firebaseConfig);
}

export const auth = app ? getAuth(app) : undefined;
export const db = app ? getFirestore(app) : undefined;

export function watchAuthState(callback: (user: User | null) => void) {
	if (!auth) {
		callback(null);
		return () => {};
	}
	return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle() {
	if (!auth) throw new Error('Firebase is not configured.');
	await signInWithPopup(auth, new GoogleAuthProvider());
}

export async function signOutOfGoogle() {
	if (!auth) return;
	await signOut(auth);
}

export async function loadCloudData<T>(uid: string): Promise<T | undefined> {
	if (!db) return undefined;
	const snap = await getDoc(doc(db, 'users', uid));
	return snap.exists() ? (snap.data() as T) : undefined;
}

export async function saveCloudData<T extends Record<string, unknown>>(uid: string, data: T) {
	if (!db) return;
	await setDoc(doc(db, 'users', uid), data, { merge: true });
}
