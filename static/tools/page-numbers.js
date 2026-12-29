import {
  createDropzone,
  downloadBlob,
  ensurePdfLib,
  formatBytes,
  isPdfFile,
  refreshIcons,
  renderFileSummaryCard,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  sanitizeFilename,
  showToast,
  stripExtension
} from "/static/app.js";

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
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-pn-error></div>
      <div data-pn-dropzone></div>

      <section data-pn-workspace class="hidden space-y-5">
        <div data-pn-summary></div>

        <div class="folioz-card space-y-4 p-4 sm:p-5">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

            <div>
              <label for="pn-start" class="field-label">Mulai dari angka</label>
              <input id="pn-start" type="number" min="1" value="1" class="field-input font-mono-tech text-sm">
            </div>

            <div>
              <label for="pn-size" class="field-label">Ukuran huruf (pt)</label>
              <input id="pn-size" type="number" min="8" max="24" value="11" class="field-input font-mono-tech text-sm">
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-4 border-t border-[#DEE2E6] pt-4">
            <label class="inline-flex min-h-[44px] items-center gap-2.5 text-sm text-ink">
              <input id="pn-skip-first" type="checkbox" class="h-4 w-4 accent-[#0066D6]">
              <span>Lewati halaman pertama (cocok untuk sampul)</span>
            </label>

            <button type="button" data-pn-run class="btn-primary w-full sm:w-auto">
              <i data-lucide="hash" class="h-4 w-4" aria-hidden="true"></i>
              <span>Tambahkan Nomor Halaman</span>
            </button>
          </div>
        </div>
      </section>

      <div data-pn-progress></div>
      <div data-pn-result></div>
    </div>
  `;

  const errorEl = container.querySelector("[data-pn-error]");
  const dzEl = container.querySelector("[data-pn-dropzone]");
  const workspaceEl = container.querySelector("[data-pn-workspace]");
  const summaryEl = container.querySelector("[data-pn-summary]");
  const positionSelect = container.querySelector("#pn-position");
  const formatSelect = container.querySelector("#pn-format");
  const startInput = container.querySelector("#pn-start");
  const sizeInput = container.querySelector("#pn-size");
  const skipFirstInput = container.querySelector("#pn-skip-first");
  const runBtn = container.querySelector("[data-pn-run]");
  const progressEl = container.querySelector("[data-pn-progress]");
  const resultEl = container.querySelector("[data-pn-result]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    title: "Tarik 1 file PDF untuk diberi nomor halaman",
    subtitle: "Atur posisi, format penomoran, dan opsi lewati halaman sampul.",
    buttonLabel: "Pilih File PDF",
    hint: "Format: PDF",
    validateFile: isPdfFile,
    onError: (msg) => renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: msg, dismissible: true }),
    onFiles: handlePdfSelected
  });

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

      renderFileSummaryCard(summaryEl, {
        filename: activeFile.name,
        meta: `${pageCount} halaman | ${formatBytes(activeFile.size)}`,
        previewSource: activeFile.bytes,
        onAction: resetAll
      });
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
      refreshIcons(workspaceEl);
    } catch {
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal membuka PDF",
        detail: "File PDF mungkin terkunci kata sandi atau rusak.",
        dismissible: true
      });
    }
  }

  async function runNumbering() {
    if (!activeFile || isProcessing) return;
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
      const skipFirst = skipFirstInput.checked;
      const margin = 24;

      const totalPages = pdfDoc.getPageCount();
      const numberedTotal = skipFirst ? Math.max(1, totalPages - 1) : totalPages;
      const displayMax = startNum + numberedTotal - 1;
      let numberedCount = 0;

      for (let i = 0; i < totalPages; i += 1) {
        if (skipFirst && i === 0) continue;

        const currentNumber = startNum + numberedCount;
        numberedCount += 1;
        const label = formatNumberLabel(pattern, currentNumber, displayMax);
        const page = pdfDoc.getPage(i);
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(label, fontSize);

        let x = (width - textWidth) / 2;
        if (position.endsWith("left")) x = margin;
        if (position.endsWith("right")) x = width - textWidth - margin;

        const y = position.startsWith("top") ? height - fontSize - margin : margin;

        page.drawText(label, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(0.18, 0.2, 0.22)
        });
      }

      renderProgressPanel(progressEl, { label: "Menyimpan file PDF...", percent: 92 });
      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(`${activeFile.baseName}-numbered.pdf`, "folioz-numbered.pdf", ".pdf");

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: "Nomor halaman berhasil ditambahkan",
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Halaman Diberi Nomor", value: `${numberedCount} hal` },
          { label: "Total Halaman", value: `${totalPages} hal` },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF Hasil",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("Nomor halaman berhasil ditambahkan.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal memberi nomor halaman",
        detail: err?.message || "Terjadi kesalahan saat memproses PDF.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      runBtn.disabled = false;
    }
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

  runBtn.addEventListener("click", runNumbering);

  return () => {
    dropzone.destroy();
    renderFileSummaryCard(summaryEl, null);
    activeFile = null;
  };
}
