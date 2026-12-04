// =========================================================
// GREEN TREE HOME CARE — DATABASE
// SQLite (node:sqlite) + a session store backed by SQLite.
// =========================================================

const fs = require("fs");
const session = require("express-session");
const { DatabaseSync } = require("node:sqlite");
const { dataDir, databasePath, sessionTtlMs } = require("./config");

if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const db = new DatabaseSync(databasePath);

/* ---------------------------------------------------------
   CONNECTION SETTINGS
--------------------------------------------------------- */

db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA synchronous = NORMAL");
db.exec("PRAGMA foreign_keys = ON");
db.exec("PRAGMA busy_timeout = 5000");

/* ---------------------------------------------------------
   SCHEMA
   The existing table is preserved exactly. New objects are
   additive only (indexes + session table).
--------------------------------------------------------- */

db.exec(`
    CREATE TABLE IF NOT EXISTS home_care_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        email TEXT DEFAULT '',
        phone TEXT NOT NULL,
        service TEXT NOT NULL,
        preferred_date TEXT NOT NULL,
        preferred_time TEXT NOT NULL,
        message TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

db.exec(`
    CREATE INDEX IF NOT EXISTS idx_requests_status
        ON home_care_requests (status);

    CREATE INDEX IF NOT EXISTS idx_requests_created_at
        ON home_care_requests (created_at);
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
        sid TEXT PRIMARY KEY,
        expires INTEGER NOT NULL,
        data TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_expires
        ON sessions (expires);
`);

/* ---------------------------------------------------------
   SESSION STORE
   Keeps admin sessions in SQLite instead of process memory,
   so restarts do not sign everyone out and expired sessions
   are actually removed.
--------------------------------------------------------- */

class SQLiteSessionStore extends session.Store {

    constructor(database) {
        super();
        this.db = database;
        this.ttlMs = sessionTtlMs;

        this.selectStatement = database.prepare(
            "SELECT data, expires FROM sessions WHERE sid = ?"
        );
        this.upsertStatement = database.prepare(`
            INSERT INTO sessions (sid, expires, data)
            VALUES (?, ?, ?)
            ON CONFLICT(sid) DO UPDATE
                SET expires = excluded.expires,
                    data = excluded.data
        `);
        this.touchStatement = database.prepare(
            "UPDATE sessions SET expires = ? WHERE sid = ?"
        );
        this.deleteStatement = database.prepare(
            "DELETE FROM sessions WHERE sid = ?"
        );
        this.pruneStatement = database.prepare(
            "DELETE FROM sessions WHERE expires <= ?"
        );
        this.countStatement = database.prepare(
            "SELECT COUNT(*) AS total FROM sessions WHERE expires > ?"
        );

        this.pruneTimer = setInterval(() => {
            try {
                this.pruneStatement.run(Date.now());
            } catch (error) {
                console.error("Session cleanup failed:", error.message);
            }
        }, 10 * 60 * 1000);

        if (typeof this.pruneTimer.unref === "function") {
            this.pruneTimer.unref();
        }
    }

    expiryFor(sessionData) {
        const maxAge = sessionData?.cookie?.originalMaxAge;
        return Date.now() + (Number.isFinite(maxAge) ? maxAge : this.ttlMs);
    }

    get(sid, callback) {
        try {
            const row = this.selectStatement.get(sid);

            if (!row) {
                return callback(null, null);
            }

            if (Number(row.expires) <= Date.now()) {
                this.deleteStatement.run(sid);
                return callback(null, null);
            }

            return callback(null, JSON.parse(row.data));
        } catch (error) {
            return callback(error);
        }
    }

    set(sid, sessionData, callback) {
        try {
            this.upsertStatement.run(
                sid,
                this.expiryFor(sessionData),
                JSON.stringify(sessionData)
            );
            if (callback) callback(null);
        } catch (error) {
            if (callback) callback(error);
        }
    }

    touch(sid, sessionData, callback) {
        try {
            this.touchStatement.run(this.expiryFor(sessionData), sid);
            if (callback) callback(null);
        } catch (error) {
            if (callback) callback(error);
        }
    }

    destroy(sid, callback) {
        try {
            this.deleteStatement.run(sid);
            if (callback) callback(null);
        } catch (error) {
            if (callback) callback(error);
        }
    }

    length(callback) {
        try {
            const row = this.countStatement.get(Date.now());
            callback(null, Number(row?.total || 0));
        } catch (error) {
            callback(error);
        }
    }

    clear(callback) {
        try {
            this.db.exec("DELETE FROM sessions");
            if (callback) callback(null);
        } catch (error) {
            if (callback) callback(error);
        }
    }
}

function checkDatabase() {
    const row = db.prepare("SELECT 1 AS ok").get();
    return Number(row?.ok) === 1;
}

function closeDatabase() {
    try {
        db.close();
    } catch {
        /* already closed */
    }
}

module.exports = {
    db,
    SQLiteSessionStore,
    checkDatabase,
    closeDatabase
};
