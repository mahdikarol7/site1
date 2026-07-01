import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";

const execFileAsync = promisify(execFile);

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 2000;

export interface DownloadResult {
  filePath: string;
  title: string;
  duration: number;
  fileSize: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(stderr: string): boolean {
  if (stderr.includes("Video unavailable")) return false;
  if (stderr.includes("Private video")) return false;
  if (stderr.includes("Sign in to confirm")) return false;
  return true;
}

async function execYtDlp(
  url: string,
  outputPath: string,
  quality: string,
  userId: number,
  skipFileSizeLimit: boolean = false
): Promise<{ stdout: string; stderr: string }> {
  const formatStr = `best[height<=${quality}][ext=mp4]/best[height<=${quality}]/best`;
  const args = [
    url,
    "-o", outputPath,
    "--format", formatStr,
    "--no-playlist",
    "--no-overwrites",
    "--no-warnings",
    "--merge-output-format", "mp4",
    "--print-json",
  ];

  if (!skipFileSizeLimit && config.maxFileSizeMB) {
    args.push("--max-filesize", `${config.maxFileSizeMB * 1024 * 1024}`);
  }

  const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
  if (proxyUrl) {
    args.push("--proxy", proxyUrl);
  }

  const cmd = config.ytdlpPath || "yt-dlp";
  return execFileAsync(cmd, args, {
    timeout: config.downloadTimeoutSec * 1000,
    maxBuffer: 10 * 1024 * 1024,
  });
}

export async function downloadVideo(
  url: string,
  userId: number,
  quality: string = config.defaultQuality,
  onProgress?: (status: string) => void,
  isAdmin: boolean = false
): Promise<DownloadResult> {
  const filename = `${userId}_${Date.now()}.mp4`;
  const outputPath = path.join(config.tempDir, filename);

  onProgress?.(`Downloading video (${quality}p)...`);

  const attemptStart = performance.now();
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      const delay = RETRY_DELAY_MS * attempt;
      logger.warn(
        { userId, url, attempt, delay, lastError: lastError instanceof Error ? lastError.message : String(lastError) },
        `Retrying yt-dlp (attempt ${attempt + 1}/${MAX_RETRIES + 1})`
      );
      onProgress?.(`Retry ${attempt}/${MAX_RETRIES}...`);
      await sleep(delay);
    }

    try {
      const dlStart = performance.now();
      const { stdout, stderr } = await execYtDlp(url, outputPath, quality, userId, isAdmin);
      const dlMs = Math.round(performance.now() - dlStart);

      logger.info(
        { userId, url, dlMs, quality, attempt },
        "yt-dlp execution finished"
      );

      if (stderr) {
        logger.warn({ stderr, userId, attempt }, "yt-dlp stderr output");
      }

      const parseStart = performance.now();
      const info = JSON.parse(stdout);
      const parseMs = Math.round(performance.now() - parseStart);

      if (!fs.existsSync(outputPath)) {
        throw new Error("Download completed but output file not found");
      }

      const stat = fs.statSync(outputPath);

      logger.info(
        {
          userId,
          url,
          parseJsonMs: parseMs,
          title: info.title,
          duration: info.duration,
          fileSize: stat.size,
          attempt,
        },
        "yt-dlp output parsed"
      );

      onProgress?.("Download complete, sending video...");

      return {
        filePath: outputPath,
        title: info.title || "Untitled",
        duration: info.duration || 0,
        fileSize: stat.size,
      };
    } catch (err) {
      lastError = err;

      // Clean up partial file before potential retry
      if (fs.existsSync(outputPath)) {
        fs.unlinkSync(outputPath);
      }

      if (!(err instanceof Error)) {
        throw new Error("Download failed due to an unknown error");
      }

      // Timeout
      if ((err as NodeJS.ErrnoException).code === "ETIMEDOUT") {
        if (attempt < MAX_RETRIES) continue;
        const failedMs = Math.round(performance.now() - attemptStart);
        logger.error(
          { userId, url, failedMs, timeoutSec: config.downloadTimeoutSec, retries: attempt },
          "yt-dlp download timed out after retries"
        );
        throw new Error("Download timed out. The video might be too long or the server is slow.");
      }

      const execErr = err as { stderr?: string; stdout?: string };

      if (execErr.stderr) {
        // Permanent failures — don't retry
        if (execErr.stderr.includes("Video unavailable")) {
          logger.error({ userId, url, attempt }, "yt-dlp: video unavailable (not retrying)");
          throw new Error("This video is unavailable or has been removed.");
        }
        if (execErr.stderr.includes("Private video")) {
          logger.error({ userId, url, attempt }, "yt-dlp: private video (not retrying)");
          throw new Error("This is a private video and cannot be downloaded.");
        }
        if (execErr.stderr.includes("Sign in to confirm")) {
          logger.error({ userId, url, attempt }, "yt-dlp: sign-in required (not retrying)");
          throw new Error("This video requires sign-in and cannot be downloaded.");
        }
        if (!isAdmin && execErr.stderr.includes("File is larger than max-filesize")) {
          logger.error({ userId, url, attempt }, "yt-dlp: file too large (not retrying)");
          throw new Error(`Video exceeds the ${config.maxFileSizeMB}MB size limit.`);
        }

        // Transient error — retry if attempts remain
        if (isRetryableError(execErr.stderr) && attempt < MAX_RETRIES) {
          logger.warn(
            { userId, url, attempt, stderr: execErr.stderr },
            "yt-dlp transient error, will retry"
          );
          continue;
        }
      }

      // Last attempt or non-retryable error
      const failedMs = Math.round(performance.now() - attemptStart);
      logger.error(
        { userId, url, failedMs, err: err.message, retries: attempt, stderr: execErr.stderr },
        "yt-dlp download failed"
      );
      throw new Error(`Download failed: ${err.message}`);
    }
  }

  // Should never reach here, but satisfies TypeScript
  const failedMs = Math.round(performance.now() - attemptStart);
  logger.error({ userId, url, failedMs }, "yt-dlp download exhausted retries");
  throw new Error("Download failed after all retries");
}

export async function getVideoInfo(url: string): Promise<{ title: string; duration: number }> {
  const start = performance.now();
  try {
    const args = [url, "--print-json", "--skip-download", "--no-playlist"];
    const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
    if (proxyUrl) {
      args.push("--proxy", proxyUrl);
    }
    const { stdout } = await execFileAsync(
      config.ytdlpPath || "yt-dlp",
      args,
      { timeout: 30000 }
    );
    const info = JSON.parse(stdout);
    const ms = Math.round(performance.now() - start);
    logger.info({ url, ms, title: info.title }, "getVideoInfo completed");
    return { title: info.title || "Untitled", duration: info.duration || 0 };
  } catch (err) {
    const ms = Math.round(performance.now() - start);
    logger.error({ url, ms, err }, "getVideoInfo failed");
    throw err;
  }
}
