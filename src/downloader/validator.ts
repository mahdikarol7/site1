<<<<<<< HEAD
=======
const TIKTOK_URL_PATTERNS = [
  // tiktok.com/@user/video/VIDEO_ID
  /(?:https?:\/\/)?(?:www\.)?tiktok\.com\/@[\w.-]+\/video\/(\d+)/,
  // tiktok.com/t/VIDEO_ID
  /(?:https?:\/\/)?(?:vm\.)?tiktok\.com\/t\/(\d+)/,
  // vm.tiktok.com/VIDEO_ID
  /(?:https?:\/\/)?vm\.tiktok\.com\/[a-zA-Z0-9]+/,
  // tiktok.com/shorts/VIDEO_ID
  /(?:https?:\/\/)?(?:www\.)?tiktok\.com\/shorts\/(\d+)/,
];

>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
const YOUTUBE_URL_PATTERNS = [
  // youtube.com/shorts/VIDEO_ID
  /(?:https?:\/\/)?(?:www\.)?youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  // youtube.com/watch?v=VIDEO_ID
  /(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/,
  // youtu.be/VIDEO_ID
  /(?:https?:\/\/)?youtu\.be\/([a-zA-Z0-9_-]{11})/,
  // youtube.com/embed/VIDEO_ID
  /(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
  // youtube.com/v/VIDEO_ID
  /(?:https?:\/\/)?(?:www\.)?youtube\.com\/v\/([a-zA-Z0-9_-]{11})/,
];

<<<<<<< HEAD
export interface ValidationResult {
  valid: boolean;
=======
export type Platform = "tiktok" | "youtube";

export interface ValidationResult {
  valid: boolean;
  platform?: Platform;
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
  videoId?: string;
  url?: string;
  error?: string;
}

<<<<<<< HEAD
export function validateYouTubeUrl(text: string): ValidationResult {
  const trimmed = text.trim();

=======
export function detectPlatform(text: string): Platform | null {
  if (/tiktok\.com|vm\.tiktok\.com/i.test(text)) return "tiktok";
  if (/youtube\.com|youtu\.be/i.test(text)) return "youtube";
  return null;
}

export function validateUrl(text: string): ValidationResult {
  const trimmed = text.trim();

  // Try TikTok first
  for (const pattern of TIKTOK_URL_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      const videoId = match[1];
      const normalizedUrl = videoId
        ? `https://www.tiktok.com/video/${videoId}`
        : trimmed;
      return { valid: true, platform: "tiktok", videoId, url: normalizedUrl };
    }
  }

  // Try YouTube
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
  for (const pattern of YOUTUBE_URL_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      const videoId = match[1];
      const normalizedUrl = `https://www.youtube.com/watch?v=${videoId}`;
<<<<<<< HEAD
      return { valid: true, videoId, url: normalizedUrl };
=======
      return { valid: true, platform: "youtube", videoId, url: normalizedUrl };
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
    }
  }

  return {
    valid: false,
    error:
<<<<<<< HEAD
      "Invalid URL. Please send a valid YouTube or YouTube Shorts link.\n\nExamples:\n- https://youtube.com/shorts/ABC123\n- https://youtube.com/watch?v=ABC123\n- https://youtu.be/ABC123",
  };
}

export function extractYouTubeUrls(text: string): string[] {
=======
      "Invalid URL. Please send a valid TikTok or YouTube link.\n\n" +
      "Supported TikTok links:\n" +
      "- tiktok.com/@user/video/...\n" +
      "- vm.tiktok.com/...\n" +
      "- tiktok.com/t/...\n\n" +
      "Supported YouTube links:\n" +
      "- youtube.com/shorts/...\n" +
      "- youtube.com/watch?v=...\n" +
      "- youtu.be/...",
  };
}

export function extractUrls(text: string): string[] {
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
  const urls: string[] = [];
  const urlRegex = /https?:\/\/[^\s]+/g;
  let match;

  while ((match = urlRegex.exec(text)) !== null) {
<<<<<<< HEAD
    const result = validateYouTubeUrl(match[0]);
=======
    const result = validateUrl(match[0]);
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
    if (result.valid && result.url) {
      urls.push(result.url);
    }
  }

  return urls;
}
<<<<<<< HEAD
=======

// Keep old function names for backward compatibility
export function validateTikTokUrl(text: string): ValidationResult {
  const trimmed = text.trim();
  for (const pattern of TIKTOK_URL_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      const videoId = match[1];
      const normalizedUrl = videoId
        ? `https://www.tiktok.com/video/${videoId}`
        : trimmed;
      return { valid: true, platform: "tiktok", videoId, url: normalizedUrl };
    }
  }
  return {
    valid: false,
    error: "Invalid URL. Please send a valid TikTok link.",
  };
}

export function validateYouTubeUrl(text: string): ValidationResult {
  const trimmed = text.trim();
  for (const pattern of YOUTUBE_URL_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      const videoId = match[1];
      const normalizedUrl = `https://www.youtube.com/watch?v=${videoId}`;
      return { valid: true, platform: "youtube", videoId, url: normalizedUrl };
    }
  }
  return {
    valid: false,
    error: "Invalid URL. Please send a valid YouTube link.",
  };
}

export function extractTikTokUrls(text: string): string[] {
  const urls: string[] = [];
  const urlRegex = /https?:\/\/[^\s]+/g;
  let match;
  while ((match = urlRegex.exec(text)) !== null) {
    const result = validateTikTokUrl(match[0]);
    if (result.valid && result.url) {
      urls.push(result.url);
    }
  }
  return urls;
}

export function extractYouTubeUrls(text: string): string[] {
  const urls: string[] = [];
  const urlRegex = /https?:\/\/[^\s]+/g;
  let match;
  while ((match = urlRegex.exec(text)) !== null) {
    const result = validateYouTubeUrl(match[0]);
    if (result.valid && result.url) {
      urls.push(result.url);
    }
  }
  return urls;
}
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
