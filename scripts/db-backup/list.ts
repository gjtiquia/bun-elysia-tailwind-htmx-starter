import { logger } from "../../src/lib/logger";
import { createBackupStorage } from "../../storage.config";
import { isBackupFilename } from "./snapshot";

const storage = createBackupStorage();
const { data: filenames, error } = await storage.listAsync();
if (error) {
    logger.error("Could not list database backups", error);
    process.exit(1);
}

// Providers need not return newest first. Sort the UTC filenames across all pages.
const latest = filenames.filter(isBackupFilename).sort().reverse().slice(0, 10);
if (!latest.length) logger.log("No database backups found.");
for (const filename of latest) console.log(filename);
