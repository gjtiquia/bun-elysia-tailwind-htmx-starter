import type { Services } from "../../../router";
import { listImageMetadataAsync } from "../../../features/images/service";

export function GET(services: Services) {
    return listImageMetadataAsync(services.db);
}
