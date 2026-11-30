export type FamilyMember = '爸爸' | '妈妈' | '女儿';

export interface CityInfo {
  name: string;
  landmark: string;
  timezone: string;
  members: string;
}

export interface GaokaoConfig {
  targetDate: string;
  targetYear: number;
  currentGrade: string;
  stageStartDate: string;
  milestoneLabel: string;
}

export interface SiteConfig {
  siteTitle: string;
  subtitle: string;
  distanceKm: number;
  sameTimezoneNote: string;
  cities: {
    dalian: CityInfo;
    kl: CityInfo;
  };
  familyMembers: FamilyMember[];
  gaokao: GaokaoConfig;
  welcomeNote: string;
}

export type DiaryCategory = '晚霞' | '高尔夫' | '美食' | '日常' | '家书';

export interface DiaryPhoto {
  media: string;
  caption?: string;
}

export interface DiaryEntry {
  id: string;
  date: string;
  time: string;
  title: string;
  body: string;
  location: string;
  weather?: string;
  category: DiaryCategory;
  tags: string[];
  photos: DiaryPhoto[];
  pinned?: boolean;
  source?: 'telegram' | 'manual';
}

export type WatchlistCategory =
  | '悬疑推理'
  | '韩国电影/韩剧'
  | '沈腾/国产喜剧'
  | '科幻大片'
  | 'Netflix / Disney+ 精选'
  | '纪录片/其他';

export type WatchlistStatus = '想看' | '等放假一起看' | '已刷完';

export interface FamilyNote {
  author: FamilyMember;
  text: string;
}

export interface WatchlistItem {
  id: string;
  title: string;
  originalTitle?: string;
  year?: number;
  category: WatchlistCategory;
  status: WatchlistStatus;
  addedBy: FamilyMember;
  addedAt: string;
  platform?: string;
  rating?: number;
  note: string;
  familyNotes?: FamilyNote[];
  /** Client-only flag indicating local unsynced addition or edit */
  localModified?: boolean;
}

export interface WeeklyLetter {
  id: string;
  date: string;
  weekLabel: string;
  title: string;
  content: string;
  signOff: string;
}

export interface MajorGuide {
  id: string;
  name: string;
  englishName: string;
  field: string;
  heatTag: string;
  summary: string;
  whatYouLearn: string[];
  bestFor: string[];
  subjectLink: string;
  careerPaths: string[];
  topUniversities: string[];
  dadTip: string;
}

export interface VocabItem {
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
}

export interface ReadingQuestion {
  prompt: string;
  hint: string;
}

export interface EnglishReading {
  id: string;
  title: string;
  chineseTitle: string;
  topic: string;
  difficulty: string;
  readMinutes: number;
  publishedAt: string;
  sourceNote: string;
  englishParagraphs: string[];
  chineseParagraphs: string[];
  vocab: VocabItem[];
  questions: ReadingQuestion[];
}

export interface StudyHubData {
  weeklyLetters: WeeklyLetter[];
  majors: MajorGuide[];
  readings: EnglishReading[];
}

export interface MediaAssetMeta {
  id: string;
  path: string;
  mime: string;
  bytes: number;
}

export interface VaultPayload {
  version: number;
  encryptedAt: string;
  site: SiteConfig;
  diary: DiaryEntry[];
  watchlist: WatchlistItem[];
  study: StudyHubData;
  mediaIndex: Record<string, MediaAssetMeta>;
}

export interface VaultEnvelope {
  v: number;
  alg: string;
  kdf: string;
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
  hint?: string;
  publicBrand?: {
    title: string;
    subtitle: string;
  };
}
