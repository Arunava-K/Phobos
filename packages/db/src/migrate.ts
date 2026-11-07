import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sqlClient } from "./index";

await migrate(db, { migrationsFolder: "./drizzle" });
console.log("Database migrations applied.");
await sqlClient.end();
