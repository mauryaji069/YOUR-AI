import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  QueryDocumentSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { DocumentData } from 'firebase/firestore';
import {
  ChatMessage,
  ConversationRecord,
  FIELD_LIMITS,
  Language,
  SolverMode,
  SvgProjectRecord,
  UserPreferences,
  UserProfile,
} from '../types';
import { BoundedTtlCache } from '../utils/resilience';
import { db, handleFirestoreError, OperationType } from './firebase';

const convListCache = new BoundedTtlCache<ConversationRecord[]>({
  maxSize: 20,
  defaultTtlMs: 30_000,
});
const svgListCache = new BoundedTtlCache<SvgProjectRecord[]>({
  maxSize: 20,
  defaultTtlMs: 30_000,
});

export interface PaginatedResult<T> {
  items: T[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function clamp(str: string, max: number): string {
  return str.slice(0, max);
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  language: 'en',
  voiceEnabled: true,
  voiceRate: 1.0,
  autoSpeak: false,
  defaultMode: 'general',
  showSuggestedPrompts: true,
  typographyMode: 'student',
};

// ---- User Profile (transactional to prevent duplicate multi-tab create races) ----
export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) {
        const data = snap.data();
        return {
          uid: user.uid,
          displayName: String(data.displayName ?? user.displayName ?? ''),
          email: String(data.email ?? user.email ?? ''),
          photoURL: String(data.photoURL ?? user.photoURL ?? ''),
          theme: data.theme === 'dark' ? 'dark' : 'light',
          language: data.language === 'hi' ? 'hi' : 'en',
          voiceEnabled: Boolean(data.voiceEnabled ?? true),
          voiceRate:
            typeof data.voiceRate === 'number'
              ? Math.min(2, Math.max(0.5, data.voiceRate))
              : 1.0,
          autoSpeak: Boolean(data.autoSpeak ?? false),
          defaultMode: (data.defaultMode as SolverMode) ?? 'general',
          showSuggestedPrompts: Boolean(data.showSuggestedPrompts ?? true),
          typographyMode: DEFAULT_PREFERENCES.typographyMode,
          createdAt: toMillis(data.createdAt),
          updatedAt: toMillis(data.updatedAt),
        };
      }

