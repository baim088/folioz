import { mountMergeTool } from "/static/tools/merge.js";
import { mountSplitTool } from "/static/tools/split.js";
import { mountOrganizeTool } from "/static/tools/organize.js";
import { mountImg2PdfTool } from "/static/tools/img2pdf.js";
import { mountPdf2ImgTool } from "/static/tools/pdf2img.js";

const PDFJS_WORKER_SRC = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";

export const TOOL_REGISTRY = [
  {
    id: "merge",
    code: "F-01",
    category: "PDF Dasar",
    name: "Merge PDF",
    shortName: "Merge PDF",
    icon: "files",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    execution: "Client-Side",
    description: "Gabungkan beberapa file PDF menjadi satu dokumen berurutan tanpa mengunggah file ke server.",
    keywords: ["gabung", "merge", "satukan", "combine", "pdf"],
    mount: mountMergeTool
  },
  {
    id: "split",
    code: "F-02",
    category: "PDF Dasar",
    name: "Split, Extract & Remove",
    shortName: "Split & Extract",
    icon: "scissors",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    execution: "Client-Side",
    description: "Ekstrak halaman tertentu, hapus halaman yang tidak diperlukan, atau pecah PDF ke dalam arsip ZIP.",
    keywords: ["split", "extract", "remove", "hapus", "pisah", "halaman", "pdf"],
    mount: mountSplitTool
  },
  {
    id: "organize",
    code: "F-03",
    category: "PDF Dasar",
    name: "Organize & Rotate PDF",
    shortName: "Organize & Rotate",
    icon: "layout-grid",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    execution: "Client-Side",
    description: "Atur ulang urutan halaman, putar sudut halaman, atau hapus halaman dengan pratinjau langsung.",
    keywords: ["organize", "rotate", "putar", "urut", "susun", "thumbnail", "pdf"],
    mount: mountOrganizeTool
  },
  {
    id: "img2pdf",
    code: "F-09",
    category: "Konversi",
    name: "Image ke PDF",
    shortName: "Image ke PDF",
    icon: "image-plus",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    execution: "Client-Side",
    description: "Ubah gambar JPG, PNG, atau WebP menjadi satu file PDF. Mendukung drag-and-drop dan paste Ctrl+V.",
    keywords: ["image", "gambar", "jpg", "png", "webp", "pdf", "konversi", "paste"],
    mount: mountImg2PdfTool
  },
  {
    id: "pdf2img",
    code: "F-10",
    category: "Konversi",
    name: "PDF ke Image",
    shortName: "PDF ke Image",
    icon: "images",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    execution: "Client-Side",
    description: "Render halaman PDF menjadi gambar JPG atau PNG dengan pilihan DPI dan unduh massal dalam ZIP.",
    keywords: ["pdf", "image", "jpg", "png", "dpi", "zip", "render", "konversi"],
    mount: mountPdf2ImgTool
  }
];

const UPCOMING_TOOLS = [
  {
    code: "F-06",
    phase: "Fase 2",
    category: "PDF Menengah",
    name: "Compress PDF",
    icon: "minimize-2",
    description: "Perkecil ukuran PDF dengan 3 preset kompresi (Ghostscript/pikepdf) dan perbandingan ukuran."
  },
  {
    code: "F-07",
    phase: "Fase 2",
    category: "PDF Menengah",
    name: "Protect & Unlock PDF",
    icon: "lock",
    description: "Tambahkan kata sandi pada dokumen PDF atau buka proteksi PDF dengan password yang sah."
  },
  {
    code: "F-04/05",
    phase: "Fase 2",
    category: "PDF Dasar",
    name: "Watermark, Page Numbers & Sign",
    icon: "pen-tool",
    description: "Sisipkan watermark teks/logo, nomor halaman, crop margin, dan tanda tangan PNG transparan."
  },
  {
    code: "F-11..16",
    phase: "Fase 3",
    category: "Konversi & Image",
    name: "PDF ke MD/Word/Excel & Image HD",
    icon: "file-spreadsheet",
    description: "Ekspor PDF ke Markdown, DOCX, XLSX, ekstrak gambar, resize/convert, serta AI Upscaler Image HD."
  }
];

let activeRoute = "home";
let activeCleanup = null;
let selectedCategory = "Semua";
let searchQuery = "";
let pdfJsConfigured = false;
let lastFocusedBeforeDrawer = null;

