const fs = require("fs");
const { DATA_DIR, USERS_FILE, ROOMS_FILE } = require("./config");

function ensureDataFiles() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(USERS_FILE)) writeJsonFile(USERS_FILE, []);
  if (!fs.existsSync(ROOMS_FILE)) writeJsonFile(ROOMS_FILE, []);
}

function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJsonFile(filePath, value) {
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf8");
}

module.exports = { ensureDataFiles, readJsonFile, writeJsonFile };
