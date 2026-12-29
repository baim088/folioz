import {
  bindDragReorder,
  bindOrderItemControls,
  createDropzone,
  downloadBlob,
  ensurePdfLib,
  escapeHtml,
  formatBytes,
  isPdfFile,
  moveArrayItem,
  refreshIcons,
  renderOrderItemControls,
  renderPdfPagePreview,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  revokeObjectUrls,
  sanitizeFilename,
  showToast
} from "/static/app.js";

export function mountMergeTool(container) {
  let items = [];
  let isProcessing = false;
  let unmounted = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-merge-error></div>
      <div data-merge-dropzone-empty></div>
      <div data-merge-progress></div>
      <div data-merge-result></div>

      <section data-merge-workspace class="hidden">
        <div class="tool-split-layout">
          <div class="space-y-4">
            <div data-merge-dropzone-compact></div>
            <div class="folioz-card p-4 sm:p-5">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] pb-3">
                <h2 class="text-base font-semibold text-ink">Urutan Dokumen</h2>
                <button type="button" data-merge-clear class="btn-ghost btn-ghost-danger text-sm">
                  <i data-lucide="trash-2" class="h-4 w-4" aria-hidden="true"></i>
                  <span>Hapus Semua</span>
                </button>
              </div>
              <ul data-merge-list class="mt-3 space-y-2" aria-label="Daftar file PDF yang akan digabungkan"></ul>
            </div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <div>
              <h2 class="text-base font-semibold text-ink">Pengaturan Gabung</h2>
              <p data-merge-summary class="font-mono-tech mt-1 text-xs text-muted"></p>
            </div>

            <div>
              <label for="merge-output-name" class="field-label">Nama file hasil</label>
              <input
                id="merge-output-name"
                type="text"
                value="folioz-merged.pdf"
                placeholder="folioz-merged.pdf"
                class="field-input font-mono-tech text-sm"
              >
            </div>

            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-merge-run class="btn-primary w-full">
                <i data-lucide="layers" class="h-4 w-4" aria-hidden="true"></i>
                <span>Gabungkan PDF</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-merge-error]");
  const dzEmptySlot = container.querySelector("[data-merge-dropzone-empty]");
  const dzCompactSlot = container.querySelector("[data-merge-dropzone-compact]");
  const dzHost = document.createElement("div");
  dzEmptySlot.appendChild(dzHost);

  const workspaceEl = container.querySelector("[data-merge-workspace]");
  const summaryEl = container.querySelector("[data-merge-summary]");
  const listEl = container.querySelector("[data-merge-list]");
  const outputNameInput = container.querySelector("#merge-output-name");
  const runBtn = container.querySelector("[data-merge-run]");
  const progressEl = container.querySelector("[data-merge-progress]");
  const resultEl = container.querySelector("[data-merge-result]");

  const dropzone = createDropzone(dzHost, {
    accept: ".pdf,application/pdf",
    multiple: true,
    buttonLabel: "Pilih File PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handleAddFiles
  });

  async function generateItemThumb(item) {
    try {
      const preview = await renderPdfPagePreview(item.bytes, 1, 96);
      if (unmounted || !items.includes(item)) {
        URL.revokeObjectURL(preview.url);
        return;
      }
      item.thumbUrl = preview.url;
      const img = listEl.querySelector(`img[data-item-id="${item.id}"]`);
      const skel = listEl.querySelector(`[data-item-skel="${item.id}"]`);
      if (img) {
        img.src = preview.url;
        img.classList.remove("hidden");
      }
      if (skel) skel.classList.add("hidden");
    } catch {
      const skel = listEl.querySelector(`[data-item-skel="${item.id}"]`);
      const fallback = listEl.querySelector(`[data-item-fallback="${item.id}"]`);
      if (skel) skel.classList.add("hidden");
      if (fallback) fallback.classList.remove("hidden");
    }
  }

  async function handleAddFiles(fileList, helpers = {}) {
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    let pdfLib;
    try {
      pdfLib = ensurePdfLib();
    } catch (err) {
      renderStatusBanner(errorEl, { type: "error", title: "Komponen PDF belum siap", detail: err.message, dismissible: true });
      return;
    }

    const failed = [];
    const addedItems = [];

    for (let i = 0; i < fileList.length; i += 1) {
      const file = fileList[i];
      helpers.setProgress?.({
        label: `Memuat file ${i + 1} dari ${fileList.length}...`,
        detail: `${file.name} (${formatBytes(file.size)})`,
        percent: Math.round(((i + 0.5) / fileList.length) * 100)
      });

      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfLib.PDFDocument.load(bytes);
        const entry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          size: file.size,
          pageCount: doc.getPageCount(),
          bytes,
          thumbUrl: null
        };
        items.push(entry);
        addedItems.push(entry);
      } catch {
        failed.push(file.name);
      }
    }

    if (failed.length > 0) {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Sebagian file tidak dapat dibaca",
        detail: `File terkunci kata sandi atau rusak: ${failed.join(", ")}.`,
        dismissible: true
      });
    }

    renderList();
    addedItems.forEach((entry) => generateItemThumb(entry));
  }

  function handleMove(fromIndex, toIndex) {
    if (moveArrayItem(items, fromIndex, toIndex)) {
      renderList();
    }
  }

  function renderList() {
    const hasItems = items.length > 0;
    const targetSlot = hasItems ? dzCompactSlot : dzEmptySlot;
    if (dzHost.parentElement !== targetSlot) {
      targetSlot.appendChild(dzHost);
    }

    workspaceEl.classList.toggle("hidden", !hasItems);
    dropzone.setCompact(hasItems);

    if (!hasItems) {
      listEl.innerHTML = "";
      return;
    }

    const totalPages = items.reduce((sum, item) => sum + item.pageCount, 0);
    const totalBytes = items.reduce((sum, item) => sum + item.size, 0);
    summaryEl.textContent = `${items.length} file | ${totalPages} halaman total | ${formatBytes(totalBytes)}`;
    runBtn.disabled = isProcessing || items.length < 2;

    if (items.length === 1) {
      renderStatusBanner(errorEl, {
        type: "warning",
        title: "Tambahkan minimal 1 file PDF lagi",
        detail: "Merge PDF membutuhkan setidaknya 2 file untuk digabungkan."
      });
    } else if (errorEl.querySelector('[role="status"]')) {
      renderStatusBanner(errorEl, null);
    }

    listEl.innerHTML = items
      .map((item, idx) => `
        <li
          draggable="true"
          data-idx="${idx}"
          class="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#DEE2E6] bg-subtle px-3 py-2.5 sm:flex-nowrap"
        >
          <div class="flex min-w-0 flex-1 items-center gap-3">
            <span class="font-mono-tech flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-[#DEE2E6] bg-surface text-xs font-medium text-muted">
              ${idx + 1}
            </span>
            <div class="relative flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-[#DEE2E6] bg-surface">
              <div data-item-skel="${item.id}" class="skeleton-shimmer h-full w-full ${item.thumbUrl ? "hidden" : ""}"></div>
              <img data-item-id="${item.id}" src="${item.thumbUrl || ""}" alt="Pratinjau ${escapeHtml(item.name)}" width="36" height="48" class="${item.thumbUrl ? "" : "hidden"} h-full w-full object-contain">
              <i data-item-fallback="${item.id}" data-lucide="file-text" class="hidden h-4 w-4 text-muted" aria-hidden="true"></i>
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-ink" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</p>
              <p class="font-mono-tech text-xs text-muted-neutral">${item.pageCount} hal | ${formatBytes(item.size)}</p>
            </div>
          </div>
          ${renderOrderItemControls({ index: idx, total: items.length, label: item.name })}
        </li>
      `)
      .join("");

    bindDragReorder(listEl, "li[data-idx]", "data-idx", handleMove);
    bindOrderItemControls(listEl, {
      onMove: handleMove,
      onRemove: (idx) => {
        const [removed] = items.splice(idx, 1);
        if (removed?.thumbUrl) URL.revokeObjectURL(removed.thumbUrl);
        renderList();
      }
    });
    refreshIcons(listEl);
  }

  async function runMerge() {
    if (isProcessing || items.length < 2) return;
    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    try {
      const { PDFDocument } = ensurePdfLib();
      const mergedPdf = await PDFDocument.create();

      for (let i = 0; i < items.length; i += 1) {
        const current = items[i];
        renderProgressPanel(progressEl, {
          label: `Menggabungkan file ${i + 1} dari ${items.length}...`,
          detail: current.name,
          percent: Math.round(((i + 0.5) / items.length) * 90)
        });

        const srcDoc = await PDFDocument.load(current.bytes);
        const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }

      renderProgressPanel(progressEl, { label: "Menyusun file PDF akhir...", percent: 96 });
      const mergedBytes = await mergedPdf.save();
      const blob = new Blob([mergedBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(outputNameInput.value, "folioz-merged.pdf", ".pdf");
      const outPages = mergedPdf.getPageCount();

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: "Dokumen berhasil digabungkan",
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Total File", value: `${items.length} PDF` },
          { label: "Total Halaman", value: `${outPages} hal` },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF Gabungan",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("PDF berhasil digabungkan dan diunduh.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal menggabungkan PDF",
        detail: err?.message || "Terjadi kesalahan saat menyusun halaman PDF.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      runBtn.disabled = items.length < 2;
    }
  }

  function resetAll() {
    revokeObjectUrls(items.map((item) => item.thumbUrl));
    items = [];
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
    renderList();
  }

  container.querySelector("[data-merge-clear]").addEventListener("click", resetAll);
  runBtn.addEventListener("click", runMerge);

  return () => {
    unmounted = true;
    dropzone.destroy();
    revokeObjectUrls(items.map((item) => item.thumbUrl));
    items = [];
  };
}
