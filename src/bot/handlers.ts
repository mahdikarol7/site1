import { Context } from "grammy";
import { queueDownload } from "../downloader/index.js";
<<<<<<< HEAD
import { extractYouTubeUrls } from "../downloader/validator.js";
=======
import { extractUrls } from "../downloader/validator.js";
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045

export async function messageHandler(ctx: Context): Promise<void> {
  const text = ctx.message?.text;
  if (!text) return;

  if (text.startsWith("/")) return;

<<<<<<< HEAD
  const urls = extractYouTubeUrls(text);
=======
  const urls = extractUrls(text);
>>>>>>> ba9ef51867bf0bf918fef30a9472079fe4319045

  if (urls.length === 0) return;

  await queueDownload(ctx, urls[0]);

  if (urls.length > 1) {
    await ctx.reply(
      "Note: Only one video will be processed at a time. Send additional links after the current download completes."
    );
  }
}
