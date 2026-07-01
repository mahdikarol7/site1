import { spawn, ChildProcess } from "child_process";
import fs from "fs";
import path from "path";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 2000;

export interface DownloadResult {
  filePath: string;
  title: string;
  duration: number;
  fileSize: number;
  channel: string;
  channelSubscribers: number | null;
  likeCount: number | null;
  commentCount: number | null;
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

function runYtDlp(
  args: string[],
  timeoutMs: number,
  label: string
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child: ChildProcess = spawn("yt-dlp", args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGTERM");
      setTimeout(() => {
        try { child.kill("SIGKILL"); } catch {}
      }, 3000);
    }, timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (killed) {
        reject(Object.assign(new Error(`${label} timed out after ${timeoutMs / 1000}s`), { code: "ETIMEDOUT", stderr }));
      } else if (code !== 0) {
        const err = new Error(`${label} exited with code ${code}`);
        (err as any).stderr = stderr;
        (err as any).stdout = stdout;
        reject(err);
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

function buildArgs(
  url: string,
  outputPath: string,
  quality: string,
  skipFileSizeLimit: boolean = false
): string[] {
  const formatStr = `best[height<=${quality}][ext=mp4]/best[height<=${quality}]/best`;
  const args = [
    url,
    "-o", outputPath,
    "--format", formatStr,
    "--no-playlist",
    "--no-overwrites",
    "--no-warnings",
    "--no-check-certificates",
    "--merge-output-format", "mp4",
    "--print-json",
    // Speed optimizations
    "--concurrent-fragments", "4",
    "--fragment-retries", "5",
    "--extractor-retries", "2",
    "--http-chunk-size", "10M",
    "--retries", "3",
  ];

  if (!skipFileSizeLimit && config.maxFileSizeMB) {
    args.push("--max-filesize", `${config.maxFileSizeMB * 1024 * 1024}`);
  }

  const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
  if (proxyUrl) {
    args.push("--proxy", proxyUrl);
  }

  return args;
}

export async function downloadVideo(
  url: string,
  userId: number,
  quality: string = config.defaultQuality,
  onProgress?: (status: string) => void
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
      const args = buildArgs(url, outputPath, quality);
      logger.info({ userId, url, attempt, cmd: "yt-dlp", concurrentFragments: 4 }, "Spawning yt-dlp");

      const { stdout, stderr } = await runYtDlp(args, config.downloadTimeoutSec * 1000, "yt-dlp download");
      const dlMs = Math.round(performance.now() - dlStart);

      logger.info({ userId, url, dlMs, quality, attempt }, "yt-dlp finished");

      if (stderr) {
        logger.warn({ stderr: stderr.slice(0, 500), userId, attempt }, "yt-dlp stderr");
      }

      const info = JSON.parse(stdout);

      if (!fs.existsSync(outputPath)) {
        throw new Error("Download completed but output file not found");
      }

      const stat = fs.statSync(outputPath);

      logger.info(
        { userId, url, title: info.title, duration: info.duration, fileSize: stat.size, dlMs, attempt },
        "yt-dlp output parsed"
      );

      onProgress?.("Download complete, sending video...");

      return {
        filePath: outputPath,
        title: info.title || "Untitled",
        duration: info.duration || 0,
        fileSize: stat.size,
        channel: info.channel || info.uploader || "Unknown",
        channelSubscribers: info.channel_follower_count ?? null,
        likeCount: info.like_count ?? null,
        commentCount: info.comment_count ?? null,
      };
    } catch (err) {
      lastError = err;

      if (fs.existsSync(outputPath)) {
        fs.unlinkSync(outputPath);
      }

      if (!(err instanceof Error)) {
        throw new Error("Download failed due to an unknown error");
      }

      if ((err as any).code === "ETIMEDOUT" || err.message.includes("timed out")) {
        if (attempt < MAX_RETRIES) continue;
        const failedMs = Math.round(performance.now() - attemptStart);
        logger.error({ userId, url, failedMs, timeoutSec: config.downloadTimeoutSec, retries: attempt }, "yt-dlp timed out after retries");
        throw new Error("Download timed out. The video might be too long or the server is slow.");
      }

      const execErr = err as { stderr?: string; stdout?: string };

      if (execErr.stderr) {
        if (execErr.stderr.includes("Video unavailable")) {
          throw new Error("This video is unavailable or has been removed.");
        }
        if (execErr.stderr.includes("Private video")) {
          throw new Error("This is a private video and cannot be downloaded.");
        }
        if (execErr.stderr.includes("Sign in to confirm")) {
          throw new Error("This video requires sign-in and cannot be downloaded.");
        }
        if (execErr.stderr.includes("File is larger than max-filesize")) {
          throw new Error(`Video exceeds the ${config.maxFileSizeMB}MB size limit.`);
        }

        if (isRetryableError(execErr.stderr) && attempt < MAX_RETRIES) {
          logger.warn({ userId, url, attempt, stderr: execErr.stderr.slice(0, 500) }, "Transient error, retrying");
          continue;
        }
      }

      const failedMs = Math.round(performance.now() - attemptStart);
      logger.error({ userId, url, failedMs, err: err.message, retries: attempt, stderr: execErr.stderr?.slice(0, 500) }, "yt-dlp failed");
      throw new Error(`Download failed: ${err.message}`);
    }
  }

  throw new Error("Download failed after all retries");
}

export async function getVideoInfo(url: string): Promise<{ title: string; duration: number }> {
  const args = [url, "--print-json", "--skip-download", "--no-playlist", "--no-check-certificates"];
  const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
  if (proxyUrl) {
    args.push("--proxy", proxyUrl);
  }
  const { stdout } = await runYtDlp(args, 30000, "getVideoInfo");
  const info = JSON.parse(stdout);
  return { title: info.title || "Untitled", duration: info.duration || 0 };
}
