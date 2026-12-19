import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/firebase';
import type { AppSettings, BookmarkItem, LastReadPosition } from '@/src/types/noor';

export interface SyncedPreferencesPayload {
  theme: 'dark' | 'light';
  quranFontSize: number;
  mushafNightMode: boolean;
  defaultReciterId: string;
  dailyPageGoal: number;
  lastSurahNumber?: number;
  lastAyahNumber?: number;
  lastSurahName?: string;
  lastPage?: number;
  tasbeehTotal?: number;
  khatmahCompletedCount?: number;
}

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const inFlightProfiles = new Map<string, Promise<void>>();

function truncateUtf8(input: string, maxBytes: number): string {
  const str = input.trim();
  if (!textEncoder) return str.slice(0, maxBytes);
  if (textEncoder.encode(str).length <= maxBytes) return str;
  let result = '';
  let bytes = 0;
  for (const char of str) {
    const charBytes = textEncoder.encode(char).length;
    if (bytes + charBytes > maxBytes) break;
    result += char;
    bytes += charBytes;
  }
  return result.trim();
}

export function toFirestoreBookmarkId(rawId: string): string {
  return rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

function safeDisplayName(user: User): string {
  const raw = (user.displayName || user.email?.split('@')[0] || 'مستخدم نور').trim();
  return truncateUtf8(raw, 110) || 'مستخدم نور';
}

export async function upsertUserProfile(user: User): Promise<void> {
  if (!user.emailVerified || !user.email) return;

  const existingPromise = inFlightProfiles.get(user.uid);
  if (existingPromise) return existingPromise;

  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = safeDisplayName(user);
  const email = truncateUtf8(user.email, 160);
  const photoURL =
    user.photoURL && user.photoURL.length <= 500 ? user.photoURL : undefined;

  let currentOp: OperationType = OperationType.WRITE;

  const task = (async () => {
    try {
      await runTransaction(db, async (tx) => {
        currentOp = OperationType.GET;
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          currentOp = OperationType.CREATE;
          const payload: Record<string, unknown> = {
            uid: user.uid,
            displayName,
            email,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (photoURL) payload.photoURL = photoURL;
          tx.set(ref, payload);
        } else {
          const data = snap.data();
          const nameChanged = data.displayName !== displayName;
          const photoChanged = Boolean(photoURL) && data.photoURL !== photoURL;
          if (!nameChanged && !photoChanged) return;

          currentOp = OperationType.UPDATE;
          const updatePayload: Record<string, unknown> = {
            displayName,
            updatedAt: serverTimestamp(),
          };
          if (photoURL) updatePayload.photoURL = photoURL;
          tx.update(ref, updatePayload);
        }
      });
    } catch (err) {
      handleFirestoreError(err, currentOp, userPath);
    } finally {
      inFlightProfiles.delete(user.uid);
    }
  })();

  inFlightProfiles.set(user.uid, task);
  return task;
}

export async function saveCloudPreferences(
  user: User,
  prefs: SyncedPreferencesPayload
): Promise<void> {
  if (!user.emailVerified) return;
  const prefPath = `users/${user.uid}/preferences/main`;
  const ref = doc(db, 'users', user.uid, 'preferences', 'main');

  const cleanFontSize = Math.max(18, Math.min(56, Number(prefs.quranFontSize) || 28));
  const cleanGoal = Math.max(1, Math.min(100, Number(prefs.dailyPageGoal) || 4));
  const cleanReciter = truncateUtf8(prefs.defaultReciterId || 'alafasy', 64) || 'alafasy';

  const payload: Record<string, unknown> = {
    uid: user.uid,
    theme: prefs.theme === 'light' ? 'light' : 'dark',
    quranFontSize: cleanFontSize,
    mushafNightMode: Boolean(prefs.mushafNightMode),
    defaultReciterId: cleanReciter,
    dailyPageGoal: cleanGoal,
    updatedAt: serverTimestamp(),
  };

  if (
    typeof prefs.lastSurahNumber === 'number' &&
    prefs.lastSurahNumber >= 1 &&
    prefs.lastSurahNumber <= 114
  ) {
    payload.lastSurahNumber = prefs.lastSurahNumber;
  }
  if (
    typeof prefs.lastAyahNumber === 'number' &&
    prefs.lastAyahNumber >= 1 &&
    prefs.lastAyahNumber <= 286
  ) {
    payload.lastAyahNumber = prefs.lastAyahNumber;
  }
  if (typeof prefs.lastSurahName === 'string' && prefs.lastSurahName.trim()) {
    payload.lastSurahName = truncateUtf8(prefs.lastSurahName, 95);
  }
  if (typeof prefs.lastPage === 'number' && prefs.lastPage >= 1 && prefs.lastPage <= 604) {
    payload.lastPage = prefs.lastPage;
  }
  if (typeof prefs.tasbeehTotal === 'number' && prefs.tasbeehTotal >= 0) {
    payload.tasbeehTotal = Math.min(100000000, Math.floor(prefs.tasbeehTotal));
  }
  if (typeof prefs.khatmahCompletedCount === 'number' && prefs.khatmahCompletedCount >= 0) {
    payload.khatmahCompletedCount = Math.min(10000, Math.floor(prefs.khatmahCompletedCount));
  }

  let currentOp: OperationType = OperationType.WRITE;

  try {
    await runTransaction(db, async (tx) => {
      currentOp = OperationType.GET;
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        currentOp = OperationType.CREATE;
        tx.set(ref, payload);
      } else {
        currentOp = OperationType.UPDATE;
        const updatePayload = { ...payload };
        delete updatePayload.uid;
        tx.update(ref, updatePayload);
      }
    });
  } catch (err) {
    handleFirestoreError(err, currentOp, prefPath);
  }
}