export function refreshIcons(root = document) {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons({ root });
  }
}

export function ensurePdfLib() {
  if (!window.PDFLib) {
    throw new Error("Library pdf-lib belum selesai dimuat. Periksa koneksi internet untuk memuat CDN lalu muat ulang halaman.");
  }
  return window.PDFLib;
}

export function ensurePdfJs() {
  if (!window.pdfjsLib) {
    throw new Error("Library pdf.js belum selesai dimuat. Periksa koneksi internet untuk memuat CDN lalu muat ulang halaman.");
  }
  if (!pdfJsConfigured) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;
    pdfJsConfigured = true;
  }
  return window.pdfjsLib;
}

export function ensureJsZip() {
  if (!window.JSZip) {
    throw new Error("Library JSZip belum selesai dimuat. Periksa koneksi internet untuk memuat CDN lalu muat ulang halaman.");
  }
  return window.JSZip;
}

export function isPdfFile(file) {
  return Boolean(file) && (file.type === "application/pdf" || /\.pdf$/i.test(file.name || ""));
}

export function isImageFile(file) {
  return (
    Boolean(file) &&
    (["image/jpeg", "image/png", "image/webp"].includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name || ""))
  );
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[idx]}`;
}

export function sanitizeFilename(raw, fallback, requiredExtension = "") {
  const cleaned = (raw || "")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\.+/, "");
  let base = cleaned || fallback;
  if (requiredExtension && !base.toLowerCase().endsWith(requiredExtension.toLowerCase())) {
    base += requiredExtension;
  }
  return base;
}

export function stripExtension(filename) {
  return String(filename || "dokumen").replace(/\.[^/.]+$/, "");
}

export function moveArrayItem(list, fromIndex, toIndex) {
  if (toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) return false;
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  return true;
}

export function bindDragReorder(container, selector, indexAttr, onMove) {
  let draggedIndex = null;
  container.querySelectorAll(selector).forEach((el) => {
    const idx = Number(el.getAttribute(indexAttr));
    el.addEventListener("dragstart", () => {
      draggedIndex = idx;
      el.classList.add("opacity-60");
    });
    el.addEventListener("dragend", () => {
      draggedIndex = null;
      el.classList.remove("opacity-60");
    });
    el.addEventListener("dragover", (event) => {
      event.preventDefault();
      el.classList.add("border-brand");
    });
    el.addEventListener("dragleave", () => {
      el.classList.remove("border-brand");
    });
    el.addEventListener("drop", (event) => {
      event.preventDefault();
      el.classList.remove("border-brand");
      if (draggedIndex !== null && draggedIndex !== idx) {
        onMove(draggedIndex, idx);
      }
    });
  });
}

export function releaseCanvas(canvas) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

export async function canvasToBlob(canvas, mime = "image/png", quality) {
  try {
    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Gagal mengekspor gambar dari canvas."))),
        mime,
        quality
      );
    });
  } finally {
    releaseCanvas(canvas);
  }
}

export function revokeObjectUrls(urls) {
  for (const url of urls || []) {
    if (url) URL.revokeObjectURL(url);
  }
}

export function parsePageRanges(input, maxPages) {
  const trimmed = String(input || "").trim();
  if (!trimmed) {
    return { pages: [], error: "Masukkan nomor atau rentang halaman, misalnya 1-3, 5." };
  }
  if (!Number.isInteger(maxPages) || maxPages < 1) {
    return { pages: [], error: "Jumlah halaman dokumen tidak valid." };
  }

  const parts = trimmed.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) {
    return { pages: [], error: "Format rentang halaman kosong." };
  }

  const result = [];
  const seen = new Set();

  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const pageNum = Number(part);
      if (pageNum < 1 || pageNum > maxPages) {
        return { pages: [], error: `Halaman ${pageNum} di luar batas dokumen (1 sampai ${maxPages}).` };
      }
      if (!seen.has(pageNum)) {
        seen.add(pageNum);
        result.push(pageNum);
      }
      continue;
    }

    const match = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!match) {
      return { pages: [], error: `Format "${part}" tidak dikenali. Gunakan angka atau rentang seperti 1-3, 5.` };
    }

    const start = Number(match[1]);
    const end = Number(match[2]);
    if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
      return { pages: [], error: `Rentang "${part}" melebihi jumlah halaman dokumen (1 sampai ${maxPages}).` };
    }
    if (start > end) {
      return { pages: [], error: `Rentang "${part}" terbalik. Angka awal harus lebih kecil atau sama dengan angka akhir.` };
    }

    for (let page = start; page <= end; page += 1) {
      if (!seen.has(page)) {
        seen.add(page);
        result.push(page);
      }
    }
  }

  return { pages: result, error: null };
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function showToast(message, type = "info") {
  const region = document.getElementById("toast-region");
  if (!region) return;

  const palette = {
    info: { border: "border-[#DEE2E6]", icon: "info", iconClass: "text-brand-fill" },
    success: { border: "border-[#28A745]", icon: "check-circle-2", iconClass: "text-[#1E7E34]" },
    error: { border: "border-[#DC3545]", icon: "alert-circle", iconClass: "text-[#DC3545]" }
  }[type] || { border: "border-[#DEE2E6]", icon: "info", iconClass: "text-brand-fill" };

  const toast = document.createElement("div");
  toast.className = `pointer-events-auto flex items-start gap-2.5 rounded-sm border ${palette.border} bg-surface px-3.5 py-3 text-sm text-ink shadow-[0_2px_8px_rgba(0,0,0,0.08)] view-fade`;
  toast.innerHTML = `
    <i data-lucide="${palette.icon}" class="mt-0.5 h-4 w-4 shrink-0 ${palette.iconClass}" aria-hidden="true"></i>
    <p class="flex-1 text-sm leading-snug">${escapeHtml(message)}</p>
    <button type="button" class="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-sm text-muted hover:bg-subtle hover:text-ink" aria-label="Tutup notifikasi">
      <i data-lucide="x" class="h-3.5 w-3.5" aria-hidden="true"></i>
    </button>
  `;

  const removeToast = () => {
    if (toast.isConnected) toast.remove();
  };
  toast.querySelector("button").addEventListener("click", removeToast);

  region.appendChild(toast);
  refreshIcons(toast);
  window.setTimeout(removeToast, 4200);
}

export function renderStatusBanner(container, state) {
  if (!container) return;
  if (!state) {
    container.innerHTML = "";
    return;
  }

  const styles = {
    error: {
      wrapper: "border-[#DC3545] bg-[#FDF2F2] text-[#212529]",
      icon: "alert-circle",
      iconClass: "text-[#DC3545]",
      role: "alert"
    },
    warning: {
      wrapper: "border-[#FFC107] bg-[#FFF8E1] text-[#856404]",
      icon: "alert-triangle",
      iconClass: "text-[#856404]",
      role: "status"
    },
    success: {
      wrapper: "border-[#28A745] bg-[#EEF8F0] text-[#1E7E34]",
      icon: "check-circle-2",
      iconClass: "text-[#1E7E34]",
      role: "status"
    }
  }[state.type || "error"];

  container.innerHTML = `
    <div role="${styles.role}" class="flex items-start gap-3 rounded-sm border px-4 py-3 text-sm ${styles.wrapper}">
      <i data-lucide="${styles.icon}" class="mt-0.5 h-4 w-4 shrink-0 ${styles.iconClass}" aria-hidden="true"></i>
      <div class="min-w-0 flex-1">
        <p class="font-semibold">${escapeHtml(state.title)}</p>
        ${state.detail ? `<p class="mt-0.5 text-sm">${escapeHtml(state.detail)}</p>` : ""}
      </div>
      ${state.dismissible ? `
        <button type="button" data-dismiss-banner class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:bg-black/5" aria-label="Tutup pesan">
          <i data-lucide="x" class="h-4 w-4" aria-hidden="true"></i>
        </button>
      ` : ""}
    </div>
  `;

  if (state.dismissible) {
    container.querySelector("[data-dismiss-banner]")?.addEventListener("click", () => {
      container.innerHTML = "";
    });
  }
  refreshIcons(container);
}

export function renderProgressPanel(container, state) {
  if (!container) return;
  if (!state) {
    container.innerHTML = "";
    return;
  }

  const pct = Number.isFinite(state.percent) ? Math.max(0, Math.min(100, Math.round(state.percent))) : null;
  container.innerHTML = `
    <div role="status" aria-live="polite" class="folioz-card p-5">
      <div class="flex items-center justify-between gap-3">
        <p class="text-sm font-semibold text-ink">${escapeHtml(state.label || "Memproses file...")}</p>
        ${pct !== null ? `<span class="font-mono-tech text-xs font-medium text-muted">${pct}%</span>` : ""}
      </div>
      ${state.detail ? `<p class="mt-1 text-xs text-muted">${escapeHtml(state.detail)}</p>` : ""}
      <div class="mt-3 h-2 w-full overflow-hidden rounded-sm bg-[#E9ECEF]">
        ${pct !== null
          ? `<div class="h-full bg-brand-fill transition-[width] duration-200 ease-out" style="width: ${pct}%"></div>`
          : `<div class="skeleton-shimmer h-full w-full"></div>`
        }
      </div>
    </div>
  `;
}

export function renderResultPanel(container, config) {
  if (!container) return;
  if (!config) {
    container.innerHTML = "";
    return;
  }

  const metaHtml = (config.metaItems || [])
    .map((item) => `
      <div class="rounded-sm border border-[#DEE2E6] bg-subtle px-3 py-2">
        <dt class="text-xs text-muted-neutral">${escapeHtml(item.label)}</dt>
        <dd class="font-mono-tech mt-0.5 text-sm font-medium text-ink">${escapeHtml(item.value)}</dd>
      </div>
    `)
    .join("");

  container.innerHTML = `
    <section aria-label="Hasil proses" class="folioz-card border-[#28A745] p-5 view-fade">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="flex items-start gap-3">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#EEF8F0] text-[#1E7E34]">
            <i data-lucide="check-circle-2" class="h-5 w-5" aria-hidden="true"></i>
          </div>
          <div>
            <h2 class="text-base font-semibold text-ink">${escapeHtml(config.title)}</h2>
            ${config.subtitle ? `<p class="mt-0.5 text-sm text-muted">${escapeHtml(config.subtitle)}</p>` : ""}
          </div>
        </div>
      </div>
      ${metaHtml ? `<dl class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">${metaHtml}</dl>` : ""}
      <div class="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" data-result-download class="btn-primary">
          <i data-lucide="download" class="h-4 w-4" aria-hidden="true"></i>
          <span>${escapeHtml(config.downloadLabel || "Unduh Hasil")}</span>
        </button>
        ${config.onReset ? `
          <button type="button" data-result-reset class="btn-secondary">
            <i data-lucide="rotate-ccw" class="h-4 w-4" aria-hidden="true"></i>
            <span>${escapeHtml(config.resetLabel || "Proses File Lain")}</span>
          </button>
        ` : ""}
      </div>
    </section>
  `;

  container.querySelector("[data-result-download]")?.addEventListener("click", config.onDownload);
  if (config.onReset) {
    container.querySelector("[data-result-reset]")?.addEventListener("click", config.onReset);
  }
  refreshIcons(container);
}

export function renderFileSummaryCard(container, config) {
  if (!container) return;
  if (!config) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = `
    <div class="folioz-card flex flex-wrap items-center justify-between gap-3 p-4">
      <div class="flex min-w-0 items-center gap-3">
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-[#DEE2E6] bg-subtle text-brand-fill">
          <i data-lucide="${escapeHtml(config.icon || "file-text")}" class="h-5 w-5" aria-hidden="true"></i>
        </div>
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-ink" title="${escapeHtml(config.filename)}">${escapeHtml(config.filename)}</p>
          <p class="font-mono-tech text-xs text-muted">${escapeHtml(config.meta)}</p>
        </div>
      </div>
      ${config.onAction ? `
        <button type="button" data-summary-action class="btn-ghost btn-ghost-danger text-sm">
          <i data-lucide="trash-2" class="h-4 w-4" aria-hidden="true"></i>
          <span>${escapeHtml(config.actionLabel || "Ganti File")}</span>
        </button>
      ` : ""}
    </div>
  `;

  if (config.onAction) {
    container.querySelector("[data-summary-action]")?.addEventListener("click", config.onAction);
  }
  refreshIcons(container);
}

export function renderOrderItemControls({ index, total, label }) {
  const safeLabel = escapeHtml(label);
  return `
    <div class="flex shrink-0 items-center gap-1">
      <button
        type="button"
        data-order-action="up"
        data-idx="${index}"
        class="btn-ghost"
        ${index === 0 ? "disabled" : ""}
        aria-label="Pindahkan ${safeLabel} ke atas"
        title="Naikkan urutan"
      >
        <i data-lucide="arrow-up" class="h-4 w-4" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        data-order-action="down"
        data-idx="${index}"
        class="btn-ghost"
        ${index === total - 1 ? "disabled" : ""}
        aria-label="Pindahkan ${safeLabel} ke bawah"
        title="Turunkan urutan"
      >
        <i data-lucide="arrow-down" class="h-4 w-4" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        data-order-action="remove"
        data-idx="${index}"
        class="btn-ghost btn-ghost-danger"
        aria-label="Hapus ${safeLabel}"
        title="Hapus item"
      >
        <i data-lucide="x" class="h-4 w-4" aria-hidden="true"></i>
      </button>
    </div>
  `;
}

export function bindOrderItemControls(container, { onMove, onRemove }) {
  container.querySelectorAll("button[data-order-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-idx"));
      const action = btn.getAttribute("data-order-action");
      if (action === "up") onMove(idx, idx - 1);
      if (action === "down") onMove(idx, idx + 1);
      if (action === "remove") onRemove(idx);
    });
  });
}

export function createDropzone(container, options) {
  const {
    accept = "",
    multiple = false,
    title = "Tarik dan lepas file ke sini",
    subtitle = "atau pilih file dari perangkat Anda",
    buttonLabel = "Pilih File",
    hint = "",
    enablePaste = false,
    maxFileSizeBytes = null,
    validateFile = () => true,
    onFiles,
    onError
  } = options;

  const inputId = `dz-input-${Math.random().toString(36).slice(2, 9)}`;
  let compact = false;

  function render() {
    if (compact) {
      container.innerHTML = `
        <div data-dz-area class="dropzone flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <i data-lucide="upload" class="h-4 w-4 shrink-0 text-brand-fill" aria-hidden="true"></i>
            <p class="text-sm text-ink">
              ${escapeHtml(multiple ? "Tarik file tambahan ke sini" : "Tarik file lain untuk mengganti")}
              ${enablePaste ? '<span class="text-muted"> atau tekan Ctrl+V</span>' : ""}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <input id="${inputId}" type="file" class="sr-only" ${accept ? `accept="${escapeHtml(accept)}"` : ""} ${multiple ? "multiple" : ""}>
            <button type="button" data-dz-trigger class="btn-secondary text-sm">
              <i data-lucide="folder-open" class="h-4 w-4" aria-hidden="true"></i>
              <span>${escapeHtml(multiple ? "Tambah File" : "Ganti File")}</span>
            </button>
          </div>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div data-dz-area class="dropzone flex flex-col items-center justify-center px-6 py-10 text-center sm:py-12">
          <div class="flex h-12 w-12 items-center justify-center rounded-sm border border-[#DEE2E6] bg-surface text-brand-fill">
            <i data-lucide="upload-cloud" class="h-6 w-6" aria-hidden="true"></i>
          </div>
          <h2 class="mt-4 text-base font-semibold text-ink">${escapeHtml(title)}</h2>
          <p class="mt-1 max-w-md text-sm text-muted-neutral">${escapeHtml(subtitle)}</p>
          <input id="${inputId}" type="file" class="sr-only" ${accept ? `accept="${escapeHtml(accept)}"` : ""} ${multiple ? "multiple" : ""}>
          <button type="button" data-dz-trigger class="btn-primary mt-5">
            <i data-lucide="folder-open" class="h-4 w-4" aria-hidden="true"></i>
            <span>${escapeHtml(buttonLabel)}</span>
          </button>
          ${hint ? `<p class="font-mono-tech mt-4 text-xs text-muted-neutral">${escapeHtml(hint)}</p>` : ""}
        </div>
      `;
    }

    bindAreaEvents();
    refreshIcons(container);
  }

  function handleFileList(fileList) {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const valid = [];
    const invalidType = [];
    const emptyFiles = [];
    const oversized = [];

    for (const file of incoming) {
      const label = file.name || "file tidak dikenal";
      if (!validateFile(file)) {
        invalidType.push(label);
      } else if (file.size === 0) {
        emptyFiles.push(label);
      } else if (maxFileSizeBytes && file.size > maxFileSizeBytes) {
        oversized.push(`${label} (${formatBytes(file.size)})`);
      } else {
        valid.push(file);
      }
    }

    const errors = [];
    if (invalidType.length > 0) errors.push(`Format tidak didukung: ${invalidType.join(", ")}.`);
    if (emptyFiles.length > 0) errors.push(`File kosong (0 B): ${emptyFiles.join(", ")}.`);
    if (oversized.length > 0) errors.push(`Melebihi batas ${formatBytes(maxFileSizeBytes)}: ${oversized.join(", ")}.`);

    if (errors.length > 0 && typeof onError === "function") {
      onError(errors.join(" "));
    }

    if (valid.length > 0 && typeof onFiles === "function") {
      onFiles(multiple ? valid : [valid[0]]);
    }
  }

  function bindAreaEvents() {
    const area = container.querySelector("[data-dz-area]");
    const input = container.querySelector(`#${inputId}`);
    const trigger = container.querySelector("[data-dz-trigger]");
    if (!area || !input || !trigger) return;

    trigger.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      handleFileList(input.files);
      input.value = "";
    });

    let dragDepth = 0;
    area.addEventListener("dragenter", (event) => {
      event.preventDefault();
      dragDepth += 1;
      area.classList.add("is-dragover");
    });

    area.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    });

    area.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) area.classList.remove("is-dragover");
    });

    area.addEventListener("drop", (event) => {
      event.preventDefault();
      dragDepth = 0;
      area.classList.remove("is-dragover");
      handleFileList(event.dataTransfer?.files);
    });
  }

  function handlePaste(event) {
    if (!enablePaste) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const pastedFiles = Array.from(event.clipboardData?.items || [])
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter(Boolean);

    if (pastedFiles.length > 0) {
      event.preventDefault();
      handleFileList(pastedFiles);
    }
  }

  if (enablePaste) {
    window.addEventListener("paste", handlePaste);
  }

  render();

  return {
    setCompact(nextCompact) {
      if (compact === nextCompact) return;
      compact = nextCompact;
      render();
    },
    destroy() {
      if (enablePaste) {
        window.removeEventListener("paste", handlePaste);
      }
    }
  };
}

