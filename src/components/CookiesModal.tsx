import React, { useState, useEffect } from "react";
import { ShieldCheck, Cookie, Trash2, CheckCircle2, AlertCircle, X, Key, Info } from "lucide-react";
import { Translations } from "../translations";

interface CookiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  t: Translations;
}

export const CookiesModal: React.FC<CookiesModalProps> = ({ isOpen, onClose, t }) => {
  const [hasCookies, setHasCookies] = useState<boolean>(false);
  const [cookiesText, setCookiesText] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const fetchCookieStatus = async () => {
    try {
      const res = await fetch("/api/cookies");
      const data = await res.json();
      setHasCookies(!!data.hasCookies);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchCookieStatus();
      setStatusMsg("");
      setErrorMsg("");
    }
  }, [isOpen]);

  const handleSaveCookies = async () => {
    if (!cookiesText.trim()) {
      setErrorMsg("Please paste your cookies.txt content first.");
      return;
    }
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");

    try {
      const res = await fetch("/api/cookies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cookiesText: cookiesText.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg("cookies.txt saved successfully! yt-dlp will automatically use it.");
        setHasCookies(true);
        setCookiesText("");
      } else {
        setErrorMsg(data.error || "Failed to save cookies file.");
      }
    } catch (e: any) {
      setErrorMsg("Could not connect to server to save cookies file.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCookies = async () => {
    setLoading(true);
    try {
      await fetch("/api/cookies", { method: "DELETE" });
      setHasCookies(false);
      setStatusMsg("cookies.txt deleted.");
    } catch {
      setErrorMsg("Failed to delete cookies file.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-100 relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 ltr:right-5 rtl:left-5 text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
            <Cookie className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900">{t.cookiesModalTitle}</h3>
            <p className="text-xs text-slate-500">{t.cookiesModalSub}</p>
          </div>
        </div>

        {/* Current Status */}
        <div
          className={`p-4 rounded-2xl border mb-6 flex items-center justify-between gap-3 ${
            hasCookies
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-slate-50 border-slate-200 text-slate-700"
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            {hasCookies ? (
              <>
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <span>{t.cookiesActive}</span>
              </>
            ) : (
              <>
                <Info className="w-5 h-5 text-slate-400" />
                <span>{t.cookiesInactive}</span>
              </>
            )}
          </div>

          {hasCookies && (
            <button
              onClick={handleDeleteCookies}
              disabled={loading}
              className="px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1 shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.deleteCookies}</span>
            </button>
          )}
        </div>

        {/* Explanation */}
        <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4 text-xs text-indigo-900 space-y-2 mb-6 leading-relaxed">
          <p className="font-bold text-sm text-indigo-950 flex items-center gap-1.5">
            <Key className="w-4 h-4 text-indigo-600" />
            {t.cookiesExplanationTitle}
          </p>
          <p>{t.cookiesExplanationText}</p>
        </div>

        {/* Textarea Input */}
        <div className="mb-6">
          <label className="block text-xs font-bold text-slate-700 mb-2">
            {t.pasteCookiesLabel}
          </label>
          <textarea
            rows={5}
            value={cookiesText}
            onChange={(e) => setCookiesText(e.target.value)}
            placeholder="# Netscape HTTP Cookie File&#10;.instagram.com TRUE / TRUE 1750000000 sessionid 123456..."
            className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all dir-ltr"
            dir="ltr"
          />
        </div>

        {/* Status / Error Alerts */}
        {statusMsg && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleSaveCookies}
            disabled={loading || !cookiesText.trim()}
            className="flex-1 py-3.5 px-5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold rounded-2xl text-sm shadow-md disabled:opacity-50 transition-all"
          >
            {loading ? t.savingCookies : t.saveCookiesBtn}
          </button>
          <button
            onClick={onClose}
            className="py-3.5 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-2xl text-sm transition-all"
          >
            {t.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