export async function loadCloudPreferences(
  user: User
): Promise<{
  settingsPatch?: Partial<AppSettings>;
  lastRead?: LastReadPosition;
  dailyPageGoal?: number;
  tasbeehTotal?: number;
  khatmahCompletedCount?: number;
} | null> {
  if (!user.emailVerified) return null;
  const prefPath = `users/${user.uid}/preferences/main`;
  const ref = doc(db, 'users', user.uid, 'preferences', 'main');

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const d = snap.data();

    const settingsPatch: Partial<AppSettings> = {};
    if (d.theme === 'dark' || d.theme === 'light') settingsPatch.theme = d.theme;
    if (typeof d.quranFontSize === 'number') settingsPatch.quranFontSize = d.quranFontSize;
    if (typeof d.mushafNightMode === 'boolean') settingsPatch.mushafNightMode = d.mushafNightMode;
    if (typeof d.defaultReciterId === 'string') settingsPatch.defaultReciterId = d.defaultReciterId;

    let lastRead: LastReadPosition | undefined;
    if (
      typeof d.lastSurahNumber === 'number' &&
      typeof d.lastAyahNumber === 'number' &&
      typeof d.lastSurahName === 'string' &&
      typeof d.lastPage === 'number'
    ) {
      lastRead = {
        surahNumber: d.lastSurahNumber,
        ayahNumber: d.lastAyahNumber,
        surahName: d.lastSurahName,
        page: d.lastPage,
        updatedAt: Date.now(),
      };
    }

    return {
      settingsPatch,
      lastRead,
      dailyPageGoal: typeof d.dailyPageGoal === 'number' ? d.dailyPageGoal : undefined,
      tasbeehTotal: typeof d.tasbeehTotal === 'number' ? d.tasbeehTotal : undefined,
      khatmahCompletedCount:
        typeof d.khatmahCompletedCount === 'number' ? d.khatmahCompletedCount : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, prefPath);
  }
}

export async function loadCloudBookmarks(user: User): Promise<BookmarkItem[]> {
  if (!user.emailVerified) return [];
  const colPath = `users/${user.uid}/bookmarks`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'bookmarks'),
      where('uid', '==', user.uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: `${d.surahNumber}:${d.ayahNumber}`,
        surahNumber: Number(d.surahNumber) || 1,
        ayahNumber: Number(d.ayahNumber) || 1,
        surahName: String(d.surahName || ''),
        text: String(d.text || ''),
        createdAt:
          typeof d.createdAt?.toMillis === 'function' ? d.createdAt.toMillis() : Date.now(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function addCloudBookmark(user: User, item: BookmarkItem): Promise<void> {
  if (!user.emailVerified) return;
  const docId = toFirestoreBookmarkId(item.id);
  const path = `users/${user.uid}/bookmarks/${docId}`;
  const ref = doc(db, 'users', user.uid, 'bookmarks', docId);
  let currentOp: OperationType = OperationType.CREATE;
  try {
    await runTransaction(db, async (tx) => {
      currentOp = OperationType.GET;
      const snap = await tx.get(ref);
      if (snap.exists()) return;
      currentOp = OperationType.CREATE;
      tx.set(ref, {
        uid: user.uid,
        surahNumber: Math.max(1, Math.min(114, item.surahNumber)),
        ayahNumber: Math.max(1, Math.min(286, item.ayahNumber)),
        surahName: truncateUtf8(item.surahName, 95) || 'سورة',
        text: truncateUtf8(item.text, 1900) || 'آية',
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, currentOp, path);
  }
}

export async function removeCloudBookmark(user: User, rawId: string): Promise<void> {
  if (!user.emailVerified) return;
  const docId = toFirestoreBookmarkId(rawId);
  const path = `users/${user.uid}/bookmarks/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
