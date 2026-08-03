import express from "express";
import path from "path";
import fs from "fs";
import os from "os";
import { execSync, exec } from "child_process";
import { promisify } from "util";
import multer from "multer";

const execAsync = promisify(exec);
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Enable JSON body parsing up to 50mb
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Configure upload directory
const uploadDir = path.join(os.tmpdir(), "video_transcriber_uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: {
    fileSize: 250 * 1024 * 1024, // 250MB limit for high-res videos
  },
});

// Clean and decode original filenames (handles Arabic / UTF-8 names cleanly without extension junk)
function cleanFilename(rawName: string): string {
  if (!rawName) return "مقطع فيديو مرفوع";
  let clean = rawName;
  // Only attempt latin1->utf8 decoding if rawName has latin1 accented characters like Ã© and no Arabic characters
  if (/[\u00C0-\u00FF]/.test(rawName) && !/[\u0600-\u06FF]/.test(rawName)) {
    try {
      const decoded = Buffer.from(rawName, "latin1").toString("utf8");
      if (decoded && !decoded.includes("\uFFFD") && decoded.trim().length > 0) {
        clean = decoded;
      }
    } catch {}
  }

  // Strip file extensions (.mp4, .m4a, .mov, .avi, .mkv, .webm, .mp3, .wav, etc)
  clean = clean.replace(
    /\.(mp4|m4a|mov|avi|mkv|webm|mp3|wav|flv|aac|ogg|3gp)$/i,
    "",
  );

  // Replace underscores and double dashes with clean spaces
  clean = clean
    .replace(/[_]+/g, " ")
    .replace(/[-]{2,}/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return clean || "مقطع فيديو مرفوع";
}

// Function to extract and compress pure audio stream from uploaded MP4/video using ffmpeg asynchronously
async function extractAudioWithFfmpeg(
  inputPath: string,
): Promise<{ audioBuffer: Buffer; mimeType: string } | null> {
  if (!ensureFfmpegExists()) {
    console.warn(
      "[ffmpeg] ffmpeg not found on PATH — skipping fast audio extraction.",
    );
    return null;
  }
  const outputPath = path.join(
    os.tmpdir(),
    `upload_audio_${Date.now()}_${Math.floor(Math.random() * 10000)}.m4a`,
  );
  try {
    console.log(
      `[ffmpeg] Fast extracting pure mono audio stream from video: ${inputPath}`,
    );
    // Fast extract pure mono 16kHz AAC audio with 32k bitrate for high speed and small file size
    await execAsync(
      `ffmpeg -y -threads 4 -i "${inputPath}" -vn -ac 1 -ar 16000 -c:a aac -b:a 32k "${outputPath}"`,
      {
        timeout: 30000,
      },
    );
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
      const audioBuffer = fs.readFileSync(outputPath);
      try {
        fs.unlinkSync(outputPath);
      } catch {}
      console.log(
        `[ffmpeg] Audio stream extracted! Compressed size: ${(audioBuffer.length / 1024).toFixed(1)} KB`,
      );
      return { audioBuffer, mimeType: "audio/m4a" };
    }
  } catch (err: any) {
    console.warn(
      "[ffmpeg] Audio stream extraction notice:",
      err?.message || err,
    );
    if (fs.existsSync(outputPath)) {
      try {
        fs.unlinkSync(outputPath);
      } catch {}
    }
  }
  return null;
}

// Initialize Gemini Client
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY variable is missing in environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// In-memory transcriptions history for current server lifecycle
interface TranscriptionItem {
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
  timestamps?: Array<{ time: string; text: string }>;
  translations: Record<string, string>; // e.g. { ar: "...", fr: "...", en: "..." }
  createdAt: string;
}

const history: TranscriptionItem[] = [];

// API Routes
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", geminiConfigured: !!process.env.GEMINI_API_KEY });
});

app.get("/api/transcriptions", (_req, res) => {
  res.json({ items: history });
});

// Helper for retrying Gemini API calls on rate limits (429 / RESOURCE_EXHAUSTED)
async function callGeminiWithRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  initialDelayMs = 1000,
): Promise<T> {
  let delay = initialDelayMs;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      const errStr = String(err?.message || err || "");
      const isRateLimit =
        errStr.includes("429") ||
        errStr.includes("RESOURCE_EXHAUSTED") ||
        errStr.includes("Quota") ||
        errStr.includes("rate-limits") ||
        err?.status === 429 ||
        err?.code === 429;

      const isTransient =
        errStr.includes("503") || errStr.includes("UNAVAILABLE");

      // For transient errors and limited rate-limit we will retry a few times
      if ((isTransient || isRateLimit) && attempt < maxRetries) {
        // Try to honor any retryDelay info if present (e.g., "20s")
        let retryMs = delay;
        try {
          const rd = err?.retryDelay || err?.retry_after || err?.retryAfter;
          if (rd && typeof rd === "string") {
            const m = rd.match(/(\d+)s/);
            if (m && m[1]) retryMs = parseInt(m[1], 10) * 1000;
          } else if (rd && typeof rd === "number") {
            retryMs = Number(rd) * 1000;
          }
        } catch {}

        console.log(
          `[Gemini API] Retryable error (${attempt}/${maxRetries}), waiting ${retryMs}ms...`,
        );
        await new Promise((resolve) => setTimeout(resolve, retryMs));
        delay *= 2;
        continue;
      }

      // Otherwise, bubble up the error to the caller
      throw err;
    }
  }
  throw new Error("Exceeded max retries for Gemini API");
}

// Helper function to decode HTML entities in scraped text
function decodeHTMLEntities(str: string): string {
  if (!str) return "";
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\r\n]+/g, " ")
    .trim();
}

// Ensure yt-dlp binary is present and executable
function ensureYtDlp(): string {
  const customPath = "/tmp/yt-dlp";
  if (fs.existsSync(customPath)) return customPath;
  try {
    execSync("which yt-dlp", { stdio: "ignore" });
    return "yt-dlp";
  } catch {
    try {
      console.log("[yt-dlp] Downloading latest yt-dlp executable to /tmp...");
      execSync(
        `curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o ${customPath} && chmod +x ${customPath}`,
        { stdio: "ignore" },
      );
      return customPath;
    } catch (e) {
      console.error("[yt-dlp] Binary download failed:", e);
      return "yt-dlp";
    }
  }
}

