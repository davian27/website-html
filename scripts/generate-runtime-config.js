const fs = require("node:fs");
const path = require("node:path");

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const adminUserId = process.env.SUPABASE_ADMIN_USER_ID;

if (!url || !anonKey || !adminUserId) {
  throw new Error("Missing SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, or SUPABASE_ADMIN_USER_ID environment variable.");
}

let parsedUrl;
try {
  parsedUrl = new URL(url);
} catch {
  throw new Error("SUPABASE_URL must be a valid HTTPS URL.");
}
if (parsedUrl.protocol !== "https:") throw new Error("SUPABASE_URL must use HTTPS.");
if (anonKey.startsWith("sb_secret_")) throw new Error("SUPABASE_PUBLISHABLE_KEY must not be a secret key.");
const jwtParts = anonKey.split(".");
if (jwtParts.length === 3) {
  try {
    const claims = JSON.parse(Buffer.from(jwtParts[1], "base64url").toString("utf8"));
    if (claims.role === "service_role") throw new Error("SUPABASE_PUBLISHABLE_KEY must not be a service_role key.");
  } catch (error) {
    if (error.message.includes("service_role")) throw error;
  }
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
if (!uuidPattern.test(adminUserId)) throw new Error("SUPABASE_ADMIN_USER_ID must be the UUID of the admin Auth user.");

const config = { url: parsedUrl.origin, anonKey, adminUserId };
const projectRoot = path.join(__dirname, "..");
const outputDirectory = path.join(projectRoot, "dist");
fs.rmSync(outputDirectory, { recursive: true, force: true });
fs.mkdirSync(outputDirectory, { recursive: true });

for (const entry of ["index.html", "artikel.html", "admin.html", "css", "js", "assets"]) {
  fs.cpSync(path.join(projectRoot, entry), path.join(outputDirectory, entry), { recursive: true });
}

const outputPath = path.join(outputDirectory, "js", "runtimeConfig.js");
fs.writeFileSync(outputPath, `window.SK_SUPABASE_CONFIG = Object.freeze(${JSON.stringify(config)});\n`, "utf8");
console.log("Generated deployment-specific Supabase public config.");
