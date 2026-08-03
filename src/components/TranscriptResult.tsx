import React, { useState } from "react";
import { TranscriptionItem, TargetLanguage } from "../types";
import {
  Copy,
  Check,
  Download,
  Languages,
  Clock,
  FileText,
  Globe,
} from "lucide-react";
import { Translations } from "../translations";

interface TranscriptResultProps {
  item: TranscriptionItem;
  onTranslateOnDemand: (text: string, targetLang: TargetLanguage) => Promise<string>;
  t: Translations;
}

export const TranscriptResult: React.FC<TranscriptResultProps> = ({
  item,
  onTranslateOnDemand,
  t,
}) => {
  const [activeLang, setActiveLang] = useState<TargetLanguage | "original">("original");
  const [copied, setCopied] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translationsCache, setTranslationsCache] = useState<Record<string, string>>(
    item.translations || {}
  );

  // Get displayed text based on active selected language
  const getDisplayedText = (): string => {
    if (activeLang === "original") {
      return item.transcript;
    }
    return translationsCache[activeLang] || item.translations?.[activeLang] || item.transcript;
  };

  const handleLanguageSwitch = async (lang: TargetLanguage | "original") => {
    if (lang === activeLang) return;

    if (lang === "original") {
      setActiveLang("original");
      return;
    }

    // Check if translation already exists
    const existing = translationsCache[lang] || item.translations?.[lang];
    if (existing && existing.trim()) {
      setActiveLang(lang);
      return;
    }

    // Otherwise fetch translation on-demand
    setTranslating(true);
    try {
      const translated = await onTranslateOnDemand(item.transcript, lang);
      setTranslationsCache((prev) => ({
        ...prev,
        [lang]: translated,
      }));
      setActiveLang(lang);
    } catch (err) {
      console.error("Failed to translate:", err);
    } finally {
      setTranslating(false);
    }
  };

  const handleCopy = async () => {
    const textToCopy = getDisplayedText();
    if (!textToCopy) return;
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const textToDownload = getDisplayedText();
    if (!textToDownload) return;
    const blob = new Blob([textToDownload], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const langLabel = activeLang.toUpperCase();
    a.download = `${(item.title || "transcript").slice(0, 40)}_${langLabel}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeText = getDisplayedText();

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 border border-slate-100 mb-8 animate-fade-in overflow-hidden max-w-full">
      {/* Result Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6 mb-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>{t.originalLang}: {item.originalLanguage}</span>
            <span className="text-slate-300">•</span>
            <span>{item.sourceType === "upload" ? `📁 ${t.uploadedFile}` : `🔗 ${t.videoLink}`}</span>
            {item.channelOrAuthor && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500 font-normal">{t.channelCreator}: {item.channelOrAuthor}</span>
              </>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug break-words">
            {(item.title || "Video").replace(/\.(mp4|m4a|mov|avi|mkv|webm|mp3|wav|flv|aac|ogg|3gp)$/i, "").replace(/[_]+/g, " ").trim()}
          </h2>
          {item.sourceUrl && (
            <p className="text-xs text-slate-400 mt-1 break-all truncate max-w-full">
              {item.sourceUrl}
            </p>
          )}
        </div>

        {/* Action Buttons: Copy & Download */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-600">{t.btnCopied}</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>{t.btnCopy}</span>
              </>
            )}
          </button>

          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{t.btnDownload}</span>
          </button>
        </div>
      </div>

      {/* TRANSLATION BUTTONS BAR (AR, FR, EN) */}
      <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-indigo-50/70 via-purple-50/70 to-slate-50 border border-indigo-100/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Languages className="w-5 h-5 text-indigo-600" />
            <span className="text-sm font-bold text-slate-800">
              {t.translationBarTitle}
            </span>
          </div>
          {translating && (
            <div className="flex items-center gap-1.5 text-xs text-indigo-600 font-semibold animate-pulse">
              <div className="w-3 h-3 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              <span>{t.translatingLive}</span>
            </div>
          )}
        </div>

        {/* The 3 Language Buttons + Original Language */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Original Language Button */}
          <button
            onClick={() => handleLanguageSwitch("original")}
            disabled={translating}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all border ${
              activeLang === "original"
                ? "bg-slate-900 text-white border-slate-900 shadow-md scale-[1.02]"
                : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <span>{t.btnOriginalText}</span>
          </button>

          {/* ARABIC BUTTON (ar) */}
          <button
            onClick={() => handleLanguageSwitch("ar")}
            disabled={translating}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all border ${
              activeLang === "ar"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20 scale-[1.02]"
                : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40"
            }`}
          >
            <span>{t.btnLangAr}</span>
          </button>

          {/* FRENCH BUTTON (fr) */}
          <button
            onClick={() => handleLanguageSwitch("fr")}
            disabled={translating}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all border ${
              activeLang === "fr"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20 scale-[1.02]"
                : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40"
            }`}
          >
            <span>{t.btnLangFr}</span>
          </button>

          {/* ENGLISH BUTTON (en) */}
          <button
            onClick={() => handleLanguageSwitch("en")}
            disabled={translating}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all border ${
              activeLang === "en"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/20 scale-[1.02]"
                : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40"
            }`}
          >
            <span>{t.btnLangEn}</span>
          </button>
        </div>
      </div>

      {/* Link Login Restriction Advisory Banner */}
      {item.sourceType === "link" && (item.transcript.length < 80 || !item.hasExactAudioUpload) && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col gap-2">
          <div className="flex items-center gap-2 font-bold text-amber-900">
            <span className="text-base">💡</span>
            <span>ملاحظة حول روابط إنستغرام وتيك توك (Instagram / TikTok Links):</span>
          </div>
          <p className="leading-relaxed text-amber-800">
            تفرض منصات مثل إنستغرام وتيك توك قيود حماية وتطلب تسجيل الدخول (Login Wall) لمنع السيرفر من تحميل الفيديو مباشرة عبر الرابط.
          </p>
          <div className="mt-1 font-semibold text-indigo-900 bg-white/80 p-2.5 rounded-xl border border-amber-200/80">
            ✨ <span className="underline">الحل الأسرع والأكثر دقة بنسبة 100%:</span> قم بنزول الفيديو (MP4) على جهازك وافتحه في تبويب <strong className="text-indigo-600">"رفع ملف فيديو (Upload File)"</strong> — سيقوم النظام باستخراج الصوت وتحليله فوراً بكفاءة فائقة!
          </div>
        </div>
      )}

      {/* Main Transcript Display Box */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <FileText className="w-4 h-4 text-indigo-600" />
            <span>{t.fullTranscriptTitle}:</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-normal">
              {activeLang === "original"
                ? `${t.originalLang} (${item.originalLanguage})`
                : activeLang === "ar"
                ? t.translatedToAr
                : activeLang === "fr"
                ? t.translatedToFr
                : t.translatedToEn}
            </span>
          </div>
        </div>

        <div className="relative rounded-2xl bg-slate-900 text-slate-100 p-5 font-sans leading-relaxed text-sm sm:text-base max-h-[450px] overflow-y-auto overflow-x-hidden break-words whitespace-pre-wrap shadow-inner border border-slate-800">
          {activeText || "..."}
        </div>
      </div>

      {/* Key Moments / Timestamps */}
      {item.timestamps && item.timestamps.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3 text-sm font-bold text-slate-800">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>{t.keyMomentsTitle}:</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {item.timestamps.map((ts, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-700"
              >
                <span className="font-mono font-bold px-2 py-1 rounded bg-indigo-100 text-indigo-700 shrink-0">
                  {ts.time}
                </span>
                <span className="mt-0.5 leading-snug">{ts.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

