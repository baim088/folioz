import {
  canvasToBlob,
  createDropzone,
  downloadBlob,
  embedAnyImageToPdf,
  ensurePdfLib,
  formatBytes,
  isImageFile,
  isPdfFile,
  parsePageRanges,
  refreshIcons,
  renderPdfPagePreview,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  sanitizeFilename,
  showToast,
  stripExtension
} from "/static/app.js";

export function mountSignTool(container) {
  let activeFile = null;
  let preview = null;
  let previewToken = 0;
  let sigMode = "upload";
  let signatureAsset = null;
  let hasDrawnStroke = false;
  let posX = 68;
  let posY = 82;
  let widthPct = 24;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-sign-error></div>
      <div data-sign-dropzone></div>
      <div data-sign-progress></div>
      <div data-sign-result></div>

      <section data-sign-workspace class="hidden">
        <div class="tool-split-layout">
          <div class="folioz-card overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] bg-surface px-4 py-3">
              <div class="min-w-0 flex-1">
                <p data-sign-filename class="truncate text-sm font-semibold text-ink"></p>
                <p class="mt-0.5 text-xs text-muted">Klik halaman atau geser tanda tangan untuk menentukan posisi.</p>
              </div>
              <div class="flex shrink-0 items-center gap-1.5">
                <button type="button" data-sign-prev class="btn-ghost px-2" aria-label="Halaman sebelumnya">
                  <i data-lucide="chevron-left" class="h-4 w-4" aria-hidden="true"></i>
                </button>
                <span data-sign-page-label class="font-mono-tech min-w-[52px] text-center text-xs text-muted">1 / 1</span>
                <button type="button" data-sign-next class="btn-ghost px-2" aria-label="Halaman berikutnya">
                  <i data-lucide="chevron-right" class="h-4 w-4" aria-hidden="true"></i>
                </button>
                <button type="button" data-sign-clear class="btn-ghost btn-ghost-danger text-xs sm:text-sm">
                  <i data-lucide="refresh-cw" class="h-4 w-4" aria-hidden="true"></i>
                  <span>Ganti File</span>
                </button>
              </div>
            </div>

            <div class="flex min-h-[380px] items-center justify-center bg-subtle p-5 sm:min-h-[460px] sm:p-6">
              <div data-sign-skeleton class="skeleton-shimmer h-[360px] w-[260px]"></div>
              <div data-sign-stage class="relative hidden max-w-full cursor-crosshair overflow-hidden border border-[#ADB5BD] bg-surface shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
                <img data-sign-page-img src="" alt="Pratinjau halaman PDF untuk penempatan tanda tangan" class="block max-h-[500px] w-auto max-w-full select-none" draggable="false">
                <img
                  data-sign-overlay
                  src=""
                  alt="Pratinjau posisi tanda tangan"
                  draggable="false"
                  class="absolute hidden -translate-x-1/2 -translate-y-1/2 cursor-move touch-none select-none border border-dashed border-[#007BFF] bg-[#007BFF]/5 p-0.5"
                >
              </div>
            </div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">Pengaturan Tanda Tangan</h2>

            <fieldset>
              <legend class="field-label">Sumber Tanda Tangan</legend>
              <div class="grid grid-cols-2 gap-2">
                <label class="flex items-center gap-2 rounded-sm border border-[#DEE2E6] p-2.5 text-sm hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="sign-mode" value="upload" checked>
                  <span class="font-medium text-ink">Unggah PNG</span>
                </label>
                <label class="flex items-center gap-2 rounded-sm border border-[#DEE2E6] p-2.5 text-sm hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="sign-mode" value="draw">
                  <span class="font-medium text-ink">Gambar</span>
                </label>
              </div>
            </fieldset>

            <div data-sign-upload-box>
              <label for="sign-file-input" class="field-label">File tanda tangan (PNG transparan)</label>
              <input id="sign-file-input" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" class="field-input text-sm">
            </div>

            <div data-sign-draw-box class="hidden space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label for="sign-pen-color" class="text-sm font-medium text-ink">Kanvas</label>
                <div class="flex items-center gap-1.5">
                  <select id="sign-pen-color" aria-label="Warna tinta" class="field-select min-h-[36px] w-auto py-1 text-xs">
                    <option value="#212529" selected>Hitam</option>
                    <option value="#004499">Biru</option>
                  </select>
                  <select id="sign-pen-width" aria-label="Ketebalan goresan" class="field-select min-h-[36px] w-auto py-1 text-xs">
                    <option value="1.8">Tipis</option>
                    <option value="2.8" selected>Sedang</option>
                    <option value="4.2">Tebal</option>
                  </select>
                </div>
              </div>
              <canvas
                data-sign-pad
                width="360"
                height="140"
                class="w-full touch-none rounded-sm border border-[#868E96] bg-surface"
              ></canvas>
              <div class="flex items-center justify-between gap-2">
                <button type="button" data-sign-pad-clear class="btn-ghost text-xs">Bersihkan</button>
                <button type="button" data-sign-pad-apply class="btn-secondary min-h-[38px] px-3 py-1.5 text-xs">Gunakan</button>
              </div>
            </div>

            <div class="space-y-3 border-t border-[#DEE2E6] pt-4">
              <div>
                <label for="sign-apply-mode" class="field-label">Terapkan pada halaman</label>
                <select id="sign-apply-mode" class="field-select text-sm">
                  <option value="current" selected>Halaman saat ini saja</option>
                  <option value="all">Semua halaman</option>
                  <option value="range">Rentang halaman tertentu</option>
                </select>
              </div>

              <div data-sign-range-box class="hidden">
                <label for="sign-range" class="field-label">Rentang halaman</label>
                <input id="sign-range" type="text" placeholder="Contoh: 1, 3-5" class="field-input font-mono-tech text-sm">
                <p data-sign-range-error class="field-error hidden"></p>
              </div>

              <div>
                <div class="mb-1 flex items-center justify-between">
                  <label for="sign-width" class="text-sm font-medium text-ink">Ukuran tanda tangan</label>
                  <span data-sign-width-val class="font-mono-tech text-xs text-muted">24%</span>
                </div>
                <input id="sign-width" type="range" min="10" max="60" step="2" value="24" class="w-full accent-[#0066D6]">
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <div class="mb-1 flex items-center justify-between">
                    <label for="sign-x" class="text-xs font-medium text-ink">Posisi X</label>
                    <span data-sign-x-val class="font-mono-tech text-[11px] text-muted">68%</span>
                  </div>
                  <input id="sign-x" type="range" min="5" max="95" value="68" class="w-full accent-[#0066D6]">
                </div>
                <div>
                  <div class="mb-1 flex items-center justify-between">
                    <label for="sign-y" class="text-xs font-medium text-ink">Posisi Y</label>
                    <span data-sign-y-val class="font-mono-tech text-[11px] text-muted">82%</span>
                  </div>
                  <input id="sign-y" type="range" min="5" max="95" value="82" class="w-full accent-[#0066D6]">
                </div>
              </div>
            </div>

            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-sign-run class="btn-primary w-full" disabled>
                <i data-lucide="pen-tool" class="h-4 w-4" aria-hidden="true"></i>
                <span>Simpan PDF Bertanda Tangan</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-sign-error]");
  const dzEl = container.querySelector("[data-sign-dropzone]");
  const workspaceEl = container.querySelector("[data-sign-workspace]");
  const filenameEl = container.querySelector("[data-sign-filename]");
  const prevBtn = container.querySelector("[data-sign-prev]");
  const nextBtn = container.querySelector("[data-sign-next]");
  const pageLabel = container.querySelector("[data-sign-page-label]");
  const skeletonEl = container.querySelector("[data-sign-skeleton]");
  const stageEl = container.querySelector("[data-sign-stage]");
  const pageImgEl = container.querySelector("[data-sign-page-img]");
  const overlayEl = container.querySelector("[data-sign-overlay]");
  const uploadBox = container.querySelector("[data-sign-upload-box]");
  const drawBox = container.querySelector("[data-sign-draw-box]");
  const sigFileInput = container.querySelector("#sign-file-input");
  const penColorSelect = container.querySelector("#sign-pen-color");
  const penWidthSelect = container.querySelector("#sign-pen-width");
  const applyModeSelect = container.querySelector("#sign-apply-mode");
  const rangeBox = container.querySelector("[data-sign-range-box]");
  const rangeInput = container.querySelector("#sign-range");
  const rangeErrorEl = container.querySelector("[data-sign-range-error]");
  const padCanvas = container.querySelector("[data-sign-pad]");
  const padClearBtn = container.querySelector("[data-sign-pad-clear]");
  const padApplyBtn = container.querySelector("[data-sign-pad-apply]");
  const widthInput = container.querySelector("#sign-width");
  const widthVal = container.querySelector("[data-sign-width-val]");
  const xInput = container.querySelector("#sign-x");
  const xVal = container.querySelector("[data-sign-x-val]");
  const yInput = container.querySelector("#sign-y");
  const yVal = container.querySelector("[data-sign-y-val]");
  const runBtn = container.querySelector("[data-sign-run]");
  const progressEl = container.querySelector("[data-sign-progress]");
  const resultEl = container.querySelector("[data-sign-result]");

  const padCtx = padCanvas.getContext("2d");
  let drawing = false;
  let draggingSig = false;
  let dragOffsetPx = { x: 0, y: 0 };
  let ignoreStageClick = false;

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    buttonLabel: "Pilih File PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handlePdfSelected
  });

  function clearPreview() {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    preview = null;
  }

  function clearSignatureAsset() {
    if (signatureAsset?.objectUrl) URL.revokeObjectURL(signatureAsset.objectUrl);
    signatureAsset = null;
    overlayEl.classList.add("hidden");
    overlayEl.src = "";
    runBtn.disabled = true;
  }

  function updateOverlayPosition() {
    widthVal.textContent = `${widthPct}%`;
    xVal.textContent = `${Math.round(posX)}%`;
    yVal.textContent = `${Math.round(posY)}%`;

    if (!signatureAsset || !preview) {
      overlayEl.classList.add("hidden");
      runBtn.disabled = true;
      return;
    }

    overlayEl.src = signatureAsset.objectUrl;
    overlayEl.style.left = `${posX}%`;
    overlayEl.style.top = `${posY}%`;
    overlayEl.style.width = `${widthPct}%`;
    overlayEl.classList.remove("hidden");
    runBtn.disabled = isProcessing;
  }

  async function loadPreviewPage(pageNum) {
    if (!activeFile) return;
    const token = ++previewToken;
    skeletonEl.classList.remove("hidden");
    stageEl.classList.add("hidden");

    try {
      const nextPreview = await renderPdfPagePreview(activeFile.bytes, pageNum, 580);
      if (token !== previewToken) {
        URL.revokeObjectURL(nextPreview.url);
        return;
      }
      clearPreview();
      preview = nextPreview;

      pageImgEl.src = preview.url;
      pageImgEl.width = preview.width;
      pageImgEl.height = preview.height;
      pageLabel.textContent = `${preview.pageNum} / ${preview.pageCount}`;
      prevBtn.disabled = preview.pageNum <= 1;
      nextBtn.disabled = preview.pageNum >= preview.pageCount;

      skeletonEl.classList.add("hidden");
      stageEl.classList.remove("hidden");
      updateOverlayPosition();
    } catch {
      skeletonEl.classList.add("hidden");
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal memuat pratinjau halaman",
        detail: "Pastikan dokumen PDF tidak terkunci atau rusak.",
        dismissible: true
      });
    }
  }

  async function handlePdfSelected(files) {
    const file = files[0];
    if (!file) return;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    try {
      const { PDFDocument } = ensurePdfLib();
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const pageCount = doc.getPageCount();

      activeFile = {
        name: file.name,
        baseName: stripExtension(file.name),
        size: file.size,
        pageCount,
        bytes
      };

      filenameEl.textContent = `${activeFile.name} (${formatBytes(activeFile.size)})`;
      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
      refreshIcons(workspaceEl);
      await loadPreviewPage(1);
    } catch {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuka PDF",
        detail: "File PDF mungkin terkunci kata sandi atau rusak.",
        dismissible: true
      });
    }
  }

  function getPadCoords(event) {
    const rect = padCanvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * padCanvas.width,
      y: ((event.clientY - rect.top) / rect.height) * padCanvas.height
    };
  }

  function clearPad() {
    padCtx.clearRect(0, 0, padCanvas.width, padCanvas.height);
    hasDrawnStroke = false;
  }

  padCanvas.addEventListener("pointerdown", (event) => {
    padCanvas.setPointerCapture(event.pointerId);
    drawing = true;
    hasDrawnStroke = true;
    const pt = getPadCoords(event);
    padCtx.strokeStyle = penColorSelect.value;
    padCtx.lineWidth = Number(penWidthSelect.value) || 2.8;
    padCtx.lineCap = "round";
    padCtx.lineJoin = "round";
    padCtx.beginPath();
    padCtx.moveTo(pt.x, pt.y);
  });

  padCanvas.addEventListener("pointermove", (event) => {
    if (!drawing) return;
    const pt = getPadCoords(event);
    padCtx.lineTo(pt.x, pt.y);
    padCtx.stroke();
  });

  padCanvas.addEventListener("pointerup", () => {
    drawing = false;
  });

  padClearBtn.addEventListener("click", clearPad);

  padApplyBtn.addEventListener("click", async () => {
    if (!hasDrawnStroke) {
      renderStatusBanner(errorEl, { type: "warning", title: "Kanvas masih kosong", detail: "Goreskan tanda tangan terlebih dahulu di kotak kanvas.", dismissible: true });
      return;
    }

    // Export a copy so the interactive drawing pad remains usable for adjustments.
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = padCanvas.width;
    exportCanvas.height = padCanvas.height;
    exportCanvas.getContext("2d").drawImage(padCanvas, 0, 0);

    try {
      const pngBlob = await canvasToBlob(exportCanvas, "image/png");
      clearSignatureAsset();
      signatureAsset = {
        file: pngBlob,
        name: "signature.png",
        objectUrl: URL.createObjectURL(pngBlob)
      };
      renderStatusBanner(errorEl, null);
      updateOverlayPosition();
      showToast("Tanda tangan siap ditempatkan pada halaman.", "info");
    } catch (err) {
      renderStatusBanner(errorEl, { type: "error", title: "Gagal menyimpan tanda tangan", detail: err.message, dismissible: true });
    }
  });

  sigFileInput.addEventListener("change", () => {
    const file = sigFileInput.files?.[0];
    if (!file) return;
    if (!isImageFile(file)) {
      renderStatusBanner(errorEl, { type: "error", title: "Format tanda tangan tidak didukung", detail: "Gunakan gambar PNG, JPG, atau WebP.", dismissible: true });
      sigFileInput.value = "";
      return;
    }
    clearSignatureAsset();
    signatureAsset = { file, name: file.name, objectUrl: URL.createObjectURL(file) };
    renderStatusBanner(errorEl, null);
    updateOverlayPosition();
  });

  overlayEl.addEventListener("pointerdown", (event) => {
    if (!signatureAsset || !preview) return;
    const rect = pageImgEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    event.preventDefault();
    event.stopPropagation();
    overlayEl.setPointerCapture(event.pointerId);
    draggingSig = true;
    ignoreStageClick = true;
    const centerPxX = rect.left + (posX / 100) * rect.width;
    const centerPxY = rect.top + (posY / 100) * rect.height;
    dragOffsetPx = { x: event.clientX - centerPxX, y: event.clientY - centerPxY };
  });

  overlayEl.addEventListener("pointermove", (event) => {
    if (!draggingSig) return;
    const rect = pageImgEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    posX = Math.max(5, Math.min(95, ((event.clientX - dragOffsetPx.x - rect.left) / rect.width) * 100));
    posY = Math.max(5, Math.min(95, ((event.clientY - dragOffsetPx.y - rect.top) / rect.height) * 100));
    xInput.value = String(Math.round(posX));
    yInput.value = String(Math.round(posY));
    updateOverlayPosition();
  });

  const endSigDrag = () => {
    if (!draggingSig) return;
    draggingSig = false;
    setTimeout(() => {
      ignoreStageClick = false;
    }, 0);
  };
  overlayEl.addEventListener("pointerup", endSigDrag);
  overlayEl.addEventListener("pointercancel", endSigDrag);

  stageEl.addEventListener("click", (event) => {
    if (ignoreStageClick) {
      ignoreStageClick = false;
      return;
    }
    const rect = pageImgEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    posX = Math.max(5, Math.min(95, ((event.clientX - rect.left) / rect.width) * 100));
    posY = Math.max(5, Math.min(95, ((event.clientY - rect.top) / rect.height) * 100));
    xInput.value = String(Math.round(posX));
    yInput.value = String(Math.round(posY));
    updateOverlayPosition();
  });

  async function saveSignedPdf() {
    if (!activeFile || !preview || !signatureAsset || isProcessing) return;

    const applyMode = applyModeSelect.value;
    let targetPages = [preview.pageNum];
    rangeInput.removeAttribute("aria-invalid");
    rangeErrorEl.classList.add("hidden");

    if (applyMode === "all") {
      targetPages = Array.from({ length: activeFile.pageCount }, (_, i) => i + 1);
    } else if (applyMode === "range") {
      const parsed = parsePageRanges(rangeInput.value, activeFile.pageCount);
      if (parsed.error) {
        rangeInput.setAttribute("aria-invalid", "true");
        rangeErrorEl.textContent = parsed.error;
        rangeErrorEl.classList.remove("hidden");
        return;
      }
      targetPages = parsed.pages;
    }

    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);
    renderProgressPanel(progressEl, { label: "Menempelkan tanda tangan ke PDF...", percent: 55 });

    try {
      const { PDFDocument } = ensurePdfLib();
      const pdfDoc = await PDFDocument.load(activeFile.bytes);
      const embeddedSig = await embedAnyImageToPdf(pdfDoc, signatureAsset.file, signatureAsset.objectUrl, signatureAsset.name);

      for (const pageNum of targetPages) {
        const page = pdfDoc.getPage(pageNum - 1);
        const { width: pageW, height: pageH } = page.getSize();

        const drawW = pageW * (widthPct / 100);
        const drawH = (embeddedSig.height / embeddedSig.width) * drawW;
        const centerX = pageW * (posX / 100);
        const centerYFromTop = pageH * (posY / 100);

        const x = Math.max(0, Math.min(pageW - drawW, centerX - drawW / 2));
        const y = Math.max(0, Math.min(pageH - drawH, pageH - centerYFromTop - drawH / 2));

        page.drawImage(embeddedSig, { x, y, width: drawW, height: drawH });
      }

      renderProgressPanel(progressEl, { label: "Menyimpan file PDF...", percent: 92 });
      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(`${activeFile.baseName}-signed.pdf`, "folioz-signed.pdf", ".pdf");
      const signedLabel = targetPages.length === 1 ? `Halaman ${targetPages[0]}` : `${targetPages.length} halaman`;

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: "Tanda tangan berhasil dibubuhkan",
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Halaman Ditandatangani", value: signedLabel },
          { label: "Total Halaman", value: `${activeFile.pageCount} hal` },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF Hasil",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("PDF bertanda tangan siap digunakan.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal menandatangani PDF",
        detail: err?.message || "Terjadi kesalahan saat menempelkan tanda tangan.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      updateOverlayPosition();
    }
  }

  function resetAll() {
    previewToken += 1;
    clearPreview();
    activeFile = null;
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  container.querySelectorAll('input[name="sign-mode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      sigMode = radio.value;
      uploadBox.classList.toggle("hidden", sigMode !== "upload");
      drawBox.classList.toggle("hidden", sigMode !== "draw");
    });
  });

  applyModeSelect.addEventListener("change", () => {
    rangeBox.classList.toggle("hidden", applyModeSelect.value !== "range");
    rangeInput.removeAttribute("aria-invalid");
    rangeErrorEl.classList.add("hidden");
  });

  widthInput.addEventListener("input", () => {
    widthPct = Number(widthInput.value);
    updateOverlayPosition();
  });

  xInput.addEventListener("input", () => {
    posX = Number(xInput.value);
    updateOverlayPosition();
  });

  yInput.addEventListener("input", () => {
    posY = Number(yInput.value);
    updateOverlayPosition();
  });

  prevBtn.addEventListener("click", () => {
    if (preview && preview.pageNum > 1) loadPreviewPage(preview.pageNum - 1);
  });

  nextBtn.addEventListener("click", () => {
    if (preview && preview.pageNum < preview.pageCount) loadPreviewPage(preview.pageNum + 1);
  });

  container.querySelector("[data-sign-clear]").addEventListener("click", resetAll);
  runBtn.addEventListener("click", saveSignedPdf);

  return () => {
    previewToken += 1;
    dropzone.destroy();
    clearPreview();
    clearSignatureAsset();
    activeFile = null;
  };
}
