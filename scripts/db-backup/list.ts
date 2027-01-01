import { logger } from "../../src/lib/logger";
import { createBackupStorageService } from "../../storage.config";
import { isBackupFilename } from "./snapshot";

const storage = createBackupStorageService();
const { data: filenames, error } = await storage.listAsync();
if (error) {
    logger.error("Could not list database backups", error);
    process.exit(1);
}

// Providers need not return newest first. Sort the UTC filenames across all pages.
const latestFilenames = filenames
    .filter(isBackupFilename)
    .sort()
    .reverse()
    .slice(0, 10);
if (!latestFilenames.length) logger.log("No database backups found.");
for (const filename of latestFilenames) console.log(filename);
