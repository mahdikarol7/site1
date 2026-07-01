import { execFile } from "child_process";
import { promisify } from "util";
import { config } from "../config.js";
import { logger } from "./logger.js";

const execFileAsync = promisify(execFile);

const URL_VIDEO_ID_PATTERNS = [
  // TikTok patterns
  /(?:tiktok\.com\/@[\w.-]+\/video\/)(\d+)/,
  /(?:tiktok\.com\/t\/)(\d+)/,
  /(?:vm\.tiktok\.com\/)([a-zA-Z0-9]+)/,
  // YouTube patterns
  /(?:youtube\.com\/watch\?.*?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
];

function extractVideoIdFromUrl(url: string): string | null {
  for (const pattern of URL_VIDEO_ID_PATTERNS) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export async function extractVideoId(url: string): Promise<string | null> {
  const fromUrl = extractVideoIdFromUrl(url);
  if (fromUrl) return fromUrl;

  try {
    const args = [url, "--dump-json", "--skip-download", "--no-playlist"];
    const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
    if (proxyUrl) {
      args.push("--proxy", proxyUrl);
    }
    const { stdout } = await execFileAsync(
      config.ytdlpPath || "yt-dlp",
      args,
      { timeout: 15_000, maxBuffer: 1024 * 1024 }
    );
    const info = JSON.parse(stdout);
    return info.id ?? null;
  } catch (err) {
    logger.warn({ err, url }, "Failed to extract video ID via yt-dlp");
    return null;
  }
}