// Ensure ffmpeg is available on PATH. Returns true if available.
function ensureFfmpegExists(): boolean {
  try {
    execSync("ffmpeg -version", { stdio: "ignore" });
    return true;
  } catch (e) {
    return false;
  }
}

// Check for cookies.txt (Anti-Bot bypass for Instagram / TikTok / YouTube)
function getCookiesOption(): string {
  const possiblePaths = [
    path.join(process.cwd(), "cookies.txt"),
    path.join(process.cwd(), "instagram_cookies.txt"),
    "/tmp/cookies.txt",
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p) && fs.statSync(p).size > 10) {
      return `--cookies "${p}"`;
    }
  }
  return "";
}

// Helper to detect generic YouTube/social media boilerplate sentences
function isGenericBoilerplate(text: string): boolean {
  if (!text) return true;
  const lower = text.toLowerCase();
  if (
    lower.includes("يمكنك الاستمتاع بالفيديوهات والموسيقى") ||
    lower.includes("enjoy the videos and music you love") ||
    lower.includes("profitez des vidéos et de la musique") ||
    lower.includes("تم تفريغ النص كاملاً") ||
    lower.includes("لا يوجد وصف") ||
    (lower.includes("youtube") && lower.includes("استمتاع"))
  ) {
    return true;
  }
  return false;
}

// Helper to parse VTT subtitle files into clean transcript text without duplicates
function parseVttText(vttContent: string): string {
  if (!vttContent) return "";
  const lines = vttContent.split("\n");
  const cleanLines: string[] = [];

  for (const line of lines) {
    let trimmed = line.trim();
    if (
      !trimmed ||
      trimmed.startsWith("WEBVTT") ||
      trimmed.startsWith("Kind:") ||
      trimmed.startsWith("Language:") ||
      trimmed.startsWith("NOTE") ||
      trimmed.includes("-->") ||
      /^\d+$/.test(trimmed)
    ) {
      continue;
    }
    trimmed = trimmed.replace(/<[^>]+>/g, "").trim();
    trimmed = decodeHTMLEntities(trimmed);
    if (trimmed) {
      const last = cleanLines[cleanLines.length - 1];
      if (last !== trimmed) {
        cleanLines.push(trimmed);
      }
    }
  }

  // Deduplicate rolling prefix cues
  const nonPrefixCues: string[] = [];
  for (let i = 0; i < cleanLines.length; i++) {
    const curr = cleanLines[i];
    const next = cleanLines[i + 1];
    if (next && next.toLowerCase().startsWith(curr.toLowerCase())) {
      continue;
    }
    nonPrefixCues.push(curr);
  }

  // Join cues, stripping duplicate boundary words if a cue starts with how the previous cue ended
  const resultCues: string[] = [];
  for (const cue of nonPrefixCues) {
    if (resultCues.length === 0) {
      resultCues.push(cue);
      continue;
    }
    const prev = resultCues[resultCues.length - 1];
    const prevWords = prev.split(" ");
    const lastWord = prevWords[prevWords.length - 1]
      .replace(/[^\w]/g, "")
      .toLowerCase();

    const currWords = cue.split(" ");
    const firstWord = currWords[0].replace(/[^\w]/g, "").toLowerCase();

    if (lastWord && firstWord && lastWord === firstWord) {
      const trimmedCue = currWords.slice(1).join(" ");
      if (trimmedCue) {
        resultCues.push(trimmedCue);
      }
    } else {
      resultCues.push(cue);
    }
  }

  return resultCues.join(" ").replace(/\s+/g, " ").trim();
}

// Format yt-dlp error output cleanly without dumping large raw Error objects or stack traces
function formatYtDlpNotice(e: any): string {
  const errText = String(e?.stderr || e?.message || e || "");
  if (errText.includes("Sign in to confirm") || errText.includes("cookies")) {
    return "ملاحظة: المنصة تتطلب تسجيل الدخول أو ملف cookies.txt لتصريح الوصول";
  }
  if (
    errText.includes("redirected to the login page") ||
    errText.includes("rate-limit")
  ) {
    return "ملاحظة: تم التوجيه لصفحة الدخول بسبب قيود الشبكة الخاصة بالمنصة";
  }
  const lines = errText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("ERROR:"));
  if (lines.length > 0) return lines[0];
  return "ملاحظة: يتعذر جلب البيانات المباشرة عبر yt-dlp";
}

// Format Gemini error output cleanly without dumping raw JSON 429 error blobs into system logs
function formatGeminiNotice(e: any, model: string): string {
  const errText = String(e?.message || e || "");
  if (
    errText.includes("429") ||
    errText.includes("RESOURCE_EXHAUSTED") ||
    errText.includes("Quota") ||
    errText.includes("rate-limits")
  ) {
    return `النموذج ${model}: تم الوصول للحد المؤقت لطلبات الذكاء الاصطناعي (429 Rate Limit/Quota).`;
  }
  if (errText.includes("503") || errText.includes("UNAVAILABLE")) {
    return `النموذج ${model}: الخادم غير متاح حالياً (503 Service Unavailable).`;
  }
  const cleanLine = errText.split("\n")[0] || errText;
  return `النموذج ${model}: ${cleanLine.slice(0, 120)}`;
}

