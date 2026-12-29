import {
  bindDragReorder,
  bindOrderItemControls,
  canvasToBlob,
  createDropzone,
  downloadBlob,
  embedAnyImageToPdf,
  ensurePdfLib,
  escapeHtml,
  formatBytes,
  isImageFile,
  loadImageElement,
  moveArrayItem,
  refreshIcons,
  renderOrderItemControls,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  revokeObjectUrls,
  sanitizeFilename,
  showToast
} from "/static/app.js";

const PAGE_SIZES = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 }
};

export function mountImg2PdfTool(container) {
  let images = [];
  let previewIndex = 0;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-i2p-error></div>
      <div data-i2p-dropzone-empty></div>
      <div data-i2p-progress></div>
      <div data-i2p-result></div>

      <section data-i2p-workspace class="hidden">
        <div class="tool-split-layout">
          <div class="space-y-4">
            <!-- Live Paper Simulation Preview -->
            <div class="folioz-card overflow-hidden">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] bg-surface px-4 py-3">
                <div class="min-w-0 flex-1">
                  <p data-i2p-prev-name class="truncate text-sm font-semibold text-ink">Pratinjau Halaman</p>
                  <p data-i2p-prev-meta class="font-mono-tech mt-0.5 text-xs text-muted"></p>
                </div>
                <div data-i2p-pager class="flex shrink-0 items-center gap-1">
                  <button type="button" data-i2p-prev class="btn-ghost px-2" aria-label="Gambar sebelumnya">
                    <i data-lucide="chevron-left" class="h-4 w-4" aria-hidden="true"></i>
                  </button>
                  <span data-i2p-page-label class="font-mono-tech min-w-[52px] text-center text-xs text-muted">1 / 1</span>
                  <button type="button" data-i2p-next class="btn-ghost px-2" aria-label="Gambar berikutnya">
                    <i data-lucide="chevron-right" class="h-4 w-4" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
              <div class="flex min-h-[340px] items-center justify-center bg-subtle p-5 sm:min-h-[380px]">
                <div
                  data-i2p-paper
                  class="relative flex items-center justify-center overflow-hidden rounded-sm border border-[#ADB5BD] bg-surface shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-all duration-200 ease-out"
                >
                  <img data-i2p-paper-img src="" alt="Pratinjau tata letak gambar pada halaman PDF" class="max-h-none max-w-none flex-none object-fill transition-transform duration-150 ease-out">
                </div>
              </div>
            </div>

            <div data-i2p-dropzone-compact></div>

            <div class="folioz-card p-4 sm:p-5">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] pb-3">
                <h2 class="text-base font-semibold text-ink">Urutan Gambar</h2>
                <button type="button" data-i2p-clear class="btn-ghost btn-ghost-danger text-sm">
                  <i data-lucide="trash-2" class="h-4 w-4" aria-hidden="true"></i>
                  <span>Hapus Semua</span>
                </button>
              </div>
              <ul data-i2p-list class="mt-3 space-y-2" aria-label="Daftar gambar untuk dikonversi ke PDF"></ul>
            </div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <div>
              <h2 class="text-base font-semibold text-ink">Pengaturan Halaman</h2>
              <p data-i2p-summary class="font-mono-tech mt-1 text-xs text-muted"></p>
            </div>

            <div>
              <label for="i2p-page-size" class="field-label">Ukuran Halaman</label>
              <select id="i2p-page-size" class="field-select text-sm">
                <option value="fit">Sesuai Ukuran Gambar</option>
                <option value="a4" selected>A4 (210 x 297 mm)</option>
                <option value="letter">Letter (8.5 x 11 in)</option>
              </select>
            </div>

            <div>
              <label for="i2p-orientation" class="field-label">Orientasi</label>
              <select id="i2p-orientation" class="field-select text-sm">
                <option value="auto" selected>Otomatis per gambar</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div>
              <label for="i2p-margin" class="field-label">Margin Halaman (mm)</label>
              <input
                id="i2p-margin"
                type="number"
                min="0"
                max="50"
                step="1"
                value="10"
                class="field-input font-mono-tech text-sm"
              >
              <p class="mt-1 text-xs text-muted">Isi 0 jika ingin gambar memenuhi halaman tanpa tepi.</p>
            </div>

            <div>
              <label for="i2p-output-name" class="field-label">Nama file hasil</label>
              <input
                id="i2p-output-name"
                type="text"
                value="folioz-images.pdf"
                placeholder="folioz-images.pdf"
                class="field-input font-mono-tech text-sm"
              >
            </div>

            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-i2p-run class="btn-primary w-full">
                <i data-lucide="file-output" class="h-4 w-4" aria-hidden="true"></i>
                <span>Buat PDF</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-i2p-error]");
  const dzEmptySlot = container.querySelector("[data-i2p-dropzone-empty]");
  const dzCompactSlot = container.querySelector("[data-i2p-dropzone-compact]");
  const dzHost = document.createElement("div");
  dzEmptySlot.appendChild(dzHost);

  const workspaceEl = container.querySelector("[data-i2p-workspace]");
  const prevNameEl = container.querySelector("[data-i2p-prev-name]");
  const prevMetaEl = container.querySelector("[data-i2p-prev-meta]");
  const pagerEl = container.querySelector("[data-i2p-pager]");
  const prevBtn = container.querySelector("[data-i2p-prev]");
  const nextBtn = container.querySelector("[data-i2p-next]");
  const pageLabel = container.querySelector("[data-i2p-page-label]");
  const paperEl = container.querySelector("[data-i2p-paper]");
  const paperImgEl = container.querySelector("[data-i2p-paper-img]");
  const summaryEl = container.querySelector("[data-i2p-summary]");
  const listEl = container.querySelector("[data-i2p-list]");
  const pageSizeSelect = container.querySelector("#i2p-page-size");
  const orientationSelect = container.querySelector("#i2p-orientation");
  const marginInput = container.querySelector("#i2p-margin");
  const outputNameInput = container.querySelector("#i2p-output-name");
  const runBtn = container.querySelector("[data-i2p-run]");
  const progressEl = container.querySelector("[data-i2p-progress]");
  const resultEl = container.querySelector("[data-i2p-result]");

  const dropzone = createDropzone(dzHost, {
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: true,
    enablePaste: true,
    buttonLabel: "Pilih Gambar",
    validateFile: isImageFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handleAddImages
  });

  async function handleAddImages(fileList, helpers = {}) {
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    const failed = [];
    for (let i = 0; i < fileList.length; i += 1) {
      const file = fileList[i];
      helpers.setProgress?.({
        label: `Memuat gambar ${i + 1} dari ${fileList.length}...`,
        detail: `${file.name || "gambar"} (${formatBytes(file.size)})`,
        percent: Math.round(((i + 0.5) / fileList.length) * 100)
      });
      const objectUrl = URL.createObjectURL(file);
      try {
        const dims = await loadImageElement(objectUrl);
        images.push({
          file,
          name: file.name || `clipboard-${images.length + 1}.png`,
          size: file.size,
          width: dims.width,
          height: dims.height,
          rotation: 0,
          objectUrl
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        failed.push(file.name || "gambar");
      }
    }

    if (failed.length > 0) {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Sebagian gambar gagal dibuka",
        detail: `File berikut tidak dapat dibaca: ${failed.join(", ")}.`,
        dismissible: true
      });
    }

    renderList();
  }

  function handleMove(fromIdx, toIdx) {
    if (moveArrayItem(images, fromIdx, toIdx)) {
      if (previewIndex === fromIdx) previewIndex = toIdx;
      renderList();
    }
  }

  function getMarginMm() {
    const raw = Number(marginInput.value);
    if (!Number.isFinite(raw)) return 10;
    return Math.max(0, Math.min(50, raw));
  }

  function updateSettingAvailability() {
    const isFit = pageSizeSelect.value === "fit";
    orientationSelect.disabled = isFit;
    marginInput.disabled = isFit;
  }

  function renderPaperPreview() {
    if (images.length === 0) return;
    previewIndex = Math.max(0, Math.min(previewIndex, images.length - 1));
    const item = images[previewIndex];
    const swapped = item.rotation % 180 === 90;
    const effW = swapped ? item.height : item.width;
    const effH = swapped ? item.width : item.height;

    const sizeMode = pageSizeSelect.value;
    const orientation = orientationSelect.value;
    const marginMm = getMarginMm();

    let paperW;
    let paperH;
    let padRatioX = 0;
    let padRatioY = 0;
    let orientLabel = "Sesuai gambar";

    if (sizeMode === "fit") {
      paperW = effW;
      paperH = effH;
    } else {
      const base = PAGE_SIZES[sizeMode] || PAGE_SIZES.a4;
      const isLandscape = orientation === "landscape" || (orientation === "auto" && effW > effH);
      paperW = isLandscape ? base.height : base.width;
      paperH = isLandscape ? base.width : base.height;
      orientLabel = `${sizeMode.toUpperCase()} ${isLandscape ? "Landscape" : "Portrait"} | Margin ${marginMm} mm`;

      const marginPt = marginMm * (72 / 25.4);
      padRatioX = Math.min(0.45, marginPt / paperW);
      padRatioY = Math.min(0.45, marginPt / paperH);
    }

    const ratio = paperW / paperH;
    const maxH = 320;
    const maxW = 420;
    let boxW = maxH * ratio;
    let boxH = maxH;
    if (boxW > maxW) {
      boxW = maxW;
      boxH = maxW / ratio;
    }

    const innerW = Math.max(12, boxW * (1 - padRatioX * 2));
    const innerH = Math.max(12, boxH * (1 - padRatioY * 2));
    const scale = Math.min(innerW / effW, innerH / effH);
    const dispW = effW * scale;
    const dispH = effH * scale;

    paperEl.style.width = `${Math.round(boxW)}px`;
    paperEl.style.height = `${Math.round(boxH)}px`;

    paperImgEl.src = item.objectUrl;
    paperImgEl.width = item.width;
    paperImgEl.height = item.height;
    paperImgEl.style.width = `${(swapped ? dispH : dispW).toFixed(1)}px`;
    paperImgEl.style.height = `${(swapped ? dispW : dispH).toFixed(1)}px`;
    paperImgEl.style.transform = `rotate(${item.rotation}deg)`;

    const rotSuffix = item.rotation ? ` | Rotasi ${item.rotation}°` : "";
    prevNameEl.textContent = item.name;
    prevMetaEl.textContent = `${orientLabel} | ${effW} x ${effH} px${rotSuffix}`;

    pagerEl.classList.toggle("hidden", images.length <= 1);
    pagerEl.classList.toggle("flex", images.length > 1);
    pageLabel.textContent = `${previewIndex + 1} / ${images.length}`;
    prevBtn.disabled = previewIndex <= 0;
    nextBtn.disabled = previewIndex >= images.length - 1;
  }

  function renderList() {
    const hasItems = images.length > 0;
    const targetSlot = hasItems ? dzCompactSlot : dzEmptySlot;
    if (dzHost.parentElement !== targetSlot) {
      targetSlot.appendChild(dzHost);
    }

    workspaceEl.classList.toggle("hidden", !hasItems);
    dropzone.setCompact(hasItems);
    updateSettingAvailability();

    if (!hasItems) {
      listEl.innerHTML = "";
      previewIndex = 0;
      return;
    }

    previewIndex = Math.max(0, Math.min(previewIndex, images.length - 1));
    const totalSize = images.reduce((acc, item) => acc + item.size, 0);
    summaryEl.textContent = `${images.length} gambar | ${formatBytes(totalSize)}`;
    runBtn.disabled = isProcessing || images.length === 0;

    listEl.innerHTML = images
      .map((item, idx) => `
        <li
          draggable="true"
          data-idx="${idx}"
          class="flex flex-wrap items-center justify-between gap-3 rounded-sm border ${
            idx === previewIndex ? "border-brand bg-brand-tint/40" : "border-[#DEE2E6] bg-subtle"
          } px-3 py-2.5 sm:flex-nowrap"
        >
          <button
            type="button"
            data-select-preview="${idx}"
            class="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <img
              src="${item.objectUrl}"
              alt="Pratinjau ${escapeHtml(item.name)}"
              width="48"
              height="48"
              class="h-12 w-12 shrink-0 rounded-sm border border-[#DEE2E6] bg-surface object-cover"
              style="transform: rotate(${item.rotation}deg);"
            >
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-ink" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</p>
              <p class="font-mono-tech text-xs text-muted-neutral">${item.width} x ${item.height} px | ${formatBytes(item.size)}${item.rotation ? ` | ${item.rotation}°` : ""}</p>
            </div>
          </button>
          <div class="flex shrink-0 items-center gap-1">
            <button
              type="button"
              data-rotate-img="${idx}"
              class="btn-ghost px-2 py-1 text-xs"
              title="Putar 90 derajat"
              aria-label="Putar ${escapeHtml(item.name)} 90 derajat"
            >
              <i data-lucide="rotate-cw" class="h-4 w-4" aria-hidden="true"></i>
            </button>
            ${renderOrderItemControls({ index: idx, total: images.length, label: item.name })}
          </div>
        </li>
      `)
      .join("");

    listEl.querySelectorAll("button[data-select-preview]").forEach((btn) => {
      btn.addEventListener("click", () => {
        previewIndex = Number(btn.getAttribute("data-select-preview"));
        renderList();
      });
    });

    listEl.querySelectorAll("button[data-rotate-img]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-rotate-img"));
        if (!images[idx]) return;
        images[idx].rotation = (images[idx].rotation + 90) % 360;
        previewIndex = idx;
        renderList();
      });
    });

    bindDragReorder(listEl, "li[data-idx]", "data-idx", handleMove);
    bindOrderItemControls(listEl, {
      onMove: handleMove,
      onRemove: (idx) => {
        const [removed] = images.splice(idx, 1);
        if (removed) URL.revokeObjectURL(removed.objectUrl);
        if (previewIndex >= images.length) previewIndex = Math.max(0, images.length - 1);
        renderList();
      }
    });

    renderPaperPreview();
    refreshIcons(listEl);
  }

  async function embedImageWithRotation(pdfDoc, item) {
    if (!item.rotation) {
      return embedAnyImageToPdf(pdfDoc, item.file, item.objectUrl, item.name);
    }
    const { width, height, img } = await loadImageElement(item.objectUrl);
    const swapped = item.rotation % 180 === 90;
    const canvas = document.createElement("canvas");
    canvas.width = swapped ? height : width;
    canvas.height = swapped ? width : height;
    const ctx = canvas.getContext("2d");
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.drawImage(img, -width / 2, -height / 2);
    const pngBlob = await canvasToBlob(canvas, "image/png");
    return pdfDoc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
  }

  async function runConvert() {
    if (isProcessing || images.length === 0) return;
    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    try {
      const { PDFDocument } = ensurePdfLib();
      const pdfDoc = await PDFDocument.create();
      const sizeMode = pageSizeSelect.value;
      const orientation = orientationSelect.value;
      const marginPt = getMarginMm() * (72 / 25.4);

      for (let i = 0; i < images.length; i += 1) {
        const item = images[i];
        renderProgressPanel(progressEl, {
          label: `Menyisipkan gambar ${i + 1} dari ${images.length}...`,
          detail: item.name,
          percent: Math.round(((i + 0.5) / images.length) * 90)
        });

        const embedded = await embedImageWithRotation(pdfDoc, item);

        if (sizeMode === "fit") {
          const page = pdfDoc.addPage([embedded.width, embedded.height]);
          page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
          continue;
        }

        const base = PAGE_SIZES[sizeMode] || PAGE_SIZES.a4;
        const isLandscapeImage = embedded.width > embedded.height;
        const useLandscape = orientation === "landscape" || (orientation === "auto" && isLandscapeImage);
        const pageW = useLandscape ? base.height : base.width;
        const pageH = useLandscape ? base.width : base.height;

        const maxW = Math.max(20, pageW - marginPt * 2);
        const maxH = Math.max(20, pageH - marginPt * 2);
        const scale = Math.min(maxW / embedded.width, maxH / embedded.height);
        const drawW = embedded.width * scale;
        const drawH = embedded.height * scale;

        const page = pdfDoc.addPage([pageW, pageH]);
        page.drawImage(embedded, {
          x: (pageW - drawW) / 2,
          y: (pageH - drawH) / 2,
          width: drawW,
          height: drawH
        });
      }

      renderProgressPanel(progressEl, { label: "Menyimpan file PDF...", percent: 96 });
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(outputNameInput.value, "folioz-images.pdf", ".pdf");

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: "PDF berhasil dibuat",
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Total Halaman", value: `${images.length} hal` },
          { label: "Ukuran Halaman", value: sizeMode.toUpperCase() },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("File PDF berhasil dibuat.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuat PDF dari gambar",
        detail: err?.message || "Periksa kembali file gambar yang dipilih.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      runBtn.disabled = images.length === 0;
    }
  }

  function resetAll() {
    revokeObjectUrls(images.map((item) => item.objectUrl));
    images = [];
    previewIndex = 0;
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
    renderList();
  }

  [pageSizeSelect, orientationSelect].forEach((sel) => {
    sel.addEventListener("change", () => {
      updateSettingAvailability();
      renderPaperPreview();
    });
  });

  marginInput.addEventListener("input", renderPaperPreview);
  marginInput.addEventListener("change", () => {
    marginInput.value = String(getMarginMm());
    renderPaperPreview();
  });

  prevBtn.addEventListener("click", () => {
    if (previewIndex > 0) {
      previewIndex -= 1;
      renderList();
    }
  });

  nextBtn.addEventListener("click", () => {
    if (previewIndex < images.length - 1) {
      previewIndex += 1;
      renderList();
    }
  });

  container.querySelector("[data-i2p-clear]").addEventListener("click", resetAll);
  runBtn.addEventListener("click", runConvert);

  return () => {
    dropzone.destroy();
    revokeObjectUrls(images.map((item) => item.objectUrl));
    images = [];
  };
}
