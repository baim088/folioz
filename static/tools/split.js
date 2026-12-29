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

export function mountSplitTool(container) {
  let activeFile = null;
  let mode = "extract";
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-split-error></div>
      <div data-split-dropzone></div>

      <section data-split-workspace class="hidden space-y-5">
        <div data-split-summary></div>

        <div class="folioz-card space-y-5 p-4 sm:p-5">
          <fieldset>
            <legend class="field-label">Mode Operasi</legend>
            <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <label class="flex items-start gap-2.5 rounded-sm border border-[#DEE2E6] p-3 hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                <input type="radio" name="split-mode" value="extract" checked class="mt-1">
                <span>
                  <span class="block text-sm font-semibold text-ink">Ekstrak Halaman</span>
                  <span class="block text-xs text-muted">Ambil halaman pilihan ke 1 PDF baru</span>
                </span>
              </label>
              <label class="flex items-start gap-2.5 rounded-sm border border-[#DEE2E6] p-3 hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                <input type="radio" name="split-mode" value="remove" class="mt-1">
                <span>
                  <span class="block text-sm font-semibold text-ink">Hapus Halaman</span>
                  <span class="block text-xs text-muted">Buang halaman pilihan dari dokumen</span>
                </span>
              </label>
              <label class="flex items-start gap-2.5 rounded-sm border border-[#DEE2E6] p-3 hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                <input type="radio" name="split-mode" value="burst" class="mt-1">
                <span>
                  <span class="block text-sm font-semibold text-ink">Pecah ke Banyak PDF</span>
                  <span class="block text-xs text-muted">Bagi per N halaman ke dalam file ZIP</span>
                </span>
              </label>
            </div>
          </fieldset>

          <div data-split-range-box>
            <label for="split-range-input" data-split-range-label class="field-label">Rentang halaman yang diekstrak</label>
            <input
              id="split-range-input"
              type="text"
              placeholder="Contoh: 1-3, 5, 8-10"
              class="field-input font-mono-tech text-sm"
            >
            <p class="field-help">Pisahkan dengan koma. Nomor halaman dimulai dari 1.</p>
            <p data-split-range-error class="field-error hidden"></p>
          </div>

          <div data-split-burst-box class="hidden">
            <label for="split-chunk-size" class="field-label">Jumlah halaman per file PDF</label>
            <input
              id="split-chunk-size"
              type="number"
              min="1"
              value="1"
              class="field-input font-mono-tech max-w-[200px] text-sm"
            >
            <p class="field-help">Nilai 1 berarti setiap halaman menjadi satu file PDF terpisah dalam ZIP.</p>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[#DEE2E6] pt-4">
            <p data-split-preview class="font-mono-tech text-xs text-muted"></p>
            <button type="button" data-split-run class="btn-primary w-full sm:w-auto">
              <i data-lucide="scissors" class="h-4 w-4" aria-hidden="true"></i>
              <span data-split-run-label>Ekstrak Halaman</span>
            </button>
          </div>
        </div>
      </section>

      <div data-split-progress></div>
      <div data-split-result></div>
    </div>
  `;

  const errorEl = container.querySelector("[data-split-error]");
  const dzEl = container.querySelector("[data-split-dropzone]");
  const workspaceEl = container.querySelector("[data-split-workspace]");
  const summaryEl = container.querySelector("[data-split-summary]");
  const modeRadios = container.querySelectorAll('input[name="split-mode"]');
  const rangeBox = container.querySelector("[data-split-range-box]");
  const rangeLabel = container.querySelector("[data-split-range-label]");
  const rangeInput = container.querySelector("#split-range-input");
  const rangeErrorEl = container.querySelector("[data-split-range-error]");
  const burstBox = container.querySelector("[data-split-burst-box]");
  const chunkSizeInput = container.querySelector("#split-chunk-size");
  const previewEl = container.querySelector("[data-split-preview]");
  const runBtn = container.querySelector("[data-split-run]");
  const runLabel = container.querySelector("[data-split-run-label]");
  const progressEl = container.querySelector("[data-split-progress]");
  const resultEl = container.querySelector("[data-split-result]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    title: "Tarik 1 file PDF untuk dipisah atau disaring",
    subtitle: "Ekstrak halaman tertentu, hapus halaman, atau pecah menjadi banyak file PDF.",
    buttonLabel: "Pilih File PDF",
    hint: "Format: .pdf | Diproses lokal di browser",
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
        onAction: resetAll
      });

      rangeInput.value = pageCount > 1 ? `1-${Math.min(2, pageCount)}` : "1";
      chunkSizeInput.max = String(pageCount);
      chunkSizeInput.value = "1";

      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
      updateModeUI();
      refreshIcons(workspaceEl);
    } catch {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuka PDF",
        detail: "File PDF mungkin terenkripsi dengan password atau rusak.",
        dismissible: true
      });
    }
  }

  function evaluateSelection() {
    if (!activeFile) return { valid: false };

    if (mode === "burst") {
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
        summary: `Output berisi ${parsed.pages.length} dari ${activeFile.pageCount} halaman.`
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
      summary: `Menghapus ${removeSet.size} halaman. Sisa output: ${remaining.length} halaman.`
    };
  }

  function updateModeUI() {
    const isBurst = mode === "burst";
    rangeBox.classList.toggle("hidden", isBurst);
    burstBox.classList.toggle("hidden", !isBurst);

    if (mode === "extract") {
      rangeLabel.textContent = "Rentang halaman yang diekstrak";
      runLabel.textContent = "Ekstrak Halaman";
    } else if (mode === "remove") {
      rangeLabel.textContent = "Rentang halaman yang dihapus";
      runLabel.textContent = "Hapus Halaman Terpilih";
    } else {
      runLabel.textContent = "Pecah Dokumen PDF";
    }

    const state = evaluateSelection();
    if (!state.valid) {
      if (!isBurst) {
        rangeInput.setAttribute("aria-invalid", "true");
        rangeErrorEl.textContent = state.error || "";
        rangeErrorEl.classList.remove("hidden");
      }
      previewEl.textContent = isBurst ? (state.error || "") : "";
      runBtn.disabled = true;
    } else {
      rangeInput.removeAttribute("aria-invalid");
      rangeErrorEl.classList.add("hidden");
      previewEl.textContent = state.summary;
      runBtn.disabled = isProcessing;
    }
  }

  async function runSplit() {
    if (!activeFile || isProcessing) return;
    const plan = evaluateSelection();
    if (!plan.valid) {
      updateModeUI();
      return;
    }

    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);

    try {
      const { PDFDocument } = ensurePdfLib();
      const sourceDoc = await PDFDocument.load(activeFile.bytes);

      if (mode === "burst") {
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
          title: "PDF berhasil dipecah menjadi arsip ZIP",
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

      renderProgressPanel(progressEl, {
        label: mode === "extract" ? "Mengekstrak halaman terpilih..." : "Menghapus halaman terpilih...",
        percent: 60
      });

      const targetDoc = await PDFDocument.create();
      const copiedPages = await targetDoc.copyPages(sourceDoc, plan.pages.map((p) => p - 1));
      copiedPages.forEach((page) => targetDoc.addPage(page));

      const outBytes = await targetDoc.save();
      const outBlob = new Blob([outBytes], { type: "application/pdf" });
      const suffix = mode === "extract" ? "extracted" : "cleaned";
      const outName = sanitizeFilename(`${activeFile.baseName}-${suffix}.pdf`, `folioz-${suffix}.pdf`, ".pdf");

      showSingleResult(
        outBlob,
        outName,
        plan.pages.length,
        mode === "extract" ? "Halaman berhasil diekstrak" : "Halaman berhasil dihapus"
      );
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
      updateModeUI();
    }
  }

  function showSingleResult(blob, filename, outPages, title) {
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, {
      title,
      subtitle: `File ${filename} siap diunduh.`,
      metaItems: [
        { label: "Halaman Output", value: `${outPages} hal` },
        { label: "Halaman Asal", value: `${activeFile.pageCount} hal` },
        { label: "Ukuran Output", value: formatBytes(blob.size) }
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

  modeRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      mode = radio.value;
      updateModeUI();
    });
  });

  rangeInput.addEventListener("input", updateModeUI);
  chunkSizeInput.addEventListener("input", updateModeUI);
  runBtn.addEventListener("click", runSplit);

  return () => {
    dropzone.destroy();
    activeFile = null;
  };
}