// Function to fetch subtitles directly from YouTube/Instagram/TikTok using yt-dlp
async function fetchYtDlpSubtitles(url: string): Promise<string> {
  const ytDlpCmd = ensureYtDlp();
  const cookiesOpt = getCookiesOption();
  const subBase = path.join(os.tmpdir(), `ytdlp_sub_${Date.now()}`);

  const userAgent = `"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"`;
  const cmd = `"${ytDlpCmd}" ${cookiesOpt} --user-agent ${userAgent} --no-warnings --no-playlist --skip-download --write-sub --write-auto-sub --sub-lang "all,-live_chat" --sub-format vtt -o "${subBase}.%(ext)s" "${url}"`;

  try {
    console.log(`[yt-dlp-subtitles] Fetching subtitles for ${url}...`);
    await execAsync(cmd, { timeout: 25000 });
    const tmpFiles = fs
      .readdirSync(os.tmpdir())
      .filter(
        (f) => f.startsWith(path.basename(subBase)) && f.endsWith(".vtt"),
      );
    if (tmpFiles.length > 0) {
      // Prefer Arabic vtt if present, then French, English, or first available
      const bestFile =
        tmpFiles.find((f) => f.includes(".ar")) ||
        tmpFiles.find((f) => f.includes(".fr")) ||
        tmpFiles.find((f) => f.includes(".en")) ||
        tmpFiles[0];
      const fullPath = path.join(os.tmpdir(), bestFile);
      const content = fs.readFileSync(fullPath, "utf-8");
      try {
        tmpFiles.forEach((f) => fs.unlinkSync(path.join(os.tmpdir(), f)));
      } catch {}
      const parsed = parseVttText(content);
      if (parsed && !isGenericBoilerplate(parsed)) {
        console.log(
          `[yt-dlp-subtitles] Successfully extracted ${parsed.length} characters of subtitles`,
        );
        return parsed;
      }
    }
  } catch (e: any) {
    console.log(`[yt-dlp-subtitles notice] ${formatYtDlpNotice(e)}`);
  }
  return "";
}

// Function to download audio stream directly from any video URL using yt-dlp + ffmpeg
async function downloadAudioWithYtDlp(
  url: string,
): Promise<{ filePath: string; mimeType: string } | null> {
  const ytDlpCmd = ensureYtDlp();
  const cookiesOpt = getCookiesOption();
  const outTemplate = path.join(os.tmpdir(), `ytdlp_audio_${Date.now()}`);

  const userAgent = `"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"`;
  const referer = url.includes("instagram.com")
    ? `"https://www.instagram.com/"`
    : `"https://www.google.com/"`;

  const cmd = `"${ytDlpCmd}" ${cookiesOpt} --user-agent ${userAgent} --referer ${referer} --add-header "Accept-Language:en-US,en;q=0.9" --no-warnings --no-playlist --max-filesize 150M -f "ba/b/best" --extract-audio --audio-format m4a -o "${outTemplate}.%(ext)s" "${url}"`;

  try {
    console.log(`[yt-dlp] Downloading audio for ${url}...`);
    await execAsync(cmd, { timeout: 120000 });
    let rawPath = "";
    const expectedPath = `${outTemplate}.m4a`;
    if (fs.existsSync(expectedPath)) {
      rawPath = expectedPath;
    } else {
      const files = fs
        .readdirSync(os.tmpdir())
        .filter((f) => f.startsWith(path.basename(outTemplate)));
      if (files.length > 0) {
        rawPath = path.join(os.tmpdir(), files[0]);
      }
    }

    if (rawPath && fs.existsSync(rawPath)) {
      console.log(
        `[yt-dlp] Raw audio downloaded: ${rawPath} (${fs.statSync(rawPath).size} bytes)`,
      );
      const compressedPath = `${rawPath}_compressed.m4a`;
      // Attempt ffmpeg compression if available; otherwise return raw download
      if (ensureFfmpegExists()) {
        try {
          console.log(`[ffmpeg] Compressing audio to 32k mono for Gemini...`);
          await execAsync(
            `ffmpeg -y -i "${rawPath}" -vn -ac 1 -ar 16000 -b:a 32k "${compressedPath}"`,
            { timeout: 90000 },
          );
          if (
            fs.existsSync(compressedPath) &&
            fs.statSync(compressedPath).size > 0
          ) {
            try {
              fs.unlinkSync(rawPath);
            } catch {}
            console.log(
              `[ffmpeg] Audio compressed successfully: ${fs.statSync(compressedPath).size} bytes`,
            );
            return { filePath: compressedPath, mimeType: "audio/m4a" };
          }
        } catch (compressErr) {
          console.warn(
            "[ffmpeg] Audio compression notice, proceeding with raw file:",
            compressErr,
          );
        }
      } else {
        console.warn(
          "[ffmpeg] ffmpeg not found on PATH — skipping audio compression.",
        );
      }
      return { filePath: rawPath, mimeType: "audio/m4a" };
    }
  } catch (e: any) {
    console.log(`[yt-dlp audio notice] ${formatYtDlpNotice(e)}`);
  }
  return null;
}

