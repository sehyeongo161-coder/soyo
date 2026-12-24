import { getApps } from "firebase/app";
import {
  initializeAuth, getAuth, indexedDBLocalPersistence, browserLocalPersistence,
  onAuthStateChanged, signInWithEmailAndPassword, signOut,
} from "firebase/auth";

// 둘이 함께 쓰는 공용 계정. 메일을 받을 수 없는 예약 도메인이라 재설정 메일로 빼앗길 수 없다.
// 이 주소는 비밀이 아니며, 접근은 비밀번호와 Firestore 규칙이 막는다.
const SHARED_EMAIL = "soyo@example.com";
let auth = null;

export async function startAuth(app, onChange) {
  try {
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  } catch {
    auth = getAuth(app);
  }
  await auth.authStateReady();
  onChange(!!auth.currentUser);
  return onAuthStateChanged(auth, (user) => onChange(!!user));
}
export async function signIn(password) {
  if (!auth) auth = getAuth(getApps()[0]);
  await signInWithEmailAndPassword(auth, SHARED_EMAIL, password);
}
export async function signOutDevice() {
  if (auth) await signOut(auth);
}
