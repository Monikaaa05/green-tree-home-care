// =========================================================
// GREEN TREE HOME CARE — SECURITY HELPERS
// Headers, rate limiting, origin checks, validation.
// =========================================================

const crypto = require("crypto");

/* ---------------------------------------------------------
   SECURITY HEADERS
--------------------------------------------------------- */

function securityHeaders(req, res, next) {

    const contentSecurityPolicy = [
        "default-src 'self'",
        "base-uri 'self'",
        "script-src 'self'",
        "style-src 'self' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data:",
        "connect-src 'self'",
        "frame-src https://maps.google.com https://www.google.com",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'"
    ].join("; ");

    res.setHeader("Content-Security-Policy", contentSecurityPolicy);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=(), payment=()"
    );
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");

    if (process.env.NODE_ENV === "production") {
        res.setHeader(
            "Strict-Transport-Security",
            "max-age=31536000; includeSubDomains"
        );
    }

    res.removeHeader("X-Powered-By");
    next();
}

/* ---------------------------------------------------------
   ORIGIN / CSRF GUARD
   State-changing API calls must come from the same host or an
   explicitly allowed origin. Combined with SameSite=Lax cookies
   and JSON-only bodies this blocks form-based CSRF.
--------------------------------------------------------- */

function originGuard(allowedOrigins) {

    const allowlist = new Set(allowedOrigins);
    const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

    return function (req, res, next) {

        if (!unsafeMethods.has(req.method)) {
            return next();
        }

        const origin = req.get("origin");

        // Non-browser clients (curl, tests, server-to-server) do not
        // send Origin and cannot be tricked into sending cookies.
        if (!origin) {
            return next();
        }

        // "null" is a literal origin sent for file:// pages.
        if (origin === "null") {
            return allowlist.has("null")
                ? next()
                : res.status(403).json({
                    success: false,
                    message: "Request blocked."
                });
        }

        let originHost = "";

        try {
            originHost = new URL(origin).host;
        } catch {
            return res.status(403).json({
                success: false,
                message: "Request blocked."
            });
        }

        if (originHost === req.get("host") || allowlist.has(origin)) {
            return next();
        }

        return res.status(403).json({
            success: false,
            message: "Request blocked."
        });
    };
}

/* ---------------------------------------------------------
   JSON-ONLY BODIES
--------------------------------------------------------- */

function requireJson(req, res, next) {
    if (!req.is("application/json")) {
        return res.status(415).json({
            success: false,
            message: "Content-Type must be application/json."
        });
    }
    next();
}

/* ---------------------------------------------------------
   RATE LIMITING
   In-memory, per-IP. Suitable for a single Node process; swap
   for a shared store if the app is scaled horizontally.
--------------------------------------------------------- */

function createRateLimiter({ windowMs, max, message }) {

    const hits = new Map();

    const cleanup = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits) {
            if (entry.resetAt <= now) hits.delete(key);
        }
    }, windowMs);

    if (typeof cleanup.unref === "function") cleanup.unref();

    return function rateLimit(req, res, next) {

        const key = req.ip || req.socket.remoteAddress || "unknown";
        const now = Date.now();
        let entry = hits.get(key);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        entry.count += 1;

        if (entry.count > max) {
            const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
            res.setHeader("Retry-After", String(retryAfter));
            return res.status(429).json({
                success: false,
                message: message || "Too many requests. Please try again later."
            });
        }

        next();
    };
}

/* ---------------------------------------------------------
   PASSWORD CHECKING
   Supports either a plain env password (compared in constant
   time) or a scrypt hash: scrypt$<saltHex>$<keyHex>.
--------------------------------------------------------- */

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function safeCompare(a, b) {
    const bufferA = Buffer.from(String(a));
    const bufferB = Buffer.from(String(b));

    if (bufferA.length !== bufferB.length) {
        // Still perform a comparison so timing does not reveal length.
        crypto.timingSafeEqual(bufferA, bufferA);
        return false;
    }

    return crypto.timingSafeEqual(bufferA, bufferB);
}

function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const derived = crypto.scryptSync(
        String(password),
        salt,
        SCRYPT_KEY_LENGTH,
        SCRYPT_OPTIONS
    );
    return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

