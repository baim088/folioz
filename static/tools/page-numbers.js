import {
  createDropzone,
  createPdfPreviewStage,
  downloadBlob,
  ensurePdfLib,
  escapeHtml,
  formatBytes,
  isPdfFile,
  parsePageRanges,
  refreshIcons,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  sanitizeFilename,
  showToast,
  stripExtension
} from "/static/app.js";

const NUMBER_COLORS = {
  dark: { hex: "#212529", rgb: [0.13, 0.15, 0.16] },
  gray: { hex: "#5C636A", rgb: [0.36, 0.39, 0.42] },
  blue: { hex: "#0056B3", rgb: [0, 0.34, 0.7] }
};

function formatNumberLabel(pattern, current, total) {
  switch (pattern) {
    case "slash":
      return `${current} / ${total}`;
    case "page-n":
      return `Halaman ${current}`;
    case "page-n-of-m":
      return `Halaman ${current} dari ${total}`;
    default:
      return String(current);
  }
}

export function mountPageNumbersTool(container) {
  let activeFile = null;
  let previewStage = null;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-pn-error></div>
      <div data-pn-dropzone></div>
      <div data-pn-progress></div>
      <div data-pn-result></div>

      <section data-pn-workspace class="hidden">
        <div class="tool-split-layout">
          <div data-pn-preview></div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">Pengaturan Nomor Halaman</h2>

            <div>
              <label for="pn-position" class="field-label">Posisi Nomor</label>
              <select id="pn-position" class="field-select text-sm">
                <option value="bottom-center" selected>Bawah Tengah</option>
                <option value="bottom-right">Bawah Kanan</option>
                <option value="bottom-left">Bawah Kiri</option>
                <option value="top-center">Atas Tengah</option>
                <option value="top-right">Atas Kanan</option>
                <option value="top-left">Atas Kiri</option>
              </select>
            </div>

            <div>
              <label for="pn-format" class="field-label">Format Teks</label>
              <select id="pn-format" class="field-select text-sm">
                <option value="plain" selected>1, 2, 3</option>
                <option value="slash">1 / 10</option>
                <option value="page-n">Halaman 1</option>
                <option value="page-n-of-m">Halaman 1 dari 10</option>
              </select>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="pn-start" class="field-label">Mulai angka</label>
                <input id="pn-start" type="number" min="1" value="1" class="field-input font-mono-tech text-sm">
              </div>
              <div>
                <label for="pn-size" class="field-label">Ukuran teks</label>
                <input id="pn-size" type="number" min="8" max="24" value="11" class="field-input font-mono-tech text-sm">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="pn-margin" class="field-label">Jarak dari tepi</label>
                <input id="pn-margin" type="number" min="10" max="72" value="24" class="field-input font-mono-tech text-sm">
              </div>
              <div>
                <label for="pn-color" class="field-label">Warna teks</label>
                <select id="pn-color" class="field-select text-sm">
                  <option value="dark" selected>Hitam</option>
                  <option value="gray">Abu-abu</option>
                  <option value="blue">Biru</option>
                </select>
              </div>
            </div>

            <div>
              <label for="pn-range" class="field-label">Rentang halaman (kosongkan = semua)</label>
              <input id="pn-range" type="text" placeholder="Contoh: 2-10" class="field-input font-mono-tech text-sm">
              <p data-pn-range-error class="field-error hidden"></p>
            </div>

            <label class="inline-flex min-h-[44px] items-center gap-2.5 text-sm text-ink">
              <input id="pn-skip-first" type="checkbox" class="h-4 w-4 accent-[#0066D6]">
              <span>Lewati halaman pertama (sampul)</span>
            </label>

            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-pn-run class="btn-primary w-full">
                <i data-lucide="hash" class="h-4 w-4" aria-hidden="true"></i>
                <span>Tambahkan Nomor Halaman</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-pn-error]");
  const dzEl = container.querySelector("[data-pn-dropzone]");
  const workspaceEl = container.querySelector("[data-pn-workspace]");
  const previewEl = container.querySelector("[data-pn-preview]");
  const positionSelect = container.querySelector("#pn-position");
  const formatSelect = container.querySelector("#pn-format");
  const startInput = container.querySelector("#pn-start");
  const sizeInput = container.querySelector("#pn-size");
  const marginInput = container.querySelector("#pn-margin");
  const colorSelect = container.querySelector("#pn-color");
  const rangeInput = container.querySelector("#pn-range");
  const rangeErrorEl = container.querySelector("[data-pn-range-error]");
  const skipFirstInput = container.querySelector("#pn-skip-first");
  const runBtn = container.querySelector("[data-pn-run]");
  const progressEl = container.querySelector("[data-pn-progress]");
  const resultEl = container.querySelector("[data-pn-result]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    buttonLabel: "Pilih File PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handlePdfSelected
  });

  function resolveNumberedPages() {
    if (!activeFile) return { pages: [], error: null };
    const raw = rangeInput.value.trim();
    let list;
    if (!raw) {
      list = Array.from({ length: activeFile.pageCount }, (_, i) => i + 1);
    } else {
      const parsed = parsePageRanges(raw, activeFile.pageCount);
      if (parsed.error) return { pages: [], error: parsed.error };
      list = parsed.pages;
    }

    if (skipFirstInput.checked) {
      list = list.filter((p) => p !== 1);
    }
    if (list.length === 0) {
      return { pages: [], error: "Tidak ada halaman yang akan diberi nomor." };
    }
    return { pages: list, error: null };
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

      previewStage?.destroy();
      previewStage = createPdfPreviewStage(previewEl, {
        source: activeFile.bytes,
        filename: activeFile.name,
        meta: `${pageCount} halaman | ${formatBytes(activeFile.size)}`,
        onPageRendered: updateNumberPreview,
        onReplace: resetAll
      });

      rangeInput.value = "";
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
    }
  }

  function updateNumberPreview(stageState) {
    const state = stageState || previewStage?.getState();
    if (!activeFile) return;

    const resolved = resolveNumberedPages();
    if (resolved.error) {
      rangeInput.setAttribute("aria-invalid", "true");
      rangeErrorEl.textContent = resolved.error;
      rangeErrorEl.classList.remove("hidden");
      runBtn.disabled = true;
      if (state?.overlayEl) state.overlayEl.innerHTML = "";
      return;
    }

    rangeInput.removeAttribute("aria-invalid");
    rangeErrorEl.classList.add("hidden");
    runBtn.disabled = isProcessing;

    if (!state?.overlayEl) return;

    const posIndex = resolved.pages.indexOf(state.pageNum);
    if (posIndex === -1) {
      state.overlayEl.innerHTML = `
        <span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#DEE2E6] bg-surface/95 px-2 py-0.5 text-[11px] font-medium text-muted">
          Tanpa nomor halaman
        </span>
      `;
      return;
    }

    const pxPerPt = state.displayWidth / state.pageWidthPt;
    const position = positionSelect.value;
    const pattern = formatSelect.value;
    const startNum = Math.max(1, Number.parseInt(startInput.value, 10) || 1);
    const fontSize = Math.max(8, Math.min(24, Number.parseInt(sizeInput.value, 10) || 11));
    const marginPt = Math.max(10, Math.min(72, Number.parseInt(marginInput.value, 10) || 24));
    const colorCfg = NUMBER_COLORS[colorSelect.value] || NUMBER_COLORS.dark;

    const displayMax = startNum + resolved.pages.length - 1;
    const currentNumber = startNum + posIndex;
    const label = formatNumberLabel(pattern, currentNumber, displayMax);

    const fontPx = Math.max(9, fontSize * pxPerPt);
    const marginPx = Math.max(6, Math.round(marginPt * pxPerPt));

    const vertical = position.startsWith("top") ? `top:${marginPx}px;` : `bottom:${marginPx}px;`;
    let horizontal = "left:50%;transform:translateX(-50%);";
    if (position.endsWith("left")) horizontal = `left:${marginPx}px;`;
    if (position.endsWith("right")) horizontal = `right:${marginPx}px;`;

    state.overlayEl.innerHTML = `
      <span style="position:absolute;${vertical}${horizontal}font-size:${fontPx.toFixed(1)}px;color:${colorCfg.hex};line-height:1;white-space:nowrap;padding:2px 4px;border-radius:2px;background:rgba(255,255,255,0.75);">
        ${escapeHtml(label)}
      </span>
    `;
  }

  async function runNumbering() {
    if (!activeFile || isProcessing) return;
    const resolved = resolveNumberedPages();
    if (resolved.error) {
      updateNumberPreview();
      return;
    }

    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);
    renderProgressPanel(progressEl, { label: "Menambahkan nomor halaman...", percent: 50 });

    try {
      const { PDFDocument, StandardFonts, rgb } = ensurePdfLib();
      const pdfDoc = await PDFDocument.load(activeFile.bytes);
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      const position = positionSelect.value;
      const pattern = formatSelect.value;
      const startNum = Math.max(1, Number.parseInt(startInput.value, 10) || 1);
      const fontSize = Math.max(8, Math.min(24, Number.parseInt(sizeInput.value, 10) || 11));
      const margin = Math.max(10, Math.min(72, Number.parseInt(marginInput.value, 10) || 24));
      const [r, g, b] = (NUMBER_COLORS[colorSelect.value] || NUMBER_COLORS.dark).rgb;

      const displayMax = startNum + resolved.pages.length - 1;

      resolved.pages.forEach((pageNum, idx) => {
        const label = formatNumberLabel(pattern, startNum + idx, displayMax);
        const page = pdfDoc.getPage(pageNum - 1);
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(label, fontSize);

        let x = (width - textWidth) / 2;
        if (position.endsWith("left")) x = margin;
        if (position.endsWith("right")) x = width - textWidth - margin;

        const y = position.startsWith("top") ? height - fontSize - margin : margin;

        page.drawText(label, { x, y, size: fontSize, font, color: rgb(r, g, b) });
      });

      renderProgressPanel(progressEl, { label: "Menyimpan file PDF...", percent: 92 });
      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(`${activeFile.baseName}-numbered.pdf`, "folioz-numbered.pdf", ".pdf");

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: "Nomor halaman berhasil ditambahkan",
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Halaman Diberi Nomor", value: `${resolved.pages.length} hal` },
          { label: "Total Halaman", value: `${activeFile.pageCount} hal` },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("Nomor halaman berhasil ditambahkan.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal menambahkan nomor halaman",
        detail: err?.message || "Terjadi kendala saat memproses file PDF.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      updateNumberPreview();
    }
  }

  function resetAll() {
    previewStage?.destroy();
    previewStage = null;
    activeFile = null;
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  [positionSelect, formatSelect, colorSelect, skipFirstInput].forEach((el) => {
    el.addEventListener("change", () => updateNumberPreview());
  });
  [startInput, sizeInput, marginInput, rangeInput].forEach((el) => {
    el.addEventListener("input", () => updateNumberPreview());
  });

  runBtn.addEventListener("click", runNumbering);

  return () => {
    previewStage?.destroy();
    dropzone.destroy();
    activeFile = null;
  };
}
