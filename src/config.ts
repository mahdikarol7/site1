import { z } from "zod";
import dotenv from "dotenv";
<<<<<<< HEAD
=======
import fs from "fs";
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
import path from "path";

dotenv.config({ override: true });

<<<<<<< HEAD
=======
/** Try to find yt-dlp on the system when it's not directly on PATH. */
function detectYtDlpPath(): string | undefined {
  // 1. Check common pip install locations on Windows
  const pythonScripts = path.join(
    process.env.APPDATA || "",
    "..", "Local", "Programs", "Python"
  );
  if (fs.existsSync(pythonScripts)) {
    for (const entry of fs.readdirSync(pythonScripts)) {
      const candidate = path.join(pythonScripts, entry, "Scripts", "yt-dlp.exe");
      if (fs.existsSync(candidate)) return candidate;
    }
  }

  // 2. Check user-local bin directories
  const localBin = path.join(
    process.env.USERPROFILE || "",
    "AppData", "Local", "Microsoft", "WinGet", "Packages"
  );
  if (fs.existsSync(localBin)) {
    // WinGet can put yt-dlp in various places — too many to enumerate, skip
  }

  // 3. No luck — let execFile try PATH and fail with a clear message
  return undefined;
}

>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
const envSchema = z.object({
  BOT_TOKEN: z.string().min(1, "BOT_TOKEN is required"),
  ADMIN_IDS: z
    .string()
    .min(1, "ADMIN_IDS is required")
    .transform((val) =>
      val
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    ),
  DATA_DIR: z.string().default("./data"),
<<<<<<< HEAD
  MAX_CONCURRENT_DOWNLOADS: z.coerce.number().int().positive().default(3),
  MAX_FILE_SIZE_MB: z.coerce.number().int().positive().default(50),
  DOWNLOAD_TIMEOUT_SEC: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(3600000),
=======
  MAX_CONCURRENT_DOWNLOADS: z.coerce.number().int().positive().default(2),
  USER_COOLDOWN_SEC: z.coerce.number().int().min(10).max(20).default(15),
  MAX_FILE_SIZE_MB: z.coerce.number().int().positive().default(100),
  DOWNLOAD_TIMEOUT_SEC: z.coerce.number().int().positive().default(120),
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal"])
    .default("info"),
  DEFAULT_QUALITY: z
    .enum(["360", "480", "720", "1080"])
    .default("720"),
  CACHE_MAX_SIZE_GB: z.coerce.number().positive().default(3),
  CACHE_EXPIRE_DAYS: z.coerce.number().positive().default(7),
  CACHE_DIR: z.string().default("cache"),
<<<<<<< HEAD
=======
  YTDLP_PATH: z.string().optional(),
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

const env = parsed.data;

export const config = {
  botToken: env.BOT_TOKEN,
  adminIds: env.ADMIN_IDS.map(Number),
  dataDir: path.resolve(env.DATA_DIR),
  maxConcurrentDownloads: env.MAX_CONCURRENT_DOWNLOADS,
<<<<<<< HEAD
  maxFileSizeMB: env.MAX_FILE_SIZE_MB,
  downloadTimeoutSec: env.DOWNLOAD_TIMEOUT_SEC,
  rateLimitMax: env.RATE_LIMIT_MAX,
  rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
=======
  userCooldownSec: env.USER_COOLDOWN_SEC,
  maxFileSizeMB: env.MAX_FILE_SIZE_MB,
  downloadTimeoutSec: env.DOWNLOAD_TIMEOUT_SEC,
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
  logLevel: env.LOG_LEVEL,
  tempDir: path.resolve(env.DATA_DIR, "temp"),
  dbPath: path.resolve(env.DATA_DIR, "bot.sqlite"),
  defaultQuality: env.DEFAULT_QUALITY,
  cacheDir: path.resolve(env.DATA_DIR, env.CACHE_DIR),
  cacheMaxSizeGB: env.CACHE_MAX_SIZE_GB,
  cacheExpireDays: env.CACHE_EXPIRE_DAYS,
<<<<<<< HEAD
=======
  ytdlpPath: env.YTDLP_PATH || detectYtDlpPath(),
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045
} as const;

export type Config = typeof config;
