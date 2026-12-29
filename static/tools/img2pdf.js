import {
  bindDragReorder,
  bindOrderItemControls,
  canvasToBlob,
  createDropzone,
  downloadBlob,
  ensurePdfLib,
  escapeHtml,
  formatBytes,
  isImageFile,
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

function loadImageDimensions(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight, img });
    img.onerror = () => reject(new Error("Gambar tidak dapat didekode oleh browser."));
    img.src = url;
  });
}

async function convertImageToPngBytes(url) {
  const { width, height, img } = await loadImageDimensions(url);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const blob = await canvasToBlob(canvas, "image/png");
  return new Uint8Array(await blob.arrayBuffer());
}

export function mountImg2PdfTool(container) {
  let images = [];
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-i2p-error></div>
      <div data-i2p-dropzone></div>

      <section data-i2p-workspace class="hidden space-y-5">
        <div class="folioz-card p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#DEE2E6] pb-3">
            <div>
              <h2 class="text-base font-semibold text-ink">Daftar Gambar</h2>
              <p data-i2p-summary class="font-mono-tech mt-0.5 text-xs text-muted"></p>
            </div>
            <button type="button" data-i2p-clear class="btn-ghost btn-ghost-danger text-sm">
              <i data-lucide="trash-2" class="h-4 w-4" aria-hidden="true"></i>
              <span>Hapus Semua</span>
            </button>
          </div>
          <ul data-i2p-list class="mt-3 space-y-2" aria-label="Daftar gambar untuk dikonversi ke PDF"></ul>
        </div>

        <div class="folioz-card space-y-4 p-4 sm:p-5">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
              <label for="i2p-margin" class="field-label">Margin Halaman</label>
              <select id="i2p-margin" class="field-select text-sm">
                <option value="0">Tanpa margin (0 mm)</option>
                <option value="10" selected>Kecil (10 mm)</option>
                <option value="20">Normal (20 mm)</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 border-t border-[#DEE2E6] pt-4 sm:grid-cols-[1fr_auto] sm:items-end">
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
            <button type="button" data-i2p-run class="btn-primary w-full sm:w-auto">
              <i data-lucide="file-output" class="h-4 w-4" aria-hidden="true"></i>
              <span>Buat PDF</span>
            </button>
          </div>
        </div>
      </section>

      <div data-i2p-progress></div>
      <div data-i2p-result></div>
    </div>
  `;

  const errorEl = container.querySelector("[data-i2p-error]");
  const dzEl = container.querySelector("[data-i2p-dropzone]");
  const workspaceEl = container.querySelector("[data-i2p-workspace]");
  const summaryEl = container.querySelector("[data-i2p-summary]");
  const listEl = container.querySelector("[data-i2p-list]");
  const pageSizeSelect = container.querySelector("#i2p-page-size");
  const orientationSelect = container.querySelector("#i2p-orientation");
  const marginSelect = container.querySelector("#i2p-margin");
  const outputNameInput = container.querySelector("#i2p-output-name");
  const runBtn = container.querySelector("[data-i2p-run]");
  const progressEl = container.querySelector("[data-i2p-progress]");
  const resultEl = container.querySelector("[data-i2p-result]");

  const dropzone = createDropzone(dzEl, {
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: true,
    enablePaste: true,
    title: "Tarik gambar JPG, PNG, atau WebP ke sini",
    subtitle: "Anda juga dapat menempel gambar langsung dari clipboard dengan Ctrl+V.",
    buttonLabel: "Pilih Gambar",
    hint: "Format: JPG, PNG, WebP | Mendukung paste Ctrl+V",
    validateFile: isImageFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "Format gambar tidak didukung", detail: msg, dismissible: true }),
    onFiles: handleAddImages
  });

  async function handleAddImages(fileList) {
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    const failed = [];
    for (const file of fileList) {
      const objectUrl = URL.createObjectURL(file);
      try {
        const dims = await loadImageDimensions(objectUrl);
        images.push({
          file,
          name: file.name || `clipboard-${images.length + 1}.png`,
          size: file.size,
          width: dims.width,
          height: dims.height,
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
        title: "Sebagian gambar gagal dibaca",
        detail: `Tidak dapat memuat: ${failed.join(", ")}.`,
        dismissible: true
      });
    }

    renderList();
  }

  function handleMove(fromIdx, toIdx) {
    if (moveArrayItem(images, fromIdx, toIdx)) {
      renderList();
    }
  }

  function updateSettingAvailability() {
    const isFit = pageSizeSelect.value === "fit";
    orientationSelect.disabled = isFit;
    marginSelect.disabled = isFit;
  }

  function renderList() {
    const hasItems = images.length > 0;
    workspaceEl.classList.toggle("hidden", !hasItems);
    dropzone.setCompact(hasItems);
    updateSettingAvailability();

    if (!hasItems) {
      listEl.innerHTML = "";
      return;
    }

    const totalSize = images.reduce((acc, item) => acc + item.size, 0);
    summaryEl.textContent = `${images.length} gambar | ${formatBytes(totalSize)}`;
    runBtn.disabled = isProcessing || images.length === 0;

    listEl.innerHTML = images
      .map((item, idx) => `
        <li
          draggable="true"
          data-idx="${idx}"
          class="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#DEE2E6] bg-subtle px-3 py-2.5 sm:flex-nowrap"
        >
          <div class="flex min-w-0 flex-1 items-center gap-3">
            <img
              src="${item.objectUrl}"
              alt="Pratinjau ${escapeHtml(item.name)}"
              width="48"
              height="48"
              class="h-12 w-12 shrink-0 rounded-sm border border-[#DEE2E6] bg-surface object-cover"
            >
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-ink" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</p>
              <p class="font-mono-tech text-xs text-muted-neutral">${item.width} x ${item.height} px | ${formatBytes(item.size)}</p>
            </div>
          </div>
          ${renderOrderItemControls({ index: idx, total: images.length, label: item.name })}
        </li>
      `)
      .join("");

    bindDragReorder(listEl, "li[data-idx]", "data-idx", handleMove);
    bindOrderItemControls(listEl, {
      onMove: handleMove,
      onRemove: (idx) => {
        const [removed] = images.splice(idx, 1);
        if (removed) URL.revokeObjectURL(removed.objectUrl);
        renderList();
      }
    });
    refreshIcons(listEl);
  }

  async function embedOneImage(pdfDoc, item) {
    const rawBytes = new Uint8Array(await item.file.arrayBuffer());
    const type = item.file.type;

    if (type === "image/jpeg" || /\.jpe?g$/i.test(item.name)) {
      try {
        return await pdfDoc.embedJpg(rawBytes);
      } catch {
        return pdfDoc.embedPng(await convertImageToPngBytes(item.objectUrl));
      }
    }

    if (type === "image/png" || /\.png$/i.test(item.name)) {
      try {
        return await pdfDoc.embedPng(rawBytes);
      } catch {
        return pdfDoc.embedPng(await convertImageToPngBytes(item.objectUrl));
      }
    }

    // pdf-lib natively supports JPG and PNG, so WebP is rasterized to PNG via Canvas.
    return pdfDoc.embedPng(await convertImageToPngBytes(item.objectUrl));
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
      const marginPt = Number(marginSelect.value) * (72 / 25.4);

      for (let i = 0; i < images.length; i += 1) {
        const item = images[i];
        renderProgressPanel(progressEl, {
          label: `Menyisipkan gambar ${i + 1} dari ${images.length}...`,
          detail: item.name,
          percent: Math.round(((i + 0.5) / images.length) * 90)
        });

        const embedded = await embedOneImage(pdfDoc, item);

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

      renderProgressPanel(progressEl, { label: "Menyusun dokumen PDF...", percent: 96 });
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(outputNameInput.value, "folioz-images.pdf", ".pdf");

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: "Gambar berhasil dikonversi ke PDF",
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Total Halaman", value: `${images.length} hal` },
          { label: "Ukuran Halaman", value: sizeMode.toUpperCase() },
          { label: "Ukuran Output", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF Hasil",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("Konversi Image ke PDF selesai.", "success");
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
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
    renderList();
  }

  pageSizeSelect.addEventListener("change", updateSettingAvailability);
  container.querySelector("[data-i2p-clear]").addEventListener("click", resetAll);
  runBtn.addEventListener("click", runConvert);

  return () => {
    dropzone.destroy();
    revokeObjectUrls(images.map((item) => item.objectUrl));
    images = [];
  };
}
