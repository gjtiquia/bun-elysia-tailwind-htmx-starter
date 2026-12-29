# Does resizing before upload save work?

Yes for the large photo we measured. The browser sent fewer pixels and the server spent less CPU validating it.
Not every resize saved bytes. Show the actual result and let the user decide whether to upload it.

## What did the browser do?

We compared a 4032 × 3024 landscape JPEG (967,604 bytes) at a 1920 px long edge and JPEG quality 0.85.
These are median milliseconds over three runs in headless Playwright 1.61.0 on Apple silicon.
Timing included decoding the source for its dimensions, resizing, encoding and decoding the preview.
It excluded the file picker, upload and server. Some libraries decode the source again internally.

| Method                                 | Chromium | Firefox | WebKit |
| -------------------------------------- | -------- | ------- | ------ |
| HTML canvas and toBlob                 | 45       | 32      | 61     |
| OffscreenCanvas and convertToBlob      | 44       | 32      | 61     |
| createImageBitmap with resize options  | 77       | 59      | 87     |
| Compressor.js 1.4.0                    | 48       | 49      | 63     |
| Pica 10.0.3                            | 108      | 427     | 152    |
| browser-image-compression 2.0.2 worker | 62       | 64      | 97     |

A separate Chromium run sampled renderer RSS during processing and for 150 ms after it.
Median peak increases across three fresh launches were roughly 85 MiB for OffscreenCanvas, 88 for Compressor.js,
281 for Pica and 160 for browser-image-compression with a local worker script.
These are process observations, not allocation counts or mobile memory limits. Decoding the original still costs memory.

## Why not a library?

- [Compressor.js](https://github.com/fengyuanchen/compressorjs) uses native canvas. We disabled automatic JPEG conversion
  to preserve transparency. It returned the original 1 × 4400 PNG unchanged in every engine.
  Its success callback can also receive the original if encoding returns null. We'd need to check for that ourselves.
- [Pica](https://github.com/nodeca/pica) gave the closest match on transparent text.
  Compared with Pillow Lanczos over white, the resized PNG measured about 45 dB PSNR vs 30–32 for native canvas.
  The JPEG difference was smaller (about 41 vs 40 dB in Chromium). This measures agreement with one filter, not preference.
  Revisit Pica if fine graphics matter more than memory and time. It still needs a target canvas and encoding.
- [browser-image-compression](https://github.com/Donaldcwl/browser-image-compression) needed a self-hosted
  `libURL` to avoid a CDN in worker mode. The 1 × 4400 case failed in all engines.
  The worker helped responsiveness on Chromium: for a 3200 × 2400 photo PNG the longest gap in an 8 ms timer
  dropped from about a second to 9 ms. In WebKit we still saw over a second.

[OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob) takes the decoded image
and returns a promise for the encoded blob. No callback adapter, worker asset or library fallback to manage.
The complete feature grew the starter's gzipped JS by about 1.3 kB.
Standalone Bun bundles gzipped to about 7 kB for Compressor.js or 23 kB for either alternative before integration.
OffscreenCanvas doesn't move drawing off the main thread by itself.
Test on real phones before adding a worker or supporting much larger inputs.
A browser without this API can still upload in-bounds images but can't resize larger ones.

## What reached the server?

We ran the [starter form](../README.md#image-uploads) against disposable storage.
We then timed [server validation](../../src/features/images/image-format.ts) separately in Bun 1.4.4.
For each file we took the median of five fresh processes, each averaging CPU over 12 checks after one warm-up.
RSS is the whole process peak. These figures don't include network, storage or concurrency.

| JPEG                   | Bytes   | CPU per check | Peak RSS |
| ---------------------- | ------- | ------------- | -------- |
| Original               | 967,604 | 7 ms          | 40 MiB   |
| Chromium, 1920 × 1440  | 317,585 | 2 ms          | 29 MiB   |
| Firefox, 1920 × 1440   | 344,557 | 2 ms          | 30 MiB   |
| WebKit, 1920 × 1440    | 559,900 | 3 ms          | 33 MiB   |

At 1920 px, changing quality from 0.70 to 0.85 to 0.95 produced 217, 318 and 561 kB respectively in Chromium.
At 0.85, changing the long edge to 1280 or 2560 px produced 172 or 522 kB.
The middle settings are starting points for the gallery, not a file size guarantee.

A 320 × 240 JPEG grew when re-encoded by native canvas in every engine. The form leaves it unchanged.
A 740 kB WebP shrank to about 222 kB in Chromium and Firefox, but WebKit returned a 2.90 MB PNG.
Use the returned blob type for the upload extension. In this case the stored upload name also changes to `.png`.
An EXIF-rotated photo displayed and downloaded in portrait orientation in all three engines.

## Repeat the checks

Run `bunx playwright test images.browser.ts` after building. Repeat with `--browser=firefox` and `--browser=webkit`.
For a manual trial, select a camera JPEG, transparent PNG and WebP. Compare the preview with the downloaded file.
Throttle the upload in DevTools, interrupt it and retry. Test replacing the selection during processing too.
Watch for stale dimensions: reusing one image element for both decodes reported the old size in Firefox.
The [processor](../../src/features/images/scripts/process-image.ts) decodes the result separately.