// Helper to fetch real metadata and captions from YouTube and social media links
async function fetchLinkMetadataAndContext(url: string): Promise<{
  title: string;
  author?: string;
  description?: string;
  transcriptText?: string;
}> {
  // Check for YouTube links first
  const ytMatch = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/i,
  );
  if (ytMatch && ytMatch[1]) {
    const videoId = ytMatch[1];
    let title = "";
    let author = "";
    let description = "";
    let transcriptText = "";

    // 1. Fetch official YouTube oEmbed JSON for accurate title & channel author
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
      );
      if (oembedRes.ok) {
        const oembedData: any = await oembedRes.json();
        title = decodeHTMLEntities(oembedData.title || "");
        author = decodeHTMLEntities(oembedData.author_name || "");
      }
    } catch (e) {
      console.warn("YouTube oEmbed fetch error:", e);
    }

    // 2. Fetch clean transcript via youtube-transcript package (primary)
    try {
      const { YoutubeTranscript } = await import("youtube-transcript");
      let transcriptItems = await YoutubeTranscript.fetchTranscript(
        videoId,
      ).catch(() => null);
      if (!transcriptItems || transcriptItems.length === 0) {
        for (const lang of ["ar", "fr", "en", "es", "de"]) {
          transcriptItems = await YoutubeTranscript.fetchTranscript(videoId, {
            lang,
          }).catch(() => null);
          if (transcriptItems && transcriptItems.length > 0) break;
        }
      }
      if (transcriptItems && transcriptItems.length > 0) {
        transcriptText = transcriptItems
          .map((item) => decodeHTMLEntities(item.text))
          .join(" ");
        console.log(
          `[youtube-transcript] Successfully fetched ${transcriptItems.length} items (${transcriptText.length} chars)`,
        );
      }
    } catch (e) {
      console.warn("YouTube transcript package fetch error:", e);
    }

    // 3. Fallback to yt-dlp subtitle extraction if youtube-transcript returned empty
    if (!transcriptText || isGenericBoilerplate(transcriptText)) {
      console.log(
        `[YouTube Subtitles] Falling back to yt-dlp subtitle extraction...`,
      );
      transcriptText = await fetchYtDlpSubtitles(url);
    }

    // 4. Fetch page HTML to extract full description
    try {
      const pageRes = await fetch(
        `https://www.youtube.com/watch?v=${videoId}`,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
          },
        },
      );
      if (pageRes.ok) {
        const html = await pageRes.text();
        const shortDescMatch = html.match(/"shortDescription":"(.*?)"/s);
        if (shortDescMatch && shortDescMatch[1]) {
          try {
            description = JSON.parse(`"${shortDescMatch[1]}"`);
          } catch {
            description = shortDescMatch[1]
              .replace(/\\n/g, "\n")
              .replace(/\\"/g, '"');
          }
        }
        if (!description) {
          const descMatch =
            html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) ||
            html.match(
              /<meta\s+property="og:description"\s+content="([^"]*)"/i,
            );
          if (descMatch && descMatch[1]) {
            description = decodeHTMLEntities(descMatch[1]);
          }
        }
      }
    } catch (e) {
      console.warn("YouTube HTML page fetch error:", e);
    }

    if (isGenericBoilerplate(description)) description = "";
    if (isGenericBoilerplate(transcriptText)) transcriptText = "";

    description = description.replace(/(\.\.\.|\…)+$/g, "").trim();
    transcriptText = transcriptText.replace(/(\.\.\.|\…)+$/g, "").trim();

    return { title, author, description, transcriptText };
  }

  // Non-YouTube links (Instagram, TikTok, Facebook, X, etc.)
  let transcriptText = await fetchYtDlpSubtitles(url);
  let title = "";
  let description = "";
  let author = "";

  // 1. Attempt yt-dlp metadata dump for deep post extraction
  try {
    const ytDlpCmd = ensureYtDlp();
    const cookiesOpt = getCookiesOption();
    const userAgent = `"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"`;
    const execRes = await execAsync(
      `"${ytDlpCmd}" ${cookiesOpt} --user-agent ${userAgent} --no-warnings --no-playlist --skip-download --dump-json "${url}"`,
      { timeout: 15000 },
    );
    const jsonStr = execRes.stdout ? execRes.stdout.trim() : "";
    if (jsonStr) {
      const parsedMeta = JSON.parse(jsonStr);
      if (parsedMeta.title) title = decodeHTMLEntities(parsedMeta.title);
      if (parsedMeta.uploader || parsedMeta.channel)
        author = decodeHTMLEntities(parsedMeta.uploader || parsedMeta.channel);
      if (parsedMeta.description)
        description = decodeHTMLEntities(parsedMeta.description);
    }
  } catch (e) {
    console.log(`[yt-dlp metadata notice] ${formatYtDlpNotice(e)}`);
  }

  // 2. Fallback to OpenGraph Web Scraping if title or description missing
  if (!title || !description) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
          "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
        },
      });
      if (res.ok) {
        const html = await res.text();
        const titleMatch =
          html.match(/<meta\s+property="og:title"\s+content="([^"]*)"/i) ||
          html.match(/<title>(.*?)<\/title>/i);
        const descMatch =
          html.match(
            /<meta\s+property="og:description"\s+content="([^"]*)"/i,
          ) || html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);

        if (!title) title = decodeHTMLEntities(titleMatch ? titleMatch[1] : "");
        if (!description)
          description = decodeHTMLEntities(descMatch ? descMatch[1] : "");

        if (!author && title) {
          if (
            title.includes("على Instagram") ||
            title.includes("on Instagram")
          ) {
            const authorPart = title
              .split(/على Instagram|on Instagram/)[0]
              .trim();
            if (authorPart) author = authorPart;
          } else if (title.includes("TikTok")) {
            const authorPart = title.split(/on TikTok|على TikTok/)[0].trim();
            if (authorPart) author = authorPart;
          }
        }
      }
    } catch (e) {
      console.warn("Page scraping failed for URL:", url);
    }
  }

  // Clean social media metrics (likes, comments, date prefixes) from description
  if (description) {
    description = description.replace(
      /^[\d,.]+\s*(likes|comments|اعجاب|تعليق)[^:]*:\s*/i,
      "",
    );
    description = description.replace(
      /^[\d,.]+\s*likes,\s*[\d,.]+\s*comments[^:]*:\s*/i,
      "",
    );
    description = description.replace(/^[^\":]*?:\s*\"/i, "");
    description = description
      .replace(
        /^["\s\u200e\u200f\u202a-\u202e\.]+|["\s\u200e\u200f\u202a-\u202e\.]+$/g,
        "",
      )
      .trim();
  }

  // Clean generic login or auth titles from social media pages
  if (
    !title ||
    title.includes("تسجيل الدخول") ||
    title.includes("Log In") ||
    title.toLowerCase().includes("login")
  ) {
    if (url.includes("instagram.com")) {
      title = "منشور إنستغرام (Instagram Post)";
    } else if (url.includes("tiktok.com")) {
      title = "فيديو تيك توك (TikTok Video)";
    } else {
      title = "فيديو وسائل التواصل الاجتماعي";
    }
  }

  return {
    title: title || "فيديو وسائل التواصل الاجتماعي",
    author,
    description:
      description && !description.toLowerCase().includes("login")
        ? description
        : title,
    transcriptText: transcriptText || "",
  };
}

// Helper function to process video/audio buffer with Gemini
async function processMediaWithGemini(
  buffer: Buffer,
  mimeType: string,
  fileName: string,
  referenceTranscript?: string,
) {
  const ai = getGeminiClient();
  const base64Data = buffer.toString("base64");

  const prompt = `
You are a world-class verbatim speech transcription AI.
Analyze the provided audio/video media file and produce an exact, word-for-word transcript (تفريغ صوتي حرفي 100%).

${
  referenceTranscript && referenceTranscript.trim().length > 20
    ? `OFFICIAL CAPTIONS / SUBTITLES REFERENCE FROM VIDEO SOURCE:
"${referenceTranscript.trim()}"

IMPORTANT DIRECTION: Use the above reference subtitle text alongside the audio to ensure that your generated "transcript" field contains the COMPLETE, FULL, 100% VERBATIM text of the entire video from start to end without skipping or omitting ANY words or sentences.`
    : ""
}

MANDATORY INSTRUCTIONS FOR "transcript":
1. Transcribe EVERY single spoken word, sentence, and phrase in its original spoken language (e.g., Tunisian Derja, Arabic, English, French).
2. Do NOT summarize, truncate, omit, or replace any spoken text with generic statements or placeholders.
3. Write out the exact spoken dialogue, instructions, and script directly and completely from beginning to end.

MANDATORY INSTRUCTIONS FOR "summary":
Provide a concise 1-2 sentence summary of the core video message.

MANDATORY INSTRUCTIONS FOR "originalLanguage":
Identify the primary spoken language (e.g., "العربية (اللهجة التونسية/العامية)", "العربية", "Français", "English").

MANDATORY INSTRUCTIONS FOR "timestamps":
List 3 to 6 key timestamps with brief descriptions of what is spoken at that moment.

MANDATORY INSTRUCTIONS FOR "translations":
Provide natural, accurate translations of the verbatim transcript into Arabic (ar), French (fr), and English (en).

Return the result strictly as a valid JSON object matching the requested schema.
`;

  const models = [
    "gemini-2.0-flash",
    "gemini-2.5-flash",
    "gemini-2.0-flash-lite",
  ];
  let lastErr: any = null;

  for (const model of models) {
    try {
      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model,
          contents: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            { text: prompt },
          ],
          config: {
            maxOutputTokens: 8192,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                originalLanguage: { type: Type.STRING },
                transcript: { type: Type.STRING },
                summary: { type: Type.STRING },
                timestamps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      time: { type: Type.STRING },
                      text: { type: Type.STRING },
                    },
                  },
                },
                translations: {
                  type: Type.OBJECT,
                  properties: {
                    ar: {
                      type: Type.STRING,
                      description: "Translation in Arabic",
                    },
                    fr: {
                      type: Type.STRING,
                      description: "Translation in French",
                    },
                    en: {
                      type: Type.STRING,
                      description: "Translation in English",
                    },
                  },
                },
              },
              required: [
                "originalLanguage",
                "transcript",
                "summary",
                "translations",
              ],
            },
          },
        }),
      );

      const rawText = response.text?.trim() || "{}";
      return JSON.parse(rawText);
    } catch (err: any) {
      console.log(`[Gemini Media notice] ${formatGeminiNotice(err, model)}`);
      lastErr = err;
    }
  }

  throw lastErr || new Error("All Gemini models failed to process media.");
}

