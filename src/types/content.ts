export const PANEL_ORIGIN_ID = 'promptxo_admin_panel_v2' as const;

export const FIREBASE_PROJECT_ID = 'you-prompt-27a23' as const;
export const FIREBASE_STORAGE_BUCKET = 'you-prompt-27a23.firebasestorage.app' as const;

export const DEFAULT_HOME_CATEGORIES = [
  'Faceless',
  'Cartoon',
  'Finance',
  'Documentary',
] as const;

export const DEFAULT_IMAGE_CATEGORIES = [
  'Trending',
  'New',
  'Portrait',
  'Video',
] as const;

export type ContentTab = 'Post' | 'imagepost';

export interface VideoPostRecord {
  id: string;
  title: string;
  thumbnail: string;
  category: string;
  homeCategory: string;
  description: string;
  has2bean: boolean;
  StepsNumbers: '1 Step' | '2 Steps';
  step1title: string;
  step1description: string;
  step1prompt: string;
  step1toolname: string;
  step1toollink: string;
  step2title: string;
  step2description: string;
  step2prompt: string;
  step2toolname: string;
  step2toollink: string;
  createdAt: number;
  adminPanelSource?: string;
  collectionName: 'Post' | 'posts';
}

export interface VideoPostInput {
  title: string;
  thumbnail: string;
  category: string;
  description?: string;
  has2bean: boolean;
  step1title: string;
  step1description?: string;
  step1prompt: string;
  step1toolname: string;
  step1toollink: string;
  step2title?: string;
  step2description?: string;
  step2prompt?: string;
  step2toolname?: string;
  step2toollink?: string;
}

export interface ImagePostRecord {
  id: string;
  imagetitle: string;
  imageprompt: string;
  thumbnail: string;
  category: string;
  categoryforall: string;
  categoryfornew: string;
  categoryfortrending: string;
  imagetoolname: string;
  imagetoollink: string;
  createdAt: number;
  adminPanelSource?: string;
  collectionName: 'imagepost' | 'imageposts';
}

export interface ImagePostInput {
  imagetitle?: string;
  imageprompt: string;
  thumbnail: string;
  category: string;
  imagetoolname?: string;
  imagetoollink?: string;
}

export interface CategorySuggestions {
  homeCategories: string[];
  imageCategories: string[];
}

export function isOwnedByThisPanel(adminPanelSource?: string): boolean {
  return adminPanelSource === PANEL_ORIGIN_ID;
}
