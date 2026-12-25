// PHOTO-SEE-1: a photo the owner wants Athena to look at. The app draws it
// again at a size the local model reads whole, which also leaves behind the
// place, camera and time stored in the file. It is held in memory with the
// conversation, goes only to the model on this device, and is never kept.

/** The model reads a picture in 32 x 32 squares, 1,024 at most. */
export const PHOTO_PIXELS = 1024 * 1024;
export const PHOTO_SIDE = 2400;
/** Room a photo takes in the window (src-tauri/src/vision.rs IMAGE_COST). */
export const PHOTO_TOKENS = 1040;
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
export const PHOTO_BLIND = "Athena cannot see photos yet. In Settings under Models, get Seeing photos for the brain she uses: Qwen3.5 4B or Muse Glimmer.";
export const PHOTO_OFF = "She cannot look at photos right now: her brain stopped with its photo file loaded, so she runs without it. Close other programs, then close Athena and open her again.";
/** Why she cannot see a photo now: the file is missing, or it was too much for this computer. */
export const photoBlind = model => model?.photos_off ? PHOTO_OFF : PHOTO_BLIND;

/** The size to draw a photo at. A small one is never enlarged. */
export function photoSize(width, height) {
  const scale = Math.min(1, PHOTO_SIDE / Math.max(width, height), Math.sqrt(PHOTO_PIXELS / (width * height)));
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}

/** Draw an image, bitmap or canvas as the JPEG the model is given. */
export function photoFrom(source, name, document = globalThis.document) {
  const { width, height } = photoSize(source.width, source.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#fff"; // JPEG has no clear pixels; they would turn black.
  pen.fillRect(0, 0, width, height);
  pen.imageSmoothingQuality = "high";
  pen.drawImage(source, 0, 0, width, height);
  const url = canvas.toDataURL("image/jpeg", 0.88);
  canvas.width = canvas.height = 0;
  if (!url.startsWith("data:image/jpeg;base64,/9j/")) throw new Error("This photo could not be prepared. Try a smaller one.");
  return { name: String(name || "Photo"), width: source.width, height: source.height, url };
}

// PHOTO-FIX-1: the file a photo in the chat came from, so a crop is made of all
// of its pixels. Held as long as the photo is, on this device only.
const whole = new WeakMap();
export const keepWhole = (photo, file) => { whole.set(photo, file); return photo; };
/** That file, or the chat's own smaller picture where there is none. */
export const wholePhoto = photo => whole.get(photo) ?? photoFile(photo);

/** The photo in the chat as a file again, for the Photos page. */
export function photoFile({ name, url }) {
  const bytes = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), letter => letter.charCodeAt(0));
  const stem = String(name).replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} _()-]+/gu, " ").replace(/\s+/g, " ").trim() || "Photo";
  return new File([bytes], `${stem}.jpg`, { type: "image/jpeg" });
}

export async function readPhoto(file) {
  let image;
  try { image = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error("This photo could not be opened. Try another JPEG, PNG or WebP."); }
  try { return keepWhole(photoFrom(image, file.name), file); } finally { image.close(); }
}

/**
 * Put the photo on the message it was first asked with, so a follow-up reads
 * the same picture and the model reuses what it has seen. Once that message
 * has left the window, the photo rides with the newest question.
 */
export function withPhoto(messages, photo) {
  if (!photo) return messages;
  const at = messages.includes(photo.message) ? messages.indexOf(photo.message) : messages.length - 1;
  return messages.map((message, index) => index === at
    ? { role: message.role, content: message.content, image: photo.url.slice(photo.url.indexOf(",") + 1) } : message);
}
