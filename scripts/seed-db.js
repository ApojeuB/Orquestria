const crypto = require("crypto");
const { initializeDatabase, migrateLegacyJsonIfNeeded } = require("../backend/db");
const { ensureUserShape } = require("../backend/models");
const { createPasswordRecord } = require("../backend/security");
const { findUserByUsername, insertUser } = require("../backend/sqliteRepositories");

async function main() {
  await initializeDatabase();
  await migrateLegacyJsonIfNeeded();

  const demos = [
    { username: "mage_demo", password: "orquestria123" },
    { username: "keeper_demo", password: "draco12345" },
  ];

  for (const demo of demos) {
    const existing = await findUserByUsername(demo.username);
    if (existing) continue;
    const passwordRecord = createPasswordRecord(demo.password);
    const user = ensureUserShape({
      id: crypto.randomUUID(),
      username: demo.username,
      passwordHash: passwordRecord.hash,
      passwordSalt: passwordRecord.salt,
      createdAt: new Date().toISOString(),
    });
    await insertUser(user);
  }

  console.log("SQLite seed concluido.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
