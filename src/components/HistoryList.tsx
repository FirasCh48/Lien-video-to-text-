import React from "react";
import { TranscriptionItem } from "../types";
import { History, ChevronRight } from "lucide-react";
import { Translations } from "../translations";

interface HistoryListProps {
  items: TranscriptionItem[];
  onSelectItem: (item: TranscriptionItem) => void;
  selectedId?: string;
  t: Translations;
}

export const HistoryList: React.FC<HistoryListProps> = ({
  items,
  onSelectItem,
  selectedId,
  t,
}) => {
  if (!items || items.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 border border-slate-100">
      <div className="flex items-center gap-2 mb-4 text-base font-bold text-slate-900">
        <History className="w-5 h-5 text-indigo-600" />
        <span>{t.historyTitle} ({items.length})</span>
      </div>

      <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
        {items.map((item) => {
          const isSelected = item.id === selectedId;
          return (
            <button
              key={item.id}
              onClick={() => onSelectItem(item)}
              className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                isSelected
                  ? "bg-indigo-50/80 border-indigo-200 shadow-xs"
                  : "bg-slate-50/50 border-slate-100 hover:bg-slate-50 hover:border-slate-200"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-800 text-sm truncate">
                  {(item.title || "Video").replace(/\.(mp4|m4a|mov|avi|mkv|webm|mp3|wav|flv|aac|ogg|3gp)$/i, "").replace(/[_]+/g, " ").trim()}
                </p>
                <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                  <span>{item.sourceType === "upload" ? `📁 ${t.uploadedFile}` : `🔗 ${t.videoLink}`}</span>
                  <span>•</span>
                  <span>{item.originalLanguage}</span>
                  <span>•</span>
                  <span>{new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${isSelected ? "bg-indigo-600 text-white" : "bg-emerald-100 text-emerald-700"}`}>
                  {isSelected ? t.currentlyViewing : "Ready ✅"}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 ltr:rotate-0 rtl:rotate-180" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

