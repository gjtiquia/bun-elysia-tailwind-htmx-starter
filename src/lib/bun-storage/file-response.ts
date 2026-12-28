import { basename } from "node:path";
import type { StorageFile } from "./index";

type FileResponseOptions = {
    disposition: "inline" | "attachment";
    signedUrlExpiresInSeconds: number;
};

export async function createFileResponseAsync(
    file: StorageFile,
    options: FileResponseOptions,
) {
    const filename = basename(file.name!);
    const contentDisposition = `${options.disposition}; filename="${filename}"`;

    // S3 can serve the file directly through a temporary signed URL.
    const isS3File = "presign" in file;
    if (isS3File) {
        const url = file.presign({
            expiresIn: options.signedUrlExpiresInSeconds,
            contentDisposition,
            type: file.type,
        });

        // A cached redirect could send the browser back to an expired signed URL.
        return new Response(null, {
            status: 302,
            headers: { Location: url, "Cache-Control": "no-store" },
        });
    }

    if (!(await file.exists())) {
        return new Response(null, { status: 404 });
    }

    return new Response(file, {
        headers: {
            "Content-Disposition": contentDisposition,
            "X-Content-Type-Options": "nosniff",
        },
    });
}
