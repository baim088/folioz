import {
  createDropzone,
  downloadBlob,
  ensureJsZip,
  ensurePdfLib,
  formatBytes,
  isPdfFile,
  parsePageRanges,
  refreshIcons,
  renderFileSummaryCard,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  sanitizeFilename,
  showToast,
  stripExtension
} from "/static/app.js";

const MODE_CONFIG = {
  split: {
    dropTitle: "Tarik 1 file PDF untuk dipecah",
    dropSubtitle: "Bagi dokumen menjadi beberapa file PDF berdasarkan jumlah halaman per bagian.",
    actionLabel: "Pecah PDF",
    actionIcon: "scissors",
    progressLabel: "Memecah halaman dokumen..."
  },
  extract: {
    dropTitle: "Tarik 1 file PDF untuk diambil halamannya",
    dropSubtitle: "Pilih nomor atau rentang halaman yang ingin disimpan ke file PDF baru.",
    fieldLabel: "Halaman yang ingin diambil",
    actionLabel: "Ambil Halaman",
    actionIcon: "file-output",
    progressLabel: "Mengambil halaman terpilih...",
    resultTitle: "Halaman berhasil diambil",
    fileSuffix: "extracted"
  },
  remove: {
    dropTitle: "Tarik 1 file PDF untuk dihapus halamannya",
    dropSubtitle: "Tentukan halaman yang ingin dibuang, lalu unduh dokumen sisanya.",
    fieldLabel: "Halaman yang ingin dihapus",
    actionLabel: "Hapus Halaman",
    actionIcon: "file-minus",
    progressLabel: "Menghapus halaman terpilih...",
    resultTitle: "Halaman berhasil dihapus",
    fileSuffix: "cleaned"
  }
};