      const payload = {
        uid: clamp(user.uid, FIELD_LIMITS.ID_MAX),
        displayName: clamp(user.displayName ?? '', FIELD_LIMITS.DISPLAY_NAME_MAX),
        email: clamp(user.email ?? '', FIELD_LIMITS.EMAIL_MAX),
        photoURL: clamp(user.photoURL ?? '', FIELD_LIMITS.PHOTO_URL_MAX),
        theme: DEFAULT_PREFERENCES.theme,
        language: DEFAULT_PREFERENCES.language,
        voiceEnabled: DEFAULT_PREFERENCES.voiceEnabled,
        voiceRate: DEFAULT_PREFERENCES.voiceRate,
        autoSpeak: DEFAULT_PREFERENCES.autoSpeak,
        defaultMode: DEFAULT_PREFERENCES.defaultMode,
        showSuggestedPrompts: DEFAULT_PREFERENCES.showSuggestedPrompts,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(ref, payload);
      return {
        uid: payload.uid,
        displayName: payload.displayName,
        email: payload.email,
        photoURL: payload.photoURL,
        ...DEFAULT_PREFERENCES,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: Partial<UserPreferences> & { displayName?: string }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (prefs.displayName !== undefined) {
    updatePayload.displayName = clamp(prefs.displayName, FIELD_LIMITS.DISPLAY_NAME_MAX);
  }
  if (prefs.theme !== undefined) updatePayload.theme = prefs.theme;
  if (prefs.language !== undefined) updatePayload.language = prefs.language;
  if (prefs.voiceEnabled !== undefined) updatePayload.voiceEnabled = prefs.voiceEnabled;
  if (prefs.voiceRate !== undefined) {
    updatePayload.voiceRate = Math.min(2, Math.max(0.5, Number(prefs.voiceRate) || 1));
  }
  if (prefs.autoSpeak !== undefined) updatePayload.autoSpeak = prefs.autoSpeak;
  if (prefs.defaultMode !== undefined) updatePayload.defaultMode = prefs.defaultMode;
  if (prefs.showSuggestedPrompts !== undefined) {
    updatePayload.showSuggestedPrompts = prefs.showSuggestedPrompts;
  }

  try {
    await updateDoc(ref, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Conversations (with cursor pagination & short bounded cache) ----
export async function listConversationsPage(
  uid: string,
  pageSize: number = 50,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<ConversationRecord>> {
  const path = `users/${uid}/conversations`;
  const safePageSize = Math.min(100, Math.max(1, Math.floor(pageSize)));
  try {
    const baseConstraints = [
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(safePageSize + 1),
    ];
    const q = query(collection(db, 'users', uid, 'conversations'), ...baseConstraints);
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > safePageSize;
    const docs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
    const items = docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'New Chat'),
        mode: (data.mode as SolverMode) ?? 'general',
        language: (data.language === 'hi' ? 'hi' : 'en') as Language,
        messageCount: typeof data.messageCount === 'number' ? data.messageCount : 0,
        lastMessagePreview: String(data.lastMessagePreview ?? ''),
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      };
    });
    return {
      items,
      lastCursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listConversations(uid: string): Promise<ConversationRecord[]> {
  const cached = convListCache.get(uid);
  if (cached) return cached;
  const page = await listConversationsPage(uid, 50);
  convListCache.set(uid, page.items);
  return page.items;
}

export async function createConversation(
  uid: string,
  conv: {
    id: string;
    title: string;
    mode: SolverMode;
    language: Language;
    lastMessagePreview?: string;
    messageCount?: number;
  }
): Promise<ConversationRecord> {
  const path = `users/${uid}/conversations/${conv.id}`;
  const ref = doc(db, 'users', uid, 'conversations', conv.id);
  const title = clamp(conv.title.trim() || 'New Chat', FIELD_LIMITS.TITLE_MAX);
  const preview = clamp(conv.lastMessagePreview ?? '', FIELD_LIMITS.PREVIEW_MAX);
  const messageCount = Math.min(5000, Math.max(0, Math.floor(conv.messageCount ?? 0)));

  try {
    await setDoc(ref, {
      id: conv.id,
      ownerId: uid,
      title,
      mode: conv.mode,
      language: conv.language,
      messageCount,
      lastMessagePreview: preview,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    convListCache.delete(uid);
    const now = Date.now();
    return {
      id: conv.id,
      ownerId: uid,
      title,
      mode: conv.mode,
      language: conv.language,
      messageCount,
      lastMessagePreview: preview,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameConversation(
  uid: string,
  conversationId: string,
  title: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  const clean = clamp(title.trim() || 'Untitled Chat', FIELD_LIMITS.TITLE_MAX);
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      title: clean,
      updatedAt: serverTimestamp(),
    });
    convListCache.delete(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateConversationSummary(
  uid: string,
  conversationId: string,
  data: {
    title: string;
    mode: SolverMode;
    language: Language;
    messageCount: number;
    lastMessagePreview: string;
  }
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      title: clamp(data.title.trim() || 'New Chat', FIELD_LIMITS.TITLE_MAX),
      mode: data.mode,
      language: data.language,
      messageCount: Math.min(5000, Math.max(0, Math.floor(data.messageCount))),
      lastMessagePreview: clamp(data.lastMessagePreview, FIELD_LIMITS.PREVIEW_MAX),
      updatedAt: serverTimestamp(),
    });
    convListCache.delete(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversation(
  uid: string,
  conversationId: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    // Delete subcollection messages in bounded chunks (up to 5 batches × 100 = 500 msgs)
    // so long conversations don't leave orphaned documents behind.
    const msgsCol = collection(db, 'users', uid, 'conversations', conversationId, 'messages');
    for (let chunk = 0; chunk < 5; chunk += 1) {
      const msgsQuery = query(msgsCol, where('ownerId', '==', uid), limit(100));
      const msgsSnap = await getDocs(msgsQuery);
      if (msgsSnap.empty) break;
      const batch = writeBatch(db);
      msgsSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (msgsSnap.size < 100) break;
    }
    await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
    convListCache.delete(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllConversations(uid: string): Promise<void> {
  convListCache.delete(uid);
  const convs = await listConversations(uid);
  for (const conv of convs) {
    await deleteConversation(uid, conv.id);
  }
  convListCache.delete(uid);
}

// ---- Messages (with cursor pagination helper) ----
export async function listMessagesPage(
  uid: string,
  conversationId: string,
  pageSize: number = 100,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PaginatedResult<ChatMessage>> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  const safePageSize = Math.min(200, Math.max(1, Math.floor(pageSize)));
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(safePageSize + 1)
    );
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > safePageSize;
    const docs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
    const items = docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        conversationId: String(data.conversationId ?? conversationId),
        role: (data.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
        content: String(data.content ?? ''),
        attachmentName: String(data.attachmentName ?? ''),
        attachmentMimeType: String(data.attachmentMimeType ?? ''),
        mode: (data.mode as SolverMode) ?? 'general',
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      };
    });
    return {
      items,
      lastCursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listMessages(
  uid: string,
  conversationId: string
): Promise<ChatMessage[]> {
  const page = await listMessagesPage(uid, conversationId, 100);
  return page.items;
}

export async function saveMessage(
  uid: string,
  msg: {
    id: string;
    conversationId: string;
    role: 'user' | 'assistant';
    content: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    mode: SolverMode;
  }
): Promise<void> {
  const path = `users/${uid}/conversations/${msg.conversationId}/messages/${msg.id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'conversations', msg.conversationId, 'messages', msg.id),
      {
        id: msg.id,
        ownerId: uid,
        conversationId: msg.conversationId,
        role: msg.role,
        content: clamp(msg.content, FIELD_LIMITS.CONTENT_MAX),
        attachmentName: clamp(msg.attachmentName ?? '', FIELD_LIMITS.ATTACHMENT_NAME_MAX),
        attachmentMimeType: clamp(
          msg.attachmentMimeType ?? '',
          FIELD_LIMITS.ATTACHMENT_MIME_MAX
        ),
        mode: msg.mode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMessageContent(
  uid: string,
  conversationId: string,
  messageId: string,
  content: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}/messages/${messageId}`;
  try {
    await updateDoc(
      doc(db, 'users', uid, 'conversations', conversationId, 'messages', messageId),
      {
        content: clamp(content, FIELD_LIMITS.CONTENT_MAX),
        updatedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Editable Layered SVG Projects (with bounded TTL read cache) ----
export async function listSvgProjects(uid: string): Promise<SvgProjectRecord[]> {
  const cached = svgListCache.get(uid);
  if (cached) return cached;
  const path = `users/${uid}/svgProjects`;
  try {
    const q = query(
      collection(db, 'users', uid, 'svgProjects'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'Untitled Vector'),
        prompt: String(data.prompt ?? ''),
        svgContent: String(data.svgContent ?? ''),
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      };
    });
    svgListCache.set(uid, items);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSvgProject(
  uid: string,
  project: { id: string; title: string; prompt: string; svgContent: string },
  exists: boolean
): Promise<void> {
  const path = `users/${uid}/svgProjects/${project.id}`;
  const ref = doc(db, 'users', uid, 'svgProjects', project.id);
  const title = clamp(project.title.trim() || 'Untitled Vector', FIELD_LIMITS.TITLE_MAX);
  const prompt = clamp(project.prompt, FIELD_LIMITS.SVG_PROMPT_MAX);
  const svgContent = clamp(project.svgContent, FIELD_LIMITS.SVG_CONTENT_MAX);

  try {
    if (exists) {
      await updateDoc(ref, {
        title,
        prompt,
        svgContent,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: project.id,
        ownerId: uid,
        title,
        prompt,
        svgContent,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    svgListCache.delete(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSvgProject(uid: string, projectId: string): Promise<void> {
  const path = `users/${uid}/svgProjects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'svgProjects', projectId));
    svgListCache.delete(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
