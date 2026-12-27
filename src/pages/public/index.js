// src/lib/try-catch/index.ts
async function tryCatchAsync(fn) {
  try {
    const data = await fn();
    return { data, error: null };
  } catch (error) {
    return { data: null, error: toError(error) };
  }
}
function toError(error) {
  if (error instanceof Error)
    return error;
  return new Error(String(error));
}

// src/features/counter/scripts/fetch-count.ts
function initFetchCount() {
  const root = document.querySelector("[data-js-fetch-count]");
  const button = root?.querySelector("button");
  const output = root?.querySelector("output");
  if (!button || !output)
    return;
  button.addEventListener("click", async () => {
    button.disabled = true;
    output.textContent = "Fetching JSON…";
    const { data, error } = await fetchCountAsync();
    output.textContent = error ? "Could not fetch the count." : data;
    button.disabled = false;
  });
}
async function fetchCountAsync() {
  const { data: response, error } = await tryCatchAsync(() => fetch("/api/count", { cache: "no-store" }));
  if (error)
    return { data: null, error };
  if (!response.ok) {
    const error = new Error(`Count request failed with HTTP ${response.status}.`);
    return { data: null, error };
  }
  const { data: count, error: parseError } = await tryCatchAsync(async () => {
    const body = await response.json();
    return JSON.stringify(body);
  });
  if (parseError)
    return { data: null, error: parseError };
  return { data: count, error: null };
}

// src/features/images/supported-images.ts
var imageFormats = [
  { format: "png", extension: "png" },
  { format: "jpeg", extension: "jpg" },
  { format: "webp", extension: "webp" }
];
var imageFormatLabel = "PNG, JPEG or WebP";
var invalidImageMessage = `Choose a valid ${imageFormatLabel}.`;
function imageFormatForFilename(filename) {
  const suffix = filename.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
  return imageFormats.find(({ format, extension }) => suffix === extension || suffix === format);
}

// src/features/images/scripts/image-preview.ts
function initImagePreview() {
  document.addEventListener("change", async ({ target }) => {
    if (!(target instanceof HTMLInputElement) || !target.matches("[data-js-image-preview]")) {
      return;
    }
    const preview = target.form?.querySelector("[data-js-image-preview-output]");
    const image = preview?.querySelector("img");
    const errorElement = target.form?.querySelector('[role="alert"]');
    if (!preview || !image || !errorElement)
      return;
    preview.hidden = true;
    image.removeAttribute("src");
    errorElement.hidden = true;
    const file = target.files?.[0];
    if (!file)
      return;
    errorElement.textContent = invalidImageMessage;
    if (!imageFormatForFilename(file.name)) {
      errorElement.hidden = false;
      return;
    }
    const url = URL.createObjectURL(file);
    image.src = url;
    const { error } = await tryCatchAsync(() => image.decode());
    URL.revokeObjectURL(url);
    if (image.src !== url)
      return;
    if (error) {
      errorElement.hidden = false;
      return;
    }
    preview.hidden = false;
  });
}

// src/pages/scripts/index.ts
initFetchCount();
initImagePreview();
