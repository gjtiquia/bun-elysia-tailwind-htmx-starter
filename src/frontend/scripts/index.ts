import { initAccountAsync } from "../../features/auth/scripts/account";
import { initChangeEmail } from "../../features/auth/scripts/change-email";
import { initSignIn } from "../../features/auth/scripts/sign-in";
import { initFetchCount } from "../../features/counter/scripts/fetch-count";
import { initImagePreview } from "../../features/images/scripts/image-preview";
import { initPrefetch } from "../../features/prefetch/scripts/prefetch";
import { initRefreshOnRestore } from "../../features/prefetch/scripts/refresh-on-restore";
import { initRealtime } from "../../features/realtime/scripts/realtime";

initFetchCount();
initImagePreview();
initSignIn();
initChangeEmail();
initPrefetch();
initRefreshOnRestore();
initRealtime();
await initAccountAsync();
