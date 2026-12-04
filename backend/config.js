// =========================================================
// GREEN TREE HOME CARE — CONFIGURATION
// Loads and validates environment configuration once.
// =========================================================

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const rootDir = path.join(__dirname, "..");
const envPath = path.join(rootDir, ".env");

if (fs.existsSync(envPath)) {
    try {
        process.loadEnvFile(envPath);
    } catch (error) {
        console.error("Unable to read .env:", error.message);
    }
}

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

function fail(message) {
    console.error("Configuration error: " + message);
    process.exit(1);
}

function readBoolean(value, fallback) {
    if (value === undefined || value === "") return fallback;
    return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
}

/* ---------------------------------------------------------
   SERVER
--------------------------------------------------------- */

const port = Number(process.env.PORT) || 5000;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    fail("PORT must be a valid port number.");
}

/* ---------------------------------------------------------
   ADMIN CREDENTIALS
--------------------------------------------------------- */

const adminUsername = process.env.ADMIN_USERNAME || "admin";
const adminPassword = process.env.ADMIN_PASSWORD || "";
const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH || "";

if (!adminPassword && !adminPasswordHash) {
    fail(
        "ADMIN_PASSWORD or ADMIN_PASSWORD_HASH is required. " +
        "Copy .env.example to .env and set a strong admin password."
    );
}

/* ---------------------------------------------------------
   SESSION
--------------------------------------------------------- */

let sessionSecret = process.env.SESSION_SECRET || "";

if (sessionSecret.length > 0 && sessionSecret.length < 32) {

    if (isProduction) {
        fail("SESSION_SECRET must be at least 32 characters in production.");
    }

    console.warn(
        "⚠  SESSION_SECRET is shorter than 32 characters. " +
        "Generate a longer secret before deploying."
    );
}

if (!sessionSecret) {
    if (isProduction) {
        fail("SESSION_SECRET is required in production.");
    }
    sessionSecret = crypto.randomBytes(32).toString("hex");
    console.warn(
        "⚠  No SESSION_SECRET configured. Using an ephemeral development secret; " +
        "sessions will not survive a restart."
    );
}

const sessionTtlMs =
    Number(process.env.SESSION_TTL_MINUTES || 120) * 60 * 1000;

const cookieSecure = readBoolean(
    process.env.COOKIE_SECURE,
    isProduction
);

/* ---------------------------------------------------------
   CORS / ORIGINS
   The site is served same-origin, so cross-origin access is
   opt-in only. "null" is needed when the static page is opened
   directly from disk (file://) during development.
--------------------------------------------------------- */

const defaultOrigins = isProduction
    ? []
    : [
        "http://localhost:5000",
        "http://127.0.0.1:5000",
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "null"
    ];

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

if (allowedOrigins.length === 0) {
    allowedOrigins.push(...defaultOrigins);
}

/* ---------------------------------------------------------
   DATABASE
--------------------------------------------------------- */

const databasePath =
    process.env.DATABASE_PATH ||
    path.join(rootDir, "data", "greentree.db");

module.exports = {
    rootDir,
    publicDir: rootDir,
    adminDir: path.join(rootDir, "admin"),
    dataDir: path.join(rootDir, "data"),
    databasePath,
    port,
    nodeEnv,
    isProduction,
    adminUsername,
    adminPassword,
    adminPasswordHash,
    sessionSecret,
    sessionTtlMs,
    cookieSecure,
    allowedOrigins,
    trustProxy: readBoolean(process.env.TRUST_PROXY, false) ? 1 : false,
    rateLimits: {
        login: { windowMs: 15 * 60 * 1000, max: 10 },
        submissions: { windowMs: 10 * 60 * 1000, max: 8 }
    }
};
