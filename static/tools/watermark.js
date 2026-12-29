import {
  createDropzone,
  createPdfPreviewStage,
  downloadBlob,
  embedAnyImageToPdf,
  ensurePdfLib,
  formatBytes,
  isImageFile,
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

const COLOR_MAP = {
  gray: [0.42, 0.46, 0.49],
  dark: [0.13, 0.15, 0.16],
  blue: [0, 0.4, 0.84],
  red: [0.86, 0.21, 0.27]
};

export function mountWatermarkTool(container) {
  let activeFile = null;
  let previewStage = null;
  let wmType = "text";
  let logoAsset = null;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-wm-error></div>
      <div data-wm-dropzone></div>
      <div data-wm-progress></div>
      <div data-wm-result></div>

      <section data-wm-workspace class="hidden">
        <div class="tool-split-layout">
          <div data-wm-preview></div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">Pengaturan Watermark</h2>

            <fieldset>
              <legend class="field-label">Jenis</legend>
              <div class="grid grid-cols-2 gap-2">
                <label class="flex items-center gap-2 rounded-sm border border-[#DEE2E6] p-2.5 text-sm hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="wm-type" value="text" checked>
                  <span class="font-medium text-ink">Teks</span>
                </label>
                <label class="flex items-center gap-2 rounded-sm border border-[#DEE2E6] p-2.5 text-sm hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="wm-type" value="image">
                  <span class="font-medium text-ink">Gambar</span>
                </label>
              </div>
            </fieldset>

            <div data-wm-text-panel class="space-y-3">
              <div>
                <label for="wm-text" class="field-label">Teks watermark</label>
                <input id="wm-text" type="text" value="RAHASIA" placeholder="Contoh: DRAFT, RAHASIA" class="field-input text-sm">
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="wm-font-size" class="field-label">Ukuran (pt)</label>
                  <input id="wm-font-size" type="number" min="12" max="120" value="44" class="field-input font-mono-tech text-sm">
                </div>
                <div>
                  <label for="wm-color" class="field-label">Warna</label>
                  <select id="wm-color" class="field-select text-sm">
                    <option value="gray" selected>Abu-abu</option>
                    <option value="dark">Hitam</option>
                    <option value="blue">Biru</option>
                    <option value="red">Merah</option>
                  </select>
                </div>
              </div>
            </div>

            <div data-wm-image-panel class="hidden space-y-3">
              <div>
                <label for="wm-logo-file" class="field-label">Pilih gambar logo</label>
                <input id="wm-logo-file" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" class="field-input text-sm">
              </div>
              <div data-wm-logo-preview class="hidden flex items-center gap-2 rounded-sm border border-[#DEE2E6] bg-subtle px-3 py-1.5">
                <img data-wm-logo-img src="" alt="Pratinjau logo watermark" width="32" height="32" class="h-8 w-8 object-contain">
                <span data-wm-logo-name class="font-mono-tech truncate text-xs text-muted-neutral"></span>
              </div>
              <div>
                <div class="mb-1 flex items-center justify-between">
                  <label for="wm-scale" class="text-sm font-medium text-ink">Lebar logo</label>
                  <span data-wm-scale-val class="font-mono-tech text-xs text-muted">30%</span>
                </div>
                <input id="wm-scale" type="range" min="10" max="80" step="5" value="30" class="w-full accent-[#0066D6]">
              </div>
            </div>

            <div class="space-y-3 border-t border-[#DEE2E6] pt-4">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="wm-position" class="field-label">Posisi</label>
                  <select id="wm-position" class="field-select text-sm">
                    <option value="center" selected>Tengah</option>
                    <option value="tile">Pola Tile</option>
                    <option value="top-left">Atas Kiri</option>
                    <option value="top-right">Atas Kanan</option>
                    <option value="bottom-left">Bawah Kiri</option>
                    <option value="bottom-right">Bawah Kanan</option>
                  </select>
                </div>
                <div>
                  <label for="wm-angle" class="field-label">Sudut</label>
                  <select id="wm-angle" class="field-select text-sm">
                    <option value="45" selected>45°</option>
                    <option value="0">0°</option>
                    <option value="-45">-45°</option>
                  </select>
                </div>
              </div>

              <div>
                <div class="mb-1 flex items-center justify-between">
                  <label for="wm-opacity" class="text-sm font-medium text-ink">Transparansi</label>
                  <span data-wm-opacity-val class="font-mono-tech text-xs text-muted">30%</span>
                </div>
                <input id="wm-opacity" type="range" min="10" max="100" step="5" value="30" class="w-full accent-[#0066D6]">
              </div>

              <div>
                <label for="wm-range" class="field-label">Halaman tujuan (kosongkan = semua)</label>
                <input id="wm-range" type="text" placeholder="Contoh: 1-3, 5" class="field-input font-mono-tech text-sm">
                <p data-wm-range-error class="field-error hidden"></p>
              </div>
            </div>

            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-wm-run class="btn-primary w-full">
                <i data-lucide="stamp" class="h-4 w-4" aria-hidden="true"></i>
                <span>Terapkan Watermark</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-wm-error]");
  const dzEl = container.querySelector("[data-wm-dropzone]");
  const workspaceEl = container.querySelector("[data-wm-workspace]");
  const previewEl = container.querySelector("[data-wm-preview]");
  const textPanel = container.querySelector("[data-wm-text-panel]");
  const imagePanel = container.querySelector("[data-wm-image-panel]");
  const textInput = container.querySelector("#wm-text");
  const fontSizeInput = container.querySelector("#wm-font-size");
  const colorSelect = container.querySelector("#wm-color");
  const logoInput = container.querySelector("#wm-logo-file");
  const logoPreviewWrap = container.querySelector("[data-wm-logo-preview]");
  const logoPreviewImg = container.querySelector("[data-wm-logo-img]");
  const logoPreviewName = container.querySelector("[data-wm-logo-name]");
  const scaleInput = container.querySelector("#wm-scale");
  const scaleValEl = container.querySelector("[data-wm-scale-val]");
  const positionSelect = container.querySelector("#wm-position");
  const angleSelect = container.querySelector("#wm-angle");
  const opacityInput = container.querySelector("#wm-opacity");
  const opacityValEl = container.querySelector("[data-wm-opacity-val]");
  const rangeInput = container.querySelector("#wm-range");
  const rangeErrorEl = container.querySelector("[data-wm-range-error]");
  const runBtn = container.querySelector("[data-wm-run]");
  const progressEl = container.querySelector("[data-wm-progress]");
  const resultEl = container.querySelector("[data-wm-result]");

  const dropzone = createDropzone(dzEl, {
    accept: ".pdf,application/pdf",
    multiple: false,
    buttonLabel: "Pilih File PDF",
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

      previewStage?.destroy();
      previewStage = createPdfPreviewStage(previewEl, {
        source: activeFile.bytes,
        filename: activeFile.name,
        meta: `${pageCount} halaman | ${formatBytes(activeFile.size)}`,
        onReplace: resetAll
      });

      dzEl.classList.add("hidden");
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

  function clearLogoAsset() {
    if (logoAsset?.objectUrl) URL.revokeObjectURL(logoAsset.objectUrl);
    logoAsset = null;
    logoPreviewWrap.classList.add("hidden");
  }

  function computePosition(position, pageW, pageH, itemW, itemH) {
    const margin = 36;
    switch (position) {
      case "top-left":
        return { x: margin, y: pageH - itemH - margin };
      case "top-right":
        return { x: pageW - itemW - margin, y: pageH - itemH - margin };
      case "bottom-left":
        return { x: margin, y: margin };
      case "bottom-right":
        return { x: pageW - itemW - margin, y: margin };
      default:
        return { x: (pageW - itemW) / 2, y: (pageH - itemH) / 2 };
    }
  }

  async function applyWatermark() {
    if (!activeFile || isProcessing) return;

    const rawRange = rangeInput.value.trim();
    let targetPages;
    if (!rawRange) {
      targetPages = Array.from({ length: activeFile.pageCount }, (_, i) => i + 1);
      rangeInput.removeAttribute("aria-invalid");
      rangeErrorEl.classList.add("hidden");
    } else {
      const parsed = parsePageRanges(rawRange, activeFile.pageCount);
      if (parsed.error) {
        rangeInput.setAttribute("aria-invalid", "true");
        rangeErrorEl.textContent = parsed.error;
        rangeErrorEl.classList.remove("hidden");
        return;
      }
      targetPages = parsed.pages;
      rangeInput.removeAttribute("aria-invalid");
      rangeErrorEl.classList.add("hidden");
    }

    if (wmType === "text" && !textInput.value.trim()) {
      renderStatusBanner(errorEl, { type: "error", title: "Teks kosong", detail: "Masukkan teks watermark terlebih dahulu.", dismissible: true });
      return;
    }

    if (wmType === "image" && !logoAsset) {
      renderStatusBanner(errorEl, { type: "error", title: "Gambar belum dipilih", detail: "Pilih file gambar logo (PNG/JPG/WebP) terlebih dahulu.", dismissible: true });
      return;
    }

    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderResultPanel(resultEl, null);
    renderProgressPanel(progressEl, { label: "Menerapkan watermark pada dokumen...", percent: 40 });

    try {
      const { PDFDocument, StandardFonts, degrees, rgb } = ensurePdfLib();
      const pdfDoc = await PDFDocument.load(activeFile.bytes);
      const opacity = Number(opacityInput.value) / 100;
      const angle = Number(angleSelect.value);
      const position = positionSelect.value;

      const font = wmType === "text" ? await pdfDoc.embedFont(StandardFonts.HelveticaBold) : null;
      const embeddedImg = wmType === "image"
        ? await embedAnyImageToPdf(pdfDoc, logoAsset.file, logoAsset.objectUrl, logoAsset.file.name)
        : null;

      const fontSize = Math.max(12, Math.min(120, Number(fontSizeInput.value) || 44));
      const [r, g, b] = COLOR_MAP[colorSelect.value] || COLOR_MAP.gray;
      const textValue = textInput.value.trim();
      const imgScaleRatio = Number(scaleInput.value) / 100;

      for (const pageNum of targetPages) {
        const page = pdfDoc.getPage(pageNum - 1);
        const { width: pageW, height: pageH } = page.getSize();

        if (wmType === "text" && font) {
          const textW = font.widthOfTextAtSize(textValue, fontSize);
          const textH = fontSize;

          if (position === "tile") {
            const stepX = Math.max(textW + 70, 180);
            const stepY = Math.max(textH + 90, 150);
            for (let y = 40; y < pageH; y += stepY) {
              for (let x = 20; x < pageW; x += stepX) {
                page.drawText(textValue, {
                  x,
                  y,
                  size: fontSize,
                  font,
                  color: rgb(r, g, b),
                  opacity,
                  rotate: degrees(angle)
                });
              }
            }
          } else {
            const coords = computePosition(position, pageW, pageH, textW, textH);
            page.drawText(textValue, {
              x: coords.x,
              y: coords.y,
              size: fontSize,
              font,
              color: rgb(r, g, b),
              opacity,
              rotate: degrees(angle)
            });
          }
        } else if (embeddedImg) {
          const drawW = pageW * imgScaleRatio;
          const drawH = (embeddedImg.height / embeddedImg.width) * drawW;

          if (position === "tile") {
            const stepX = Math.max(drawW + 60, 160);
            const stepY = Math.max(drawH + 60, 160);
            for (let y = 30; y < pageH; y += stepY) {
              for (let x = 30; x < pageW; x += stepX) {
                page.drawImage(embeddedImg, { x, y, width: drawW, height: drawH, opacity, rotate: degrees(angle) });
              }
            }
          } else {
            const coords = computePosition(position, pageW, pageH, drawW, drawH);
            page.drawImage(embeddedImg, {
              x: coords.x,
              y: coords.y,
              width: drawW,
              height: drawH,
              opacity,
              rotate: degrees(angle)
            });
          }
        }
      }

      renderProgressPanel(progressEl, { label: "Menyimpan file PDF...", percent: 90 });
      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const filename = sanitizeFilename(`${activeFile.baseName}-watermarked.pdf`, "folioz-watermarked.pdf", ".pdf");

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: "Watermark berhasil diterapkan",
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Halaman Diberi Tanda", value: `${targetPages.length} hal` },
          { label: "Jenis", value: wmType === "text" ? "Teks" : "Gambar" },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF Hasil",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("Watermark berhasil ditambahkan ke PDF.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Gagal menerapkan watermark",
        detail: err?.message || "Pastikan teks hanya menggunakan karakter standar dan file tidak rusak.",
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

  container.querySelectorAll('input[name="wm-type"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      wmType = radio.value;
      textPanel.classList.toggle("hidden", wmType !== "text");
      imagePanel.classList.toggle("hidden", wmType !== "image");
    });
  });

  logoInput.addEventListener("change", () => {
    const file = logoInput.files?.[0];
    if (!file) return;
    if (!isImageFile(file)) {
      renderStatusBanner(errorEl, { type: "error", title: "Format logo tidak didukung", detail: "Gunakan gambar JPG, PNG, atau WebP.", dismissible: true });
      logoInput.value = "";
      return;
    }
    clearLogoAsset();
    const objectUrl = URL.createObjectURL(file);
    logoAsset = { file, objectUrl };
    logoPreviewImg.src = objectUrl;
    logoPreviewName.textContent = file.name;
    logoPreviewWrap.classList.remove("hidden");
  });

  scaleInput.addEventListener("input", () => {
    scaleValEl.textContent = `${scaleInput.value}%`;
  });

  opacityInput.addEventListener("input", () => {
    opacityValEl.textContent = `${opacityInput.value}%`;
  });

  runBtn.addEventListener("click", applyWatermark);

  return () => {
    previewStage?.destroy();
    dropzone.destroy();
    clearLogoAsset();
    activeFile = null;
  };
}
