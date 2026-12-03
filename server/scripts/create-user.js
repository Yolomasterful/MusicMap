import "../src/env.js";
import { createUser } from "../src/auth.js";

const [username, password, role = "normal"] = process.argv.slice(2);
if (!username || !password) {
  console.error("usage: npm run create-user -- <username> <password> [normal|collaborator]");
  process.exit(1);
}
createUser(username, password, role);
console.log(`created ${username} (${role})`);
