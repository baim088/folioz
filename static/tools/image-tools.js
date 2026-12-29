import {
  createDropzone,
  downloadBlob,
  formatBytes,
  isImageFile,
  loadImageElement,
  postFormForFile,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  showToast,
  stripExtension
} from "/static/app.js";

function detectImageFormat(file) {
  const mime = (file?.type || "").toLowerCase();
  const name = (file?.name || "").toLowerCase();
  if (mime === "image/png" || name.endsWith(".png")) return "png";
  if (mime === "image/webp" || name.endsWith(".webp")) return "webp";
  return "jpg";
}

function getAlternativeFormat(currentFmt) {
  if (currentFmt === "png") return "webp";
  if (currentFmt === "webp") return "jpg";
  return "png";
}

const IMAGE_TOOL_MODES = {
  compress: {
    heading: "Pengaturan Kompresi",
    buttonLabel: "Kompres Gambar",
    buttonIcon: "minimize-2",
    suffix: "compressed",
    processingLabel: "Mengompres gambar...",
    successToast: "Gambar berhasil dikompres."
  },
  resize: {
    heading: "Ukuran Gambar",
    buttonLabel: "Ubah Ukuran Gambar",
    buttonIcon: "scaling",
    suffix: "resized",
    processingLabel: "Mengubah ukuran gambar...",
    successToast: "Ukuran gambar berhasil diubah."
  },
  convert: {
    heading: "Konversi Format",
    buttonLabel: "Konversi Gambar",
    buttonIcon: "repeat-2",
    suffix: "converted",
    processingLabel: "Mengonversi format gambar...",
    successToast: "Format gambar berhasil dikonversi."
  }
};