// Transcribe Uploaded File
app.post(
  "/api/transcribe/upload",
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err) {
        console.error("Multer upload error:", err);
        const msg =
          err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
            ? "حجم الفيديو كبير جداً (يتجاوز الحد الأقصى 250 ميجابايت)."
            : `تعذر رفع الملف: ${err?.message || "خطأ أثناء استقبال الملف"}`;
        return res.status(400).json({ error: msg });
      }
      next();
    });
  },
  async (req, res) => {
    const file = req.file;
    if (!file) {
      return res
        .status(400)
        .json({ error: "رجاءً اختار فيديو أو ملف صوتي للتحميل" });
    }

    const cleanTitle = cleanFilename(file.originalname);

    try {
      let buffer: Buffer;
      let mimeType = file.mimetype;

      // 1. First attempt ffmpeg pure audio extraction (compresses 10-100MB MP4 into 1-3MB audio)
      const extracted = await extractAudioWithFfmpeg(file.path);
      if (extracted) {
        buffer = extracted.audioBuffer;
        mimeType = extracted.mimeType;
      } else {
        buffer = fs.readFileSync(file.path);
        if (!mimeType || mimeType === "application/octet-stream") {
          const ext = path.extname(cleanTitle).toLowerCase();
          if (ext === ".mp4") mimeType = "video/mp4";
          else if (ext === ".webm") mimeType = "video/webm";
          else if (ext === ".mov") mimeType = "video/quicktime";
          else if (ext === ".avi") mimeType = "video/x-msvideo";
          else if (ext === ".mkv") mimeType = "video/x-matroska";
          else if (ext === ".mp3") mimeType = "audio/mp3";
          else if (ext === ".wav") mimeType = "audio/wav";
          else if (ext === ".m4a") mimeType = "audio/m4a";
          else if (ext === ".ogg") mimeType = "audio/ogg";
          else mimeType = "video/mp4";
        }
      }

      const result = await processMediaWithGemini(buffer, mimeType, cleanTitle);

      const newItem: TranscriptionItem = {
        id: Date.now().toString(),
        title: cleanTitle,
        sourceType: "upload",
        fileName: cleanTitle,
        hasExactAudioUpload: true,
        originalLanguage: result.originalLanguage || "المكتشفة تلقائياً",
        transcript: result.transcript || "",
        summary: result.summary || "",
        timestamps: result.timestamps || [],
        translations: {
          ar: result.translations?.ar || result.transcript,
          fr: result.translations?.fr || "",
          en: result.translations?.en || "",
        },
        createdAt: new Date().toISOString(),
      };

      history.unshift(newItem);

      // Clean up temporary uploaded file
      try {
        if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      } catch {}

      return res.json({ item: newItem });
    } catch (err: any) {
      console.error("Upload transcription error:", err);
      if (file && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch {}
      }

      const errStr = String(err?.message || err || "");
      if (
        errStr.includes("429") ||
        errStr.includes("RESOURCE_EXHAUSTED") ||
        errStr.includes("Quota") ||
        errStr.includes("rate-limits")
      ) {
        return res.status(429).json({
          error:
            "تم تجاوز الحد الأقصى اليومي/المؤقت لطلبات الذكاء الاصطناعي (Quota Exceeded). يرجى الانتظار دقيقة واحدة ثم إعادة المحاولة.",
        });
      }

      let cleanMsg =
        err?.message || "حدث خطأ أثناء معالجة الفيديو بالذكاء الاصطناعي";
      if (cleanMsg.includes("<!doctype") || cleanMsg.includes("<html")) {
        cleanMsg = "تعذر على الخادم معالجة الملف، يرجى إعادة المحاولة.";
      } else if (cleanMsg.startsWith("{") && cleanMsg.endsWith("}")) {
        try {
          const parsed = JSON.parse(cleanMsg);
          cleanMsg = parsed?.error?.message || parsed?.message || cleanMsg;
        } catch {}
      }

      return res.status(500).json({
        error: cleanMsg,
      });
    }
  },
);