function renderNavigation() {
  const topNav = document.getElementById("top-nav-links");
  const mobileNav = document.getElementById("mobile-nav-links");

  if (topNav) {
    topNav.innerHTML = TOOL_REGISTRY.map((tool) => `
      <a
        href="#${tool.id}"
        class="top-nav-link"
        ${activeRoute === tool.id ? 'aria-current="page"' : ""}
      >${escapeHtml(tool.shortName)}</a>
    `).join("");
  }

  if (mobileNav) {
    mobileNav.innerHTML = TOOL_REGISTRY.map((tool) => `
      <a
        href="#${tool.id}"
        data-mobile-nav-item
        ${activeRoute === tool.id ? 'aria-current="page"' : ""}
        class="flex min-h-[44px] items-center gap-2.5 rounded-sm px-3 py-2 text-sm no-underline ${
          activeRoute === tool.id
            ? "bg-brand-tint font-semibold text-brand-dark"
            : "font-medium text-ink hover:bg-subtle"
        }"
      >
        <i data-lucide="${tool.icon}" class="h-4 w-4 shrink-0" aria-hidden="true"></i>
        <span>${escapeHtml(tool.name)}</span>
      </a>
    `).join("");

    mobileNav.querySelectorAll("[data-mobile-nav-item]").forEach((link) => {
      link.addEventListener("click", closeMobileDrawer);
    });
    refreshIcons(mobileNav);
  }
}

