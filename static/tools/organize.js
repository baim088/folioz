import {
  bindDragReorder,
  canvasToBlob,
  createDropzone,
  downloadBlob,
  ensurePdfJs,
  ensurePdfLib,
  formatBytes,
  isPdfFile,
  moveArrayItem,
  refreshIcons,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  revokeObjectUrls,
  sanitizeFilename,
  showToast,
  stripExtension
} from "/static/app.js";

const VISUAL_CONFIG = {
  organize: {
    panelTitle: "Pengaturan Urutan",
    helperNote: "Tarik kartu halaman atau gunakan tombol panah untuk mengubah urutan, lalu simpan.",
    saveLabel: "Simpan Urutan PDF",
    progressLabel: "Menyusun ulang halaman PDF...",
    resultTitle: "Urutan halaman PDF tersimpan",
    fileSuffix: "organized"
  },
  rotate: {
    panelTitle: "Pengaturan Rotasi",
    helperNote: "Putar halaman satu per satu pada pratinjau atau gunakan tombol putar semua.",
    saveLabel: "Simpan Rotasi PDF",
    progressLabel: "Menerapkan rotasi halaman PDF...",
    resultTitle: "Rotasi halaman PDF tersimpan",
    fileSuffix: "rotated"
  }
};

function mountVisualPageTool(container, mode) {
  const cfg = VISUAL_CONFIG[mode];
  const isRotateMode = mode === "rotate";
  let activeFile = null;
  let pages = [];
  let renderToken = 0;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-vis-error></div>
      <div data-vis-dropzone></div>
      <div data-vis-progress></div>
      <div data-vis-result></div>

      <section data-vis-workspace class="hidden">
        <div class="tool-split-layout">
          <div class="folioz-card p-4">
            <div class="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] pb-3">
              <div class="min-w-0">
                <p data-vis-filename class="truncate text-sm font-semibold text-ink"></p>
                <p data-vis-summary class="font-mono-tech mt-0.5 text-xs text-muted"></p>
              </div>
              <button type="button" data-vis-clear class="btn-ghost btn-ghost-danger text-xs sm:text-sm">
                <i data-lucide="refresh-cw" class="h-4 w-4" aria-hidden="true"></i>
                <span>Ganti File</span>
              </button>
            </div>

            <div
              data-vis-grid
              class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
              aria-label="Daftar pratinjau halaman PDF"
            ></div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">${cfg.panelTitle}</h2>
            <p class="text-sm text-muted">${cfg.helperNote}</p>

            ${isRotateMode ? `
              <div class="grid grid-cols-2 gap-2">
                <button type="button" data-vis-rot-all-left class="btn-secondary text-xs">
                  <i data-lucide="rotate-ccw" class="h-4 w-4" aria-hidden="true"></i>
                  <span>Semua Kiri</span>
                </button>
                <button type="button" data-vis-rot-all-right class="btn-secondary text-xs">
                  <i data-lucide="rotate-cw" class="h-4 w-4" aria-hidden="true"></i>
                  <span>Semua Kanan</span>
                </button>
              </div>
            ` : ""}

            <button type="button" data-vis-reset-edits class="btn-ghost w-full border border-[#DEE2E6] text-sm">
              <i data-lucide="undo-2" class="h-4 w-4" aria-hidden="true"></i>
              <span>Reset Perubahan</span>
            </button>

            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-vis-save class="btn-primary w-full">
                <i data-lucide="save" class="h-4 w-4" aria-hidden="true"></i>
                <span>${cfg.saveLabel}</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-vis-error]");
  const dzEl = container.querySelector("[data-vis-dropzone]");
  const workspaceEl = container.querySelector("[data-vis-workspace]");
  const filenameEl = container.querySelector("[data-vis-filename]");
  const summaryEl = container.querySelector("[data-vis-summary]");
  const progressEl = container.querySelector("[data-vis-progress]");
  const gridEl = container.querySelector("[data-vis-grid]");
  const resultEl = container.querySelector("[data-vis-result]");
  const saveBtn = container.querySelector("[data-vis-save]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    buttonLabel: "Pilih File PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handleFileSelected
  });

  function clearThumbUrls() {
    revokeObjectUrls(pages.map((entry) => entry.thumbUrl));
  }

  async function handleFileSelected(files) {
    const file = files[0];
    if (!file) return;

    const currentToken = ++renderToken;
    clearThumbUrls();
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    let pdfDoc = null;
    try {
      const pdfjsLib = ensurePdfJs();
      const { PDFDocument } = ensurePdfLib();

      const bytes = new Uint8Array(await file.arrayBuffer());
      const checkDoc = await PDFDocument.load(bytes);
      const pageCount = checkDoc.getPageCount();

      activeFile = {
        name: file.name,
        baseName: stripExtension(file.name),
        size: file.size,
        pageCount,
        bytes
      };

      pages = Array.from({ length: pageCount }, (_, i) => ({
        originalIndex: i,
        deltaRotation: 0,
        deleted: false,
        thumbUrl: null
      }));

      filenameEl.textContent = activeFile.name;
      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
      renderGrid();

      // Copy Uint8Array so pdf.js worker transfer does not detach activeFile.bytes.
      pdfDoc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;

      for (let i = 1; i <= pageCount; i += 1) {
        if (currentToken !== renderToken) return;

        renderProgressPanel(progressEl, {
          label: `Menyiapkan pratinjau halaman ${i} dari ${pageCount}...`,
          percent: Math.round((i / pageCount) * 100)
        });

        const page = await pdfDoc.getPage(i);
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(1.2, 260 / baseViewport.width);
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext("2d", { alpha: false });
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;
        const thumbBlob = await canvasToBlob(canvas, "image/jpeg", 0.78);
        if (currentToken !== renderToken) return;

        const thumbUrl = URL.createObjectURL(thumbBlob);
        const targetEntry = pages.find((entry) => entry.originalIndex === i - 1);
        if (targetEntry) {
          targetEntry.thumbUrl = thumbUrl;
          updateThumbInDom(targetEntry);
        } else {
          URL.revokeObjectURL(thumbUrl);
        }
      }

      if (currentToken === renderToken) {
        renderProgressPanel(progressEl, null);
      }
    } catch {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal memuat pratinjau PDF",
        detail: "Pastikan file PDF tidak dikunci kata sandi dan tidak rusak.",
        dismissible: true
      });
    } finally {
      if (pdfDoc) await pdfDoc.destroy();
    }
  }

  function updateThumbInDom(entry) {
    const img = gridEl.querySelector(`img[data-orig="${entry.originalIndex}"]`);
    const skeleton = gridEl.querySelector(`[data-skeleton="${entry.originalIndex}"]`);
    if (img && entry.thumbUrl) {
      img.src = entry.thumbUrl;
      img.classList.remove("hidden");
    }
    if (skeleton) skeleton.classList.add("hidden");
  }

  function updateSummary() {
    if (!activeFile) return;
    if (isRotateMode) {
      const rotatedCount = pages.filter((p) => p.deltaRotation !== 0).length;
      summaryEl.textContent = `${activeFile.pageCount} halaman | ${rotatedCount} diputar | ${formatBytes(activeFile.size)}`;
      saveBtn.disabled = isProcessing;
    } else {
      const activeCount = pages.filter((p) => !p.deleted).length;
      summaryEl.textContent = `${activeCount}/${activeFile.pageCount} halaman aktif | ${formatBytes(activeFile.size)}`;
      saveBtn.disabled = isProcessing || activeCount === 0;
    }
  }

  function handleMove(fromPos, toPos) {
    if (moveArrayItem(pages, fromPos, toPos)) {
      renderGrid();
    }
  }

  function renderGrid() {
    updateSummary();
    gridEl.innerHTML = pages
      .map((entry, pos) => {
        const displayAngle = ((entry.deltaRotation % 360) + 360) % 360;
        const badgeText = isRotateMode
          ? `${displayAngle}°`
          : entry.deleted
            ? "Dihapus"
            : `Asal ${entry.originalIndex + 1}`;

        const controlsHtml = isRotateMode
          ? `
            <div class="mt-3 flex items-center justify-center gap-2 border-t border-[#DEE2E6] pt-2">
              <button
                type="button"
                data-action="rot-ccw"
                data-pos="${pos}"
                class="btn-ghost flex-1"
                aria-label="Putar halaman ${entry.originalIndex + 1} ke kiri 90 derajat"
                title="Putar kiri 90 derajat"
              >
                <i data-lucide="rotate-ccw" class="h-4 w-4" aria-hidden="true"></i>
                <span class="text-xs">Kiri</span>
              </button>
              <button
                type="button"
                data-action="rot-cw"
                data-pos="${pos}"
                class="btn-ghost flex-1"
                aria-label="Putar halaman ${entry.originalIndex + 1} ke kanan 90 derajat"
                title="Putar kanan 90 derajat"
              >
                <i data-lucide="rotate-cw" class="h-4 w-4" aria-hidden="true"></i>
                <span class="text-xs">Kanan</span>
              </button>
            </div>
          `
          : `
            <div class="mt-3 flex items-center justify-between gap-1 border-t border-[#DEE2E6] pt-2">
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  data-action="left"
                  data-pos="${pos}"
                  class="btn-ghost px-2"
                  ${pos === 0 ? "disabled" : ""}
                  aria-label="Geser halaman ${entry.originalIndex + 1} ke kiri"
                  title="Geser kiri"
                >
                  <i data-lucide="chevron-left" class="h-4 w-4" aria-hidden="true"></i>
                </button>
                <button
                  type="button"
                  data-action="right"
                  data-pos="${pos}"
                  class="btn-ghost px-2"
                  ${pos === pages.length - 1 ? "disabled" : ""}
                  aria-label="Geser halaman ${entry.originalIndex + 1} ke kanan"
                  title="Geser kanan"
                >
                  <i data-lucide="chevron-right" class="h-4 w-4" aria-hidden="true"></i>
                </button>
              </div>
              <button
                type="button"
                data-action="toggle-delete"
                data-pos="${pos}"
                class="btn-ghost px-2 ${entry.deleted ? "text-brand-fill" : "btn-ghost-danger"}"
                aria-label="${entry.deleted ? `Pulihkan halaman ${entry.originalIndex + 1}` : `Hapus halaman ${entry.originalIndex + 1}`}"
                title="${entry.deleted ? "Pulihkan halaman" : "Hapus halaman"}"
              >
                <i data-lucide="${entry.deleted ? "undo-2" : "trash-2"}" class="h-4 w-4" aria-hidden="true"></i>
              </button>
            </div>
          `;

        return `
          <article
            ${isRotateMode ? "" : 'draggable="true"'}
            data-pos="${pos}"
            class="folioz-card flex flex-col justify-between p-3 ${entry.deleted ? "opacity-55 border-[#DC3545]" : ""}"
          >
            <div class="mb-2 flex items-center justify-between gap-2">
              <span class="font-mono-tech text-xs font-medium text-ink">Halaman ${pos + 1}</span>
              <span class="font-mono-tech rounded-sm bg-subtle px-1.5 py-0.5 text-[11px] text-muted-neutral">${badgeText}</span>
            </div>

            <div class="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-sm border border-[#DEE2E6] bg-subtle p-2">
              <div data-skeleton="${entry.originalIndex}" class="skeleton-shimmer h-full w-full ${entry.thumbUrl ? "hidden" : ""}"></div>
              <img
                data-orig="${entry.originalIndex}"
                src="${entry.thumbUrl || ""}"
                alt="Pratinjau halaman ${entry.originalIndex + 1}"
                width="260"
                height="346"
                style="transform: rotate(${entry.deltaRotation}deg);"
                class="${entry.thumbUrl ? "" : "hidden"} max-h-full max-w-full object-contain transition-transform duration-200 ease-out"
              >
            </div>

            ${controlsHtml}
          </article>
        `;
      })
      .join("");

    if (!isRotateMode) {
      bindDragReorder(gridEl, "article[data-pos]", "data-pos", handleMove);
    }

    gridEl.querySelectorAll("button[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pos = Number(btn.getAttribute("data-pos"));
        const action = btn.getAttribute("data-action");
        const target = pages[pos];
        if (!target) return;

        if (action === "left") handleMove(pos, pos - 1);
        if (action === "right") handleMove(pos, pos + 1);
        if (action === "rot-ccw") {
          target.deltaRotation = (target.deltaRotation - 90 + 360) % 360;
          renderGrid();
        }
        if (action === "rot-cw") {
          target.deltaRotation = (target.deltaRotation + 90) % 360;
          renderGrid();
        }
        if (action === "toggle-delete") {
          target.deleted = !target.deleted;
          renderGrid();
        }
      });
    });

    refreshIcons(gridEl);
  }

  async function savePdf() {
    if (!activeFile || isProcessing) return;
    const activePages = pages.filter((p) => !p.deleted);
    if (activePages.length === 0) {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Tidak ada halaman tersisa",
        detail: "Pulihkan minimal satu halaman sebelum menyimpan.",
        dismissible: true
      });
      return;
    }

    isProcessing = true;
    saveBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    try {
      const { PDFDocument, degrees } = ensurePdfLib();
      renderProgressPanel(progressEl, { label: cfg.progressLabel, percent: 45 });

      const srcDoc = await PDFDocument.load(activeFile.bytes);
      const outDoc = await PDFDocument.create();
      const copiedPages = await outDoc.copyPages(
        srcDoc,
        activePages.map((p) => p.originalIndex)
      );

      copiedPages.forEach((page, i) => {
        const delta = activePages[i].deltaRotation;
        if (delta !== 0) {
          const currentAngle = page.getRotation().angle || 0;
          page.setRotation(degrees((currentAngle + delta) % 360));
        }
        outDoc.addPage(page);
      });

      renderProgressPanel(progressEl, { label: "Menyimpan file PDF...", percent: 90 });
      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(`${activeFile.baseName}-${cfg.fileSuffix}.pdf`, `folioz-${cfg.fileSuffix}.pdf`, ".pdf");
      renderProgressPanel(progressEl, null);

      const secondMeta = isRotateMode
        ? { label: "Halaman Diputar", value: `${activePages.filter((p) => p.deltaRotation !== 0).length} hal` }
        : { label: "Halaman Dihapus", value: `${pages.length - activePages.length} hal` };

      renderResultPanel(resultEl, {
        title: cfg.resultTitle,
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Halaman Hasil", value: `${activePages.length} hal` },
          secondMeta,
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF Hasil",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast(`${cfg.resultTitle}.`, "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal menyimpan PDF",
        detail: err?.message || "Terjadi kesalahan saat menulis dokumen baru.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      updateSummary();
    }
  }

  function resetAll() {
    renderToken += 1;
    clearThumbUrls();
    activeFile = null;
    pages = [];
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    gridEl.innerHTML = "";
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  container.querySelector("[data-vis-rot-all-left]")?.addEventListener("click", () => {
    pages.forEach((p) => {
      p.deltaRotation = (p.deltaRotation - 90 + 360) % 360;
    });
    renderGrid();
  });

  container.querySelector("[data-vis-rot-all-right]")?.addEventListener("click", () => {
    pages.forEach((p) => {
      p.deltaRotation = (p.deltaRotation + 90) % 360;
    });
    renderGrid();
  });

  container.querySelector("[data-vis-reset-edits]").addEventListener("click", () => {
    pages.sort((a, b) => a.originalIndex - b.originalIndex);
    pages.forEach((p) => {
      p.deltaRotation = 0;
      p.deleted = false;
    });
    renderGrid();
  });

  container.querySelector("[data-vis-clear]").addEventListener("click", resetAll);
  saveBtn.addEventListener("click", savePdf);

  return () => {
    renderToken += 1;
    dropzone.destroy();
    clearThumbUrls();
    activeFile = null;
    pages = [];
  };
}

export function mountOrganizeTool(container) {
  return mountVisualPageTool(container, "organize");
}

export function mountRotateTool(container) {
  return mountVisualPageTool(container, "rotate");
}