// Cookies Management API (Anti-Bot Session Cookies for Instagram / TikTok / YouTube)
app.get("/api/cookies", (_req, res) => {
  const cookiesPath = path.join(process.cwd(), "cookies.txt");
  const exists = fs.existsSync(cookiesPath);
  res.json({
    hasCookies: exists,
    filePath: exists ? cookiesPath : null,
  });
});

app.post("/api/cookies", (req, res) => {
  const { cookiesText } = req.body;
  if (!cookiesText || typeof cookiesText !== "string") {
    return res
      .status(400)
      .json({ error: "الرجاء إدخال محتوى ملف cookies.txt الصحيح" });
  }
  const cookiesPath = path.join(process.cwd(), "cookies.txt");
  fs.writeFileSync(cookiesPath, cookiesText.trim(), "utf-8");
  return res.json({
    success: true,
    message: "تم حفظ ملف cookies.txt بنجاح لتجاوز حظر الـ Anti-Bot!",
  });
});

app.delete("/api/cookies", (_req, res) => {
  const cookiesPath = path.join(process.cwd(), "cookies.txt");
  if (fs.existsSync(cookiesPath)) {
    fs.unlinkSync(cookiesPath);
  }
  res.json({ success: true, message: "تم حذف ملف cookies.txt" });
});

