import {
  escapeHtml,
  formatBytes,
  isPdfFile,
  postFormForJson,
  refreshIcons,
  renderProgressPanel,
  renderStatusBanner,
  showToast
} from "/static/app.js";

export function mountCompareTool(container) {
  let fileA = null;
  let fileB = null;
  let lastDiff = null;
  let onlyChanges = false;
  let isProcessing = false;

  const workspaceView = document.getElementById("workspace-view");

  container.innerHTML = `
    <div class="space-y-5">
      <div data-cmp2-error></div>

      <div data-cmp2-picker class="mx-auto max-w-3xl space-y-5 pt-2">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div data-slot="a" class="folioz-card p-5">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted">Dokumen Pertama (Asli)</p>
            <input id="cmp-file-a" type="file" accept=".pdf,application/pdf" class="sr-only">
            <div data-slot-a-body class="mt-3"></div>
          </div>

          <div data-slot="b" class="folioz-card p-5">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted">Dokumen Kedua (Pembanding)</p>
            <input id="cmp-file-b" type="file" accept=".pdf,application/pdf" class="sr-only">
            <div data-slot-b-body class="mt-3"></div>
          </div>
        </div>

        <div class="flex justify-center">
          <button type="button" data-cmp2-run class="btn-primary dropzone-cta" disabled>
            <i data-lucide="git-compare-arrows" class="h-4 w-4" aria-hidden="true"></i>
            <span>Bandingkan Kedua PDF</span>
          </button>
        </div>
      </div>

      <div data-cmp2-progress></div>

      <section data-cmp2-result-wrap class="hidden">
        <div class="tool-split-layout">
          <div class="folioz-card overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] bg-surface px-4 py-3">
              <div class="min-w-0">
                <p data-cmp2-names class="truncate text-sm font-semibold text-ink"></p>
                <p data-cmp2-sub class="font-mono-tech mt-0.5 text-xs text-muted"></p>
              </div>
              <div class="flex items-center gap-1.5" role="group" aria-label="Filter tampilan diff">
                <button type="button" data-diff-filter="all" aria-pressed="true" class="filter-tab min-h-[36px] px-3 py-1 text-xs">Semua Baris</button>
                <button type="button" data-diff-filter="changes" aria-pressed="false" class="filter-tab min-h-[36px] px-3 py-1 text-xs">Hanya Perubahan</button>
              </div>
            </div>

            <div data-cmp2-diff-list class="font-mono-tech max-h-[580px] overflow-auto bg-surface text-xs leading-relaxed"></div>
          </div>

          <aside class="tool-config-panel folioz-card space-y-4 p-4 sm:p-5">
            <h2 class="text-base font-semibold text-ink">Ringkasan Perbandingan</h2>
            <dl data-cmp2-stats class="space-y-2.5 text-sm"></dl>

            <div class="border-t border-[#DEE2E6] pt-4">
              <button type="button" data-cmp2-reset class="btn-secondary w-full">
                <i data-lucide="rotate-ccw" class="h-4 w-4" aria-hidden="true"></i>
                <span>Bandingkan Dokumen Lain</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  `;

  const errorEl = container.querySelector("[data-cmp2-error]");
  const pickerEl = container.querySelector("[data-cmp2-picker]");
  const inputA = container.querySelector("#cmp-file-a");
  const inputB = container.querySelector("#cmp-file-b");
  const bodyA = container.querySelector("[data-slot-a-body]");
  const bodyB = container.querySelector("[data-slot-b-body]");
  const runBtn = container.querySelector("[data-cmp2-run]");
  const progressEl = container.querySelector("[data-cmp2-progress]");
  const resultWrap = container.querySelector("[data-cmp2-result-wrap]");
  const namesEl = container.querySelector("[data-cmp2-names]");
  const subEl = container.querySelector("[data-cmp2-sub]");
  const diffListEl = container.querySelector("[data-cmp2-diff-list]");
  const statsEl = container.querySelector("[data-cmp2-stats]");

  function renderSlot(slotKey, file, bodyEl, inputEl) {
    if (file) {
      bodyEl.innerHTML = `
        <div class="flex items-center justify-between gap-2 rounded-sm border border-[#DEE2E6] bg-subtle p-3">
          <div class="min-w-0">
            <p class="truncate text-sm font-medium text-ink" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</p>
            <p class="font-mono-tech text-xs text-muted">${formatBytes(file.size)}</p>
          </div>
          <button type="button" data-change="${slotKey}" class="btn-ghost text-xs">Ganti</button>
        </div>
      `;
      bodyEl.querySelector(`[data-change="${slotKey}"]`).addEventListener("click", () => inputEl.click());
    } else {
      bodyEl.innerHTML = `
        <button type="button" data-pick="${slotKey}" class="dropzone flex w-full flex-col items-center justify-center px-4 py-8 text-center">
          <i data-lucide="file-plus" class="h-5 w-5 text-brand-fill" aria-hidden="true"></i>
          <span class="mt-2 text-sm font-semibold text-ink">Pilih File PDF ${slotKey.toUpperCase()}</span>
          <span class="mt-0.5 text-xs text-muted">atau tarik file ke kotak ini</span>
        </button>
      `;
      bodyEl.querySelector(`[data-pick="${slotKey}"]`).addEventListener("click", () => inputEl.click());
    }
    refreshIcons(bodyEl);
  }

  function assignFile(slotKey, file) {
    if (!file) return;
    if (!isPdfFile(file)) {
      renderStatusBanner(errorEl, { type: "error", title: "File ditolak", detail: "Hanya file PDF (.pdf) yang dapat dibandingkan.", dismissible: true });
      return;
    }
    renderStatusBanner(errorEl, null);
    if (slotKey === "a") fileA = file;
    else fileB = file;
    renderSlot("a", fileA, bodyA, inputA);
    renderSlot("b", fileB, bodyB, inputB);
    runBtn.disabled = !(fileA && fileB) || isProcessing;
  }

  ["a", "b"].forEach((slotKey) => {
    const card = container.querySelector(`[data-slot="${slotKey}"]`);
    card.addEventListener("dragover", (event) => {
      event.preventDefault();
      card.classList.add("border-brand");
    });
    card.addEventListener("dragleave", () => card.classList.remove("border-brand"));
    card.addEventListener("drop", (event) => {
      event.preventDefault();
      card.classList.remove("border-brand");
      assignFile(slotKey, event.dataTransfer?.files?.[0]);
    });
  });

  inputA.addEventListener("change", () => {
    assignFile("a", inputA.files?.[0]);
    inputA.value = "";
  });

  inputB.addEventListener("change", () => {
    assignFile("b", inputB.files?.[0]);
    inputB.value = "";
  });

  function renderDiff() {
    if (!lastDiff) return;
    const rows = onlyChanges ? lastDiff.diff.filter((item) => item.type !== "equal") : lastDiff.diff;

    container.querySelectorAll("[data-diff-filter]").forEach((btn) => {
      const isActive = (btn.getAttribute("data-diff-filter") === "changes") === onlyChanges;
      btn.setAttribute("aria-pressed", String(isActive));
    });

    if (lastDiff.summary.identical) {
      diffListEl.innerHTML = `
        <div class="p-8 text-center font-sans">
          <p class="text-sm font-semibold text-[#1E7E34]">Isi teks kedua dokumen identik</p>
          <p class="mt-1 text-xs text-muted">Tidak ditemukan perbedaan teks di antara kedua file PDF.</p>
        </div>
      `;
      return;
    }

    if (rows.length === 0) {
      diffListEl.innerHTML = `<p class="p-6 text-center font-sans text-sm text-muted">Tidak ada baris yang cocok dengan filter ini.</p>`;
      return;
    }

    diffListEl.innerHTML = rows
      .map((item) => {
        if (item.type === "insert") {
          return `<div class="border-b border-[#E9ECEF] bg-[#EEF8F0] px-4 py-1 text-[#1E7E34]"><span class="mr-2 select-none font-bold">+</span>${escapeHtml(item.text)}</div>`;
        }
        if (item.type === "delete") {
          return `<div class="border-b border-[#E9ECEF] bg-[#FDF2F2] px-4 py-1 text-[#DC3545]"><span class="mr-2 select-none font-bold">-</span>${escapeHtml(item.text)}</div>`;
        }
        return `<div class="border-b border-[#F1F3F5] px-4 py-1 text-muted"><span class="mr-2 select-none">&nbsp;</span>${escapeHtml(item.text)}</div>`;
      })
      .join("");
  }

  async function runCompare() {
    if (!fileA || !fileB || isProcessing) return;
    isProcessing = true;
    runBtn.disabled = true;
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, {
      label: "Mengunggah kedua dokumen...",
      detail: `${fileA.name} & ${fileB.name}`,
      percent: 0
    });

    try {
      const form = new FormData();
      form.append("file_a", fileA);
      form.append("file_b", fileB);

      const { data } = await postFormForJson("/api/pdf/compare", form, {
        onUploadProgress: ({ loaded, total, percent }) => {
          renderProgressPanel(progressEl, {
            label: "Mengunggah kedua dokumen...",
            detail: `${formatBytes(loaded)} / ${formatBytes(total)}`,
            percent
          });
        },
        onProcessing: () => {
          renderProgressPanel(progressEl, {
            label: "Membandingkan teks dokumen...",
            detail: "Menganalisis baris yang ditambah dan dihapus"
          });
        }
      });

      lastDiff = data;
      renderProgressPanel(progressEl, null);
      pickerEl.classList.add("hidden");
      resultWrap.classList.remove("hidden");
      workspaceView?.setAttribute("data-has-files", "true");

      namesEl.textContent = `${data.file_a.name} vs ${data.file_b.name}`;
      subEl.textContent = `A: ${data.file_a.pages} hal | B: ${data.file_b.pages} hal`;

      statsEl.innerHTML = `
        <div class="flex items-center justify-between rounded-sm border border-[#DEE2E6] bg-subtle px-3 py-2">
          <dt class="text-muted">Status</dt>
          <dd class="font-semibold text-ink">${data.summary.identical ? "Identik" : "Ada Perbedaan"}</dd>
        </div>
        <div class="flex items-center justify-between rounded-sm border border-[#28A745]/40 bg-[#EEF8F0] px-3 py-2">
          <dt class="text-[#1E7E34]">Baris Ditambahkan (+)</dt>
          <dd class="font-mono-tech font-semibold text-[#1E7E34]">${data.summary.added}</dd>
        </div>
        <div class="flex items-center justify-between rounded-sm border border-[#DC3545]/40 bg-[#FDF2F2] px-3 py-2">
          <dt class="text-[#DC3545]">Baris Dihapus (-)</dt>
          <dd class="font-mono-tech font-semibold text-[#DC3545]">${data.summary.removed}</dd>
        </div>
        <div class="flex items-center justify-between rounded-sm border border-[#DEE2E6] bg-subtle px-3 py-2">
          <dt class="text-muted">Baris Sama</dt>
          <dd class="font-mono-tech font-medium text-ink">${data.summary.unchanged}</dd>
        </div>
      `;

      renderDiff();
      showToast("Perbandingan PDF selesai.", "success");
    } catch (err) {
      renderProgressPanel(progressEl, null);
      renderStatusBanner(errorEl, {
        type: "error",
        title: "Perbandingan gagal",
        detail: err?.message || "Pastikan kedua file PDF tidak terkunci kata sandi.",
        dismissible: true
      });
    } finally {
      isProcessing = false;
      runBtn.disabled = !(fileA && fileB);
    }
  }

  function resetAll() {
    fileA = null;
    fileB = null;
    lastDiff = null;
    onlyChanges = false;
    resultWrap.classList.add("hidden");
    pickerEl.classList.remove("hidden");
    workspaceView?.setAttribute("data-has-files", "false");
    renderStatusBanner(errorEl, null);
    renderProgressPanel(progressEl, null);
    renderSlot("a", null, bodyA, inputA);
    renderSlot("b", null, bodyB, inputB);
    runBtn.disabled = true;
  }

  container.querySelectorAll("[data-diff-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onlyChanges = btn.getAttribute("data-diff-filter") === "changes";
      renderDiff();
    });
  });

  container.querySelector("[data-cmp2-reset]").addEventListener("click", resetAll);
  runBtn.addEventListener("click", runCompare);

  renderSlot("a", null, bodyA, inputA);
  renderSlot("b", null, bodyB, inputB);

  return () => {
    fileA = null;
    fileB = null;
    lastDiff = null;
  };
}
