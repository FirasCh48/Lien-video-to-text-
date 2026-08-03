import React, { useState, useRef } from "react";
import {
  Upload,
  Link as LinkIcon,
  FileVideo,
  Sparkles,
  AlertCircle,
  Cookie,
} from "lucide-react";
import { CookiesModal } from "./CookiesModal";
import { Translations, UILanguage } from "../translations";

interface UploadSectionProps {
  onTranscribeFile: (file: File) => Promise<void>;
  onTranscribeLink: (url: string) => Promise<void>;
  loading: boolean;
  statusMessage: string;
  error: string | null;
  t: Translations;
  uiLang: UILanguage;
}

export const UploadSection: React.FC<UploadSectionProps> = ({
  onTranscribeFile,
  onTranscribeLink,
  loading,
  statusMessage,
  error,
  t,
  uiLang,
}) => {
  const [activeTab, setActiveTab] = useState<"upload" | "link">("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [linkInput, setLinkInput] = useState<string>("");
  const [dragOver, setDragOver] = useState(false);
  const [showCookiesModal, setShowCookiesModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleUploadSubmit = () => {
    if (selectedFile) {
      onTranscribeFile(selectedFile);
    }
  };

  const handleLinkSubmit = () => {
    if (linkInput.trim()) {
      onTranscribeLink(linkInput.trim());
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 border border-slate-100 mb-8">
      {/* Tab Selectors */}
      <div className="flex p-1.5 bg-slate-100/80 rounded-2xl mb-6">
        <button
          onClick={() => setActiveTab("upload")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "upload"
              ? "bg-white text-indigo-600 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>{t.uploadTabFile}</span>
        </button>

        <button
          onClick={() => setActiveTab("link")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "link"
              ? "bg-white text-indigo-600 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <LinkIcon className="w-4 h-4" />
          <span>{t.uploadTabLink}</span>
        </button>
      </div>

      {/* Upload Tab View */}
      {activeTab === "upload" ? (
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all ${
              dragOver
                ? "border-indigo-500 bg-indigo-50/50 scale-[0.99]"
                : selectedFile
                ? "border-emerald-300 bg-emerald-50/30"
                : "border-slate-200 hover:border-indigo-300 bg-slate-50/50 hover:bg-slate-50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,audio/*,.mp4,.mov,.webm,.mkv,.avi,.mp3,.m4a,.wav"
              className="hidden"
              onChange={handleFileChange}
            />

            {selectedFile ? (
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
                  <FileVideo className="w-7 h-7" />
                </div>
                <p className="font-bold text-slate-800 text-base mb-1 break-all max-w-full px-4">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-slate-500">
                  {t.fileSize}: {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs text-indigo-600 font-semibold underline hover:text-indigo-700">
                  {t.changeFile}
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                  <Upload className="w-7 h-7" />
                </div>
                <p className="font-bold text-slate-800 text-base mb-1">
                  {t.dragDropTitle}
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  {t.dragDropSub}
                </p>
              </div>
            )}
          </div>

          <button
            onClick={handleUploadSubmit}
            disabled={!selectedFile || loading}
            className="mt-6 w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{statusMessage || t.loadingUpload}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>{t.btnProcessUpload}</span>
              </>
            )}
          </button>
        </div>
      ) : (
        /* Link Tab View */
        <div>
          <div className="mb-4">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              {t.linkLabel}
            </label>
            <div className="relative">
              <input
                type="url"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder={t.linkPlaceholder}
                className="w-full pl-4 pr-11 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all dir-ltr"
                dir="ltr"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                <LinkIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-600">{t.supportedPlatforms}:</span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">🔴 YouTube</span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">⚫ TikTok</span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">🟣 Instagram</span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">🔵 Facebook</span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">🌐 MP4 Direct Links</span>
            </div>

            <div className="mt-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-800 leading-relaxed flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div>
                💡 {t.proTip}
              </div>
              <button
                type="button"
                onClick={() => setShowCookiesModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-200/70 hover:bg-amber-300 text-amber-900 font-bold text-xs shrink-0 transition-all"
              >
                <Cookie className="w-3.5 h-3.5 text-amber-700" />
                <span>{t.cookiesBtn}</span>
              </button>
            </div>
          </div>

          <button
            onClick={handleLinkSubmit}
            disabled={!linkInput.trim() || loading}
            className="mt-6 w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-base shadow-lg shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{statusMessage || t.loadingLink}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>{t.btnProcessLink}</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mt-4 p-4 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-sm flex items-start gap-3 animate-fade-in">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-500" />
          <div className="flex-1">
            <p className="font-semibold">{t.errorTitle}:</p>
            <p className="mt-0.5 text-xs text-rose-600 leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {/* Cookies Management Modal */}
      <CookiesModal isOpen={showCookiesModal} onClose={() => setShowCookiesModal(false)} t={t} />
    </div>
  );
};

