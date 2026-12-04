// =========================================================
// GREEN TREE HOME CARE — SERVER
// Express 5 + SQLite + session authentication.
// =========================================================

const path = require("path");
const express = require("express");
const session = require("express-session");

const config = require("./config");
const { db, SQLiteSessionStore, checkDatabase, closeDatabase } = require("./db");
const security = require("./security");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", config.trustProxy);

/* ---------------------------------------------------------
   GLOBAL MIDDLEWARE
--------------------------------------------------------- */

app.use(security.securityHeaders);

app.use(express.json({
    limit: "16kb",
    strict: true,
    type: ["application/json"]
}));

/* Explicit CORS: same-origin by default, allowlist otherwise.
   Replaces the previous "reflect any origin with credentials". */
app.use((req, res, next) => {

    const origin = req.get("origin");

    if (origin && config.allowedOrigins.includes(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        res.setHeader(
            "Access-Control-Allow-Methods",
            "GET,POST,PATCH,DELETE,OPTIONS"
        );
    }

    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }

    next();
});

/* ---------------------------------------------------------
   SESSIONS
--------------------------------------------------------- */

const sessionStore = new SQLiteSessionStore(db);

app.use(session({
    name: "gt.sid",
    secret: config.sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: config.cookieSecure,
        maxAge: config.sessionTtlMs,
        path: "/"
    }
}));

/* ---------------------------------------------------------
   STATIC FILES
   Only known public files are exposed — never the project
   root, which contains .env, the database and source.
--------------------------------------------------------- */

const publicFiles = new Set([
    "index.html",
    "style.css",
    "script.js",
    "i18n.js",
    "robots.txt",
    "sitemap.xml"
]);

function sendPublicFile(req, res, next) {

    const fileName = path.basename(req.path);

    if (!publicFiles.has(fileName)) {
        return next();
    }

    const options = {
        root: config.publicDir,
        dotfiles: "deny",
        maxAge: fileName.endsWith(".css") || fileName.endsWith(".js")
            ? "1h"
            : 0
    };

    return res.sendFile(fileName, options, (error) => {
        if (error) next(error);
    });
}

app.get("/", (req, res, next) => {
    res.sendFile("index.html", { root: config.publicDir }, (error) => {
        if (error) next(error);
    });
});

app.get(/^\/[^/]+\.(html|css|js|txt|xml)$/, sendPublicFile);

app.use("/images", express.static(path.join(config.publicDir, "images"), {
    dotfiles: "deny",
    maxAge: "7d",
    immutable: false
}));

/* ---------------------------------------------------------
   ADMIN PAGES
   Served from /admin. The admin app is a small client-side
   router for /admin/login and /admin/dashboard.
--------------------------------------------------------- */

app.use("/admin", express.static(config.adminDir, {
    index: false,
    dotfiles: "deny",
    maxAge: "1h"
}));

app.get(
    ["/admin", "/admin/", "/admin/login", "/admin/dashboard"],
    (req, res, next) => {
        res.sendFile(
            path.join(config.adminDir, "index.html"),
            { dotfiles: "deny" },
            (error) => {
                if (error) next(error);
            }
        );
    }
);

/* ---------------------------------------------------------
   HELPERS
--------------------------------------------------------- */

function requireAdmin(req, res, next) {

    if (req.session && req.session.isAdmin === true) {
        return next();
    }

    return res.status(401).json({
        success: false,
        message: "Admin authentication required."
    });
}

const loginLimiter = security.createRateLimiter({
    ...config.rateLimits.login,
    message: "Too many login attempts. Please wait and try again."
});

const submissionLimiter = security.createRateLimiter({
    ...config.rateLimits.submissions,
    message: "Too many requests from this address. Please try again later."
});

app.use("/api", security.originGuard(config.allowedOrigins));

/* ---------------------------------------------------------
   PUBLIC API
--------------------------------------------------------- */

app.get("/api/health", (req, res) => {

    let database = "connected";

    try {
        if (!checkDatabase()) database = "unavailable";
    } catch {
        database = "unavailable";
    }

    const healthy = database === "connected";

    return res.status(healthy ? 200 : 503).json({
        success: healthy,
        server: "online",
        database,
        environment: config.nodeEnv,
        uptime: Math.round(process.uptime())
    });
});

app.post(
    "/api/requests",
    submissionLimiter,
    security.requireJson,
    (req, res) => {

        // Bots fill every field, including this hidden one.
        const honeypot = typeof req.body?.company === "string"
            ? req.body.company.trim()
            : "";

        if (honeypot) {
            return res.status(202).json({
                success: true,
                message: "Thank you. Our team will contact you shortly."
            });
        }

        const { value, errors, isValid } =
            security.validateRequestPayload(req.body);

        if (!isValid) {
            return res.status(422).json({
                success: false,
                message: "Please check the highlighted fields.",
                errors
            });
        }

        try {
            const statement = db.prepare(`
                INSERT INTO home_care_requests
                (
                    name,
                    patient_name,
                    email,
                    phone,
                    service,
                    preferred_date,
                    preferred_time,
                    message
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `);

            const result = statement.run(
                value.name,
                value.patientName,
                value.email,
                value.phone,
                value.service,
                value.preferredDate,
                value.preferredTime,
                value.message
            );

            const requestId = Number(result.lastInsertRowid);

            console.log(`New home care request saved: #${requestId}`);

            return res.status(201).json({
                success: true,
                message: "Home care request saved successfully.",
                requestId
            });

        } catch (error) {
            console.error("Failed to save request:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to save the home care request."
            });
        }
    }
);

/* ---------------------------------------------------------
   ADMIN AUTH
--------------------------------------------------------- */