function mountImageProcessBase(container, mode) {
  const cfg = IMAGE_TOOL_MODES[mode];
  let activeImage = null;
  let resultUrl = null;
  let isProcessing = false;

  const controlsHtml =
    mode === "compress"
      ? `
        <div>
          <span class="field-label">Tingkat Kompresi</span>
          <div class="grid grid-cols-3 gap-2">
            <button type="button" data-ip-preset="85" class="btn-secondary px-2 py-1.5 text-xs">Ringan</button>
            <button type="button" data-ip-preset="72" class="btn-secondary px-2 py-1.5 text-xs">Seimbang</button>
            <button type="button" data-ip-preset="50" class="btn-secondary px-2 py-1.5 text-xs">Maksimal</button>
          </div>
        </div>

        <div data-ip-quality-wrap>
          <div class="mb-1.5 flex items-center justify-between">
            <label for="ip-quality" class="text-sm font-medium text-ink">Kualitas</label>
            <span data-ip-quality-val class="font-mono-tech text-xs text-muted">72%</span>
          </div>
          <input id="ip-quality" type="range" min="20" max="100" step="2" value="72" class="w-full accent-[#0066D6]">
        </div>

        <div>
          <label for="ip-format" class="field-label">Format Output</label>
          <select id="ip-format" class="field-select text-sm">
            <option value="webp" selected>WebP (ukuran paling kecil)</option>
            <option value="jpg">JPG (cocok untuk foto)</option>
            <option value="png">PNG (kualitas lebih tajam)</option>
          </select>
        </div>
      `
      : mode === "resize"
        ? `
          <div>
            <span class="field-label">Skala Cepat</span>
            <div class="grid grid-cols-4 gap-1.5">
              <button type="button" data-ip-scale="1" class="btn-secondary px-2 py-1 text-xs">Asli</button>
              <button type="button" data-ip-scale="0.75" class="btn-secondary px-2 py-1 text-xs">75%</button>
              <button type="button" data-ip-scale="0.5" class="btn-secondary px-2 py-1 text-xs">50%</button>
              <button type="button" data-ip-scale="0.25" class="btn-secondary px-2 py-1 text-xs">25%</button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="ip-width" class="field-label">Lebar (px)</label>
              <input id="ip-width" type="number" min="1" max="10000" placeholder="Asli" class="field-input font-mono-tech text-sm">
            </div>
            <div>
              <label for="ip-height" class="field-label">Tinggi (px)</label>
              <input id="ip-height" type="number" min="1" max="10000" placeholder="Asli" class="field-input font-mono-tech text-sm">
            </div>
          </div>

          <label class="inline-flex min-h-[44px] items-center gap-2.5 text-sm text-ink">
            <input id="ip-keep-aspect" type="checkbox" checked class="h-4 w-4 accent-[#0066D6]">
            <span>Jaga proporsi gambar</span>
          </label>
        `
        : `
          <div>
            <label for="ip-format" class="field-label">Format Tujuan</label>
            <select id="ip-format" class="field-select text-sm">
              <option value="webp">WebP (ukuran lebih kecil)</option>
              <option value="jpg">JPG (cocok untuk foto)</option>
              <option value="png">PNG (mendukung latar transparan)</option>
            </select>
          </div>

          <div data-ip-quality-wrap>
            <div class="mb-1.5 flex items-center justify-between">
              <label for="ip-quality" class="text-sm font-medium text-ink">Kualitas Output</label>
              <span data-ip-quality-val class="font-mono-tech text-xs text-muted">90%</span>
            </div>
            <input id="ip-quality" type="range" min="20" max="100" step="5" value="90" class="w-full accent-[#0066D6]">
          </div>
        `;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-ip-error></div>
      <div data-ip-dropzone></div>
      <div data-ip-progress></div>
      <div data-ip-result></div>

      <section data-ip-workspace class="hidden">
        <div class="tool-split-layout">
          <div class="folioz-card overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] bg-surface px-4 py-3">
              <div class="min-w-0 flex-1">
                <p data-ip-filename class="truncate text-sm font-semibold text-ink"></p>
                <p data-ip-meta class="font-mono-tech mt-0.5 text-xs text-muted"></p>
              </div>
              <button type="button" data-ip-clear class="btn-ghost btn-ghost-danger text-xs sm:text-sm">
                <i data-lucide="refresh-cw" class="h-4 w-4" aria-hidden="true"></i>
                <span>Ganti Gambar</span>
              </button>
            </div>
            <div class="flex min-h-[380px] items-center justify-center bg-subtle p-5 sm:min-h-[460px]">
              <img data-ip-img src="" alt="Pratinjau gambar" class="max-h-[500px] w-auto max-w-full rounded-sm border border-[#DEE2E6] bg-surface object-contain">
            </div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">${cfg.heading}</h2>
            ${controlsHtml}
            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-ip-run class="btn-primary w-full">
                <i data-lucide="${cfg.buttonIcon}" class="h-4 w-4" aria-hidden="true"></i>
                <span>${cfg.buttonLabel}</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-ip-error]");
  const dzEl = container.querySelector("[data-ip-dropzone]");
  const progressEl = container.querySelector("[data-ip-progress]");
  const resultEl = container.querySelector("[data-ip-result]");
  const workspaceEl = container.querySelector("[data-ip-workspace]");
  const filenameEl = container.querySelector("[data-ip-filename]");
  const metaEl = container.querySelector("[data-ip-meta]");
  const imgEl = container.querySelector("[data-ip-img]");
  const formatSelect = container.querySelector("#ip-format");
  const qualityWrap = container.querySelector("[data-ip-quality-wrap]");
  const qualityInput = container.querySelector("#ip-quality");
  const qualityVal = container.querySelector("[data-ip-quality-val]");
  const widthInput = container.querySelector("#ip-width");
  const heightInput = container.querySelector("#ip-height");
  const keepAspectInput = container.querySelector("#ip-keep-aspect");
  const runBtn = container.querySelector("[data-ip-run]");

  const dropzone = createDropzone(dzEl, {
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: false,
    enablePaste: true,
    buttonLabel: "Pilih Gambar",
    validateFile: isImageFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handleImageSelected
  });

  function clearUrls() {
    if (activeImage?.objectUrl) URL.revokeObjectURL(activeImage.objectUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = null;
  }

  function syncQualityVisibility() {
    if (!formatSelect || !qualityWrap) return;
    qualityWrap.classList.toggle("hidden", formatSelect.value === "png");
  }

  async function handleImageSelected(files) {
    const file = files[0];
    if (!file) return;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    const objectUrl = URL.createObjectURL(file);
    try {
      const dims = await loadImageElement(objectUrl);
      clearUrls();
      const sourceFormat = detectImageFormat(file);
      activeImage = {
        file,
        name: file.name || "gambar.png",
        size: file.size,
        width: dims.width,
        height: dims.height,
        format: sourceFormat,
        objectUrl
      };

      filenameEl.textContent = activeImage.name;
      metaEl.textContent = `${dims.width} x ${dims.height} px | ${sourceFormat.toUpperCase()} | ${formatBytes(file.size)}`;
      imgEl.src = objectUrl;
      imgEl.width = dims.width;
      imgEl.height = dims.height;

      if (mode === "resize" && widthInput && heightInput) {
        widthInput.value = String(dims.width);
        heightInput.value = String(dims.height);
      } else if (mode === "convert" && formatSelect) {
        formatSelect.value = getAlternativeFormat(sourceFormat);
        syncQualityVisibility();
      } else if (mode === "compress") {
        syncQualityVisibility();
      }

      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
    } catch {
      URL.revokeObjectURL(objectUrl);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuka gambar",
        detail: "Pastikan file gambar tidak rusak.",
        dismissible: true
      });
    }
  }

  async function runProcess() {
    if (!activeImage || isProcessing) return;
    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);
    renderProgressPanel(progressEl, {
      label: "Mengunggah gambar...",
      detail: `${activeImage.name} (0%)`,
      percent: 0
    });

    try {
      const targetFormat = mode === "resize" ? activeImage.format : formatSelect.value;
      const targetQuality = mode === "resize" ? "92" : qualityInput.value;

      const form = new FormData();
      form.append("file", activeImage.file);
      form.append("format", targetFormat);
      form.append("quality", targetQuality);
      form.append("keep_aspect", String(keepAspectInput ? keepAspectInput.checked : true));
      if (mode === "resize") {
        if (widthInput.value) form.append("width", widthInput.value);
        if (heightInput.value) form.append("height", heightInput.value);
      }

      const fallbackName = `${stripExtension(activeImage.name)}-${cfg.suffix}.${targetFormat}`;
      const { blob, filename, headers } = await postFormForFile("/api/image/process", form, fallbackName, {
        onUploadProgress: ({ loaded, total, percent }) => {
          renderProgressPanel(progressEl, {
            label: "Mengunggah gambar...",
            detail: `${formatBytes(loaded)} / ${formatBytes(total)}`,
            percent
          });
        },
        onProcessing: () => {
          renderProgressPanel(progressEl, {
            label: cfg.processingLabel,
            detail: activeImage.name
          });
        }
      });

      const origSize = Number(headers.get("x-original-size")) || activeImage.size;
      const outSize = Number(headers.get("x-output-size")) || blob.size;
      const outW = headers.get("x-output-width") || "-";
      const outH = headers.get("x-output-height") || "-";
      const diffPct = origSize > 0 ? (((origSize - outSize) / origSize) * 100).toFixed(1) : "0.0";

      if (resultUrl) URL.revokeObjectURL(resultUrl);
      resultUrl = URL.createObjectURL(blob);
      imgEl.src = resultUrl;
      metaEl.textContent = `Hasil: ${outW} x ${outH} px | ${targetFormat.toUpperCase()} | ${formatBytes(outSize)}`;

      const resultTitle =
        mode === "compress" && Number(diffPct) > 0
          ? `Gambar dikompres (hemat ${diffPct}%)`
          : mode === "resize"
            ? `Ukuran gambar diubah ke ${outW} x ${outH} px`
            : mode === "convert"
              ? `Gambar dikonversi ke ${targetFormat.toUpperCase()}`
              : "Gambar berhasil diproses";

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: resultTitle,
        subtitle: `Resolusi akhir ${outW} x ${outH} px (${targetFormat.toUpperCase()}).`,
        metaItems: [
          { label: "Ukuran Sebelum", value: formatBytes(origSize) },
          { label: "Ukuran Sesudah", value: formatBytes(outSize) },
          { label: "Dimensi Akhir", value: `${outW} x ${outH} px` }
        ],
        downloadLabel: "Unduh Gambar",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast(cfg.successToast, "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Proses gambar gagal",
        detail: err?.message || "Periksa pengaturan dimensi atau format.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      runBtn.disabled = false;
    }
  }

  function resetAll() {
    clearUrls();
    activeImage = null;
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  formatSelect?.addEventListener("change", syncQualityVisibility);

  qualityInput?.addEventListener("input", () => {
    if (qualityVal) qualityVal.textContent = `${qualityInput.value}%`;
  });

  container.querySelectorAll("[data-ip-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-ip-preset");
      if (qualityInput && val) {
        qualityInput.value = val;
        if (qualityVal) qualityVal.textContent = `${val}%`;
      }
    });
  });

  container.querySelectorAll("[data-ip-scale]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!activeImage || !widthInput || !heightInput) return;
      const factor = Number(btn.getAttribute("data-ip-scale")) || 1;
      widthInput.value = String(Math.max(1, Math.round(activeImage.width * factor)));
      heightInput.value = String(Math.max(1, Math.round(activeImage.height * factor)));
    });
  });

  widthInput?.addEventListener("input", () => {
    if (!activeImage || !keepAspectInput?.checked) return;
    const w = Number(widthInput.value);
    if (w > 0) heightInput.value = String(Math.max(1, Math.round((w / activeImage.width) * activeImage.height)));
  });

  heightInput?.addEventListener("input", () => {
    if (!activeImage || !keepAspectInput?.checked) return;
    const h = Number(heightInput.value);
    if (h > 0) widthInput.value = String(Math.max(1, Math.round((h / activeImage.height) * activeImage.width)));
  });

  container.querySelector("[data-ip-clear]").addEventListener("click", resetAll);
  runBtn.addEventListener("click", runProcess);

  return () => {
    dropzone.destroy();
    clearUrls();
    activeImage = null;
  };
}