function verifyPassword(candidate, config) {

    if (typeof candidate !== "string" || candidate.length === 0) {
        return false;
    }

    if (config.adminPasswordHash) {
        const parts = config.adminPasswordHash.split("$");

        if (parts.length !== 3 || parts[0] !== "scrypt") {
            console.error("ADMIN_PASSWORD_HASH is not a valid scrypt hash.");
            return false;
        }

        try {
            const salt = Buffer.from(parts[1], "hex");
            const expected = Buffer.from(parts[2], "hex");
            const derived = crypto.scryptSync(
                candidate,
                salt,
                expected.length,
                SCRYPT_OPTIONS
            );
            return expected.length === derived.length &&
                crypto.timingSafeEqual(expected, derived);
        } catch {
            return false;
        }
    }

    return safeCompare(candidate, config.adminPassword);
}

/* ---------------------------------------------------------
   INPUT VALIDATION
--------------------------------------------------------- */

const SERVICES = [
    "Nursing Care",
    "Peritoneal Dialysis Care",
    "Physiotherapy Care",
    "Elder Care",
    "Day Care"
];

const PREFERRED_TIMES = ["Morning", "Afternoon", "Evening"];
const STATUSES = ["Pending", "Contacted", "Completed"];

function cleanText(value, maxLength, { multiline = false } = {}) {

    if (typeof value !== "string") return "";

    let text = value
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .replace(/\r\n/g, "\n")
        .trim();

    if (!multiline) {
        text = text.replace(/\s+/g, " ");
    }

    return text.slice(0, maxLength);
}

function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(value) &&
        value.length <= 120;
}

function isPhone(value) {
    const digits = value.replace(/[^\d]/g, "");
    return digits.length >= 7 && digits.length <= 15 &&
        /^[+\d][\d\s().-]*$/.test(value);
}

function isIsoDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    /* Parse as UTC so the round-trip check is timezone-independent. */
    const date = new Date(value + "T00:00:00Z");
    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

function validateRequestPayload(body) {

    const errors = {};
    const value = {};

    value.name = cleanText(body?.name, 80);
    value.patientName = cleanText(body?.patientName, 80);
    value.email = cleanText(body?.email, 120);
    value.phone = cleanText(body?.phone, 32);
    value.service = cleanText(body?.service, 60);
    value.preferredDate = cleanText(body?.preferredDate, 10);
    value.preferredTime = cleanText(body?.preferredTime, 20);
    value.message = cleanText(body?.message, 1000, { multiline: true });

    if (value.name.length < 2) {
        errors.name = "Please enter your name.";
    }

    if (value.patientName.length < 2) {
        errors.patientName = "Please enter the patient's name.";
    }

    if (value.email && !isEmail(value.email)) {
        errors.email = "Please enter a valid email address.";
    }

    if (!isPhone(value.phone)) {
        errors.phone = "Please enter a valid phone number.";
    }

    if (!SERVICES.includes(value.service)) {
        errors.service = "Please choose a service.";
    }

    if (!isIsoDate(value.preferredDate)) {
        errors.preferredDate = "Please choose a valid date.";
    } else {
        const chosen = new Date(value.preferredDate + "T00:00:00");
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const oneYear = new Date(today);
        oneYear.setFullYear(oneYear.getFullYear() + 1);

        if (chosen < today) {
            errors.preferredDate = "The date cannot be in the past.";
        } else if (chosen > oneYear) {
            errors.preferredDate = "Please choose a date within the next year.";
        }
    }

    if (!PREFERRED_TIMES.includes(value.preferredTime)) {
        errors.preferredTime = "Please choose a preferred time.";
    }

    return {
        value,
        errors,
        isValid: Object.keys(errors).length === 0
    };
}

function parsePositiveId(raw) {
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
}

module.exports = {
    securityHeaders,
    originGuard,
    requireJson,
    createRateLimiter,
    hashPassword,
    verifyPassword,
    safeCompare,
    validateRequestPayload,
    parsePositiveId,
    SERVICES,
    PREFERRED_TIMES,
    STATUSES
};
