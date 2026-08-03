export interface TimestampItem {
  time: string;
  text: string;
}

export interface TranscriptionItem {
  id: string;
  title: string;
  sourceType: "upload" | "link";
  sourceUrl?: string;
  fileName?: string;
  channelOrAuthor?: string;
  hasExactAudioUpload?: boolean;
  originalLanguage: string;
  transcript: string;
  summary: string;
  timestamps?: TimestampItem[];
  translations: {
    ar?: string;
    fr?: string;
    en?: string;
    [key: string]: string | undefined;
  };
  createdAt: string;
}

export type TargetLanguage = "ar" | "fr" | "en";

export interface TranslationState {
  currentLang: TargetLanguage | "original";
  loading: boolean;
  texts: {
    original?: string;
    ar?: string;
    fr?: string;
    en?: string;
  };
}