export function mountCompressImageTool(container) {
  return mountImageProcessBase(container, "compress");
}

export function mountResizeImageTool(container) {
  return mountImageProcessBase(container, "resize");
}

export function mountConvertImageTool(container) {
  return mountImageProcessBase(container, "convert");
}

export function mountImageHdTool(container) {
  let activeImage = null;
  let resultUrl = null;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-hd-status></div>
      <div data-hd-error></div>
      <div data-hd-dropzone></div>
      <div data-hd-progress></div>
      <div data-hd-result></div>

      <section data-hd-workspace class="hidden">
        <div class="tool-split-layout">
          <div class="folioz-card overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] bg-surface px-4 py-3">
              <div class="min-w-0 flex-1">
                <p data-hd-filename class="truncate text-sm font-semibold text-ink"></p>
                <p data-hd-meta class="font-mono-tech mt-0.5 text-xs text-muted"></p>
              </div>
              <button type="button" data-hd-clear class="btn-ghost btn-ghost-danger text-xs sm:text-sm">
                <i data-lucide="refresh-cw" class="h-4 w-4" aria-hidden="true"></i>
                <span>Ganti Gambar</span>
              </button>
            </div>
            <div class="flex min-h-[380px] items-center justify-center bg-subtle p-5 sm:min-h-[460px]">
              <img data-hd-img src="" alt="Pratinjau gambar" class="max-h-[500px] w-auto max-w-full rounded-sm border border-[#DEE2E6] bg-surface object-contain">
            </div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">Pengaturan Image HD</h2>

            <fieldset>
              <legend class="field-label">Skala Perbesaran</legend>
              <div class="grid grid-cols-2 gap-2">
                <label class="flex items-center gap-2 rounded-sm border border-[#DEE2E6] p-2.5 text-sm hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="hd-scale" value="2" checked>
                  <span class="font-semibold text-ink">2x HD</span>
                </label>
                <label class="flex items-center gap-2 rounded-sm border border-[#DEE2E6] p-2.5 text-sm hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="hd-scale" value="4">
                  <span class="font-semibold text-ink">4x Ultra</span>
                </label>
              </div>
            </fieldset>

            <div>
              <label for="hd-model" class="field-label">Jenis Gambar</label>
              <select id="hd-model" class="field-select text-sm">
                <option value="default" selected>Foto &amp; Umum</option>
                <option value="anime">Ilustrasi &amp; Anime</option>
              </select>
            </div>

            <div class="space-y-3 border-t border-[#DEE2E6] pt-4">
              <p data-hd-estimate class="font-mono-tech text-xs text-muted"></p>
              <button type="button" data-hd-run class="btn-primary w-full">
                <i data-lucide="maximize-2" class="h-4 w-4" aria-hidden="true"></i>
                <span>Tingkatkan Resolusi</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const statusEl = container.querySelector("[data-hd-status]");
  const errorEl = container.querySelector("[data-hd-error]");
  const dzEl = container.querySelector("[data-hd-dropzone]");
  const progressEl = container.querySelector("[data-hd-progress]");
  const resultEl = container.querySelector("[data-hd-result]");
  const workspaceEl = container.querySelector("[data-hd-workspace]");
  const filenameEl = container.querySelector("[data-hd-filename]");
  const metaEl = container.querySelector("[data-hd-meta]");
  const imgEl = container.querySelector("[data-hd-img]");
  const modelSelect = container.querySelector("#hd-model");
  const estimateEl = container.querySelector("[data-hd-estimate]");
  const runBtn = container.querySelector("[data-hd-run]");

  // Inform the user upfront if the portable realesrgan binary is not placed yet.
  fetch("/api/health", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : null))
    .then((payload) => {
      if (payload && payload.realesrgan_available === false) {
        renderStatusBanner(statusEl, {
          type: "warning",
          title: "Fitur Image HD belum siap",
          detail: "Letakkan file realesrgan-ncnn-vulkan.exe beserta folder models/ ke folder bin/realesrgan/ agar fitur ini dapat digunakan."
        });
      }
    })
    .catch(() => {});

  const dropzone = createDropzone(dzEl, {
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: false,
    enablePaste: true,
    buttonLabel: "Pilih Gambar",
    validateFile: isImageFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handleImageSelected
  });

  function clearUrls() {
    if (activeImage?.objectUrl) URL.revokeObjectURL(activeImage.objectUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = null;
  }

  function updateEstimate() {
    if (!activeImage) return;
    const scale = Number(container.querySelector('input[name="hd-scale"]:checked')?.value || 2);
    estimateEl.textContent = `Estimasi hasil: ${activeImage.width * scale} x ${activeImage.height * scale} px (PNG)`;
  }

  async function handleImageSelected(files) {
    const file = files[0];
    if (!file) return;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    const objectUrl = URL.createObjectURL(file);
    try {
      const dims = await loadImageElement(objectUrl);
      clearUrls();
      activeImage = {
        file,
        name: file.name || "gambar.png",
        size: file.size,
        width: dims.width,
        height: dims.height,
        objectUrl
      };

      filenameEl.textContent = activeImage.name;
      metaEl.textContent = `${dims.width} x ${dims.height} px | ${formatBytes(file.size)}`;
      imgEl.src = objectUrl;
      imgEl.width = dims.width;
      imgEl.height = dims.height;
      updateEstimate();

      if (dims.width > 3840 || dims.height > 2160) {
        renderStatusBanner(errorEl, {
          type: "warning",
          title: "Resolusi gambar sudah sangat tinggi",
          detail: "Memperbesar gambar di atas 4K memerlukan memori lebih besar dan waktu proses lebih lama.",
          dismissible: true
        });
      }

      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
    } catch {
      URL.revokeObjectURL(objectUrl);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuka gambar",
        detail: "Pastikan file gambar tidak rusak.",
        dismissible: true
      });
    }
  }

  async function runUpscale() {
    if (!activeImage || isProcessing) return;
    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);
    renderProgressPanel(progressEl, {
      label: "Mengunggah gambar...",
      detail: `${activeImage.name} (0%)`,
      percent: 0
    });

    try {
      const scale = container.querySelector('input[name="hd-scale"]:checked')?.value || "2";
      const form = new FormData();
      form.append("file", activeImage.file);
      form.append("scale", scale);
      form.append("model", modelSelect.value);

      const fallbackName = `${stripExtension(activeImage.name)}-${scale}x-hd.png`;
      const { blob, filename, headers } = await postFormForFile("/api/image/upscale", form, fallbackName, {
        onUploadProgress: ({ loaded, total, percent }) => {
          renderProgressPanel(progressEl, {
            label: "Mengunggah gambar...",
            detail: `${formatBytes(loaded)} / ${formatBytes(total)}`,
            percent
          });
        },
        onProcessing: () => {
          renderProgressPanel(progressEl, {
            label: `Meningkatkan resolusi gambar ${scale}x...`,
            detail: "Proses ini memerlukan beberapa detik tergantung ukuran gambar."
          });
        }
      });

      const outW = headers.get("x-output-width") || "-";
      const outH = headers.get("x-output-height") || "-";
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      resultUrl = URL.createObjectURL(blob);
      imgEl.src = resultUrl;
      metaEl.textContent = `Hasil HD: ${outW} x ${outH} px | ${formatBytes(blob.size)}`;

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: `Resolusi gambar berhasil ditingkatkan ${scale}x`,
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Resolusi Awal", value: `${activeImage.width} x ${activeImage.height} px` },
          { label: "Resolusi Akhir", value: `${outW} x ${outH} px` },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh Gambar HD",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("Resolusi gambar berhasil ditingkatkan.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal memproses Image HD",
        detail: err?.message || "Pastikan file realesrgan-ncnn-vulkan sudah tersedia di folder bin/realesrgan/.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      runBtn.disabled = false;
    }
  }

  function resetAll() {
    clearUrls();
    activeImage = null;
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  container.querySelectorAll('input[name="hd-scale"]').forEach((radio) => {
    radio.addEventListener("change", updateEstimate);
  });

  container.querySelector("[data-hd-clear]").addEventListener("click", resetAll);
  runBtn.addEventListener("click", runUpscale);

  return () => {
    dropzone.destroy();
    clearUrls();
    activeImage = null;
  };
}
