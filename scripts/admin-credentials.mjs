import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";

const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question("Enter admin password: ", (rawPassword) => {
  const password = rawPassword.trim();
  if (!password) {
    console.error("Password cannot be empty.");
    rl.close();
    process.exit(1);
  }

  const sessionSecret = randomBytes(32).toString("base64url");
  const saltHex = randomBytes(16).toString("hex");
  const hashHex = scryptSync(password, saltHex, 64).toString("hex");

  console.log("");
  console.log("Add these lines to .env.local (and your production host env vars):");
  console.log(`ADMIN_SESSION_SECRET=${sessionSecret}`);
  console.log(`ADMIN_PASSWORD_HASH=scrypt$${saltHex}$${hashHex}`);
  rl.close();
});