function mountPageActionTool(container, mode) {
  const cfg = MODE_CONFIG[mode];
  const isSplit = mode === "split";
  let activeFile = null;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-page-error></div>
      <div data-page-dropzone></div>

      <section data-page-workspace class="hidden space-y-5">
        <div data-page-summary></div>

        <div class="folioz-card space-y-5 p-4 sm:p-5">
          ${isSplit ? `
            <div>
              <label for="page-chunk-size" class="field-label">Jumlah halaman per file PDF</label>
              <input
                id="page-chunk-size"
                type="number"
                min="1"
                value="1"
                class="field-input font-mono-tech max-w-[220px] text-sm"
              >
              <p class="field-help">Isi 1 jika ingin setiap halaman menjadi satu file PDF terpisah dalam arsip ZIP.</p>
            </div>
          ` : `
            <div>
              <label for="page-range-input" class="field-label">${cfg.fieldLabel}</label>
              <input
                id="page-range-input"
                type="text"
                placeholder="Contoh: 1-3, 5, 8-10"
                class="field-input font-mono-tech text-sm"
              >
              <p class="field-help">Pisahkan dengan koma. Nomor halaman dimulai dari 1.</p>
              <p data-page-range-error class="field-error hidden"></p>
            </div>
          `}

          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[#DEE2E6] pt-4">
            <p data-page-preview class="font-mono-tech text-xs text-muted"></p>
            <button type="button" data-page-run class="btn-primary w-full sm:w-auto">
              <i data-lucide="${cfg.actionIcon}" class="h-4 w-4" aria-hidden="true"></i>
              <span>${cfg.actionLabel}</span>
            </button>
          </div>
        </div>
      </section>

      <div data-page-progress></div>
      <div data-page-result></div>
    </div>
  `;

  const errorEl = container.querySelector("[data-page-error]");
  const dzEl = container.querySelector("[data-page-dropzone]");
  const workspaceEl = container.querySelector("[data-page-workspace]");
  const summaryEl = container.querySelector("[data-page-summary]");
  const rangeInput = container.querySelector("#page-range-input");
  const rangeErrorEl = container.querySelector("[data-page-range-error]");
  const chunkSizeInput = container.querySelector("#page-chunk-size");
  const previewEl = container.querySelector("[data-page-preview]");
  const runBtn = container.querySelector("[data-page-run]");
  const progressEl = container.querySelector("[data-page-progress]");
  const resultEl = container.querySelector("[data-page-result]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    title: cfg.dropTitle,
    subtitle: cfg.dropSubtitle,
    buttonLabel: "Pilih File PDF",
    hint: "Format: PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handleFileSelected
  });

  async function handleFileSelected(files) {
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

      renderFileSummaryCard(summaryEl, {
        filename: activeFile.name,
        meta: `${pageCount} halaman | ${formatBytes(activeFile.size)}`,
        previewSource: activeFile.bytes,
        onAction: resetAll
      });

      if (rangeInput) {
        rangeInput.value = pageCount > 1 ? `1-${Math.min(2, pageCount)}` : "1";
      }
      if (chunkSizeInput) {
        chunkSizeInput.max = String(pageCount);
        chunkSizeInput.value = "1";
      }

      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
      updateValidation();
      refreshIcons(workspaceEl);
    } catch {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuka PDF",
        detail: "File PDF mungkin terkunci dengan kata sandi atau rusak.",
        dismissible: true
      });
    }
  }

  function evaluateSelection() {
    if (!activeFile) return { valid: false };

    if (isSplit) {
      const chunk = Number(chunkSizeInput.value);
      if (!Number.isInteger(chunk) || chunk < 1 || chunk > activeFile.pageCount) {
        return { valid: false, error: `Masukkan angka bulat antara 1 sampai ${activeFile.pageCount}.` };
      }
      const totalFiles = Math.ceil(activeFile.pageCount / chunk);
      return {
        valid: true,
        chunkSize: chunk,
        summary: `Akan menghasilkan ${totalFiles} file PDF (${totalFiles > 1 ? "dikemas dalam ZIP" : "1 file PDF"}).`
      };
    }

    const parsed = parsePageRanges(rangeInput.value, activeFile.pageCount);
    if (parsed.error) return { valid: false, error: parsed.error };

    if (mode === "extract") {
      return {
        valid: true,
        pages: parsed.pages,
        summary: `Hasil berisi ${parsed.pages.length} dari ${activeFile.pageCount} halaman.`
      };
    }

    const removeSet = new Set(parsed.pages);
    const remaining = [];
    for (let p = 1; p <= activeFile.pageCount; p += 1) {
      if (!removeSet.has(p)) remaining.push(p);
    }

    if (remaining.length === 0) {
      return { valid: false, error: "Semua halaman terpilih untuk dihapus. Sisakan minimal 1 halaman." };
    }

    return {
      valid: true,
      pages: remaining,
      summary: `Menghapus ${removeSet.size} halaman. Sisa hasil: ${remaining.length} halaman.`
    };
  }

  function updateValidation() {
    const state = evaluateSelection();
    if (!state.valid) {
      if (rangeInput && rangeErrorEl) {
        rangeInput.setAttribute("aria-invalid", "true");
        rangeErrorEl.textContent = state.error || "";
        rangeErrorEl.classList.remove("hidden");
      }
      previewEl.textContent = isSplit ? (state.error || "") : "";
      runBtn.disabled = true;
    } else {
      if (rangeInput && rangeErrorEl) {
        rangeInput.removeAttribute("aria-invalid");
        rangeErrorEl.classList.add("hidden");
      }
      previewEl.textContent = state.summary;
      runBtn.disabled = isProcessing;
    }
  }

  async function runAction() {
    if (!activeFile || isProcessing) return;
    const plan = evaluateSelection();
    if (!plan.valid) {
      updateValidation();
      return;
    }

    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    try {
      const { PDFDocument } = ensurePdfLib();
      const sourceDoc = await PDFDocument.load(activeFile.bytes);

      if (isSplit) {
        const chunkSize = plan.chunkSize;
        const totalChunks = Math.ceil(activeFile.pageCount / chunkSize);

        if (totalChunks === 1) {
          const singleBytes = await sourceDoc.save();
          const blob = new Blob([singleBytes], { type: "application/pdf" });
          const filename = sanitizeFilename(`${activeFile.baseName}-split.pdf`, "folioz-split.pdf", ".pdf");
          showSingleResult(blob, filename, activeFile.pageCount, "Dokumen selesai diproses");
          return;
        }

        const JSZip = ensureJsZip();
        const zip = new JSZip();

        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
          const startIdx = chunkIndex * chunkSize;
          const endIdx = Math.min(startIdx + chunkSize, activeFile.pageCount);
          const indices = [];
          for (let i = startIdx; i < endIdx; i += 1) indices.push(i);

          renderProgressPanel(progressEl, {
            label: `Memecah bagian ${chunkIndex + 1} dari ${totalChunks}...`,
            detail: `Halaman ${startIdx + 1}-${endIdx}`,
            percent: Math.round(((chunkIndex + 1) / totalChunks) * 85)
          });

          const partDoc = await PDFDocument.create();
          const copied = await partDoc.copyPages(sourceDoc, indices);
          copied.forEach((page) => partDoc.addPage(page));
          const partBytes = await partDoc.save();
          const padStart = String(startIdx + 1).padStart(3, "0");
          const padEnd = String(endIdx).padStart(3, "0");
          const partName = chunkSize === 1
            ? `${activeFile.baseName}_p${padStart}.pdf`
            : `${activeFile.baseName}_p${padStart}-${padEnd}.pdf`;
          zip.file(partName, partBytes);
        }

        renderProgressPanel(progressEl, { label: "Mengemas arsip ZIP...", percent: 95 });
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const zipName = sanitizeFilename(`${activeFile.baseName}-split.zip`, "folioz-split.zip", ".zip");
        renderProgressPanel(progressEl, null);

        renderResultPanel(resultEl, {
          title: "PDF berhasil dipecah",
          subtitle: `${totalChunks} file PDF dikemas ke dalam ${zipName}.`,
          metaItems: [
            { label: "Jumlah File", value: `${totalChunks} PDF` },
            { label: "Halaman Sumber", value: `${activeFile.pageCount} hal` },
            { label: "Ukuran ZIP", value: formatBytes(zipBlob.size) }
          ],
          downloadLabel: "Unduh Arsip ZIP",
          onDownload: () => downloadBlob(zipBlob, zipName),
          onReset: resetAll
        });

        downloadBlob(zipBlob, zipName);
        showToast("Arsip ZIP hasil pemecahan PDF siap digunakan.", "success");
        return;
      }

      renderProgressPanel(progressEl, { label: cfg.progressLabel, percent: 60 });

      const targetDoc = await PDFDocument.create();
      const copiedPages = await targetDoc.copyPages(sourceDoc, plan.pages.map((p) => p - 1));
      copiedPages.forEach((page) => targetDoc.addPage(page));

      const outBytes = await targetDoc.save();
      const outBlob = new Blob([outBytes], { type: "application/pdf" });
      const outName = sanitizeFilename(`${activeFile.baseName}-${cfg.fileSuffix}.pdf`, `folioz-${cfg.fileSuffix}.pdf`, ".pdf");

      showSingleResult(outBlob, outName, plan.pages.length, cfg.resultTitle);
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Proses gagal",
        detail: err?.message || "Tidak dapat memproses halaman PDF.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      updateValidation();
    }
  }

  function showSingleResult(blob, filename, outPages, title) {
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, {
      title,
      subtitle: `File ${filename} siap diunduh.`,
      metaItems: [
        { label: "Halaman Hasil", value: `${outPages} hal` },
        { label: "Halaman Asal", value: `${activeFile.pageCount} hal` },
        { label: "Ukuran Hasil", value: formatBytes(blob.size) }
      ],
      downloadLabel: "Unduh PDF Hasil",
      onDownload: () => downloadBlob(blob, filename),
      onReset: resetAll
    });
    downloadBlob(blob, filename);
    showToast(`${title}.`, "success");
  }

  function resetAll() {
    activeFile = null;
    workspaceEl.classList.add("hidden");
    dropzone.setCompact(false);
    renderFileSummaryCard(summaryEl, null);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  rangeInput?.addEventListener("input", updateValidation);
  chunkSizeInput?.addEventListener("input", updateValidation);
  runBtn.addEventListener("click", runAction);

  return () => {
    dropzone.destroy();
    renderFileSummaryCard(summaryEl, null);
    activeFile = null;
  };
}

export function mountSplitTool(container) {
  return mountPageActionTool(container, "split");
}

export function mountExtractTool(container) {
  return mountPageActionTool(container, "extract");
}

export function mountRemoveTool(container) {
  return mountPageActionTool(container, "remove");
}
