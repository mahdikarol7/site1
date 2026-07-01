<<<<<<< HEAD
import { execFile } from "child_process";
import { promisify } from "util";
import { logger } from "./logger.js";

const execFileAsync = promisify(execFile);

const URL_VIDEO_ID_PATTERNS = [
=======
import { spawn } from "child_process";
import { config } from "../config.js";
import { logger } from "./logger.js";

const URL_VIDEO_ID_PATTERNS = [
  /(?:tiktok\.com\/@[\w.-]+\/video\/)(\d+)/,
  /(?:tiktok\.com\/t\/)(\d+)/,
  /(?:vm\.tiktok\.com\/)([a-zA-Z0-9]+)/,
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
  /(?:youtube\.com\/watch\?.*?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
];

function extractVideoIdFromUrl(url: string): string | null {
  for (const pattern of URL_VIDEO_ID_PATTERNS) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

<<<<<<< HEAD
=======
function runYtDlpJson(args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const cmd = config.ytdlpPath || "yt-dlp";
    const child = spawn(cmd, args, { windowsHide: true });
    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGTERM");
      setTimeout(() => { try { child.kill("SIGKILL"); } catch {} }, 3000);
    }, timeoutMs);

    child.stdout?.on("data", (c: Buffer) => { stdout += c.toString(); });
    child.stderr?.on("data", (c: Buffer) => { stderr += c.toString(); });
    child.on("error", (err) => { clearTimeout(timer); reject(err); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (killed) reject(new Error("yt-dlp timed out extracting video ID"));
      else if (code !== 0) reject(new Error(stderr || `yt-dlp exited ${code}`));
      else resolve(stdout);
    });
  });
}

>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
export async function extractVideoId(url: string): Promise<string | null> {
  const fromUrl = extractVideoIdFromUrl(url);
  if (fromUrl) return fromUrl;

  try {
<<<<<<< HEAD
    const { stdout } = await execFileAsync(
      "yt-dlp",
      [url, "--dump-json", "--skip-download", "--no-playlist"],
      { timeout: 15_000, maxBuffer: 1024 * 1024 }
    );
=======
    const args = [url, "--dump-json", "--skip-download", "--no-playlist"];
    const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
    if (proxyUrl) {
      args.push("--proxy", proxyUrl);
    }
    const stdout = await runYtDlpJson(args, 15_000);
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
    const info = JSON.parse(stdout);
    return info.id ?? null;
  } catch (err) {
    logger.warn({ err, url }, "Failed to extract video ID via yt-dlp");
    return null;
  }
}
