// Loads the single .env file in the project root (one level above server/).
// Must be imported first by any entry point, before other modules read
// process.env. Values already set in the real environment are not overridden.
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ENV_PATH = path.join(here, "..", "..", ".env");

const result = dotenv.config({ path: ENV_PATH });
if (result.error) {
  console.warn(`No .env found at ${ENV_PATH}. Copy .env.example to .env and fill it in.`);
}
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.startsWith("change-me")) {
  console.warn("SESSION_SECRET is not set to a real value in .env.");
}
