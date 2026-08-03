import React from "react";
import { Video, Sparkles, Bot, Globe } from "lucide-react";
import { UILanguage, Translations } from "../translations";

interface HeaderProps {
  geminiConfigured?: boolean;
  uiLang: UILanguage;
  onSelectLang: (lang: UILanguage) => void;
  t: Translations;
}

export const Header: React.FC<HeaderProps> = ({
  geminiConfigured = true,
  uiLang,
  onSelectLang,
  t,
}) => {
  return (
    <header className="text-center mb-8">
      {/* Top Language Selector Bar */}
      <div className="flex items-center justify-between flex-wrap gap-3 mb-6 p-2 sm:p-2.5 bg-white/80 backdrop-blur border border-slate-200/80 rounded-2xl shadow-sm">
        <div className="flex items-center gap-2 px-2 text-slate-500 text-xs font-semibold">
          <Globe className="w-4 h-4 text-indigo-600" />
          <span>Interface Language / لغة الواجهة / Langue :</span>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => onSelectLang("en")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              uiLang === "en"
                ? "bg-indigo-600 text-white shadow-sm scale-[1.02]"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
            }`}
          >
            <span>🇬🇧</span>
            <span>English (EN)</span>
          </button>

          <button
            onClick={() => onSelectLang("fr")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              uiLang === "fr"
                ? "bg-indigo-600 text-white shadow-sm scale-[1.02]"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
            }`}
          >
            <span>🇫🇷</span>
            <span>Français (FR)</span>
          </button>

          <button
            onClick={() => onSelectLang("ar")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              uiLang === "ar"
                ? "bg-indigo-600 text-white shadow-sm scale-[1.02]"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
            }`}
          >
            <span>🇹🇳/🇦🇪</span>
            <span>العربية (AR)</span>
          </button>
        </div>
      </div>

      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-4 shadow-xs">
        <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
        <span>{t.headerBadge}</span>
      </div>

      <div className="flex items-center justify-center gap-3 mb-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
          <Video className="w-6 h-6" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          {t.appName}
        </h1>
      </div>

      <p className="max-w-2xl mx-auto text-slate-600 text-sm sm:text-base leading-relaxed px-4">
        {t.appSubtitle}
      </p>

      {!geminiConfigured && (
        <div className="mt-4 inline-flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 text-xs px-4 py-2 rounded-xl">
          <Bot className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{t.geminiNotice}</span>
        </div>
      )}
    </header>
  );
};

