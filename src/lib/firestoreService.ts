import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { auth, db, storage } from './firebase';
import {
  CategorySuggestions,
  DEFAULT_HOME_CATEGORIES,
  DEFAULT_IMAGE_CATEGORIES,
  ImagePostInput,
  ImagePostRecord,
  isOwnedByThisPanel,
  PANEL_ORIGIN_ID,
  VideoPostInput,
  VideoPostRecord,
} from '../types/content';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(
    error instanceof Error
      ? error.message
      : `Firestore ${operationType} failed at ${path ?? 'unknown path'}`,
  );
}

function resolveTimestampMs(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function pickFirstString(data: DocumentData, keys: string[], fallback = ''): string {
  for (const key of keys) {
    const val = data[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val;
    }
  }
  return fallback;
}

function pickFirstTimestampMs(data: DocumentData, keys: string[]): number {
  for (const key of keys) {
    const ms = resolveTimestampMs(data[key]);
    if (ms > 0) return ms;
  }
  return 0;
}

function mapVideoPostDoc(
  id: string,
  data: DocumentData,
  collectionName: 'Post' | 'posts',
): VideoPostRecord {
  const has2bean = Boolean(data.has2bean);
  const stepsLabel =
    data.StepsNumbers === '2 Steps' || has2bean ? '2 Steps' : '1 Step';

  const thumbnail = pickFirstString(data, [
    'thumbnail',
    'thumbUrl',
    'thumbnailUrl',
    'thumb',
    'previewUrl',
    'imageUrl',
  ]);
  const category = pickFirstString(
    data,
    ['category', 'homeCategory'],
    Array.isArray(data.categories) && typeof data.categories[0] === 'string'
      ? data.categories[0]
      : 'All',
  );

  return {
    id,
    title: pickFirstString(data, ['title', 'step1title'], 'Untitled Video Post'),
    thumbnail,
    category,
    homeCategory: asString(data.homeCategory, 'All'),
    description: asString(data.description),
    has2bean,
    StepsNumbers: stepsLabel,
    step1title: asString(data.step1title),
    step1description: pickFirstString(data, ['step1description', 'step1decription']),
    step1prompt: pickFirstString(data, ['step1prompt', 'description', 'text']),
    step1toolname: asString(data.step1toolname),
    step1toollink: asString(data.step1toollink),
    step2title: has2bean ? asString(data.step2title) : '',
    step2description: has2bean ? asString(data.step2description) : '',
    step2prompt: has2bean ? asString(data.step2prompt) : '',
    step2toolname: has2bean ? asString(data.step2toolname) : '',
    step2toollink: has2bean ? asString(data.step2toollink) : '',
    createdAt: pickFirstTimestampMs(data, [
      'createdAt',
      'createdTime',
      'createTime',
      'created_at',
      'timestamp',
      'date',
      'updatedAt',
    ]),
    adminPanelSource: asString(data.adminPanelSource) || undefined,
    collectionName,
  };
}

function resolveDisplayCategoryForImage(data: DocumentData): string {
  const trending = asString(data.categoryfortrending).trim();
  const catAll = asString(data.categoryforall).trim();
  const catNew = asString(data.categoryfornew).trim();
  const explicitCat = asString(data.category).trim();

  if (explicitCat) return explicitCat;
  if (catAll && catAll !== 'All') return catAll;
  if (trending) return trending;
  if (catNew && catNew !== 'All') return catNew;
  return 'All';
}

function mapImagePostDoc(
  id: string,
  data: DocumentData,
  collectionName: 'imagepost' | 'imageposts',
): ImagePostRecord {
  const thumbnail = pickFirstString(data, [
    'thumbnail',
    'thumbUrl',
    'thumbnailUrl',
    'thumb',
    'previewUrl',
    'imageUrl',
    'originalImageUrl',
  ]);

  return {
    id,
    imagetitle: pickFirstString(data, ['imagetitle', 'title'], ''),
    imageprompt: pickFirstString(data, ['imageprompt', 'prompt']),
    thumbnail,
    category: resolveDisplayCategoryForImage(data),
    categoryforall: asString(data.categoryforall, 'All'),
    categoryfornew: asString(data.categoryfornew, 'New'),
    categoryfortrending: asString(data.categoryfortrending),
    imagetoolname: asString(data.imagetoolname, 'Try in Gemini'),
    imagetoollink: asString(data.imagetoollink, 'https://gemini.google.com/app'),
    createdAt: pickFirstTimestampMs(data, [
      'createdAt',
      'createdTime',
      'createTime',
      'created_at',
      'timestamp',
      'date',
      'updatedAt',
    ]),
    adminPanelSource: asString(data.adminPanelSource) || undefined,
    collectionName,
  };
}

export async function fetchCategorySuggestions(): Promise<CategorySuggestions> {
  try {
    let snap = await getDoc(doc(db, 'Settings', 'categories'));
    if (!snap.exists()) {
      snap = await getDoc(doc(db, 'settings', 'categories'));
    }

    if (snap.exists()) {
      const data = snap.data();
      const homeCategories =
        Array.isArray(data.homeCategories) && data.homeCategories.length > 0
          ? Array.from(
              new Set(
                data.homeCategories
                  .filter((c): c is string => typeof c === 'string')
                  .map((c) => c.trim())
                  .filter((c) => c.length > 0),
              ),
            )
          : [...DEFAULT_HOME_CATEGORIES];

      const imageCategories =
        Array.isArray(data.imageCategories) && data.imageCategories.length > 0
          ? Array.from(
              new Set(
                data.imageCategories
                  .filter((c): c is string => typeof c === 'string')
                  .map((c) => c.trim())
                  .filter((c) => c.length > 0),
              ),
            )
          : [...DEFAULT_IMAGE_CATEGORIES];

      return { homeCategories, imageCategories };
    }
  } catch (error) {
    console.warn('Unable to read Settings/categories; using defaults.', error);
  }

  return {
    homeCategories: [...DEFAULT_HOME_CATEGORIES],
    imageCategories: [...DEFAULT_IMAGE_CATEGORIES],
  };
}

export function subscribeVideoPosts(
  onData: (posts: VideoPostRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  let primaryDocs: VideoPostRecord[] = [];
  let altDocs: VideoPostRecord[] = [];

  const emitMerged = () => {
    const merged = [...primaryDocs, ...altDocs].sort(
      (a, b) => b.createdAt - a.createdAt,
    );
    onData(merged);
  };

  const unsubPrimary = onSnapshot(
    query(collection(db, 'Post'), limit(500)),
    (snapshot) => {
      primaryDocs = snapshot.docs.map((d) =>
        mapVideoPostDoc(d.id, d.data(), 'Post'),
      );
      emitMerged();
    },
    (err) => {
      console.error('Firestore Error (Post list):', err);
      onError(err instanceof Error ? err : new Error('Failed to load Video Posts.'));
    },
  );

  const unsubAlt = onSnapshot(
    query(collection(db, 'posts'), limit(500)),
    (snapshot) => {
      altDocs = snapshot.docs.map((d) =>
        mapVideoPostDoc(d.id, d.data(), 'posts'),
      );
      emitMerged();
    },
    (err) => {
      console.warn('Firestore warning (posts collection):', err);
    },
  );

  return () => {
    unsubPrimary();
    unsubAlt();
  };
}

export async function fetchVideoPostsOnce(): Promise<VideoPostRecord[]> {
  try {
    const [primarySnap, altSnap] = await Promise.all([
      getDocs(query(collection(db, 'Post'), limit(500))),
      getDocs(query(collection(db, 'posts'), limit(500))).catch(() => null),
    ]);

    const primary = primarySnap.docs.map((d) =>
      mapVideoPostDoc(d.id, d.data(), 'Post'),
    );
    const alt = altSnap
      ? altSnap.docs.map((d) => mapVideoPostDoc(d.id, d.data(), 'posts'))
      : [];

    return [...primary, ...alt].sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'Post');
  }
}

function validateAndBuildVideoPayload(
  input: VideoPostInput,
  forUpdate: boolean,
): Record<string, unknown> {
  const title = input.title.trim();
  const thumbnail = input.thumbnail.trim();
  const category = input.category.trim();
  const description = input.description?.trim() ?? '';
  const step1title = input.step1title.trim();
  const step1description = input.step1description?.trim() ?? '';
  const step1prompt = input.step1prompt.trim();
  const step1toolname = input.step1toolname.trim();
  const step1toollink = input.step1toollink.trim();

  if (!title) throw new Error('Video post title is required.');
  if (!thumbnail) throw new Error('Thumbnail image URL or upload is required.');
  if (!category) throw new Error('Category is required.');
  if (!step1title) throw new Error('Step 1 title is required.');
  if (!step1prompt) throw new Error('Step 1 prompt is required.');

  const has2bean = Boolean(input.has2bean);
  let step2title = '';
  let step2description = '';
  let step2prompt = '';
  let step2toolname = '';
  let step2toollink = '';

  if (has2bean) {
    step2title = input.step2title?.trim() ?? '';
    step2description = input.step2description?.trim() ?? '';
    step2prompt = input.step2prompt?.trim() ?? '';
    step2toolname = input.step2toolname?.trim() ?? '';
    step2toollink = input.step2toollink?.trim() ?? '';

    if (!step2title) throw new Error('Step 2 title is required when 2-Step mode is enabled.');
    if (!step2prompt) throw new Error('Step 2 prompt is required when 2-Step mode is enabled.');
  }

  const payload: Record<string, unknown> = {
    title,
    thumbnail,
    category,
    homeCategory: 'All',
    description,
    has2bean,
    StepsNumbers: has2bean ? '2 Steps' : '1 Step',
    step1title,
    step1description,
    step1prompt,
    step1toolname,
    step1toollink,
    step2title,
    step2description,
    step2prompt,
    step2toolname,
    step2toollink,
    adminPanelSource: PANEL_ORIGIN_ID,
  };

  if (!forUpdate) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export async function createVideoPost(input: VideoPostInput): Promise<string> {
  const payload = validateAndBuildVideoPayload(input, false);
  try {
    const docRef = await addDoc(collection(db, 'Post'), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'Post');
  }
}

export async function updateVideoPostWithGuard(
  postId: string,
  collectionName: 'Post' | 'posts',
  input: VideoPostInput,
): Promise<void> {
  const path = `${collectionName}/${postId}`;
  const docRef = doc(db, collectionName, postId);

  let snapshot;
  try {
    snapshot = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapshot.exists()) {
    throw new Error('Video post no longer exists in Firestore.');
  }

  if (!isOwnedByThisPanel(snapshot.data()?.adminPanelSource)) {
    throw new Error(
      'Edit aborted: this post is protected because it was not created by this Admin Panel.',
    );
  }

  const payload = validateAndBuildVideoPayload(input, true);
  try {
    await updateDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVideoPostWithGuard(
  postId: string,
  collectionName: 'Post' | 'posts',
): Promise<void> {
  const path = `${collectionName}/${postId}`;
  const docRef = doc(db, collectionName, postId);

  let snapshot;
  try {
    snapshot = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapshot.exists()) {
    throw new Error('Video post no longer exists in Firestore.');
  }

  if (!isOwnedByThisPanel(snapshot.data()?.adminPanelSource)) {
    throw new Error(
      'Delete aborted: this post is protected because it was not created by this Admin Panel.',
    );
  }

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeImagePosts(
  onData: (posts: ImagePostRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  let primaryDocs: ImagePostRecord[] = [];
  let altDocs: ImagePostRecord[] = [];

  const emitMerged = () => {
    const merged = [...primaryDocs, ...altDocs].sort(
      (a, b) => b.createdAt - a.createdAt,
    );
    onData(merged);
  };

  const unsubPrimary = onSnapshot(
    query(collection(db, 'imagepost'), limit(500)),
    (snapshot) => {
      primaryDocs = snapshot.docs.map((d) =>
        mapImagePostDoc(d.id, d.data(), 'imagepost'),
      );
      emitMerged();
    },
    (err) => {
      console.error('Firestore Error (imagepost list):', err);
      onError(err instanceof Error ? err : new Error('Failed to load Image Posts.'));
    },
  );

  const unsubAlt = onSnapshot(
    query(collection(db, 'imageposts'), limit(500)),
    (snapshot) => {
      altDocs = snapshot.docs.map((d) =>
        mapImagePostDoc(d.id, d.data(), 'imageposts'),
      );
      emitMerged();
    },
    (err) => {
      console.warn('Firestore warning (imageposts collection):', err);
    },
  );

  return () => {
    unsubPrimary();
    unsubAlt();
  };
}

export async function fetchImagePostsOnce(): Promise<ImagePostRecord[]> {
  try {
    const [primarySnap, altSnap] = await Promise.all([
      getDocs(query(collection(db, 'imagepost'), limit(500))),
      getDocs(query(collection(db, 'imageposts'), limit(500))).catch(() => null),
    ]);

    const primary = primarySnap.docs.map((d) =>
      mapImagePostDoc(d.id, d.data(), 'imagepost'),
    );
    const alt = altSnap
      ? altSnap.docs.map((d) => mapImagePostDoc(d.id, d.data(), 'imageposts'))
      : [];

    return [...primary, ...alt].sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'imagepost');
  }
}

function mapCategoryToImagePostFields(category: string): {
  categoryforall: string;
  categoryfornew: string;
  categoryfortrending: string;
} {
  const trimmed = category.trim();
  if (trimmed === 'Trending') {
    return {
      categoryforall: 'All',
      categoryfornew: 'New',
      categoryfortrending: 'Trending',
    };
  }
  if (trimmed === 'New') {
    return {
      categoryforall: 'All',
      categoryfornew: 'New',
      categoryfortrending: '',
    };
  }
  if (trimmed === 'Portrait') {
    return {
      categoryforall: 'Portrait',
      categoryfornew: 'New',
      categoryfortrending: '',
    };
  }
  if (trimmed === 'Video') {
    return {
      categoryforall: 'All',
      categoryfornew: 'New',
      categoryfortrending: 'Video',
    };
  }
  return {
    categoryforall: trimmed || 'All',
    categoryfornew: 'New',
    categoryfortrending: '',
  };
}

function validateAndBuildImagePayload(
  input: ImagePostInput,
  forUpdate: boolean,
): Record<string, unknown> {
  const imagetitle = input.imagetitle?.trim() ?? '';
  const imageprompt = input.imageprompt.trim();
  const thumbnail = input.thumbnail.trim();
  const category = input.category.trim();
  const imagetoolname = input.imagetoolname?.trim() || 'Try in Gemini';
  const imagetoollink =
    input.imagetoollink?.trim() || 'https://gemini.google.com/app';

  if (!thumbnail) throw new Error('Thumbnail image URL or upload is required.');
  if (!imageprompt) throw new Error('Image prompt is required.');
  if (!category) throw new Error('Category is required.');

  const { categoryforall, categoryfornew, categoryfortrending } =
    mapCategoryToImagePostFields(category);

  const payload: Record<string, unknown> = {
    imagetitle,
    imageprompt,
    thumbnail,
    categoryforall,
    categoryfornew,
    categoryfortrending,
    imagetoolname,
    imagetoollink,
    adminPanelSource: PANEL_ORIGIN_ID,
  };

  if (!forUpdate) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export async function createImagePost(input: ImagePostInput): Promise<string> {
  const payload = validateAndBuildImagePayload(input, false);
  try {
    const docRef = await addDoc(collection(db, 'imagepost'), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'imagepost');
  }
}

export async function updateImagePostWithGuard(
  postId: string,
  collectionName: 'imagepost' | 'imageposts',
  input: ImagePostInput,
): Promise<void> {
  const path = `${collectionName}/${postId}`;
  const docRef = doc(db, collectionName, postId);

  let snapshot;
  try {
    snapshot = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapshot.exists()) {
    throw new Error('Image post no longer exists in Firestore.');
  }

  if (!isOwnedByThisPanel(snapshot.data()?.adminPanelSource)) {
    throw new Error(
      'Edit aborted: this image post is protected because it was not created by this Admin Panel.',
    );
  }

  const payload = validateAndBuildImagePayload(input, true);
  try {
    await updateDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteImagePostWithGuard(
  postId: string,
  collectionName: 'imagepost' | 'imageposts',
): Promise<void> {
  const path = `${collectionName}/${postId}`;
  const docRef = doc(db, collectionName, postId);

  let snapshot;
  try {
    snapshot = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapshot.exists()) {
    throw new Error('Image post no longer exists in Firestore.');
  }

  if (!isOwnedByThisPanel(snapshot.data()?.adminPanelSource)) {
    throw new Error(
      'Delete aborted: this image post is protected because it was not created by this Admin Panel.',
    );
  }

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function uploadImageToFirebaseStorage(
  file: File,
  folder: 'post' | 'imagepost',
  onProgress?: (percent: number) => void,
): Promise<string> {
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `${folder}/${Date.now()}_${sanitizedName}`;
  const storageRef = ref(storage, objectPath);
  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type || 'image/jpeg',
  });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      },
    );
  });
}
