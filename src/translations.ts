export type UILanguage = "en" | "fr" | "ar";

export interface Translations {
  headerBadge: string;
  appName: string;
  appSubtitle: string;
  geminiNotice: string;

  uploadTabFile: string;
  uploadTabLink: string;
  dragDropTitle: string;
  dragDropSub: string;
  changeFile: string;
  fileSize: string;
  linkLabel: string;
  linkPlaceholder: string;
  supportedPlatforms: string;
  proTip: string;
  cookiesBtn: string;
  btnProcessUpload: string;
  btnProcessLink: string;
  loadingUpload: string;
  loadingLink: string;
  errorTitle: string;

  originalLang: string;
  uploadedFile: string;
  videoLink: string;
  channelCreator: string;
  btnCopy: string;
  btnCopied: string;
  btnDownload: string;
  translationBarTitle: string;
  translatingLive: string;
  btnOriginalText: string;
  btnLangAr: string;
  btnLangFr: string;
  btnLangEn: string;
  fullTranscriptTitle: string;
  translatedToAr: string;
  translatedToFr: string;
  translatedToEn: string;
  keyMomentsTitle: string;

  historyTitle: string;
  savedItems: string;
  emptyHistory: string;
  currentlyViewing: string;
  btnView: string;

  cookiesModalTitle: string;
  cookiesModalSub: string;
  cookiesActive: string;
  cookiesInactive: string;
  deleteCookies: string;
  cookiesExplanationTitle: string;
  cookiesExplanationText: string;
  pasteCookiesLabel: string;
  saveCookiesBtn: string;
  savingCookies: string;
  closeBtn: string;

  footerText: string;
}