function renderHomeCategories() {
  const tabsEl = document.getElementById("home-category-tabs");
  if (!tabsEl) return;

  const categories = ["Semua", ...new Set(TOOL_REGISTRY.map((tool) => tool.category))];
  tabsEl.innerHTML = categories
    .map((category) => `
      <button
        type="button"
        data-category="${escapeHtml(category)}"
        aria-pressed="${String(selectedCategory === category)}"
        class="filter-tab"
      >${escapeHtml(category)}</button>
    `)
    .join("");

  tabsEl.querySelectorAll("[data-category]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedCategory = btn.getAttribute("data-category");
      renderHomeCategories();
      renderHomeGrid();
    });
  });
}

function renderHomeGrid() {
  const gridEl = document.getElementById("home-tools-grid");
  const emptyEl = document.getElementById("home-search-empty");
  const upcomingSection = document.getElementById("home-upcoming-section");
  const upcomingGrid = document.getElementById("home-upcoming-grid");
  if (!gridEl || !emptyEl) return;

  const query = searchQuery.trim().toLowerCase();
  const filtered = TOOL_REGISTRY.filter((tool) => {
    const matchesCategory = selectedCategory === "Semua" || tool.category === selectedCategory;
    if (!matchesCategory) return false;
    if (!query) return true;
    const haystack = [tool.name, tool.category, tool.description, ...tool.keywords].join(" ").toLowerCase();
    return haystack.includes(query);
  });

  if (filtered.length === 0) {
    gridEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
  } else {
    emptyEl.classList.add("hidden");
    gridEl.innerHTML = filtered
      .map((tool) => `
        <a href="#${tool.id}" class="tool-hub-card">
          <div>
            <div class="flex items-center justify-between gap-2">
              <div class="flex h-10 w-10 items-center justify-center rounded-sm ${tool.iconTone}">
                <i data-lucide="${tool.icon}" class="h-5 w-5" aria-hidden="true"></i>
              </div>
              <span class="font-mono-tech text-[11px] font-medium text-muted">${escapeHtml(tool.code)}</span>
            </div>
            <h2 class="mt-4 text-base font-semibold text-ink">${escapeHtml(tool.name)}</h2>
            <p class="mt-1.5 text-sm leading-relaxed text-muted">${escapeHtml(tool.description)}</p>
          </div>
          <div class="mt-4 flex items-center justify-between border-t border-[#DEE2E6] pt-3 text-xs">
            <span class="text-muted">${escapeHtml(tool.category)}</span>
            <span class="font-mono-tech font-medium text-brand-fill">${escapeHtml(tool.execution)}</span>
          </div>
        </a>
      `)
      .join("");
    refreshIcons(gridEl);
  }

  if (upcomingSection && upcomingGrid) {
    const showUpcoming = selectedCategory === "Semua" && !query;
    upcomingSection.classList.toggle("hidden", !showUpcoming);
    if (showUpcoming && upcomingGrid.children.length === 0) {
      upcomingGrid.innerHTML = UPCOMING_TOOLS.map((item) => `
        <div class="tool-hub-card-upcoming" aria-disabled="true">
          <div>
            <div class="flex items-center justify-between gap-2">
              <div class="flex h-10 w-10 items-center justify-center rounded-sm border border-[#DEE2E6] bg-surface text-muted-neutral">
                <i data-lucide="${item.icon}" class="h-5 w-5" aria-hidden="true"></i>
              </div>
              <span class="font-mono-tech rounded-sm border border-[#DEE2E6] bg-surface px-2 py-0.5 text-[11px] font-medium text-muted-neutral">${escapeHtml(item.phase)}</span>
            </div>
            <h3 class="mt-4 text-base font-semibold text-ink">${escapeHtml(item.name)}</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-muted-neutral">${escapeHtml(item.description)}</p>
          </div>
          <div class="mt-4 flex items-center justify-between border-t border-[#DEE2E6] pt-3 text-xs">
            <span>${escapeHtml(item.category)}</span>
            <span class="font-mono-tech">${escapeHtml(item.code)}</span>
          </div>
        </div>
      `).join("");
      refreshIcons(upcomingGrid);
    }
  }
}

