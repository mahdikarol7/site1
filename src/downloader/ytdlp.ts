<<<<<<< HEAD
import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";

const execFileAsync = promisify(execFile);
=======
import { spawn, ChildProcess } from "child_process";
import fs from "fs";
import path from "path";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 2000;
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045

export interface DownloadResult {
  filePath: string;
  title: string;
  duration: number;
  fileSize: number;
}

<<<<<<< HEAD
=======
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
    const cmd = config.ytdlpPath || "yt-dlp";
    const child: ChildProcess = spawn(cmd, args, {
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGTERM");
      // Force-kill after 3s if SIGTERM doesn't work (Windows)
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

  logger.info({ userId, url, args, cmd: config.ytdlpPath || "yt-dlp" }, "Spawning yt-dlp");

  return runYtDlp(args, config.downloadTimeoutSec * 1000, "yt-dlp download");
}

>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
export async function downloadVideo(
  url: string,
  userId: number,
  quality: string = config.defaultQuality,
<<<<<<< HEAD
  onProgress?: (status: string) => void
=======
  onProgress?: (status: string) => void,
  isAdmin: boolean = false
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
): Promise<DownloadResult> {
  const filename = `${userId}_${Date.now()}.mp4`;
  const outputPath = path.join(config.tempDir, filename);

  onProgress?.(`Downloading video (${quality}p)...`);

<<<<<<< HEAD
  try {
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

    if (config.maxFileSizeMB) {
      args.push("--max-filesize", `${config.maxFileSizeMB * 1024 * 1024}`);
    }

    const { stdout, stderr } = await execFileAsync("yt-dlp", args, {
      timeout: config.downloadTimeoutSec * 1000,
      maxBuffer: 10 * 1024 * 1024,
    });

    if (stderr) {
      logger.warn({ stderr }, "yt-dlp stderr output");
    }

    const info = JSON.parse(stdout);

    if (!fs.existsSync(outputPath)) {
      throw new Error("Download completed but output file not found");
    }

    const stat = fs.statSync(outputPath);

    onProgress?.("Download complete, sending video...");

    return {
      filePath: outputPath,
      title: info.title || "Untitled",
      duration: info.duration || 0,
      fileSize: stat.size,
    };
  } catch (err) {
    if (fs.existsSync(outputPath)) {
      fs.unlinkSync(outputPath);
    }

    if (err instanceof Error) {
      if ((err as NodeJS.ErrnoException).code === "ETIMEDOUT") {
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
      }
      throw new Error(`Download failed: ${err.message}`);
    }
    throw new Error("Download failed due to an unknown error");
  }
}

export async function getVideoInfo(url: string): Promise<{ title: string; duration: number }> {
  const { stdout } = await execFileAsync(
    "yt-dlp",
    [url, "--print-json", "--skip-download", "--no-playlist"],
    { timeout: 30000 }
  );
  const info = JSON.parse(stdout);
  return { title: info.title || "Untitled", duration: info.duration || 0 };
=======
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
      logger.info({ userId, url, attempt }, "Starting yt-dlp download");
      const dlStart = performance.now();
      const { stdout, stderr } = await execYtDlp(url, outputPath, quality, userId, isAdmin);
      const dlMs = Math.round(performance.now() - dlStart);

      logger.info(
        { userId, url, dlMs, quality, attempt },
        "yt-dlp execution finished"
      );

      if (stderr) {
        logger.warn({ stderr: stderr.slice(0, 500), userId, attempt }, "yt-dlp stderr output");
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
      if ((err as any).code === "ETIMEDOUT" || err.message.includes("timed out")) {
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
            { userId, url, attempt, stderr: execErr.stderr.slice(0, 500) },
            "yt-dlp transient error, will retry"
          );
          continue;
        }
      }

      // Last attempt or non-retryable error
      const failedMs = Math.round(performance.now() - attemptStart);
      logger.error(
        { userId, url, failedMs, err: err.message, retries: attempt, stderr: execErr.stderr?.slice(0, 500) },
        "yt-dlp download failed"
      );
      throw new Error(`Download failed: ${err.message}`);
    }
  }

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
    const { stdout } = await runYtDlp(args, 30000, "getVideoInfo");
    const info = JSON.parse(stdout);
    const ms = Math.round(performance.now() - start);
    logger.info({ url, ms, title: info.title }, "getVideoInfo completed");
    return { title: info.title || "Untitled", duration: info.duration || 0 };
  } catch (err) {
    const ms = Math.round(performance.now() - start);
    logger.error({ url, ms, err }, "getVideoInfo failed");
    throw err;
  }
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
}