// Transcribe Media Link (YouTube, Social Media, Direct URL)
app.post("/api/transcribe/link", async (req, res) => {
  const { url } = req.body;
  if (!url || typeof url !== "string" || !/^https?:\/\//i.test(url.trim())) {
    return res
      .status(400)
      .json({ error: "الرجاء إدخال رابط فيديو أو صوت صحيح (http/https)" });
  }

  const cleanUrl = url.trim();
  let meta: {
    title: string;
    author?: string;
    description?: string;
    transcriptText?: string;
  } | null = null;

  try {
    const ai = getGeminiClient();

    // Check if it's a direct downloadable media link (e.g. .mp4, .mp3, .webm, .wav, .m4a)
    const isDirectMedia = /\.(mp4|mp3|webm|wav|m4a|ogg|mov)(\?.*)?$/i.test(
      cleanUrl,
    );

    if (isDirectMedia) {
      const response = await fetch(cleanUrl);
      if (!response.ok) {
        throw new Error(
          `تعذر تحميل الملف من الرابط المباشر (رمز الاستجابة ${response.status})`,
        );
      }
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const contentType = response.headers.get("content-type") || "video/mp4";
      const fileName = path.basename(new URL(cleanUrl).pathname) || "video.mp4";

      const result = await processMediaWithGemini(
        buffer,
        contentType,
        fileName,
      );

      const newItem: TranscriptionItem = {
        id: Date.now().toString(),
        title: fileName,
        sourceType: "link",
        sourceUrl: cleanUrl,
        hasExactAudioUpload: true,
        originalLanguage: result.originalLanguage || "المكتشفة تلقائياً",
        transcript: result.transcript || "",
        summary: result.summary || "",
        timestamps: result.timestamps || [],
        translations: {
          ar: result.translations?.ar || result.transcript,
          fr: result.translations?.fr || "",
          en: result.translations?.en || "",
        },
        createdAt: new Date().toISOString(),
      };

      history.unshift(newItem);
      return res.json({ item: newItem });
    }

    // For social media / YouTube links or general web video links:
    // 1. Fetch metadata (Title, Author, Description, Subtitles/Captions)
    meta = await fetchLinkMetadataAndContext(cleanUrl);
    const verifiedTitle = meta.title || "فيديو وسائل التواصل الاجتماعي";

    // 2. FAST PATH: If official subtitles/captions were already extracted directly from link
    if (
      meta.transcriptText &&
      meta.transcriptText.trim().length > 30 &&
      !isGenericBoilerplate(meta.transcriptText)
    ) {
      console.log(
        `[Link Route] Direct subtitles/captions found (${meta.transcriptText.length} chars).`,
      );
      const directTranscript = meta.transcriptText.trim();

      // Try quick Gemini summarization/translation if quota permits
      let summary = "";
      let translations = { ar: directTranscript, fr: "", en: "" };
      try {
        const prompt = `Summarize and translate this transcript briefly in JSON: "${directTranscript.slice(0, 3000)}"`;
        const res = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                translations: {
                  type: Type.OBJECT,
                  properties: {
                    ar: { type: Type.STRING },
                    fr: { type: Type.STRING },
                    en: { type: Type.STRING },
                  },
                },
              },
            },
          },
        });
        if (res.text) {
          const parsed = JSON.parse(res.text.trim());
          if (parsed.summary) summary = parsed.summary;
          if (parsed.translations) {
            translations.ar = parsed.translations.ar || directTranscript;
            translations.fr = parsed.translations.fr || "";
            translations.en = parsed.translations.en || "";
          }
        }
      } catch (e) {
        console.log(
          `[Link Route] Gemini enhancement notice: ${formatGeminiNotice(e, "gemini-2.5-flash")}`,
        );
      }

      const newItem: TranscriptionItem = {
        id: Date.now().toString(),
        title: verifiedTitle,
        sourceType: "link",
        sourceUrl: cleanUrl,
        channelOrAuthor: meta.author,
        hasExactAudioUpload: true,
        originalLanguage: "العربية / المكتشفة تلقائياً",
        transcript: directTranscript,
        summary: summary || meta.description || "",
        timestamps: [],
        translations,
        createdAt: new Date().toISOString(),
      };

      history.unshift(newItem);
      return res.json({ item: newItem });
    }

    // 3. ATTEMPT DIRECT AUDIO EXTRACTION USING YT-DLP & FFMPEG
    console.log(`[yt-dlp] Attempting direct audio extraction for: ${cleanUrl}`);
    const audioInfo = await downloadAudioWithYtDlp(cleanUrl);

    if (audioInfo) {
      try {
        const audioBuffer = fs.readFileSync(audioInfo.filePath);
        try {
          fs.unlinkSync(audioInfo.filePath);
        } catch {}

        console.log(
          `[Gemini Audio] Sending extracted audio (${audioBuffer.length} bytes) to Gemini...`,
        );
        const result = await processMediaWithGemini(
          audioBuffer,
          audioInfo.mimeType,
          verifiedTitle,
          meta.transcriptText,
        );

        let finalTranscript = result.transcript || "";
        if (
          meta.transcriptText &&
          meta.transcriptText.trim().length >
            finalTranscript.trim().length * 1.2 &&
          !isGenericBoilerplate(meta.transcriptText)
        ) {
          console.log(
            `[Transcript Protection] Official captions (${meta.transcriptText.length} chars) are longer/more complete than Gemini audio output (${finalTranscript.length} chars). Using full official captions.`,
          );
          finalTranscript = meta.transcriptText.trim();
        }

        const newItem: TranscriptionItem = {
          id: Date.now().toString(),
          title: verifiedTitle,
          sourceType: "link",
          sourceUrl: cleanUrl,
          channelOrAuthor: meta.author,
          hasExactAudioUpload: true,
          originalLanguage: result.originalLanguage || "المكتشفة تلقائياً",
          transcript: finalTranscript,
          summary: result.summary || "",
          timestamps: result.timestamps || [],
          translations: {
            ar: result.translations?.ar || finalTranscript,
            fr: result.translations?.fr || "",
            en: result.translations?.en || "",
          },
          createdAt: new Date().toISOString(),
        };

        history.unshift(newItem);
        return res.json({ item: newItem });
      } catch (err: any) {
        console.log(
          `[yt-dlp + Gemini] Audio transcription notice: ${formatGeminiNotice(err, "audio")}`,
        );
      }
    }

    // 4. FALLBACK: Use metadata context prompt synthesis or direct description
    const prompt = `
The user provided a video link: "${cleanUrl}".

Extracted VERIFIED REAL METADATA & CAPTIONS from the post:
- Video Title: "${verifiedTitle}"
- Channel / Author: "${meta.author || "غير محدد"}"
- Caption / Description: "${meta.description || "لا يوجد وصف"}"
${meta.transcriptText ? `- Extracted Subtitles/Captions (Full Text): "${meta.transcriptText}"` : ""}

STRICT RULES FOR TRANSCRIPTION:
1. Set the "title" property in JSON strictly to "${verifiedTitle}".
2. FOR THE "transcript" FIELD:
   - Output ONLY the EXACT verbatim spoken script, caption content, or full text of the video directly and completely word-for-word.
   - ABSOLUTELY FORBIDDEN: Do NOT output ANY meta commentary, generic introductions, or synthetic wrapper phrases like "يتناول هذا المقطع...", "يشرح المتحدث...", "التفريغ الصوتي والتفاصيل...", "العنوان الرئيسي الموثق...", or "💡 نصيحة".
   - Output the raw verbatim script/captions text directly.
3. Set the "summary" field to empty string "" or a brief 1-sentence note.
4. Detect the primary language and provide natural translations into Arabic (ar), French (fr), and English (en).

Return strictly a JSON object matching the requested schema.
`;

    const models = [
      "gemini-2.5-flash",
      "gemini-2.5-pro",
      "gemini-2.0-flash",
      "gemini-2.0-flash-lite",
    ];
    let geminiRes: any = null;

    for (const model of models) {
      try {
        geminiRes = await callGeminiWithRetry(() =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              maxOutputTokens: 8192,
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  originalLanguage: { type: Type.STRING },
                  transcript: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  timestamps: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        time: { type: Type.STRING },
                        text: { type: Type.STRING },
                      },
                    },
                  },
                  translations: {
                    type: Type.OBJECT,
                    properties: {
                      ar: { type: Type.STRING },
                      fr: { type: Type.STRING },
                      en: { type: Type.STRING },
                    },
                  },
                },
                required: [
                  "title",
                  "originalLanguage",
                  "transcript",
                  "summary",
                  "translations",
                ],
              },
            },
          }),
        );
        if (geminiRes) break;
      } catch (e: any) {
        console.log(
          `[Link Gemini Fallback notice] ${formatGeminiNotice(e, model)}`,
        );
      }
    }

    let parsed: any = {};
    if (geminiRes && geminiRes.text) {
      try {
        parsed = JSON.parse(geminiRes.text.trim());
      } catch {}
    }

    let finalTranscript = "";
    if (
      meta.transcriptText &&
      meta.transcriptText.trim().length > 10 &&
      !isGenericBoilerplate(meta.transcriptText)
    ) {
      finalTranscript = meta.transcriptText.trim();
    } else if (
      parsed.transcript &&
      parsed.transcript.trim().length > 10 &&
      !isGenericBoilerplate(parsed.transcript)
    ) {
      finalTranscript = parsed.transcript.trim();
    } else if (
      meta.description &&
      meta.description.trim().length > 10 &&
      !isGenericBoilerplate(meta.description)
    ) {
      finalTranscript = meta.description.trim();
    } else {
      finalTranscript = verifiedTitle;
    }
    finalTranscript = finalTranscript.replace(/(\.\.\.|\…)+$/g, "").trim();

    const newItem: TranscriptionItem = {
      id: Date.now().toString(),
      title: meta.title || parsed.title || cleanUrl,
      sourceType: "link",
      sourceUrl: cleanUrl,
      channelOrAuthor: meta.author,
      hasExactAudioUpload: false,
      originalLanguage: parsed.originalLanguage || "المكتشفة تلقائياً",
      transcript: finalTranscript,
      summary: parsed.summary || "",
      timestamps: parsed.timestamps || [],
      translations: {
        ar: parsed.translations?.ar || finalTranscript,
        fr: parsed.translations?.fr || "",
        en: parsed.translations?.en || "",
      },
      createdAt: new Date().toISOString(),
    };

    history.unshift(newItem);
    return res.json({ item: newItem });
  } catch (err: any) {
    console.error("Link transcription error:", err);

    // If we have any metadata (title, description, transcriptText, or url), return a graceful fallback item
    const fallbackTitle =
      meta && meta.title ? meta.title : "فيديو وسائل التواصل الاجتماعي";
    const fallbackTranscript =
      meta && meta.transcriptText && meta.transcriptText.trim().length > 0
        ? meta.transcriptText.trim()
        : meta && meta.description && meta.description.trim().length > 0
          ? meta.description.trim()
          : fallbackTitle;

    if (fallbackTranscript && fallbackTranscript.length > 0) {
      const fallbackItem: TranscriptionItem = {
        id: Date.now().toString(),
        title: fallbackTitle,
        sourceType: "link",
        sourceUrl: cleanUrl,
        channelOrAuthor: meta?.author,
        hasExactAudioUpload: false,
        originalLanguage: "العربية / المكتشفة تلقائياً",
        transcript: fallbackTranscript,
        summary: meta && meta.description ? meta.description : "",
        timestamps: [],
        translations: {
          ar: fallbackTranscript,
          fr: "",
          en: "",
        },
        createdAt: new Date().toISOString(),
      };

      history.unshift(fallbackItem);
      return res.json({ item: fallbackItem });
    }

    const errStr = String(err?.message || err || "");
    if (
      errStr.includes("429") ||
      errStr.includes("RESOURCE_EXHAUSTED") ||
      errStr.includes("Quota")
    ) {
      return res.status(429).json({
        error:
          "تم تجاوز الحد الأقصى المؤقت لطلبات الذكاء الاصطناعي (Quota Exceeded). يرجى الانتظار دقيقة ثم إعادة المحاولة أو رفع ملف فيديو MP4 مباشرة.",
      });
    }

    return res.status(500).json({
      error:
        "تعذر معالجة الرابط. يرجى التأكد من أن الرابط عام وصحيح، أو رفعه كملف فيديو مباشرة.",
    });
  }
});

