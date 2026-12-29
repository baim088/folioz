import {
  createDropzone,
  createPdfPreviewStage,
  downloadBlob,
  formatBytes,
  isPdfFile,
  postFormForFile,
  refreshIcons,
  renderProgressPanel,
  renderResultPanel,
  renderStatusBanner,
  showToast,
  stripExtension
} from "/static/app.js";

function bindPasswordToggle(inputEl, buttonEl) {
  if (!inputEl || !buttonEl) return;
  buttonEl.addEventListener("click", () => {
    const show = inputEl.type === "password";
    inputEl.type = show ? "text" : "password";
    buttonEl.setAttribute("aria-pressed", String(show));
    buttonEl.setAttribute("aria-label", show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
    buttonEl.innerHTML = `<i data-lucide="${show ? "eye-off" : "eye"}" class="h-4 w-4" aria-hidden="true"></i>`;
    refreshIcons(buttonEl);
  });
}

export function mountCompressTool(container) {
  let activeFile = null;
  let previewStage = null;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-cmp-error></div>
      <div data-cmp-dropzone></div>
      <div data-cmp-progress></div>
      <div data-cmp-result></div>

      <section data-cmp-workspace class="hidden">
        <div class="tool-split-layout">
          <div data-cmp-preview></div>

          <aside class="tool-config-panel folioz-card space-y-5 p-4 sm:p-5">
            <fieldset>
              <legend class="field-label mb-2.5 text-base font-semibold">Tingkat Kompresi</legend>
              <div class="space-y-2.5">
                <label class="flex items-start gap-2.5 rounded-sm border border-[#DEE2E6] p-3 hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="cmp-level" value="extreme" class="mt-1">
                  <span>
                    <span class="block text-sm font-semibold text-ink">Kompresi Tinggi</span>
                    <span class="block text-xs text-muted">Ukuran paling kecil, kualitas gambar lebih rendah</span>
                  </span>
                </label>
                <label class="flex items-start gap-2.5 rounded-sm border border-[#DEE2E6] p-3 hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="cmp-level" value="recommended" checked class="mt-1">
                  <span>
                    <span class="block text-sm font-semibold text-ink">Seimbang</span>
                    <span class="block text-xs text-muted">Kombinasi terbaik antara ukuran dan kejernihan</span>
                  </span>
                </label>
                <label class="flex items-start gap-2.5 rounded-sm border border-[#DEE2E6] p-3 hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
                  <input type="radio" name="cmp-level" value="less" class="mt-1">
                  <span>
                    <span class="block text-sm font-semibold text-ink">Kompresi Ringan</span>
                    <span class="block text-xs text-muted">Kualitas tinggi terjaga, penghematan lebih halus</span>
                  </span>
                </label>
              </div>
            </fieldset>

            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-cmp-run class="btn-primary w-full">
                <i data-lucide="minimize-2" class="h-4 w-4" aria-hidden="true"></i>
                <span>Kompres PDF</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-cmp-error]");
  const dzEl = container.querySelector("[data-cmp-dropzone]");
  const workspaceEl = container.querySelector("[data-cmp-workspace]");
  const previewEl = container.querySelector("[data-cmp-preview]");
  const runBtn = container.querySelector("[data-cmp-run]");
  const progressEl = container.querySelector("[data-cmp-progress]");
  const resultEl = container.querySelector("[data-cmp-result]");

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
        meta: `Ukuran awal: ${formatBytes(activeFile.size)}`,
        onReplace: resetAll
      });

      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
    }
  });

  async function runCompress() {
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
      const level = container.querySelector('input[name="cmp-level"]:checked')?.value || "recommended";
      const form = new FormData();
      form.append("file", activeFile);
      form.append("level", level);

      const fallbackName = `${stripExtension(activeFile.name)}-compressed.pdf`;
      const { blob, filename, headers } = await postFormForFile("/api/pdf/compress", form, fallbackName, {
        onUploadProgress: ({ loaded, total, percent }) => {
          renderProgressPanel(progressEl, {
            label: "Mengunggah dokumen...",
            detail: `${formatBytes(loaded)} / ${formatBytes(total)}`,
            percent
          });
        },
        onProcessing: () => {
          renderProgressPanel(progressEl, {
            label: "Mengompres dokumen PDF...",
            detail: activeFile.name
          });
        }
      });

      const originalSize = Number(headers.get("x-original-size")) || activeFile.size;
      const compressedSize = Number(headers.get("x-compressed-size")) || blob.size;
      const savedBytes = Math.max(0, originalSize - compressedSize);
      const savedPct = originalSize > 0 ? ((savedBytes / originalSize) * 100).toFixed(1) : "0.0";

      renderProgressPanel(progressEl, null);
      renderResultPanel(resultEl, {
        title: savedBytes > 0 ? `Ukuran file berkurang ${savedPct}%` : "Dokumen sudah cukup optimal",
        subtitle: savedBytes > 0
          ? `Hemat ${formatBytes(savedBytes)} dari ukuran semula.`
          : "File asli dipertahankan karena tidak dapat diperkecil lebih jauh pada preset ini.",
        metaItems: [
          { label: "Ukuran Sebelum", value: formatBytes(originalSize) },
          { label: "Ukuran Sesudah", value: formatBytes(compressedSize) },
          { label: "Penghematan", value: savedBytes > 0 ? `-${savedPct}%` : "0%" }
        ],
        downloadLabel: "Unduh PDF Hasil",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast("Kompresi PDF selesai.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Kompresi gagal",
        detail: err?.message || "Tidak dapat mengompres dokumen PDF.",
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

  runBtn.addEventListener("click", runCompress);

  return () => {
    previewStage?.destroy();
    dropzone.destroy();
    activeFile = null;
  };
}

function mountSecurityTool(container, mode) {
  const isProtect = mode === "protect";
  let activeFile = null;
  let previewStage = null;
  let isProcessing = false;

  container.innerHTML = `
    <div class="space-y-5">
      <div data-sec-error></div>
      <div data-sec-dropzone></div>
      <div data-sec-progress></div>
      <div data-sec-result></div>

      <section data-sec-workspace class="hidden">
        <div class="tool-split-layout">
          <div data-sec-preview></div>

          <aside class="tool-config-panel">
            <form data-sec-form class="folioz-card space-y-4 p-4 sm:p-5" novalidate>
              <h2 class="text-base font-semibold text-ink">${isProtect ? "Pengaturan Kata Sandi" : "Buka Proteksi"}</h2>

              <div>
                <label for="sec-password" class="field-label">${isProtect ? "Kata sandi baru" : "Kata sandi dokumen PDF"}</label>
                <div class="relative flex items-center">
                  <input
                    id="sec-password"
                    type="password"
                    autocomplete="${isProtect ? "new-password" : "current-password"}"
                    placeholder="${isProtect ? "Masukkan kata sandi" : "Masukkan kata sandi PDF"}"
                    class="field-input pr-12 text-sm"
                  >
                  <button
                    type="button"
                    data-toggle-pw
                    aria-pressed="false"
                    aria-label="Tampilkan kata sandi"
                    class="btn-ghost absolute right-1 min-h-[38px] min-w-[38px] px-2"
                  >
                    <i data-lucide="eye" class="h-4 w-4" aria-hidden="true"></i>
                  </button>
                </div>
              </div>

              ${isProtect ? `
                <div>
                  <label for="sec-confirm" class="field-label">Konfirmasi kata sandi</label>
                  <input
                    id="sec-confirm"
                    type="password"
                    autocomplete="new-password"
                    placeholder="Ketik ulang kata sandi"
                    class="field-input text-sm"
                  >
                </div>
              ` : ""}

              <p data-sec-field-error class="field-error hidden"></p>

              <div class="border-t border-[#DEE2E6] pt-4">
                <button type="submit" data-sec-run class="btn-primary w-full">
                  <i data-lucide="${isProtect ? "lock" : "unlock"}" class="h-4 w-4" aria-hidden="true"></i>
                  <span>${isProtect ? "Kunci PDF" : "Buka Proteksi PDF"}</span>
                </button>
              </div>
            </form>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-sec-error]");
  const dzEl = container.querySelector("[data-sec-dropzone]");
  const workspaceEl = container.querySelector("[data-sec-workspace]");
  const previewEl = container.querySelector("[data-sec-preview]");
  const formEl = container.querySelector("[data-sec-form]");
  const pwInput = container.querySelector("#sec-password");
  const confirmInput = container.querySelector("#sec-confirm");
  const fieldErrorEl = container.querySelector("[data-sec-field-error]");
  const runBtn = container.querySelector("[data-sec-run]");
  const progressEl = container.querySelector("[data-sec-progress]");
  const resultEl = container.querySelector("[data-sec-result]");

  bindPasswordToggle(pwInput, container.querySelector("[data-toggle-pw]"));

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
      fieldErrorEl.classList.add("hidden");
      pwInput.value = "";
      if (confirmInput) confirmInput.value = "";

      previewStage?.destroy();
      previewStage = createPdfPreviewStage(previewEl, {
        source: isProtect ? activeFile : null,
        locked: !isProtect,
        filename: activeFile.name,
        meta: formatBytes(activeFile.size),
        onReplace: resetAll
      });

      dzEl.classList.add("hidden");
      workspaceEl.classList.remove("hidden");
      dropzone.setCompact(true);
      pwInput.focus();
    }
  });

  function showFieldError(msg) {
    fieldErrorEl.textContent = msg;
    fieldErrorEl.classList.remove("hidden");
    pwInput.setAttribute("aria-invalid", "true");
  }

  function clearFieldError() {
    fieldErrorEl.classList.add("hidden");
    pwInput.removeAttribute("aria-invalid");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!activeFile || isProcessing) return;

    const password = pwInput.value;
    clearFieldError();

    if (isProtect) {
      if (!password) {
        showFieldError("Masukkan kata sandi terlebih dahulu.");
        return;
      }
      if (confirmInput && password !== confirmInput.value) {
        showFieldError("Konfirmasi kata sandi tidak cocok.");
        return;
      }
    }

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
      form.append("password", password);

      const endpoint = isProtect ? "/api/pdf/protect" : "/api/pdf/unlock";
      const suffix = isProtect ? "protected" : "unlocked";
      const fallbackName = `${stripExtension(activeFile.name)}-${suffix}.pdf`;
      const { blob, filename, headers } = await postFormForFile(endpoint, form, fallbackName, {
        onUploadProgress: ({ loaded, total, percent }) => {
          renderProgressPanel(progressEl, {
            label: "Mengunggah dokumen...",
            detail: `${formatBytes(loaded)} / ${formatBytes(total)}`,
            percent
          });
        },
        onProcessing: () => {
          renderProgressPanel(progressEl, {
            label: isProtect ? "Mengunci dokumen PDF..." : "Membuka proteksi PDF...",
            detail: activeFile.name
          });
        }
      });

      renderProgressPanel(progressEl, null);
      const wasEncrypted = headers.get("x-was-encrypted");
      const title = isProtect
        ? "Dokumen PDF berhasil dikunci"
        : wasEncrypted === "false"
          ? "Dokumen ini memang tidak terkunci"
          : "Proteksi kata sandi berhasil dihapus";

      renderResultPanel(resultEl, {
        title,
        subtitle: `File ${filename} siap diunduh.`,
        metaItems: [
          { label: "Status", value: isProtect ? "Terkunci (AES-256)" : "Terbuka" },
          { label: "Ukuran Asal", value: formatBytes(activeFile.size) },
          { label: "Ukuran Hasil", value: formatBytes(blob.size) }
        ],
        downloadLabel: "Unduh PDF Hasil",
        onDownload: () => downloadBlob(blob, filename),
        onReset: resetAll
      });

      downloadBlob(blob, filename);
      showToast(`${title}.`, "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: isProtect ? "Gagal mengunci PDF" : "Gagal membuka proteksi PDF",
        detail: err?.message || "Periksa kembali file dan kata sandi Anda.",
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
    pwInput.value = "";
    if (confirmInput) confirmInput.value = "";
    clearFieldError();
    workspaceEl.classList.add("hidden");
    dzEl.classList.remove("hidden");
    dropzone.setCompact(false);
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderResultPanel(resultEl, null);
  }

  pwInput.addEventListener("input", clearFieldError);
  confirmInput?.addEventListener("input", clearFieldError);
  formEl.addEventListener("submit", handleSubmit);

  return () => {
    previewStage?.destroy();
    dropzone.destroy();
    activeFile = null;
  };
}

export function mountProtectTool(container) {
  return mountSecurityTool(container, "protect");
}

export function mountUnlockTool(container) {
  return mountSecurityTool(container, "unlock");
}