function navigateTo(route) {
  const normalized = (route || "home").replace(/^#/, "") || "home";
  const tool = TOOL_REGISTRY.find((entry) => entry.id === normalized);

  if (typeof activeCleanup === "function") {
    activeCleanup();
    activeCleanup = null;
  }

  const homeView = document.getElementById("home-view");
  const workspaceView = document.getElementById("workspace-view");
  const mountEl = document.getElementById("tool-mount");

  if (!tool) {
    activeRoute = "home";
    document.title = "Folioz | Local PDF & Image Toolbox";
    homeView?.classList.remove("hidden");
    workspaceView?.classList.add("hidden");
    if (mountEl) mountEl.innerHTML = "";
    renderNavigation();
    renderHomeCategories();
    renderHomeGrid();
    window.scrollTo({ top: 0 });
    return;
  }

  activeRoute = tool.id;
  document.title = `${tool.name} | Folioz`;
  homeView?.classList.add("hidden");
  workspaceView?.classList.remove("hidden");

  const categoryEl = document.getElementById("tool-category-label");
  const titleEl = document.getElementById("tool-title");
  const descEl = document.getElementById("tool-description");
  const badgeEl = document.getElementById("tool-execution-badge");

  if (categoryEl) categoryEl.textContent = `${tool.category} (${tool.code})`;
  if (titleEl) titleEl.textContent = tool.name;
  if (descEl) descEl.textContent = tool.description;
  if (badgeEl) badgeEl.textContent = tool.execution;

  renderNavigation();

  if (mountEl) {
    mountEl.innerHTML = "";
    activeCleanup = tool.mount(mountEl) || null;
    refreshIcons(mountEl);
  }
  window.scrollTo({ top: 0 });
}

function openMobileDrawer() {
  const drawer = document.getElementById("mobile-nav-drawer");
  const backdrop = document.getElementById("mobile-nav-backdrop");
  const openBtn = document.getElementById("mobile-menu-open");
  const closeBtn = document.getElementById("mobile-menu-close");
  if (!drawer || !backdrop || !openBtn) return;

  lastFocusedBeforeDrawer = document.activeElement;
  drawer.classList.remove("translate-x-full");
  backdrop.classList.remove("hidden");
  openBtn.setAttribute("aria-expanded", "true");
  closeBtn?.focus();
}

function closeMobileDrawer() {
  const drawer = document.getElementById("mobile-nav-drawer");
  const backdrop = document.getElementById("mobile-nav-backdrop");
  const openBtn = document.getElementById("mobile-menu-open");
  if (!drawer || !backdrop || !openBtn) return;

  const wasOpen = openBtn.getAttribute("aria-expanded") === "true";
  drawer.classList.add("translate-x-full");
  backdrop.classList.add("hidden");
  openBtn.setAttribute("aria-expanded", "false");

  if (wasOpen && lastFocusedBeforeDrawer instanceof HTMLElement) {
    lastFocusedBeforeDrawer.focus();
    lastFocusedBeforeDrawer = null;
  }
}

async function checkServerHealth() {
  const dot = document.getElementById("server-status-dot");
  const text = document.getElementById("server-status-text");
  const mobileText = document.getElementById("mobile-server-status");
  if (!dot || !text) return;

  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    if (!response.ok) throw new Error("Health check failed");
    const payload = await response.json();
    if (payload.status === "ok") {
      dot.className = "inline-block h-2 w-2 rounded-full bg-[#28A745]";
      text.textContent = "127.0.0.1 aktif";
      if (mobileText) mobileText.textContent = "Server lokal aktif (127.0.0.1).";
      return;
    }
    throw new Error("Unexpected status");
  } catch {
    dot.className = "inline-block h-2 w-2 rounded-full bg-[#FFC107]";
    text.textContent = "Mode browser";
    if (mobileText) mobileText.textContent = "Mode browser (backend tidak merespons).";
  }
}

