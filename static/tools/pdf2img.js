import {
  canvasToBlob,
  createDropzone,
  createPdfPreviewStage,
  downloadBlob,
  ensureJsZip,
  ensurePdfJs,
  formatBytes,
  isPdfFile,
  parsePageRanges,
  refreshIcons,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  revokeObjectUrls,
  sanitizeFilename,
  showToast,
  stripExtension
} from "/static/app.js";

export function mountPdf2ImgTool(container) {
  let activeFile = null;
  let previewStage = null;
  let renderedOutputs = [];
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-p2i-error></div>
      <div data-p2i-dropzone></div>
      <div data-p2i-progress></div>
      <div data-p2i-result></div>

      <section data-p2i-gallery-wrap class="hidden space-y-3">
        <h2 class="text-base font-semibold text-ink">Hasil Gambar</h2>
        <div data-p2i-gallery class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"></div>
      </section>

      <section data-p2i-workspace class="hidden">
        <div class="tool-split-layout">
          <div data-p2i-preview></div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">Pengaturan Konversi</h2>

            <div>
              <label for="p2i-format" class="field-label">Format Gambar</label>
              <select id="p2i-format" class="field-select text-sm">
                <option value="jpg" selected>JPG (ukuran lebih kecil)</option>
                <option value="png">PNG (kualitas lebih tajam)</option>
              </select>
            </div>

            <div>
              <label for="p2i-dpi" class="field-label">Resolusi (DPI)</label>
              <select id="p2i-dpi" class="field-select text-sm">
                <option value="72">72 DPI (Ukuran kecil)</option>
                <option value="150" selected>150 DPI (Standar)</option>
                <option value="300">300 DPI (Tajam untuk cetak)</option>
              </select>
            </div>

            <div data-p2i-quality-wrap>
              <div class="mb-1.5 flex items-center justify-between">
                <label for="p2i-quality" class="text-sm font-medium text-ink">Kualitas JPG</label>
                <span data-p2i-quality-val class="font-mono-tech text-xs text-muted">90%</span>
              </div>
              <input id="p2i-quality" type="range" min="60" max="100" step="5" value="90" class="w-full accent-[#0066D6]">
            </div>

            <div>
              <label for="p2i-range" class="field-label">Halaman (kosongkan = semua)</label>
              <input
                id="p2i-range"
                type="text"
                placeholder="Contoh: 1-3, 5"
                class="field-input font-mono-tech text-sm"
              >
              <p data-p2i-range-error class="field-error hidden"></p>
            </div>

            <div class="space-y-3 border-t border-[#DEE2E6] pt-4">
              <p data-p2i-estimate class="font-mono-tech text-xs text-muted"></p>
              <button type="button" data-p2i-run class="btn-primary w-full">
                <i data-lucide="images" class="h-4 w-4" aria-hidden="true"></i>
                <span>Konversi ke Gambar</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-p2i-error]");
  const dzEl = container.querySelector("[data-p2i-dropzone]");
  const workspaceEl = container.querySelector("[data-p2i-workspace]");
  const previewEl = container.querySelector("[data-p2i-preview]");
  const formatSelect = container.querySelector("#p2i-format");
  const dpiSelect = container.querySelector("#p2i-dpi");
  const qualityWrap = container.querySelector("[data-p2i-quality-wrap]");
  const qualityInput = container.querySelector("#p2i-quality");
  const qualityValEl = container.querySelector("[data-p2i-quality-val]");
  const rangeInput = container.querySelector("#p2i-range");
  const rangeErrorEl = container.querySelector("[data-p2i-range-error]");
  const estimateEl = container.querySelector("[data-p2i-estimate]");
  const runBtn = container.querySelector("[data-p2i-run]");
  const progressEl = container.querySelector("[data-p2i-progress]");
  const resultEl = container.querySelector("[data-p2i-result]");
  const galleryWrap = container.querySelector("[data-p2i-gallery-wrap]");
  const galleryEl = container.querySelector("[data-p2i-gallery]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    buttonLabel: "Pilih File PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handleFileSelected
  });

  async function handleFileSelected(files) {
    const file = files[0];
    if (!file) return;

    clearOutputs();
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    let probeDoc = null;
    try {
      const pdfjsLib = ensurePdfJs();
      const bytes = new Uint8Array(await file.arrayBuffer());
      probeDoc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
      const pageCount = probeDoc.numPages;

      activeFile = {
        name: file.name,
        baseName: stripExtension(file.name),
        size: file.size,
        pageCount,
        bytes
      };

      previewStage?.destroy();
      previewStage = createPdfPreviewStage(previewEl, {
        source: activeFile.bytes,
        filename: activeFile.name,
        meta: `${pageCount} halaman | ${formatBytes(activeFile.size)}`,
        onPageRendered: updateEstimateAndOverlay,
        onReplace: resetAll
      });

      rangeInput.value = "";
      rangeInput.removeAttribute("aria-invalid");
      rangeErrorEl.classList.add("hidden");

      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
      refreshIcons(workspaceEl);
    } catch {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuka file PDF",
        detail: "Pastikan file PDF tidak terkunci kata sandi atau rusak.",
        dismissible: true
      });
    } finally {
      if (probeDoc) await probeDoc.destroy();
    }
  }

  function resolveTargetPages() {
    if (!activeFile) return { pages: [], error: "Belum ada file PDF." };
    const raw = rangeInput.value.trim();
    if (!raw) {
      return {
        pages: Array.from({ length: activeFile.pageCount }, (_, idx) => idx + 1),
        error: null
      };
    }
    return parsePageRanges(raw, activeFile.pageCount);
  }

  function updateEstimateAndOverlay(stageState) {
    const state = stageState || previewStage?.getState();
    if (!state || !activeFile) return;

    const dpi = Number(dpiSelect.value);
    const scale = dpi / 72;
    const outW = Math.max(1, Math.floor(state.pageWidthPt * scale));
    const outH = Math.max(1, Math.floor(state.pageHeightPt * scale));
    const fmt = formatSelect.value.toUpperCase();
    const fmtDetail = fmt === "JPG" ? `JPG ${qualityInput.value}%` : "PNG";
    if (estimateEl) {
      estimateEl.textContent = `Estimasi hal ${state.pageNum}: ${outW} x ${outH} px (${fmtDetail})`;
    }

    if (!state.overlayEl) return;
    const raw = rangeInput.value.trim();
    if (!raw) {
      state.overlayEl.innerHTML = "";
      return;
    }
    const parsed = parsePageRanges(raw, activeFile.pageCount);
    if (parsed.error) {
      state.overlayEl.innerHTML = "";
      return;
    }
    const included = parsed.pages.includes(state.pageNum);
    state.overlayEl.innerHTML = included
      ? `<span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#28A745] bg-[#EEF8F0]/95 px-2.5 py-1 text-xs font-medium text-[#1E7E34]">Akan dikonversi</span>`
      : `<div class="h-full w-full bg-white/45"><span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#DEE2E6] bg-surface/95 px-2.5 py-1 text-xs font-medium text-muted">Dilewati</span></div>`;
  }

  function validateRangeInput() {
    const parsed = resolveTargetPages();
    if (parsed.error) {
      rangeInput.setAttribute("aria-invalid", "true");
      rangeErrorEl.textContent = parsed.error;
      rangeErrorEl.classList.remove("hidden");
      runBtn.disabled = true;
      updateEstimateAndOverlay();
      return false;
    }
    rangeInput.removeAttribute("aria-invalid");
    rangeErrorEl.classList.add("hidden");
    runBtn.disabled = isProcessing;
    updateEstimateAndOverlay();
    return true;
  }

  async function runRender() {
    if (!activeFile || isProcessing) return;
    if (!validateRangeInput()) return;

    const { pages: targetPages } = resolveTargetPages();
    const format = formatSelect.value;
    const mime = format === "png" ? "image/png" : "image/jpeg";
    const quality = Number(qualityInput.value) / 100;
    const dpi = Number(dpiSelect.value);
    const scale = dpi / 72;

    isProcessing = true;
    runBtn.disabled = true;
    clearOutputs();
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    let pdfDoc = null;
    try {
      const pdfjsLib = ensurePdfJs();
      pdfDoc = await pdfjsLib.getDocument({ data: activeFile.bytes.slice() }).promise;

      const outputs = [];
      for (let i = 0; i < targetPages.length; i += 1) {
        const pageNum = targetPages[i];
        renderProgressPanel(progressEl, {
          label: `Mengubah halaman ${pageNum} (${i + 1} dari ${targetPages.length})...`,
          detail: `${dpi} DPI | ${format.toUpperCase()}`,
          percent: Math.round(((i + 1) / targetPages.length) * 90)
        });

        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale });
        const width = Math.max(1, Math.floor(viewport.width));
        const height = Math.max(1, Math.floor(viewport.height));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d", { alpha: format === "png" });
        if (format !== "png") {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
        }

        await page.render({ canvasContext: ctx, viewport }).promise;
        const blob = await canvasToBlob(canvas, mime, format === "jpg" ? quality : undefined);

        const padPage = String(pageNum).padStart(3, "0");
        outputs.push({
          pageNum,
          width,
          height,
          blob,
          objectUrl: URL.createObjectURL(blob),
          filename: sanitizeFilename(`${activeFile.baseName}_p${padPage}.${format}`, `page-${padPage}.${format}`, `.${format}`)
        });
      }

      renderedOutputs = outputs;
      renderProgressPanel(progressEl, null);
      renderGallery();

      if (outputs.length === 1) {
        const single = outputs[0];
        renderResultPanel(resultEl, {
          title: "Halaman berhasil dikonversi ke gambar",
          subtitle: `File ${single.filename} siap diunduh.`,
          metaItems: [
            { label: "Format", value: `${format.toUpperCase()} (${dpi} DPI)` },
            { label: "Resolusi", value: `${single.width} x ${single.height} px` },
            { label: "Ukuran File", value: formatBytes(single.blob.size) }
          ],
          downloadLabel: `Unduh ${format.toUpperCase()}`,
          onDownload: () => downloadBlob(single.blob, single.filename),
          onEdit: () => galleryWrap.classList.add("hidden"),
          onReset: resetAll
        });
      } else {
        const totalSize = outputs.reduce((sum, item) => sum + item.blob.size, 0);
        const zipName = sanitizeFilename(`${activeFile.baseName}-images.zip`, "folioz-images.zip", ".zip");
        renderResultPanel(resultEl, {
          title: `${outputs.length} halaman berhasil diubah ke gambar`,
          subtitle: "Unduh semua sekaligus dalam ZIP atau pilih satu per satu di bawah.",
          metaItems: [
            { label: "Total Gambar", value: `${outputs.length} file` },
            { label: "Format & DPI", value: `${format.toUpperCase()} | ${dpi} DPI` },
            { label: "Total Ukuran", value: formatBytes(totalSize) }
          ],
          downloadLabel: "Unduh Semua (ZIP)",
          onDownload: () => downloadZip(zipName),
          onEdit: () => galleryWrap.classList.add("hidden"),
          onReset: resetAll
        });
      }

      showToast(`${outputs.length} halaman berhasil diubah ke ${format.toUpperCase()}.`, "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal mengubah halaman PDF",
        detail: err?.message || "Coba turunkan resolusi jika ukuran file terlalu besar.",
        dismissible: true
      });
    } finally {
      if (pdfDoc) await pdfDoc.destroy();
      isProcessing = false;
      runBtn.disabled = false;
    }
  }

  async function downloadZip(zipName) {
    try {
      const JSZip = ensureJsZip();
      const zip = new JSZip();
      for (const item of renderedOutputs) {
        zip.file(item.filename, item.blob);
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      downloadBlob(zipBlob, zipName);
    } catch (err) {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuat file ZIP",
        detail: err?.message || "Tidak dapat mengemas gambar ke ZIP.",
        dismissible: true
      });
    }
  }

  function renderGallery() {
    if (renderedOutputs.length === 0) {
      galleryWrap.classList.add("hidden");
      galleryEl.innerHTML = "";
      return;
    }

    galleryWrap.classList.remove("hidden");
    galleryEl.innerHTML = renderedOutputs
      .map((item, idx) => `
        <article class="folioz-card flex flex-col justify-between p-3">
          <div class="mb-2 flex items-center justify-between gap-2">
            <span class="font-mono-tech text-xs font-medium text-ink">Halaman ${item.pageNum}</span>
            <span class="font-mono-tech text-xs text-muted">${formatBytes(item.blob.size)}</span>
          </div>
          <div class="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-sm border border-[#DEE2E6] bg-subtle p-2">
            <img
              src="${item.objectUrl}"
              alt="Hasil render halaman ${item.pageNum}"
              width="${item.width}"
              height="${item.height}"
              class="max-h-full max-w-full object-contain"
            >
          </div>
          <div class="mt-3 flex items-center justify-between gap-2">
            <span class="font-mono-tech text-[11px] text-muted">${item.width} x ${item.height} px</span>
            <button type="button" data-p2i-dl="${idx}" class="btn-secondary px-3 py-2 text-xs">
              <i data-lucide="download" class="h-3.5 w-3.5" aria-hidden="true"></i>
              <span>Unduh</span>
            </button>
          </div>
        </article>
      `)
      .join("");

    galleryEl.querySelectorAll("button[data-p2i-dl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-p2i-dl"));
        const item = renderedOutputs[idx];
        if (item) downloadBlob(item.blob, item.filename);
      });
    });

    refreshIcons(galleryEl);
  }

  function clearOutputs() {
    revokeObjectUrls(renderedOutputs.map((item) => item.objectUrl));
    renderedOutputs = [];
    galleryWrap.classList.add("hidden");
    galleryEl.innerHTML = "";
  }

  function resetAll() {
    previewStage?.destroy();
    previewStage = null;
    clearOutputs();
    activeFile = null;
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  formatSelect.addEventListener("change", () => {
    qualityWrap.classList.toggle("hidden", formatSelect.value === "png");
    updateEstimateAndOverlay();
  });

  dpiSelect.addEventListener("change", () => updateEstimateAndOverlay());

  qualityInput.addEventListener("input", () => {
    qualityValEl.textContent = `${qualityInput.value}%`;
    updateEstimateAndOverlay();
  });

  rangeInput.addEventListener("input", validateRangeInput);
  runBtn.addEventListener("click", runRender);

  return () => {
    previewStage?.destroy();
    dropzone.destroy();
    clearOutputs();
    activeFile = null;
  };
}
