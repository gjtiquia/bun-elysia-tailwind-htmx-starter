import { initAccountAsync } from "../../features/auth/scripts/account";
import { initChangeEmail } from "../../features/auth/scripts/change-email";
import { initSignIn } from "../../features/auth/scripts/sign-in";
import { initFetchCount } from "../../features/counter/scripts/fetch-count";
import { initImagePreview } from "../../features/images/scripts/image-preview";

initFetchCount();
initImagePreview();
initSignIn();
initChangeEmail();
await initAccountAsync();
