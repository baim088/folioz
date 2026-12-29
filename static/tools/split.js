import {
  createDropzone,
  createPdfPreviewStage,
  downloadBlob,
  ensureJsZip,
  ensurePdfLib,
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

const MODE_CONFIG = {
  split: {
    actionLabel: "Pecah PDF",
    actionIcon: "scissors",
    panelTitle: "Pengaturan Pecah PDF",
    progressLabel: "Memecah halaman dokumen..."
  },
  extract: {
    fieldLabel: "Halaman yang ingin diambil",
    actionLabel: "Ambil Halaman",
    actionIcon: "file-output",
    panelTitle: "Pilih Halaman",
    progressLabel: "Mengambil halaman terpilih...",
    resultTitle: "Halaman berhasil diambil",
    fileSuffix: "extracted"
  },
  remove: {
    fieldLabel: "Halaman yang ingin dihapus",
    actionLabel: "Hapus Halaman",
    actionIcon: "file-minus",
    panelTitle: "Halaman yang Dihapus",
    progressLabel: "Menghapus halaman terpilih...",
    resultTitle: "Halaman berhasil dihapus",
    fileSuffix: "cleaned"
  }
};

function parseCustomSplitGroups(input, maxPages) {
  const segments = String(input || "")
    .split(";")
    .map((seg) => seg.trim())
    .filter(Boolean);

  if (segments.length === 0) {
    return { groups: [], error: "Masukkan rentang per bagian dipisah tanda titik koma, misal: 1-3; 4-6." };
  }

  const groups = [];
  for (let i = 0; i < segments.length; i += 1) {
    const parsed = parsePageRanges(segments[i], maxPages);
    if (parsed.error) {
      return { groups: [], error: `Bagian ${i + 1}: ${parsed.error}` };
    }
    groups.push(parsed.pages);
  }
  return { groups, error: null };
}

function mountPageActionTool(container, mode) {
  const cfg = MODE_CONFIG[mode];
  const isSplit = mode === "split";
  const isExtract = mode === "extract";
  let activeFile = null;
  let previewStage = null;
  let splitStrategy = "fixed";
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-page-error></div>
      <div data-page-dropzone></div>
      <div data-page-progress></div>
      <div data-page-result></div>

      <section data-page-workspace class="hidden">
        <div class="tool-split-layout">
          <div data-page-preview></div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">${cfg.panelTitle}</h2>

            ${isSplit ? `
              <fieldset>
                <legend class="field-label">Metode Pemecahan</legend>
                <div class="grid grid-cols-2 gap-2">
                  <label class="flex items-center gap-2 rounded-sm border border-[#DEE2E6] p-2.5 text-sm hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                    <input type="radio" name="split-strategy" value="fixed" checked>
                    <span class="font-medium text-ink">Interval Tetap</span>
                  </label>
                  <label class="flex items-center gap-2 rounded-sm border border-[#DEE2E6] p-2.5 text-sm hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                    <input type="radio" name="split-strategy" value="custom">
                    <span class="font-medium text-ink">Rentang Bab</span>
                  </label>
                </div>
              </fieldset>

              <div data-split-fixed-box>
                <label for="page-chunk-size" class="field-label">Jumlah halaman per file PDF</label>
                <input
                  id="page-chunk-size"
                  type="number"
                  min="1"
                  value="1"
                  class="field-input font-mono-tech text-sm"
                >
                <p class="field-help">Isi 1 agar setiap halaman menjadi satu file PDF terpisah dalam ZIP.</p>
              </div>

              <div data-split-custom-box class="hidden">
                <label for="split-custom-groups" class="field-label">Rentang tiap file (pisah dengan titik koma ;)</label>
                <input
                  id="split-custom-groups"
                  type="text"
                  placeholder="Contoh: 1-3; 4-6; 7-10"
                  class="field-input font-mono-tech text-sm"
                >
                <p class="field-help">Setiap bagian yang dipisah ";" akan menjadi 1 file PDF tersendiri.</p>
                <p data-split-custom-error class="field-error hidden"></p>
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
              ${isExtract ? `
                <div>
                  <label for="extract-output-name" class="field-label">Nama file hasil</label>
                  <input
                    id="extract-output-name"
                    type="text"
                    placeholder="dokumen-extracted.pdf"
                    class="field-input font-mono-tech text-sm"
                  >
                </div>
              ` : ""}
            `}

            <div class="space-y-3 border-t border-[#DEE2E6] pt-4">
              <p data-page-preview-info class="font-mono-tech text-xs text-muted"></p>
              <button type="button" data-page-run class="btn-primary w-full">
                <i data-lucide="${cfg.actionIcon}" class="h-4 w-4" aria-hidden="true"></i>
                <span>${cfg.actionLabel}</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-page-error]");
  const dzEl = container.querySelector("[data-page-dropzone]");
  const workspaceEl = container.querySelector("[data-page-workspace]");
  const previewEl = container.querySelector("[data-page-preview]");
  const rangeInput = container.querySelector("#page-range-input");
  const rangeErrorEl = container.querySelector("[data-page-range-error]");
  const extractNameInput = container.querySelector("#extract-output-name");
  const fixedBox = container.querySelector("[data-split-fixed-box]");
  const customBox = container.querySelector("[data-split-custom-box]");
  const chunkSizeInput = container.querySelector("#page-chunk-size");
  const customGroupsInput = container.querySelector("#split-custom-groups");
  const customGroupsError = container.querySelector("[data-split-custom-error]");
  const previewInfoEl = container.querySelector("[data-page-preview-info]");
  const runBtn = container.querySelector("[data-page-run]");
  const progressEl = container.querySelector("[data-page-progress]");
  const resultEl = container.querySelector("[data-page-result]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    buttonLabel: "Pilih File PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handleFileSelected
  });

  function clearPreviewStage() {
    previewStage?.destroy();
    previewStage = null;
  }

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

      clearPreviewStage();
      previewStage = createPdfPreviewStage(previewEl, {
        source: activeFile.bytes,
        filename: activeFile.name,
        meta: `${pageCount} halaman | ${formatBytes(activeFile.size)}`,
        onPageRendered: updatePageBadgeOverlay,
        onReplace: resetAll
      });

      if (rangeInput) {
        rangeInput.value = pageCount > 1 ? `1-${Math.min(2, pageCount)}` : "1";
      }
      if (extractNameInput) {
        extractNameInput.value = `${activeFile.baseName}-extracted.pdf`;
      }
      if (chunkSizeInput) {
        chunkSizeInput.max = String(pageCount);
        chunkSizeInput.value = "1";
      }
      if (customGroupsInput) {
        const mid = Math.max(1, Math.floor(pageCount / 2));
        customGroupsInput.value = pageCount > 1 ? `1-${mid}; ${mid + 1}-${pageCount}` : "1";
      }

      dzEl.classList.add("hidden");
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
      if (splitStrategy === "custom") {
        const parsed = parseCustomSplitGroups(customGroupsInput.value, activeFile.pageCount);
        if (parsed.error) return { valid: false, error: parsed.error };
        const total = parsed.groups.length;
        return {
          valid: true,
          groups: parsed.groups,
          summary: `Akan menghasilkan ${total} file PDF (${total > 1 ? "dikemas dalam ZIP" : "1 file PDF"}).`
        };
      }

      const chunk = Number(chunkSizeInput.value);
      if (!Number.isInteger(chunk) || chunk < 1 || chunk > activeFile.pageCount) {
        return { valid: false, error: `Masukkan angka bulat antara 1 sampai ${activeFile.pageCount}.` };
      }
      const groups = [];
      for (let start = 1; start <= activeFile.pageCount; start += chunk) {
        const end = Math.min(start + chunk - 1, activeFile.pageCount);
        const list = [];
        for (let p = start; p <= end; p += 1) list.push(p);
        groups.push(list);
      }
      return {
        valid: true,
        groups,
        summary: `Akan menghasilkan ${groups.length} file PDF (${groups.length > 1 ? "dikemas dalam ZIP" : "1 file PDF"}).`
      };
    }

    const parsed = parsePageRanges(rangeInput.value, activeFile.pageCount);
    if (parsed.error) return { valid: false, error: parsed.error };

    if (isExtract) {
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

  function updatePageBadgeOverlay(stageState) {
    const state = stageState || previewStage?.getState();
    if (!state?.overlayEl || !activeFile) return;

    const plan = evaluateSelection();
    if (!plan.valid) {
      state.overlayEl.innerHTML = "";
      return;
    }

    if (isSplit) {
      const partIndices = [];
      plan.groups.forEach((grp, idx) => {
        if (grp.includes(state.pageNum)) partIndices.push(idx + 1);
      });
      if (partIndices.length === 0) {
        state.overlayEl.innerHTML = `<div class="h-full w-full bg-white/45"><span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#DEE2E6] bg-surface/95 px-2.5 py-1 text-xs font-medium text-muted">Tidak masuk bagian</span></div>`;
        return;
      }
      state.overlayEl.innerHTML = `
        <span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#007BFF] bg-[#EBF3FF]/95 px-2.5 py-1 text-xs font-medium text-[#0056B3]">
          Bagian ${partIndices.join(", ")} dari ${plan.groups.length}
        </span>
      `;
      return;
    }

    const kept = plan.pages.includes(state.pageNum);
    if (isExtract) {
      state.overlayEl.innerHTML = kept
        ? `<span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#28A745] bg-[#EEF8F0]/95 px-2.5 py-1 text-xs font-medium text-[#1E7E34]">Akan diambil</span>`
        : `<div class="h-full w-full bg-white/45"><span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#DEE2E6] bg-surface/95 px-2.5 py-1 text-xs font-medium text-muted">Tidak diambil</span></div>`;
      return;
    }

    state.overlayEl.innerHTML = kept
      ? `<span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#28A745] bg-[#EEF8F0]/95 px-2.5 py-1 text-xs font-medium text-[#1E7E34]">Dipertahankan</span>`
      : `<div class="h-full w-full bg-[#DC3545]/10"><span class="font-mono-tech absolute right-2.5 top-2.5 rounded-sm border border-[#DC3545] bg-[#FDF2F2]/95 px-2.5 py-1 text-xs font-medium text-[#DC3545]">Akan dihapus</span></div>`;
  }

  function updateValidation() {
    const state = evaluateSelection();
    if (!state.valid) {
      if (rangeInput && rangeErrorEl) {
        rangeInput.setAttribute("aria-invalid", "true");
        rangeErrorEl.textContent = state.error || "";
        rangeErrorEl.classList.remove("hidden");
      }
      if (isSplit && splitStrategy === "custom" && customGroupsInput && customGroupsError) {
        customGroupsInput.setAttribute("aria-invalid", "true");
        customGroupsError.textContent = state.error || "";
        customGroupsError.classList.remove("hidden");
      }
      previewInfoEl.textContent = isSplit && splitStrategy === "fixed" ? (state.error || "") : "";
      runBtn.disabled = true;
    } else {
      if (rangeInput && rangeErrorEl) {
        rangeInput.removeAttribute("aria-invalid");
        rangeErrorEl.classList.add("hidden");
      }
      if (customGroupsInput && customGroupsError) {
        customGroupsInput.removeAttribute("aria-invalid");
        customGroupsError.classList.add("hidden");
      }
      previewInfoEl.textContent = state.summary;
      runBtn.disabled = isProcessing;
    }
    updatePageBadgeOverlay();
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
        const groups = plan.groups;

        if (groups.length === 1) {
          const onlyDoc = await PDFDocument.create();
          const copied = await onlyDoc.copyPages(sourceDoc, groups[0].map((p) => p - 1));
          copied.forEach((page) => onlyDoc.addPage(page));
          const singleBytes = await onlyDoc.save();
          const blob = new Blob([singleBytes], { type: "application/pdf" });
          const filename = sanitizeFilename(`${activeFile.baseName}-split.pdf`, "folioz-split.pdf", ".pdf");
          showSingleResult(blob, filename, groups[0].length, "Dokumen selesai diproses");
          return;
        }

        const JSZip = ensureJsZip();
        const zip = new JSZip();

        for (let idx = 0; idx < groups.length; idx += 1) {
          const pageList = groups[idx];
          renderProgressPanel(progressEl, {
            label: `Memecah bagian ${idx + 1} dari ${groups.length}...`,
            detail: `${pageList.length} halaman`,
            percent: Math.round(((idx + 1) / groups.length) * 85)
          });

          const partDoc = await PDFDocument.create();
          const copied = await partDoc.copyPages(sourceDoc, pageList.map((p) => p - 1));
          copied.forEach((page) => partDoc.addPage(page));
          const partBytes = await partDoc.save();
          const padIdx = String(idx + 1).padStart(3, "0");
          zip.file(`${activeFile.baseName}_part${padIdx}.pdf`, partBytes);
        }

        renderProgressPanel(progressEl, { label: "Mengemas arsip ZIP...", percent: 95 });
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const zipName = sanitizeFilename(`${activeFile.baseName}-split.zip`, "folioz-split.zip", ".zip");
        renderProgressPanel(progressEl, null);

        renderResultPanel(resultEl, {
          title: "PDF berhasil dipecah",
          subtitle: `${groups.length} file PDF dikemas ke dalam ${zipName}.`,
          metaItems: [
            { label: "Jumlah File", value: `${groups.length} PDF` },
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
      const rawOutName = isExtract && extractNameInput?.value ? extractNameInput.value : `${activeFile.baseName}-${cfg.fileSuffix}.pdf`;
      const outName = sanitizeFilename(rawOutName, `folioz-${cfg.fileSuffix}.pdf`, ".pdf");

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
    clearPreviewStage();
    activeFile = null;
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  container.querySelectorAll('input[name="split-strategy"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      splitStrategy = radio.value;
      fixedBox?.classList.toggle("hidden", splitStrategy !== "fixed");
      customBox?.classList.toggle("hidden", splitStrategy !== "custom");
      updateValidation();
    });
  });

  rangeInput?.addEventListener("input", updateValidation);
  chunkSizeInput?.addEventListener("input", updateValidation);
  customGroupsInput?.addEventListener("input", updateValidation);
  runBtn.addEventListener("click", runAction);

  return () => {
    clearPreviewStage();
    dropzone.destroy();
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