// Translate Endpoint for On-Demand Translation
app.post("/api/translate", async (req, res) => {
  const { text, targetLang } = req.body;
  if (!text || !targetLang) {
    return res.status(400).json({ error: "المحتوى أو لغة الهدف غير متوفرة" });
  }

  const langNames: Record<string, string> = {
    ar: "Arabic (العربية)",
    fr: "French (Français)",
    en: "English",
  };

  const targetLangName = langNames[targetLang] || targetLang;

  try {
    const ai = getGeminiClient();
    const prompt = `
You are a professional multi-lingual translator.
Translate the following text accurately, preserving tone and meaning, into ${targetLangName}.

Text to translate:
"""
${text}
"""

Return only the translated text. Do not add intro/outro quotes or commentary.
`;

    const models = [
      "gemini-2.5-flash",
      "gemini-2.5-pro",
      "gemini-2.0-flash",
      "gemini-2.0-flash-lite",
    ];
    let translatedText = text;
    let translatedSuccess = false;

    for (const model of models) {
      try {
        const response = await callGeminiWithRetry(() =>
          ai.models.generateContent({
            model,
            contents: prompt,
          }),
        );
        if (response.text?.trim()) {
          translatedText = response.text.trim();
          translatedSuccess = true;
          break;
        }
      } catch (e) {
        console.log(
          `[Translate Gemini notice] ${formatGeminiNotice(e, model)}`,
        );
      }
    }

    if (translatedSuccess) {
      return res.json({ translatedText, targetLang });
    }
    return res.json({ translatedText: text, targetLang });
  } catch (err: any) {
    console.error("Translation error:", err);
    const errStr = String(err?.message || err || "");
    if (
      errStr.includes("429") ||
      errStr.includes("RESOURCE_EXHAUSTED") ||
      errStr.includes("Quota")
    ) {
      return res.status(429).json({
        error: "تجاوز حد الاستخدام المؤقت للترجمة. حاول مجدداً بعد دقيقة.",
      });
    }
    return res.status(500).json({ error: "فشلت الترجمة، حاول مجدداً" });
  }
});

// Cookies.txt API endpoints for yt-dlp authentication
app.get("/api/cookies", (_req, res) => {
  const possiblePaths = [
    path.join(process.cwd(), "cookies.txt"),
    path.join(process.cwd(), "instagram_cookies.txt"),
    "/tmp/cookies.txt",
  ];
  const hasCookies = possiblePaths.some(
    (p) => fs.existsSync(p) && fs.statSync(p).size > 10,
  );
  return res.json({ hasCookies });
});

app.post("/api/cookies", (req, res) => {
  const { cookiesText } = req.body;
  if (
    !cookiesText ||
    typeof cookiesText !== "string" ||
    cookiesText.trim().length < 10
  ) {
    return res
      .status(400)
      .json({ error: "محتوى cookies.txt غير صالح أو فارغ." });
  }

  try {
    const cleanContent = cookiesText.trim() + "\n";
    fs.writeFileSync("/tmp/cookies.txt", cleanContent, "utf-8");
    fs.writeFileSync(
      path.join(process.cwd(), "cookies.txt"),
      cleanContent,
      "utf-8",
    );
    console.log("[Cookies] Successfully updated cookies.txt file");
    return res.json({
      success: true,
      message: "تم حفظ ملف cookies.txt بنجاح!",
    });
  } catch (e: any) {
    console.error("[Cookies] Save error:", e);
    return res.status(500).json({ error: "فشل حفظ ملف الكوكيز على السيرفر." });
  }
});

app.delete("/api/cookies", (_req, res) => {
  const possiblePaths = [
    path.join(process.cwd(), "cookies.txt"),
    path.join(process.cwd(), "instagram_cookies.txt"),
    "/tmp/cookies.txt",
  ];
  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch {}
  }
  return res.json({ success: true, message: "تم حذف ملف cookies.txt بنجاح" });
});

// Catch-all for non-existent /api/* routes (Guarantees API requests never fall through to Vite index.html)
app.all("/api/*", (_req, res) => {
  res.status(404).json({
    error: "مسار API المطلوب غير موجود.",
  });
});

// Global Express Error Handler (Ensures all errors return JSON instead of HTML)
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("[Global Error Handler]:", err);
    if (res.headersSent) return;
    const status =
      err.status ||
      err.statusCode ||
      (err instanceof multer.MulterError ? 400 : 500);
    return res.status(status).json({
      error: err?.message || "حدث خطأ غير متوقع في الخادم أثناء معالجة الطلب.",
    });
  },
);

// Vite / Production Middleware Setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
  server.timeout = 300000; // 5 minutes timeout for heavy processing
  server.keepAliveTimeout = 120000;
  server.headersTimeout = 120000;
}

startServer();