function bindShellControls() {
  const openBtn = document.getElementById("mobile-menu-open");
  const closeBtn = document.getElementById("mobile-menu-close");
  const backdrop = document.getElementById("mobile-nav-backdrop");
  const searchInput = document.getElementById("home-tool-search");
  const searchReset = document.getElementById("home-search-reset");

  openBtn?.addEventListener("click", openMobileDrawer);
  closeBtn?.addEventListener("click", closeMobileDrawer);
  backdrop?.addEventListener("click", closeMobileDrawer);
  document.querySelectorAll("#mobile-nav-drawer [data-mobile-nav-item]").forEach((el) => {
    el.addEventListener("click", closeMobileDrawer);
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMobileDrawer();
    }
  });

  searchInput?.addEventListener("input", () => {
    searchQuery = searchInput.value;
    renderHomeGrid();
  });

  searchReset?.addEventListener("click", () => {
    selectedCategory = "Semua";
    searchQuery = "";
    if (searchInput) {
      searchInput.value = "";
      searchInput.focus();
    }
    renderHomeCategories();
    renderHomeGrid();
  });

  window.addEventListener("hashchange", () => {
    navigateTo(window.location.hash);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  bindShellControls();
  refreshIcons(document);
  navigateTo(window.location.hash || "#home");
  checkServerHealth();
});
