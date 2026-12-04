// =========================================================
// Generate an admin password hash for .env
// Usage: npm run hash-password -- "your strong password"
// =========================================================

const { hashPassword } = require("../backend/security");

const password = process.argv.slice(2).join(" ");

if (!password) {
    console.error('Usage: npm run hash-password -- "your strong password"');
    process.exit(1);
}

if (password.length < 12) {
    console.error("Use a password of at least 12 characters.");
    process.exit(1);
}

console.log("");
console.log("Add this line to .env (and remove ADMIN_PASSWORD if present):");
console.log("");
console.log(`ADMIN_PASSWORD_HASH=${hashPassword(password)}`);
console.log("");
