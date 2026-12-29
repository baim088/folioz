import {
  createDropzone,
  createPdfPreviewStage,
  downloadBlob,
  formatBytes,
  isPdfFile,
  postFormForFile,
  postFormForJson,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  showToast,
  stripExtension
} from "/static/app.js";

const FILE_CONVERT_CONFIG = {
  docx: {
    endpoint: "/api/convert/pdf-to-docx",
    ext: ".docx",
    panelTitle: "Konversi ke Word",
    panelNote: "Menghasilkan dokumen Word (.docx) yang dapat disunting kembali.",
    actionLabel: "Konversi ke Word",
    actionIcon: "file-text",
    processingLabel: "Mengonversi PDF ke dokumen Word...",
    resultTitle: "Dokumen Word berhasil dibuat",
    downloadLabel: "Unduh File Word (.docx)",
    buildMeta: (file, blob, headers) => [
      { label: "Total Halaman", value: `${headers.get("x-page-count") || "-"} hal` },
      { label: "Ukuran Asal", value: formatBytes(file.size) },
      { label: "Ukuran Hasil", value: formatBytes(blob.size) }
    ]
  },
  xlsx: {
    endpoint: "/api/convert/pdf-to-xlsx",
    ext: ".xlsx",
    panelTitle: "Konversi ke Excel",
    panelNote: "Mendeteksi tabel digital pada tiap halaman PDF lalu mengekspornya ke lembar kerja .xlsx.",
    actionLabel: "Konversi ke Excel",
    actionIcon: "file-spreadsheet",
    processingLabel: "Mengekstrak tabel ke Excel...",
    resultTitle: "File Excel berhasil dibuat",
    downloadLabel: "Unduh File Excel (.xlsx)",
    buildMeta: (file, blob, headers) => {
      const tables = Number(headers.get("x-tables-found") || 0);
      return [
        { label: "Tabel Terdeteksi", value: tables > 0 ? `${tables} tabel` : "Teks baris" },
        { label: "Total Halaman", value: `${headers.get("x-page-count") || "-"} hal` },
        { label: "Ukuran Hasil", value: formatBytes(blob.size) }
      ];
    }
  },
  images: {
    endpoint: "/api/convert/pdf-extract-images",
    ext: "-images.zip",
    panelTitle: "Ekstrak Gambar Asli",
    panelNote: "Mengambil semua gambar tertanam di dalam PDF dalam resolusi aslinya ke dalam arsip ZIP.",
    actionLabel: "Ekstrak Gambar (ZIP)",
    actionIcon: "image-down",
    processingLabel: "Mengekstrak gambar dari PDF...",
    resultTitle: "Gambar berhasil diekstrak",
    downloadLabel: "Unduh Arsip ZIP",
    buildMeta: (file, blob, headers) => [
      { label: "Gambar Ditemukan", value: `${headers.get("x-image-count") || "-"} gambar` },
      { label: "Total Halaman", value: `${headers.get("x-page-count") || "-"} hal` },
      { label: "Ukuran ZIP", value: formatBytes(blob.size) }
    ]
  }
};

