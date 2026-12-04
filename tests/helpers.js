// Shared test configuration read from .env.

const fs = require("fs");
const path = require("path");

function readEnvFile() {
    const file = path.join(__dirname, "..", ".env");
    const values = {};

    if (!fs.existsSync(file)) return values;

    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (match) values[match[1]] = match[2];
    }

    return values;
}

const env = readEnvFile();

module.exports = {
    username: process.env.ADMIN_USERNAME || env.ADMIN_USERNAME || "admin",
    password: process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD || ""
};