export const translations: Record<UILanguage, Translations> = {
  en: {
    headerBadge: "AI Audio & Video Transcription (Gemini 3.6 Flash)",
    appName: "Video to Text Pro",
    appSubtitle:
      "Convert any video file (MP4, MOV...) or link from YouTube, TikTok, Instagram, or Facebook into accurate text with instant translation into English, French, and Arabic.",
    geminiNotice: "Notice: Gemini API key is not configured in the current environment.",

    uploadTabFile: "Upload Video File",
    uploadTabLink: "Social Media / YouTube Link",
    dragDropTitle: "Drag & drop video file here or click to choose",
    dragDropSub: "Supports all video and audio formats (MP4, WEBM, MOV, MKV, MP3, WAV) up to 100MB",
    changeFile: "Change File",
    fileSize: "Size",
    linkLabel: "Video or Audio URL",
    linkPlaceholder: "Paste YouTube, TikTok, Instagram, or direct MP4 link...",
    supportedPlatforms: "Supported Platforms",
    proTip:
      "Pro Tip: For fastest & most accurate direct audio transcription, upload your video file (MP4) directly in the 'Upload Video File' tab.",
    cookiesBtn: "Bypass & Cookie Settings",
    btnProcessUpload: "Extract Audio & Text ✨",
    btnProcessLink: "Extract Text from Link ✨",
    loadingUpload: "Uploading video & compressing audio via ffmpeg...",
    loadingLink: "Fetching video & processing transcript with AI...",
    errorTitle: "Operation Failed",

    originalLang: "Original Language",
    uploadedFile: "Uploaded File",
    videoLink: "Video Link",
    channelCreator: "Creator",
    btnCopy: "Copy Text",
    btnCopied: "Copied! ✅",
    btnDownload: "Download TXT",
    translationBarTitle: "Instant AI Translation (AR - FR - EN):",
    translatingLive: "Translating live with Gemini AI...",
    btnOriginalText: "🌐 Original Text",
    btnLangAr: "🇹🇳/🇦🇪 Arabic (AR)",
    btnLangFr: "🇫🇷 French (FR)",
    btnLangEn: "🇬🇧 English (EN)",
    fullTranscriptTitle: "Full Transcript Text",
    translatedToAr: "Translated to Arabic",
    translatedToFr: "Translated to French",
    translatedToEn: "Translated to English",
    keyMomentsTitle: "Key Highlights & Timestamps",

    historyTitle: "Transcription History",
    savedItems: "saved items",
    emptyHistory: "No saved transcriptions yet. Upload a video or paste a link to get started!",
    currentlyViewing: "Active",
    btnView: "View",

    cookiesModalTitle: "Cookies Settings (cookies.txt)",
    cookiesModalSub: "Bypass anti-bot rate limits and private blocks on Instagram & TikTok",
    cookiesActive: "cookies.txt is active and automatically passed to yt-dlp ✅",
    cookiesInactive: "No cookies.txt file currently present (standard yt-dlp active).",
    deleteCookies: "Delete File",
    cookiesExplanationTitle: "How anti-bot protection works & why cookies.txt helps",
    cookiesExplanationText:
      "Social platforms enforce rate limits or login restrictions on private or viral videos. Adding a cookies.txt file allows yt-dlp on the server to authenticate seamlessly and download audio at maximum speed.",
    pasteCookiesLabel: "Paste Netscape cookies.txt content here:",
    saveCookiesBtn: "Save cookies.txt 💾",
    savingCookies: "Saving...",
    closeBtn: "Close",

    footerText: "Video to Text Pro v2.0 • Powered by Gemini 3.6 Flash",
  },
  fr: {
    headerBadge: "Transcription Vidéo & Audio IA (Gemini 3.6 Flash)",
    appName: "Vidéo en Texte Pro",
    appSubtitle:
      "Convertissez n'importe quelle vidéo (MP4, MOV...) ou lien YouTube, TikTok, Instagram et Facebook en texte précis avec traduction instantanée en anglais, français et arabe.",
    geminiNotice: "Avertissement : La clé API Gemini n'est pas configurée dans l'environnement actuel.",

    uploadTabFile: "Téléverser une Vidéo",
    uploadTabLink: "Lien Réseaux Sociaux / YouTube",
    dragDropTitle: "Glissez-déposez la vidéo ici ou cliquez pour choisir",
    dragDropSub: "Prend en charge tous les formats vidéo et audio (MP4, WEBM, MOV, MKV, MP3, WAV) jusqu'à 100 Mo",
    changeFile: "Changer le fichier",
    fileSize: "Taille",
    linkLabel: "Lien Vidéo ou Audio",
    linkPlaceholder: "Collez un lien YouTube, TikTok, Instagram ou MP4 direct...",
    supportedPlatforms: "Plateformes supportées",
    proTip:
      "Conseil Pro : Pour une transcription directe plus rapide et précise, téléversez votre fichier vidéo (MP4) directement dans l'onglet 'Téléverser une Vidéo'.",
    cookiesBtn: "Paramètres de Cookies / Contournement",
    btnProcessUpload: "Extraire Audio & Texte ✨",
    btnProcessLink: "Extraire le Texte du Lien ✨",
    loadingUpload: "Téléversement et compression audio via ffmpeg...",
    loadingLink: "Récupération et traitement de la transcription avec l'IA...",
    errorTitle: "Échec de l'opération",

    originalLang: "Langue originale",
    uploadedFile: "Fichier téléversé",
    videoLink: "Lien vidéo",
    channelCreator: "Créateur",
    btnCopy: "Copier le texte",
    btnCopied: "Copié ! ✅",
    btnDownload: "Télécharger TXT",
    translationBarTitle: "Traduction IA instantanée (AR - FR - EN) :",
    translatingLive: "Traduction en direct avec Gemini IA...",
    btnOriginalText: "🌐 Texte Original",
    btnLangAr: "🇹🇳/🇦🇪 Arabe (AR)",
    btnLangFr: "🇫🇷 Français (FR)",
    btnLangEn: "🇬🇧 Anglais (EN)",
    fullTranscriptTitle: "Texte Intégral de la Transcription",
    translatedToAr: "Traduit en arabe",
    translatedToFr: "Traduit en français",
    translatedToEn: "Traduit en anglais",
    keyMomentsTitle: "Horodatages & Moments Clés",

    historyTitle: "Historique des Transcriptions",
    savedItems: "éléments enregistrés",
    emptyHistory: "Aucune transcription enregistrée. Téléversez une vidéo ou collez un lien pour commencer !",
    currentlyViewing: "Actif",
    btnView: "Afficher",

    cookiesModalTitle: "Configuration des Cookies (cookies.txt)",
    cookiesModalSub: "Contourner les limitations Anti-Bot et blocages sur Instagram & TikTok",
    cookiesActive: "Le fichier cookies.txt est actif et transmis à yt-dlp ✅",
    cookiesInactive: "Aucun fichier cookies.txt présent (yt-dlp standard actif).",
    deleteCookies: "Supprimer le fichier",
    cookiesExplanationTitle: "Comment fonctionne la protection Anti-Bot et pourquoi cookies.txt aide",
    cookiesExplanationText:
      "Les plateformes sociales appliquent des limites de débit ou des restrictions de connexion. L'ajout d'un fichier cookies.txt permet à yt-dlp de naviguer comme un utilisateur connecté et de télécharger l'audio à vitesse maximale.",
    pasteCookiesLabel: "Collez le contenu de votre fichier cookies.txt au format Netscape :",
    saveCookiesBtn: "Enregistrer cookies.txt 💾",
    savingCookies: "Enregistrement...",
    closeBtn: "Fermer",

    footerText: "Vidéo en Texte Pro v2.0 • Propulsé par Gemini 3.6 Flash",
  },
  ar: {
    headerBadge: "تفريغ الصوت والفيديو بالذكاء الاصطناعي (Gemini 3.6 Flash)",
    appName: "خرّج الكلام | Video to Text",
    appSubtitle:
      "حول أي فيديو (MP4, MOV...) أو رابط من يوتيوب، تيك توك، إنستغرام أو فيسبوك إلى نص مكتوب ودقيق مع إمكانية الترجمة الفورية للعربية والفرنسية والإنجليزية.",
    geminiNotice: "تنبيه: مفتاح Gemini API غير متوفر في البيئة الحالية.",

    uploadTabFile: "تحميل فيديو (MP4, MOV...)",
    uploadTabLink: "رابط سوشيال ميديا / يوتيوب",
    dragDropTitle: "اسحب الفيديو هنا أو انقر للاختيار",
    dragDropSub: "يدعم جميع صيغ الفيديو والصوت (MP4, WEBM, MOV, MKV, MP3, WAV) حتى 100 ميجابايت",
    changeFile: "تغيير الملف",
    fileSize: "الحجم",
    linkLabel: "رابط الفيديو أو الصوت",
    linkPlaceholder: "ضع رابط يوتيوب، تيك توك، إنستغرام أو رابط مباشر فيديو MP4...",
    supportedPlatforms: "المنصات المدعومة",
    proTip:
      "نصيحة هامة: للحصول على أسرع وأدق تفريغ صوتي مباشر من كلام الفيديو، يمكنك دائماً تحميل ملف الفيديو (MP4) مباشرةً في تبويب 'تحميل فيديو'.",
    cookiesBtn: "إعدادات تجاوز الحظر (cookies.txt)",
    btnProcessUpload: "بدء استخراج النص والصوت ✨",
    btnProcessLink: "استخراج النص من الرابط ✨",
    loadingUpload: "جاري رفع الفيديو وضغط الصوت بواسطة ffmpeg ثم تفريغه بالذكاء الاصطناعي...",
    loadingLink: "جاري قراءة وتنزيل الصوت من الرابط بواسطة yt-dlp والمعالجة بالذكاء الاصطناعي...",
    errorTitle: "حدث تعذر في العملية",

    originalLang: "اللغة الأصلية",
    uploadedFile: "ملف مرفوع",
    videoLink: "رابط فيديو",
    channelCreator: "القناة",
    btnCopy: "نسخ النص",
    btnCopied: "تم النسخ ✅",
    btnDownload: "تحميل TXT",
    translationBarTitle: "خيارات الترجمة الفورية (AR - FR - EN):",
    translatingLive: "جاري الترجمة الفورية بالذكاء الاصطناعي...",
    btnOriginalText: "🌐 النص الأصلي",
    btnLangAr: "🇹🇳/🇦🇪 العربية (AR)",
    btnLangFr: "🇫🇷 الفرنسية (FR)",
    btnLangEn: "🇬🇧 الإنجليزية (EN)",
    fullTranscriptTitle: "النص التفريغي الكامل",
    translatedToAr: "مترجم إلى العربية",
    translatedToFr: "مترجم إلى الفرنسية",
    translatedToEn: "مترجم إلى الإنجليزية",
    keyMomentsTitle: "أبرز اللحظات والمحطات الزمنية",

    historyTitle: "سجل التفريغات السابقة",
    savedItems: "عناصر محفوظة",
    emptyHistory: "لا توجد تفريغات محفوظة حالياً. قم برفع فيديو أو وضع رابط للبدء!",
    currentlyViewing: "نشط",
    btnView: "عرض",

    cookiesModalTitle: "إعدادات ملف الكوكيز (cookies.txt)",
    cookiesModalSub: "تجاوز حظر الـ Anti-Bot وحظر الطلبات على انستغرام وتيك توك",
    cookiesActive: "ملف cookies.txt متوفر ومفعّل لتمريره لـ yt-dlp ✅",
    cookiesInactive: "لا يوجد ملف cookies.txt حالياً (يتم استخدام yt-dlp القياسي).",
    deleteCookies: "حذف الملف",
    cookiesExplanationTitle: "كيف يعمل حظر انستغرام وتيك توك ولماذا نحتاج cookies.txt؟",
    cookiesExplanationText:
      "تضع منصات مثل انستغرام قيود حماية (Rate Limiting) على الفيديوهات الخاصة أو عند كثرة الطلبات. عند إضافة ملف cookies.txt، يمرره أداة yt-dlp في السيرفر تلقائياً لتصفح وتنزيل الفيديو كأنك مستخدم مسجّل دخول وبسرعة فائقة.",
    pasteCookiesLabel: "الصق محتوى ملف cookies.txt هنا (صيغة Netscape):",
    saveCookiesBtn: "حفظ ملف cookies.txt 💾",
    savingCookies: "جاري الحفظ...",
    closeBtn: "إغلاق",

    footerText: "تطبيق خرّج الكلام v2.0 • مدعوم بالكامل بواسطة Gemini 3.6 Flash",
  },
};