app.post(
    "/api/admin/login",
    loginLimiter,
    security.requireJson,
    (req, res, next) => {

        const { username, password } = req.body || {};

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            username.length === 0 ||
            password.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Username and password are required."
            });
        }

        const userMatches = security.safeCompare(
            username,
            config.adminUsername
        );

        const passwordMatches =
            security.verifyPassword(password, config);

        if (!userMatches || !passwordMatches) {
            console.warn(
                `Failed admin login from ${req.ip || "unknown"}`
            );

            return res.status(401).json({
                success: false,
                message: "Invalid username or password."
            });
        }

        req.session.regenerate((regenerateError) => {

            if (regenerateError) return next(regenerateError);

            req.session.isAdmin = true;
            req.session.username = config.adminUsername;

            req.session.save((saveError) => {

                if (saveError) return next(saveError);

                return res.json({
                    success: true,
                    message: "Admin login successful."
                });
            });
        });
    }
);

app.post("/api/admin/logout", (req, res, next) => {

    if (!req.session) {
        return res.json({ success: true, message: "Logged out." });
    }

    req.session.destroy((error) => {

        if (error) return next(error);

        res.clearCookie("gt.sid", {
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: config.cookieSecure
        });

        return res.json({
            success: true,
            message: "Logged out successfully."
        });
    });
});

app.get("/api/admin/me", requireAdmin, (req, res) => {
    res.json({
        success: true,
        admin: true,
        username: req.session.username || config.adminUsername
    });
});

/* ---------------------------------------------------------
   ADMIN REQUESTS
--------------------------------------------------------- */

app.get("/api/requests", requireAdmin, (req, res) => {

    const conditions = [];
    const parameters = [];

    if (typeof req.query.status === "string" && req.query.status) {

        if (!security.STATUSES.includes(req.query.status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status filter."
            });
        }

        conditions.push("status = ?");
        parameters.push(req.query.status);
    }

    if (typeof req.query.q === "string" && req.query.q.trim()) {

        const query = "%" + req.query.q.trim().slice(0, 80) + "%";

        conditions.push(
            "(name LIKE ? OR patient_name LIKE ? OR phone LIKE ? OR email LIKE ?)"
        );

        parameters.push(query, query, query, query);
    }

    const where = conditions.length
        ? "WHERE " + conditions.join(" AND ")
        : "";

    try {
        const statement = db.prepare(`
            SELECT
                id,
                name,
                patient_name,
                email,
                phone,
                service,
                preferred_date,
                preferred_time,
                message,
                status,
                created_at
            FROM home_care_requests
            ${where}
            ORDER BY id DESC
        `);

        const requests = statement.all(...parameters);

        return res.json({
            success: true,
            count: requests.length,
            requests
        });

    } catch (error) {
        console.error("Failed to fetch requests:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch requests."
        });
    }
});

app.patch(
    "/api/requests/:id/status",
    requireAdmin,
    security.requireJson,
    (req, res) => {

        const id = security.parsePositiveId(req.params.id);

        if (!id) {
            return res.status(400).json({
                success: false,
                message: "Invalid request ID."
            });
        }

        const { status } = req.body || {};

        if (!security.STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status."
            });
        }

        try {
            const statement = db.prepare(`
                UPDATE home_care_requests
                SET status = ?
                WHERE id = ?
            `);

            const result = statement.run(status, id);

            if (Number(result.changes) === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Request not found."
                });
            }

            return res.json({
                success: true,
                message: "Request status updated."
            });

        } catch (error) {
            console.error("Failed to update status:", error.message);

            return res.status(500).json({
                success: false,
                message: "Unable to update status."
            });
        }
    }
);

app.delete("/api/requests/:id", requireAdmin, (req, res) => {

    const id = security.parsePositiveId(req.params.id);

    if (!id) {
        return res.status(400).json({
            success: false,
            message: "Invalid request ID."
        });
    }

    try {
        const statement = db.prepare(
            "DELETE FROM home_care_requests WHERE id = ?"
        );

        const result = statement.run(id);

        if (Number(result.changes) === 0) {
            return res.status(404).json({
                success: false,
                message: "Request not found."
            });
        }

        return res.json({
            success: true,
            message: "Request deleted successfully."
        });

    } catch (error) {
        console.error("Failed to delete request:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to delete request."
        });
    }
});

/* ---------------------------------------------------------
   FALLBACKS
--------------------------------------------------------- */

app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: "API route not found."
    });
});

app.use((req, res) => {
    res.status(404).type("text/plain").send("Not found");
});

app.use((error, req, res, next) => {

    if (res.headersSent) {
        return next(error);
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request body is too large."
        });
    }

    if (error instanceof SyntaxError && "body" in error) {
        return res.status(400).json({
            success: false,
            message: "Malformed JSON body."
        });
    }

    console.error("Unhandled error:", error.message);

    return res.status(500).json({
        success: false,
        message: "Something went wrong."
    });
});

/* ---------------------------------------------------------
   START
--------------------------------------------------------- */

const server = app.listen(config.port, () => {
    console.log("");
    console.log("Green Tree Home Care");
    console.log(`Server running at http://localhost:${config.port}`);
    console.log(`Health check: http://localhost:${config.port}/api/health`);
    console.log(`Admin panel:  http://localhost:${config.port}/admin/login`);
    console.log(`Environment:  ${config.nodeEnv}`);
    console.log("");
});

function shutdown(signal) {

    console.log(`\n${signal} received. Shutting down...`);

    server.close(() => {
        closeDatabase();
        process.exit(0);
    });

    setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

module.exports = app;
