import React, { useState, useEffect } from "react";
import { Header } from "./components/Header";
import { UploadSection } from "./components/UploadSection";
import { TranscriptResult } from "./components/TranscriptResult";
import { HistoryList } from "./components/HistoryList";
import { TranscriptionItem, TargetLanguage } from "./types";
import { UILanguage, translations } from "./translations";
import { prepareFileForUpload } from "./utils/audioExtractor";

export default function App() {
  const [uiLang, setUiLang] = useState<UILanguage>("en"); // Default English as requested!
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<TranscriptionItem | null>(null);
  const [history, setHistory] = useState<TranscriptionItem[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(true);

  const t = translations[uiLang];

  // Check backend status on load & fetch history
  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        if (data && typeof data.geminiConfigured === "boolean") {
          setGeminiConfigured(data.geminiConfigured);
        }
      })
      .catch(() => {});

    fetch("/api/transcriptions")
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.items)) {
          setHistory(data.items);
        }
      })
      .catch(() => {});
  }, []);

  // Safe Response Parser
  const parseJsonResponse = async (response: Response) => {
    const contentType = response.headers.get("content-type") || "";
    let data: any = null;

    if (contentType.includes("application/json")) {
      try {
        data = await response.json();
      } catch {
        // Fallback to text reading if json method fails
      }
    }

    if (!data) {
      const text = await response.text();
      try {
        data = JSON.parse(text);
      } catch {
        if (text.includes("<!doctype") || text.includes("<html") || text.includes("<HTML")) {
          if (response.status === 504 || response.status === 502) {
            throw new Error("استغرقت معالجة الفيديو بالذكاء الاصطناعي وقتاً أطول من المتوقع. يرجى إعادة المحاولة.");
          }
          if (response.status === 413) {
            throw new Error("حجم ملف الفيديو كبير جدًا. يرجى اختيار ملف بحجم أقل من 250 ميجابايت.");
          }
          if (response.status === 429) {
            throw new Error("تم تجاوز الحد الأقصى المؤقت لطلبات الذكاء الاصطناعي (Quota Exceeded). يرجى الانتظار دقيقة واحدة ثم إعادة المحاولة.");
          }
          throw new Error("تعذر معالجة الفيديو في الوقت الحالي. يرجى إعادة المحاولة بعد لحظات.");
        }
        throw new Error(text || `استجابة غير متوقعة من الخادم (رمز الخطأ ${response.status})`);
      }
    }

    return data;
  };

  // Handle File Upload Transcription
  const handleTranscribeFile = async (file: File) => {
    setLoading(true);
    setError(null);
    setStatusMessage(t.loadingUpload);

    try {
      // Extract compressed audio track in browser first if large video file to avoid upload timeouts
      const preparedFile = await prepareFileForUpload(file, (msg) => setStatusMessage(msg));
      setStatusMessage(t.loadingUpload);

      const formData = new FormData();
      formData.append("file", preparedFile);

      const response = await fetch("/api/transcribe/upload", {
        method: "POST",
        body: formData,
      });

      const data = await parseJsonResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "فشل تفريغ النص من الملف المرفوع.");
      }

      setCurrentResult(data.item);
      setHistory((prev) => [data.item, ...prev]);
    } catch (err: any) {
      setError(err.message || "حدث خطأ غير متوقع أثناء معالجة الملف.");
    } finally {
      setLoading(false);
      setStatusMessage("");
    }
  };

  // Handle Link Transcription
  const handleTranscribeLink = async (url: string) => {
    setLoading(true);
    setError(null);
    setStatusMessage(t.loadingLink);

    try {
      const response = await fetch("/api/transcribe/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const data = await parseJsonResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Failed to extract transcript from this link");
      }

      setCurrentResult(data.item);
      setHistory((prev) => [data.item, ...prev]);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred while fetching the link");
    } finally {
      setLoading(false);
      setStatusMessage("");
    }
  };

  // Handle On-Demand Translation
  const handleTranslateOnDemand = async (
    text: string,
    targetLang: TargetLanguage
  ): Promise<string> => {
    const response = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, targetLang }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Failed to translate text");
    }

    return data.translatedText;
  };

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 font-sans py-8 sm:py-12 px-4 sm:px-6 transition-all duration-300"
      dir={uiLang === "ar" ? "rtl" : "ltr"}
    >
      <div className="max-w-4xl mx-auto">
        <Header
          geminiConfigured={geminiConfigured}
          uiLang={uiLang}
          onSelectLang={setUiLang}
          t={t}
        />

        <UploadSection
          onTranscribeFile={handleTranscribeFile}
          onTranscribeLink={handleTranscribeLink}
          loading={loading}
          statusMessage={statusMessage}
          error={error}
          t={t}
          uiLang={uiLang}
        />

        {currentResult && (
          <TranscriptResult
            item={currentResult}
            onTranslateOnDemand={handleTranslateOnDemand}
            t={t}
          />
        )}

        <HistoryList
          items={history}
          onSelectItem={(item) => setCurrentResult(item)}
          selectedId={currentResult?.id}
          t={t}
        />

        <footer className="mt-12 text-center text-xs text-slate-400">
          <p>{t.footerText}</p>
        </footer>
      </div>
    </div>
  );
}

