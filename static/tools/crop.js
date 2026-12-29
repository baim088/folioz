import {
  createDropzone,
  downloadBlob,
  ensurePdfLib,
  formatBytes,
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

const MM_TO_PT = 72 / 25.4;

export function mountCropTool(container) {
  let activeFile = null;
  let preview = null;
  let previewToken = 0;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-crop-error></div>
      <div data-crop-dropzone></div>
      <div data-crop-progress></div>
      <div data-crop-result></div>

      <section data-crop-workspace class="hidden">
        <div class="tool-split-layout">
          <div class="folioz-card overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] bg-surface px-4 py-3">
              <div class="min-w-0 flex-1">
                <p data-crop-filename class="truncate text-sm font-semibold text-ink"></p>
                <p data-crop-filemeta class="font-mono-tech mt-0.5 text-xs text-muted"></p>
              </div>
              <div class="flex shrink-0 items-center gap-1.5">
                <button type="button" data-crop-prev class="btn-ghost px-2" aria-label="Halaman sebelumnya">
                  <i data-lucide="chevron-left" class="h-4 w-4" aria-hidden="true"></i>
                </button>
                <span data-crop-page-label class="font-mono-tech min-w-[52px] text-center text-xs text-muted">1 / 1</span>
                <button type="button" data-crop-next class="btn-ghost px-2" aria-label="Halaman berikutnya">
                  <i data-lucide="chevron-right" class="h-4 w-4" aria-hidden="true"></i>
                </button>
                <button type="button" data-crop-clear class="btn-ghost btn-ghost-danger text-xs sm:text-sm">
                  <i data-lucide="refresh-cw" class="h-4 w-4" aria-hidden="true"></i>
                  <span>Ganti File</span>
                </button>
              </div>
            </div>

            <div class="flex min-h-[380px] items-center justify-center bg-subtle p-5 sm:min-h-[460px] sm:p-6">
              <div data-crop-skeleton class="skeleton-shimmer h-[360px] w-[260px]"></div>
              <div data-crop-stage class="relative hidden max-w-full overflow-hidden border border-[#ADB5BD] bg-surface shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
                <img data-crop-img src="" alt="Pratinjau halaman PDF" class="block max-h-[500px] w-auto max-w-full select-none" draggable="false">
                <div
                  data-crop-box
                  class="pointer-events-none absolute border-2 border-[#007BFF] bg-[#007BFF]/5"
                  style="top: 0; right: 0; bottom: 0; left: 0;"
                >
                  <button
                    type="button"
                    data-crop-handle="top"
                    aria-label="Geser batas potong atas"
                    class="pointer-events-auto absolute inset-x-3 -top-2.5 flex h-5 cursor-ns-resize touch-none items-center justify-center bg-transparent p-0"
                  >
                    <span class="h-1.5 w-10 rounded-sm bg-[#0066D6] ring-1 ring-white"></span>
                  </button>
                  <button
                    type="button"
                    data-crop-handle="bottom"
                    aria-label="Geser batas potong bawah"
                    class="pointer-events-auto absolute inset-x-3 -bottom-2.5 flex h-5 cursor-ns-resize touch-none items-center justify-center bg-transparent p-0"
                  >
                    <span class="h-1.5 w-10 rounded-sm bg-[#0066D6] ring-1 ring-white"></span>
                  </button>
                  <button
                    type="button"
                    data-crop-handle="left"
                    aria-label="Geser batas potong kiri"
                    class="pointer-events-auto absolute inset-y-3 -left-2.5 flex w-5 cursor-ew-resize touch-none items-center justify-center bg-transparent p-0"
                  >
                    <span class="h-10 w-1.5 rounded-sm bg-[#0066D6] ring-1 ring-white"></span>
                  </button>
                  <button
                    type="button"
                    data-crop-handle="right"
                    aria-label="Geser batas potong kanan"
                    class="pointer-events-auto absolute inset-y-3 -right-2.5 flex w-5 cursor-ew-resize touch-none items-center justify-center bg-transparent p-0"
                  >
                    <span class="h-10 w-1.5 rounded-sm bg-[#0066D6] ring-1 ring-white"></span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-base font-semibold text-ink">Area Potong (mm)</h2>
              <button type="button" data-crop-reset class="btn-ghost min-h-[34px] px-2.5 py-1 text-xs">
                Reset 0 mm
              </button>
            </div>
            <p class="text-xs text-muted">Tarik garis biru di pratinjau atau isi ukuran tepi yang ingin dipotong.</p>

            <label class="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
              <input id="crop-lock-all" type="checkbox" class="h-4 w-4 rounded-sm border-[#868E96] accent-[#0066D6]">
              <span>Samakan semua sisi</span>
            </label>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="crop-top" class="field-label">Atas (mm)</label>
                <input id="crop-top" type="number" min="0" max="150" step="1" value="10" class="field-input font-mono-tech text-sm">
              </div>
              <div>
                <label for="crop-bottom" class="field-label">Bawah (mm)</label>
                <input id="crop-bottom" type="number" min="0" max="150" step="1" value="10" class="field-input font-mono-tech text-sm">
              </div>
              <div>
                <label for="crop-left" class="field-label">Kiri (mm)</label>
                <input id="crop-left" type="number" min="0" max="150" step="1" value="10" class="field-input font-mono-tech text-sm">
              </div>
              <div>
                <label for="crop-right" class="field-label">Kanan (mm)</label>
                <input id="crop-right" type="number" min="0" max="150" step="1" value="10" class="field-input font-mono-tech text-sm">
              </div>
            </div>

            <div>
              <label for="crop-range" class="field-label">Halaman tujuan (kosongkan = semua)</label>
              <input id="crop-range" type="text" placeholder="Contoh: 1-3, 5" class="field-input font-mono-tech text-sm">
              <p data-crop-range-error class="field-error hidden"></p>
            </div>

            <div class="space-y-3 border-t border-[#DEE2E6] pt-4">
              <p data-crop-dim-info class="font-mono-tech text-xs text-muted"></p>
              <button type="button" data-crop-run class="btn-primary w-full">
                <i data-lucide="crop" class="h-4 w-4" aria-hidden="true"></i>
                <span>Potong Halaman PDF</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-crop-error]");
  const dzEl = container.querySelector("[data-crop-dropzone]");
  const workspaceEl = container.querySelector("[data-crop-workspace]");
  const filenameEl = container.querySelector("[data-crop-filename]");
  const filemetaEl = container.querySelector("[data-crop-filemeta]");
  const prevBtn = container.querySelector("[data-crop-prev]");
  const nextBtn = container.querySelector("[data-crop-next]");
  const pageLabel = container.querySelector("[data-crop-page-label]");
  const skeletonEl = container.querySelector("[data-crop-skeleton]");
  const stageEl = container.querySelector("[data-crop-stage]");
  const imgEl = container.querySelector("[data-crop-img]");
  const boxEl = container.querySelector("[data-crop-box]");
  const topInput = container.querySelector("#crop-top");
  const bottomInput = container.querySelector("#crop-bottom");
  const leftInput = container.querySelector("#crop-left");
  const rightInput = container.querySelector("#crop-right");
  const lockAllCheckbox = container.querySelector("#crop-lock-all");
  const resetMarginsBtn = container.querySelector("[data-crop-reset]");
  const rangeInput = container.querySelector("#crop-range");
  const rangeErrorEl = container.querySelector("[data-crop-range-error]");
  const dimInfoEl = container.querySelector("[data-crop-dim-info]");
  const runBtn = container.querySelector("[data-crop-run]");
  const progressEl = container.querySelector("[data-crop-progress]");
  const resultEl = container.querySelector("[data-crop-result]");
  const marginInputs = { top: topInput, bottom: bottomInput, left: leftInput, right: rightInput };
  let activeDrag = null;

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

      imgEl.src = preview.url;
      imgEl.width = preview.width;
      imgEl.height = preview.height;
      pageLabel.textContent = `${preview.pageNum} / ${preview.pageCount}`;
      prevBtn.disabled = preview.pageNum <= 1;
      nextBtn.disabled = preview.pageNum >= preview.pageCount;

      skeletonEl.classList.add("hidden");
      stageEl.classList.remove("hidden");
      updateOverlay();
    } catch {
      skeletonEl.classList.add("hidden");
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal menampilkan pratinjau",
        detail: "Pastikan file PDF tidak terkunci kata sandi atau rusak.",
        dismissible: true
      });
    }
  }

  function getMarginsPt() {
    return {
      top: Math.max(0, Number(topInput.value) || 0) * MM_TO_PT,
      bottom: Math.max(0, Number(bottomInput.value) || 0) * MM_TO_PT,
      left: Math.max(0, Number(leftInput.value) || 0) * MM_TO_PT,
      right: Math.max(0, Number(rightInput.value) || 0) * MM_TO_PT
    };
  }

  function updateOverlay() {
    if (!preview) return;
    const m = getMarginsPt();
    const remainW = preview.pageWidthPt - m.left - m.right;
    const remainH = preview.pageHeightPt - m.top - m.bottom;

    if (remainW < 24 || remainH < 24) {
      dimInfoEl.textContent = "Area potong terlalu besar. Kurangi ukuran tepi yang dipotong.";
      dimInfoEl.classList.add("text-[#DC3545]");
      runBtn.disabled = true;
      return;
    }

    dimInfoEl.classList.remove("text-[#DC3545]");
    dimInfoEl.textContent = `Area tersisa: ${(remainW / MM_TO_PT).toFixed(0)} x ${(remainH / MM_TO_PT).toFixed(0)} mm`;
    runBtn.disabled = isProcessing;

    boxEl.style.top = `${(m.top / preview.pageHeightPt) * 100}%`;
    boxEl.style.bottom = `${(m.bottom / preview.pageHeightPt) * 100}%`;
    boxEl.style.left = `${(m.left / preview.pageWidthPt) * 100}%`;
    boxEl.style.right = `${(m.right / preview.pageWidthPt) * 100}%`;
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

      filenameEl.textContent = activeFile.name;
      filemetaEl.textContent = `${pageCount} halaman | ${formatBytes(activeFile.size)}`;

      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
      refreshIcons(workspaceEl);
      await loadPreviewPage(1);
    } catch {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuka file PDF",
        detail: "Pastikan file PDF tidak terkunci kata sandi atau rusak.",
        dismissible: true
      });
    }
  }

  async function runCrop() {
    if (!activeFile || isProcessing) return;

    const rawRange = rangeInput.value.trim();
    let targetPages;
    if (!rawRange) {
      targetPages = Array.from({ length: activeFile.pageCount }, (_, i) => i + 1);
      rangeInput.removeAttribute("aria-invalid");
      rangeErrorEl.classList.add("hidden");
    } else {
      const parsed = parsePageRanges(rawRange, activeFile.pageCount);
      if (parsed.error) {
        rangeInput.setAttribute("aria-invalid", "true");
        rangeErrorEl.textContent = parsed.error;
        rangeErrorEl.classList.remove("hidden");
        return;
      }
      targetPages = parsed.pages;
      rangeInput.removeAttribute("aria-invalid");
      rangeErrorEl.classList.add("hidden");
    }

    const m = getMarginsPt();
    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);
    renderProgressPanel(progressEl, { label: "Memotong area halaman PDF...", percent: 55 });

    try {
      const { PDFDocument } = ensurePdfLib();
      const pdfDoc = await PDFDocument.load(activeFile.bytes);

      for (const pageNum of targetPages) {
        const page = pdfDoc.getPage(pageNum - 1);
        const box = page.getCropBox() || page.getMediaBox();
        const nextW = box.width - m.left - m.right;
        const nextH = box.height - m.top - m.bottom;
        if (nextW < 24 || nextH < 24) {
          throw new Error(`Margin terlalu besar untuk halaman ${pageNum}.`);
        }
        page.setCropBox(box.x + m.left, box.y + m.bottom, nextW, nextH);
      }

      renderProgressPanel(progressEl, { label: "Menyimpan file PDF...", percent: 90 });
      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(`${activeFile.baseName}-cropped.pdf`, "folioz-cropped.pdf", ".pdf");

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: "Halaman PDF berhasil dipotong",
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Halaman Dipotong", value: `${targetPages.length} hal` },
          { label: "Total Halaman", value: `${activeFile.pageCount} hal` },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("Halaman PDF berhasil dipotong.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal memotong PDF",
        detail: err?.message || "Periksa kembali nilai margin.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      updateOverlay();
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

  function setAllMarginsMm(val) {
    const safe = String(Math.max(0, Math.round(Number(val) || 0)));
    Object.values(marginInputs).forEach((el) => {
      el.value = safe;
    });
  }

  Object.values(marginInputs).forEach((input) => {
    input.addEventListener("input", () => {
      if (lockAllCheckbox.checked) {
        setAllMarginsMm(input.value);
      }
      updateOverlay();
    });
  });

  lockAllCheckbox.addEventListener("change", () => {
    if (lockAllCheckbox.checked) {
      setAllMarginsMm(topInput.value);
      updateOverlay();
    }
  });

  resetMarginsBtn.addEventListener("click", () => {
    setAllMarginsMm(0);
    updateOverlay();
  });

  boxEl.querySelectorAll("[data-crop-handle]").forEach((handle) => {
    handle.addEventListener("pointerdown", (event) => {
      if (!preview) return;
      const side = handle.getAttribute("data-crop-handle");
      const rect = imgEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      activeDrag = {
        side,
        startX: event.clientX,
        startY: event.clientY,
        startMm: Math.max(0, Number(marginInputs[side].value) || 0),
        rect
      };
    });

    handle.addEventListener("pointermove", (event) => {
      if (!activeDrag || !preview) return;
      const { side, startX, startY, startMm, rect } = activeDrag;
      const pageWidthMm = preview.pageWidthPt / MM_TO_PT;
      const pageHeightMm = preview.pageHeightPt / MM_TO_PT;
      const minRemainMm = 10;

      let deltaMm = 0;
      if (side === "top") deltaMm = ((event.clientY - startY) / rect.height) * pageHeightMm;
      else if (side === "bottom") deltaMm = ((startY - event.clientY) / rect.height) * pageHeightMm;
      else if (side === "left") deltaMm = ((event.clientX - startX) / rect.width) * pageWidthMm;
      else if (side === "right") deltaMm = ((startX - event.clientX) / rect.width) * pageWidthMm;

      if (lockAllCheckbox.checked) {
        const maxUniform = Math.max(0, Math.floor((Math.min(pageWidthMm, pageHeightMm) - minRemainMm) / 2));
        const clamped = Math.max(0, Math.min(maxUniform, Math.round(startMm + deltaMm)));
        setAllMarginsMm(clamped);
      } else {
        const oppositeKey = { top: "bottom", bottom: "top", left: "right", right: "left" }[side];
        const dimMm = side === "top" || side === "bottom" ? pageHeightMm : pageWidthMm;
        const oppositeMm = Math.max(0, Number(marginInputs[oppositeKey].value) || 0);
        const maxSide = Math.max(0, Math.floor(dimMm - oppositeMm - minRemainMm));
        const clamped = Math.max(0, Math.min(maxSide, Math.round(startMm + deltaMm)));
        marginInputs[side].value = String(clamped);
      }
      updateOverlay();
    });

    const endDrag = () => {
      activeDrag = null;
    };
    handle.addEventListener("pointerup", endDrag);
    handle.addEventListener("pointercancel", endDrag);
  });

  prevBtn.addEventListener("click", () => {
    if (preview && preview.pageNum > 1) loadPreviewPage(preview.pageNum - 1);
  });

  nextBtn.addEventListener("click", () => {
    if (preview && preview.pageNum < preview.pageCount) loadPreviewPage(preview.pageNum + 1);
  });

  container.querySelector("[data-crop-clear]").addEventListener("click", resetAll);
  runBtn.addEventListener("click", runCrop);

  return () => {
    previewToken += 1;
    dropzone.destroy();
    clearPreview();
    activeFile = null;
  };
}
