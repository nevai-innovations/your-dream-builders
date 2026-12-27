// Founder & Managing Director photo, replaceable from the /update page.
//   GET  -> { url }  public; url is null while the site's built-in photo is used
//   POST -> password-protected:
//           { imageBase64, imageType } replaces the photo
//           { action: "reset" }        goes back to the built-in photo
// The chosen photo's URL lives in the shared site settings.
import { readSettings, writeSettings, checkPassword } from "./_manifest.js";
import { deleteImage, isSupportedImage, putImage, withStorage } from "./_storage.js";

export default withStorage(async function handler(req, res) {
  if (req.method === "GET") {
    const { founderPhotoUrl } = await readSettings();
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.status(200).json({ url: founderPhotoUrl || null });
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  if (!checkPassword(req)) {
    res.status(401).json({ error: "Incorrect password" });
    return;
  }

  const body = req.body || {};
  const settings = await readSettings();
  const previous = settings.founderPhotoUrl;

  if (body.action === "reset") {
    await writeSettings({ ...settings, founderPhotoUrl: null });
    await deleteImage(previous);
    res.status(200).json({ url: null });
    return;
  }

  const { imageBase64, imageType } = body;
  if (!imageBase64 || !isSupportedImage(imageType)) {
    res.status(400).json({ error: "Choose a photo (JPG, PNG or WebP)" });
    return;
  }

  const url = await putImage("founder", Buffer.from(imageBase64, "base64"), imageType);
  await writeSettings({ ...settings, founderPhotoUrl: url });
  await deleteImage(previous); // clean up the photo it replaced
  res.status(200).json({ url });
});
