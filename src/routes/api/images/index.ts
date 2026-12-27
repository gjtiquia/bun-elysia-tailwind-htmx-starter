import type { Database } from "../../../db";
import { listImageMetadataAsync } from "../../../features/images/service";

export function GET(db: Database) {
    return listImageMetadataAsync(db);
}
