const ALLOWED_ORIGINS = new Set(["https://uxbla.github.io"]);
const BUCKET = "bruz-media";
const MAX_FILE_SIZE = 25 * 1024 * 1024;

function reply(res, status, data) {
  return res.status(status).json(data);
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return reply(res, 405, { error: "Method not allowed" });
  if (!ALLOWED_ORIGINS.has(origin)) return reply(res, 403, { error: "Origin not allowed" });

  const firebaseKey = process.env.FIREBASE_WEB_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!firebaseKey || !supabaseUrl || !serviceKey) {
    return reply(res, 500, { error: "Media backend environment is incomplete" });
  }

  try {
    const auth = req.headers.authorization || "";
    const idToken = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (!idToken || idToken.length > 5000) {
      return reply(res, 401, { error: "Firebase login required" });
    }

    const verify = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(firebaseKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );
    if (!verify.ok) return reply(res, 401, { error: "Firebase token is invalid or expired" });
    const verified = await verify.json();
    const firebaseUser = verified.users?.[0];
    if (!firebaseUser?.localId) return reply(res, 401, { error: "Firebase user not found" });

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const type = ["post", "story", "reel", "audio"].includes(body.type) ? body.type : "";
    const name = typeof body.name === "string" ? body.name.slice(0, 160) : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType.toLowerCase().slice(0, 100) : "";
    if (!type) return reply(res, 400, { error: "Invalid media type" });
    if (type === "audio" ? !mimeType.startsWith("audio/") : (!mimeType.startsWith("image/") && !mimeType.startsWith("video/"))) {
      return reply(res, 400, { error: "Invalid media file type" });
    }
    if (type === "reel" && !mimeType.startsWith("video/")) {
      return reply(res, 400, { error: "Reels require a video" });
    }

    const ext = (name.match(/\.([a-z0-9]{2,8})$/i)?.[1] || (mimeType.startsWith("video/") ? "mp4" : mimeType.startsWith("audio/") ? "mp3" : "jpg")).toLowerCase();
    const safeExt = /^[a-z0-9]{2,8}$/.test(ext) ? ext : "bin";
    const random = require("crypto").randomBytes(12).toString("hex");
    const path = `${firebaseUser.localId}/${type}/${Date.now()}-${random}.${safeExt}`;
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const base = supabaseUrl.replace(/\/+$/, "");
    const sign = await fetch(
      `${base}/storage/v1/object/upload/sign/${BUCKET}/${encodedPath}`,
      {
        method: "POST",
        headers: {
          "apikey": serviceKey,
          "Authorization": "Bearer " + serviceKey,
          "x-upsert": "false"
        }
      }
    );
    const signData = await sign.json().catch(() => ({}));
    if (!sign.ok) {
      console.error("Supabase sign error:", sign.status, signData.message || signData.error || "unknown");
      return reply(res, 502, { error: "Supabase Storage ruxsatini yaratib bo‘lmadi" });
    }

    const signedPath = signData.url || signData.signedURL || signData.signedUrl;
    if (!signedPath) return reply(res, 502, { error: "Supabase signed URL missing" });
    const signedUrl = /^https?:\/\//i.test(signedPath)
      ? signedPath
      : base + "/storage/v1" + (signedPath.startsWith("/") ? signedPath : "/" + signedPath);
    const publicUrl = `${base}/storage/v1/object/public/${BUCKET}/${encodedPath}`;
    return reply(res, 200, { signedUrl, publicUrl, path, maxFileSize: MAX_FILE_SIZE });
  } catch (error) {
    console.error("BRUZ media API error:", error?.message || error);
    return reply(res, 500, { error: "Media server internal error" });
  }
};