function mountFileConvertTool(container, kind) {
  const cfg = FILE_CONVERT_CONFIG[kind];
  let activeFile = null;
  let previewStage = null;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-cv-error></div>
      <div data-cv-dropzone></div>
      <div data-cv-progress></div>
      <div data-cv-result></div>

      <section data-cv-workspace class="hidden">
        <div class="tool-split-layout">
          <div data-cv-preview></div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">${cfg.panelTitle}</h2>
            <p class="text-sm text-muted">${cfg.panelNote}</p>
            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-cv-run class="btn-primary w-full">
                <i data-lucide="${cfg.actionIcon}" class="h-4 w-4" aria-hidden="true"></i>
                <span>${cfg.actionLabel}</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-cv-error]");
  const dzEl = container.querySelector("[data-cv-dropzone]");
  const workspaceEl = container.querySelector("[data-cv-workspace]");
  const previewEl = container.querySelector("[data-cv-preview]");
  const runBtn = container.querySelector("[data-cv-run]");
  const progressEl = container.querySelector("[data-cv-progress]");
  const resultEl = container.querySelector("[data-cv-result]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    buttonLabel: "Pilih File PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: (files) => {
      activeFile = files[0];
      renderStatusBanner(errorEl, null);
      renderResultPanel(resultEl, null);

      previewStage?.destroy();
      previewStage = createPdfPreviewStage(previewEl, {
        source: activeFile,
        filename: activeFile.name,
        meta: formatBytes(activeFile.size),
        onReplace: resetAll
      });

      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
    }
  });

  async function runConvert() {
    if (!activeFile || isProcessing) return;
    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);
    renderProgressPanel(progressEl, {
      label: "Mengunggah dokumen...",
      detail: `${activeFile.name} (0%)`,
      percent: 0
    });

    try {
      const form = new FormData();
      form.append("file", activeFile);

      const fallbackName = `${stripExtension(activeFile.name)}${cfg.ext}`;
      const { blob, filename, headers } = await postFormForFile(cfg.endpoint, form, fallbackName, {
        onUploadProgress: ({ loaded, total, percent }) => {
          renderProgressPanel(progressEl, {
            label: "Mengunggah dokumen...",
            detail: `${formatBytes(loaded)} / ${formatBytes(total)}`,
            percent
          });
        },
        onProcessing: () => {
          renderProgressPanel(progressEl, {
            label: cfg.processingLabel,
            detail: activeFile.name
          });
        }
      });

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: cfg.resultTitle,
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: cfg.buildMeta(activeFile, blob, headers),
        downloadLabel: cfg.downloadLabel,
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast(`${cfg.resultTitle}.`, "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Konversi gagal",
        detail: err?.message || "Tidak dapat memproses file PDF ini.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      runBtn.disabled = false;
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

  runBtn.addEventListener("click", runConvert);

  return () => {
    previewStage?.destroy();
    dropzone.destroy();
    activeFile = null;
  };
}

export function mountPdfToWordTool(container) {
  return mountFileConvertTool(container, "docx");
}

export function mountPdfToExcelTool(container) {
  return mountFileConvertTool(container, "xlsx");
}

export function mountExtractImagesTool(container) {
  return mountFileConvertTool(container, "images");
}

export function mountPdfToMdTool(container) {
  let activeFile = null;
  let previewStage = null;
  let extracted = null;
  let viewTab = "md";
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-md-error></div>
      <div data-md-dropzone></div>
      <div data-md-progress></div>

      <section data-md-workspace class="hidden">
        <div class="tool-split-layout">
          <div class="space-y-4">
            <div data-md-preview></div>

            <div data-md-output-card class="folioz-card hidden overflow-hidden">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] bg-surface px-4 py-3">
                <div class="flex items-center gap-1.5" role="group" aria-label="Format tampilan teks">
                  <button type="button" data-md-tab="md" aria-pressed="true" class="filter-tab min-h-[36px] px-3 py-1 text-xs">Markdown (.md)</button>
                  <button type="button" data-md-tab="txt" aria-pressed="false" class="filter-tab min-h-[36px] px-3 py-1 text-xs">Plain Text (.txt)</button>
                </div>
                <button type="button" data-md-copy class="btn-secondary min-h-[36px] px-3 py-1 text-xs">
                  <i data-lucide="copy" class="h-3.5 w-3.5" aria-hidden="true"></i>
                  <span>Salin Teks</span>
                </button>
              </div>
              <pre data-md-text class="font-mono-tech max-h-[520px] overflow-auto whitespace-pre-wrap break-words bg-subtle p-4 text-xs leading-relaxed text-ink"></pre>
            </div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">Ekspor Teks</h2>
            <p class="text-sm text-muted">Ekstrak teks terstruktur dari PDF dalam format Markdown atau teks biasa, lalu salin atau unduh.</p>

            <div class="space-y-2.5 border-t border-[#DEE2E6] pt-4">
              <button type="button" data-md-run class="btn-primary w-full">
                <i data-lucide="file-code" class="h-4 w-4" aria-hidden="true"></i>
                <span>Ekstrak ke Markdown</span>
              </button>

              <div data-md-downloads class="hidden space-y-2 pt-2">
                <button type="button" data-md-dl-md class="btn-secondary w-full text-sm">
                  <i data-lucide="download" class="h-4 w-4" aria-hidden="true"></i>
                  <span>Unduh .md</span>
                </button>
                <button type="button" data-md-dl-txt class="btn-secondary w-full text-sm">
                  <i data-lucide="download" class="h-4 w-4" aria-hidden="true"></i>
                  <span>Unduh .txt</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-md-error]");
  const dzEl = container.querySelector("[data-md-dropzone]");
  const progressEl = container.querySelector("[data-md-progress]");
  const workspaceEl = container.querySelector("[data-md-workspace]");
  const previewEl = container.querySelector("[data-md-preview]");
  const outputCard = container.querySelector("[data-md-output-card]");
  const outputPre = container.querySelector("[data-md-text]");
  const downloadsEl = container.querySelector("[data-md-downloads]");
  const runBtn = container.querySelector("[data-md-run]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    buttonLabel: "Pilih File PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: (files) => {
      activeFile = files[0];
      extracted = null;
      outputCard.classList.add("hidden");
      downloadsEl.classList.add("hidden");
      renderStatusBanner(errorEl, null);

      previewStage?.destroy();
      previewStage = createPdfPreviewStage(previewEl, {
        source: activeFile,
        filename: activeFile.name,
        meta: formatBytes(activeFile.size),
        onReplace: resetAll
      });

      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
    }
  });

  function renderExtractedText() {
    if (!extracted) return;
    outputPre.textContent = viewTab === "md"
      ? extracted.markdown || "(Tidak ada teks yang ditemukan)"
      : extracted.plain_text || "(Tidak ada teks yang ditemukan)";

    container.querySelectorAll("[data-md-tab]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-md-tab") === viewTab));
    });
  }

  async function runExtract() {
    if (!activeFile || isProcessing) return;
    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, {
      label: "Mengunggah dokumen...",
      detail: `${activeFile.name} (0%)`,
      percent: 0
    });

    try {
      const form = new FormData();
      form.append("file", activeFile);

      const { data } = await postFormForJson("/api/convert/pdf-to-md", form, {
        onUploadProgress: ({ loaded, total, percent }) => {
          renderProgressPanel(progressEl, {
            label: "Mengunggah dokumen...",
            detail: `${formatBytes(loaded)} / ${formatBytes(total)}`,
            percent
          });
        },
        onProcessing: () => {
          renderProgressPanel(progressEl, {
            label: "Mengekstrak teks Markdown...",
            detail: activeFile.name
          });
        }
      });

      extracted = data;
      renderProgressPanel(progressEl, null);
      outputCard.classList.remove("hidden");
      downloadsEl.classList.remove("hidden");
      renderExtractedText();
      showToast("Teks Markdown dan TXT berhasil diekstrak.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Ekstraksi teks gagal",
        detail: err?.message || "Tidak dapat membaca teks dari file PDF.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      runBtn.disabled = false;
    }
  }

  function resetAll() {
    previewStage?.destroy();
    previewStage = null;
    activeFile = null;
    extracted = null;
    outputCard.classList.add("hidden");
    downloadsEl.classList.add("hidden");
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
  }

  container.querySelectorAll("[data-md-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewTab = btn.getAttribute("data-md-tab");
      renderExtractedText();
    });
  });

  container.querySelector("[data-md-copy]").addEventListener("click", async () => {
    if (!extracted) return;
    const text = viewTab === "md" ? extracted.markdown : extracted.plain_text;
    try {
      await navigator.clipboard.writeText(text || "");
      showToast("Teks disalin ke clipboard.", "success");
    } catch {
      showToast("Gagal menyalin otomatis. Pilih teks secara manual.", "error");
    }
  });

  container.querySelector("[data-md-dl-md]").addEventListener("click", () => {
    if (!extracted) return;
    const blob = new Blob([extracted.markdown || ""], { type: "text/markdown;charset=utf-8" });
    downloadBlob(blob, `${extracted.stem || "dokumen"}.md`);
  });

  container.querySelector("[data-md-dl-txt]").addEventListener("click", () => {
    if (!extracted) return;
    const blob = new Blob([extracted.plain_text || ""], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, `${extracted.stem || "dokumen"}.txt`);
  });

  runBtn.addEventListener("click", runExtract);

  return () => {
    previewStage?.destroy();
    dropzone.destroy();
    activeFile = null;
    extracted = null;
  };
}
