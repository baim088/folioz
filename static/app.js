import { mountMergeTool } from "/static/tools/merge.js";
import { mountExtractTool, mountRemoveTool, mountSplitTool } from "/static/tools/split.js";
import { mountOrganizeTool, mountRotateTool } from "/static/tools/organize.js";
import { mountImg2PdfTool } from "/static/tools/img2pdf.js";
import { mountPdf2ImgTool } from "/static/tools/pdf2img.js";
import { mountCompressTool, mountProtectTool, mountUnlockTool } from "/static/tools/pdf-backend.js";
import { mountWatermarkTool } from "/static/tools/watermark.js";
import { mountPageNumbersTool } from "/static/tools/page-numbers.js";
import { mountCropTool } from "/static/tools/crop.js";
import { mountSignTool } from "/static/tools/sign.js";
import { mountCompareTool } from "/static/tools/compare.js";
import {
  mountExtractImagesTool,
  mountPdfToExcelTool,
  mountPdfToMdTool,
  mountPdfToWordTool
} from "/static/tools/pdf-convert.js";
import {
  mountCompressImageTool,
  mountConvertImageTool,
  mountImageHdTool,
  mountResizeImageTool
} from "/static/tools/image-tools.js";

const PDFJS_WORKER_SRC = "/static/vendor/pdf.worker.min.js";
const THEME_STORAGE_KEY = "folioz-theme";

const CATEGORY_ORDER = ["Atur PDF", "Konversi", "Edit PDF", "Optimasi & Keamanan", "Gambar"];
const NAV_FEATURED_IDS = ["merge", "split", "compress", "pdf-to-docx", "img2pdf"];

export const TOOL_REGISTRY = [
  {
    id: "merge",
    category: "Atur PDF",
    name: "Merge PDF",
    icon: "files",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    description: "Gabungkan beberapa file PDF menjadi satu dokumen sesuai urutan yang diinginkan.",
    keywords: ["gabung", "merge", "satukan", "combine", "pdf"],
    mount: mountMergeTool
  },
  {
    id: "compress",
    category: "Optimasi & Keamanan",
    name: "Compress PDF",
    icon: "minimize-2",
    iconTone: "bg-[#FFF8E1] text-[#856404]",
    description: "Kecilkan ukuran file PDF agar lebih mudah disimpan dan dibagikan.",
    keywords: ["compress", "kompres", "kecilkan", "ukuran", "hemat", "pdf"],
    mount: mountCompressTool
  },
  {
    id: "split",
    category: "Atur PDF",
    name: "Split PDF",
    icon: "scissors",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    description: "Pecah satu file PDF menjadi beberapa dokumen terpisah sesuai kebutuhan.",
    keywords: ["split", "pisah", "pecah", "potong", "zip", "pdf"],
    mount: mountSplitTool
  },
  {
    id: "img2pdf",
    category: "Konversi",
    name: "Image to PDF",
    icon: "image-plus",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Ubah satu atau beberapa gambar menjadi file PDF yang rapi.",
    keywords: ["image", "gambar", "jpg", "png", "webp", "pdf", "konversi", "paste"],
    mount: mountImg2PdfTool
  },
  {
    id: "pdf-to-docx",
    category: "Konversi",
    name: "PDF to Word",
    icon: "file-text",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Ubah file PDF menjadi dokumen Word (.docx) agar mudah diedit.",
    keywords: ["word", "docx", "konversi", "pdf"],
    mount: mountPdfToWordTool
  },
  {
    id: "pdf2img",
    category: "Konversi",
    name: "PDF to Image",
    icon: "images",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Ubah halaman PDF menjadi file gambar JPG atau PNG.",
    keywords: ["pdf", "image", "gambar", "jpg", "png", "dpi", "zip", "konversi"],
    mount: mountPdf2ImgTool
  },
  {
    id: "rotate",
    category: "Atur PDF",
    name: "Rotate PDF",
    icon: "rotate-cw",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    description: "Putar posisi halaman PDF yang miring atau terbalik dengan cepat.",
    keywords: ["rotate", "putar", "arah", "orientasi", "pdf"],
    mount: mountRotateTool
  },
  {
    id: "sign",
    category: "Edit PDF",
    name: "Sign PDF",
    icon: "pen-tool",
    iconTone: "bg-[#F1F3F5] text-[#212529]",
    description: "Tambahkan tanda tangan ke halaman PDF dengan unggah gambar atau gores langsung.",
    keywords: ["sign", "tanda tangan", "ttd", "paraf", "pdf"],
    mount: mountSignTool
  },
  {
    id: "remove",
    category: "Atur PDF",
    name: "Remove Pages",
    icon: "file-minus",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    description: "Hapus halaman yang tidak diperlukan dari file PDF Anda.",
    keywords: ["remove", "hapus", "buang", "halaman", "pdf"],
    mount: mountRemoveTool
  },
  {
    id: "extract",
    category: "Atur PDF",
    name: "Extract Pages",
    icon: "file-output",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    description: "Ambil halaman tertentu dari file PDF menjadi dokumen baru.",
    keywords: ["extract", "ambil", "pilih", "halaman", "pdf"],
    mount: mountExtractTool
  },
  {
    id: "organize",
    category: "Atur PDF",
    name: "Organize PDF",
    icon: "layout-grid",
    iconTone: "bg-[#EBF3FF] text-[#0066D6]",
    description: "Susun ulang urutan halaman atau hapus halaman yang tidak diperlukan.",
    keywords: ["organize", "urut", "susun", "atur", "halaman", "thumbnail", "pdf"],
    mount: mountOrganizeTool
  },
  {
    id: "compress-image",
    category: "Gambar",
    name: "Compress Image",
    icon: "minimize-2",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Kecilkan ukuran file gambar agar lebih ringan saat disimpan atau dikirim.",
    keywords: ["compress", "kompres", "kecilkan", "gambar", "jpg", "png", "webp", "paste"],
    mount: mountCompressImageTool
  },
  {
    id: "resize-image",
    category: "Gambar",
    name: "Resize Image",
    icon: "scaling",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Ubah lebar dan tinggi gambar sesuai ukuran yang Anda butuhkan.",
    keywords: ["resize", "ukuran", "dimensi", "piksel", "skala", "gambar", "paste"],
    mount: mountResizeImageTool
  },
  {
    id: "protect",
    category: "Optimasi & Keamanan",
    name: "Protect PDF",
    icon: "lock",
    iconTone: "bg-[#FFF8E1] text-[#856404]",
    description: "Kunci file PDF dengan kata sandi agar tidak dibuka sembarang orang.",
    keywords: ["protect", "kunci", "password", "sandi", "enkripsi", "pdf"],
    mount: mountProtectTool
  },
  {
    id: "unlock",
    category: "Optimasi & Keamanan",
    name: "Unlock PDF",
    icon: "unlock",
    iconTone: "bg-[#FFF8E1] text-[#856404]",
    description: "Hapus kata sandi dari file PDF yang Anda miliki agar mudah dibuka kembali.",
    keywords: ["unlock", "buka", "password", "sandi", "dekripsi", "pdf"],
    mount: mountUnlockTool
  },
  {
    id: "watermark",
    category: "Edit PDF",
    name: "Watermark PDF",
    icon: "stamp",
    iconTone: "bg-[#F1F3F5] text-[#212529]",
    description: "Tambahkan tanda air berupa teks atau logo pada halaman PDF.",
    keywords: ["watermark", "tanda air", "logo", "teks", "stempel", "pdf"],
    mount: mountWatermarkTool
  },
  {
    id: "convert-image",
    category: "Gambar",
    name: "Convert Image",
    icon: "repeat-2",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Ubah format gambar antar JPG, PNG, dan WebP dengan mudah.",
    keywords: ["convert", "konversi", "format", "gambar", "jpg", "png", "webp", "paste"],
    mount: mountConvertImageTool
  },
  {
    id: "page-numbers",
    category: "Edit PDF",
    name: "Page Numbers",
    icon: "hash",
    iconTone: "bg-[#F1F3F5] text-[#212529]",
    description: "Tambahkan nomor halaman otomatis dengan posisi dan format sesuai pilihan.",
    keywords: ["page numbers", "nomor halaman", "halaman", "penomoran", "pdf"],
    mount: mountPageNumbersTool
  },
  {
    id: "pdf-to-xlsx",
    category: "Konversi",
    name: "PDF to Excel",
    icon: "file-spreadsheet",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Ambil tabel dari file PDF menjadi lembar kerja Excel (.xlsx).",
    keywords: ["excel", "xlsx", "tabel", "konversi", "pdf"],
    mount: mountPdfToExcelTool
  },
  {
    id: "crop",
    category: "Edit PDF",
    name: "Crop PDF",
    icon: "crop",
    iconTone: "bg-[#F1F3F5] text-[#212529]",
    description: "Potong bagian tepi halaman PDF agar tampilannya lebih rapi.",
    keywords: ["crop", "potong", "margin", "tepi", "pdf"],
    mount: mountCropTool
  },
  {
    id: "image-hd",
    category: "Gambar",
    name: "Image HD",
    icon: "maximize-2",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Perbesar resolusi dan pertajam detail gambar hingga 2x atau 4x.",
    keywords: ["image hd", "upscale", "hd", "resolusi", "gambar", "paste"],
    mount: mountImageHdTool
  },
  {
    id: "extract-images",
    category: "Konversi",
    name: "Extract Images",
    icon: "image-down",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Ambil semua gambar yang ada di dalam file PDF secara otomatis.",
    keywords: ["extract images", "ambil gambar", "gambar", "zip", "pdf"],
    mount: mountExtractImagesTool
  },
  {
    id: "pdf-to-md",
    category: "Konversi",
    name: "PDF to Markdown",
    icon: "file-code",
    iconTone: "bg-[#EEF8F0] text-[#1E7E34]",
    description: "Ubah isi teks file PDF menjadi format Markdown (.md) atau teks biasa.",
    keywords: ["markdown", "md", "txt", "teks", "konversi", "pdf"],
    mount: mountPdfToMdTool
  },
  {
    id: "compare",
    category: "Edit PDF",
    name: "Compare PDF",
    icon: "git-compare-arrows",
    iconTone: "bg-[#F1F3F5] text-[#212529]",
    description: "Bandingkan perbedaan isi teks antara dua file PDF secara langsung.",
    keywords: ["compare", "bandingkan", "diff", "perbedaan", "pdf"],
    mount: mountCompareTool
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
    throw new Error("Fitur pengolah PDF belum siap. Muat ulang halaman lalu coba lagi.");
  }
  return window.PDFLib;
}

export function ensurePdfJs() {
  if (!window.pdfjsLib) {
    throw new Error("Pratinjau PDF belum siap. Muat ulang halaman lalu coba lagi.");
  }
  if (!pdfJsConfigured) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;
    pdfJsConfigured = true;
  }
  return window.pdfjsLib;
}

export function ensureJsZip() {
  if (!window.JSZip) {
    throw new Error("Fitur unduh ZIP belum siap. Muat ulang halaman lalu coba lagi.");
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
        (blob) => (blob ? resolve(blob) : reject(new Error("Gagal memproses gambar. Coba ulangi lagi."))),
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

export function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight, img });
    img.onerror = () => reject(new Error("File gambar tidak dapat dibuka. Pastikan file tidak rusak."));
    img.src = url;
  });
}

export async function embedAnyImageToPdf(pdfDoc, fileOrBlob, objectUrl, filenameHint = "") {
  const rawBytes = new Uint8Array(await fileOrBlob.arrayBuffer());
  const mime = fileOrBlob.type || "";

  async function rasterizeToPng() {
    const { width, height, img } = await loadImageElement(objectUrl);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const pngBlob = await canvasToBlob(canvas, "image/png");
    return pdfDoc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
  }

  if (mime === "image/jpeg" || /\.jpe?g$/i.test(filenameHint)) {
    try {
      return await pdfDoc.embedJpg(rawBytes);
    } catch {
      return rasterizeToPng();
    }
  }

  if (mime === "image/png" || /\.png$/i.test(filenameHint)) {
    try {
      return await pdfDoc.embedPng(rawBytes);
    } catch {
      return rasterizeToPng();
    }
  }

  // pdf-lib natively supports JPG and PNG, so WebP is rasterized to PNG via Canvas.
  return rasterizeToPng();
}

export async function renderPdfPagePreview(bytes, pageNum = 1, targetWidth = 520) {
  const pdfjsLib = ensurePdfJs();
  let pdfDoc = null;
  try {
    pdfDoc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
    const safePage = Math.max(1, Math.min(pageNum, pdfDoc.numPages));
    const page = await pdfDoc.getPage(safePage);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2, targetWidth / baseViewport.width);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await canvasToBlob(canvas, "image/jpeg", 0.86);

    return {
      url: URL.createObjectURL(blob),
      width: Math.max(1, Math.floor(viewport.width)),
      height: Math.max(1, Math.floor(viewport.height)),
      pageWidthPt: baseViewport.width,
      pageHeightPt: baseViewport.height,
      pageCount: pdfDoc.numPages,
      pageNum: safePage
    };
  } finally {
    if (pdfDoc) await pdfDoc.destroy();
  }
}

function sendFormRequest(url, formData, responseType, callbacks = {}) {
  const { onUploadProgress, onProcessing } = callbacks;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.responseType = responseType;

    xhr.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable || typeof onUploadProgress !== "function") return;
      const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
      onUploadProgress({ loaded: event.loaded, total: event.total, percent });
    });

    xhr.upload.addEventListener("load", () => {
      if (typeof onProcessing === "function") onProcessing();
    });

    xhr.onerror = () => {
      reject(new Error("Tidak dapat terhubung ke server lokal. Pastikan aplikasi Folioz sedang berjalan."));
    };

    xhr.onload = async () => {
      const headers = new Headers();
      const rawHeaders = xhr.getAllResponseHeaders().trim();
      if (rawHeaders) {
        for (const line of rawHeaders.split(/[\r\n]+/)) {
          const sepIdx = line.indexOf(":");
          if (sepIdx > 0) {
            headers.append(line.slice(0, sepIdx).trim(), line.slice(sepIdx + 1).trim());
          }
        }
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        let detail = "Terjadi kendala saat memproses file. Coba ulangi lagi.";
        try {
          const text = responseType === "blob" ? await xhr.response.text() : xhr.responseText;
          const payload = JSON.parse(text);
          if (payload?.detail) detail = String(payload.detail);
        } catch {
          // Keep generic fallback message if response body is not JSON.
        }
        reject(new Error(detail));
        return;
      }

      resolve({ response: xhr.response, responseText: xhr.responseType === "text" ? xhr.responseText : "", headers });
    };

    xhr.send(formData);
  });
}

export async function postFormForFile(url, formData, fallbackFilename = "folioz-output.pdf", callbacks = {}) {
  const { response, headers } = await sendFormRequest(url, formData, "blob", callbacks);
  const disposition = headers.get("content-disposition") || "";
  const match = disposition.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i);
  const filename = match ? decodeURIComponent(match[1].replace(/"$/g, "")) : fallbackFilename;
  return { blob: response, filename, headers };
}

export async function postFormForJson(url, formData, callbacks = {}) {
  const { responseText, headers } = await sendFormRequest(url, formData, "text", callbacks);
  return { data: JSON.parse(responseText), headers };
}

export function parsePageRanges(input, maxPages) {
  const trimmed = String(input || "").trim();
  if (!trimmed) {
    return { pages: [], error: "Masukkan nomor atau rentang halaman, contoh: 1-3, 5." };
  }
  if (!Number.isInteger(maxPages) || maxPages < 1) {
    return { pages: [], error: "Jumlah halaman file tidak valid." };
  }

  const parts = trimmed.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) {
    return { pages: [], error: "Nomor halaman masih kosong." };
  }

  const result = [];
  const seen = new Set();

  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const pageNum = Number(part);
      if (pageNum < 1 || pageNum > maxPages) {
        return { pages: [], error: `Halaman ${pageNum} melebihi jumlah halaman file (1-${maxPages}).` };
      }
      if (!seen.has(pageNum)) {
        seen.add(pageNum);
        result.push(pageNum);
      }
      continue;
    }

    const match = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!match) {
      return { pages: [], error: `Format "${part}" tidak valid. Contoh yang benar: 1-3, 5.` };
    }

    const start = Number(match[1]);
    const end = Number(match[2]);
    if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
      return { pages: [], error: `Rentang "${part}" melebihi jumlah halaman file (1-${maxPages}).` };
    }
    if (start > end) {
      return { pages: [], error: `Rentang "${part}" terbalik. Angka awal harus lebih kecil dari angka akhir.` };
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
    <button type="button" class="-my-1.5 -mr-1.5 ml-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-muted hover:bg-subtle hover:text-ink" aria-label="Tutup notifikasi">
      <i data-lucide="x" class="h-4 w-4" aria-hidden="true"></i>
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
        <button type="button" data-dismiss-banner class="-my-1.5 -mr-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm hover:bg-black/5" aria-label="Tutup pesan">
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

function findSiblingWorkspace(container) {
  const parent = container?.parentElement;
  if (!parent) return null;
  for (const child of parent.children) {
    if (
      child.tagName === "SECTION" &&
      Array.from(child.attributes).some((attr) => /^data-[a-z0-9-]+-workspace$/.test(attr.name))
    ) {
      return child;
    }
  }
  return null;
}

export function renderResultPanel(container, config) {
  if (!container) return;
  const workspaceView = document.getElementById("workspace-view");
  const siblingWorkspace = config?.workspaceEl || findSiblingWorkspace(container);

  if (!config) {
    container.innerHTML = "";
    workspaceView?.removeAttribute("data-has-result");
    if (siblingWorkspace) delete siblingWorkspace.dataset.hiddenByResult;
    return;
  }

  const focusResult = config.keepWorkspace !== true && Boolean(siblingWorkspace);
  if (focusResult) {
    siblingWorkspace.classList.add("hidden");
    siblingWorkspace.dataset.hiddenByResult = "true";
    workspaceView?.setAttribute("data-has-result", "true");
  }

  const metaHtml = (config.metaItems || [])
    .map((item) => `
      <div class="rounded-sm border border-[#DEE2E6] bg-subtle px-3 py-2.5 text-left">
        <dt class="text-xs text-muted-neutral">${escapeHtml(item.label)}</dt>
        <dd class="font-mono-tech mt-0.5 text-sm font-semibold text-ink">${escapeHtml(item.value)}</dd>
      </div>
    `)
    .join("");

  container.innerHTML = `
    <div class="${focusResult ? "py-4 sm:py-8" : ""}">
      <section aria-label="Hasil proses" class="folioz-card mx-auto ${focusResult ? "max-w-xl p-6 text-center sm:p-8" : "border-[#28A745] p-5"} view-fade">
        <div class="${focusResult ? "flex flex-col items-center" : "flex flex-wrap items-start gap-3"}">
          <div class="flex ${focusResult ? "h-12 w-12" : "h-9 w-9"} shrink-0 items-center justify-center rounded-sm bg-[#EEF8F0] text-[#1E7E34]">
            <i data-lucide="check-circle-2" class="${focusResult ? "h-6 w-6" : "h-5 w-5"}" aria-hidden="true"></i>
          </div>
          <div class="${focusResult ? "mt-4" : ""}">
            <h2 class="${focusResult ? "text-xl font-bold tracking-tight text-ink" : "text-base font-semibold text-ink"}">${escapeHtml(config.title)}</h2>
            ${config.subtitle ? `<p class="mt-1.5 text-sm text-muted">${escapeHtml(config.subtitle)}</p>` : ""}
          </div>
        </div>
        ${metaHtml ? `<dl class="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">${metaHtml}</dl>` : ""}
        <div class="mt-6 flex flex-col items-center gap-3">
          <button type="button" data-result-download class="btn-primary ${focusResult ? "dropzone-cta w-full sm:w-auto" : ""}">
            <i data-lucide="download" class="h-4 w-4" aria-hidden="true"></i>
            <span>${escapeHtml(config.downloadLabel || "Unduh Hasil")}</span>
          </button>
          <div class="flex flex-wrap items-center justify-center gap-2">
            ${focusResult ? `
              <button type="button" data-result-edit class="btn-secondary text-sm">
                <i data-lucide="sliders-horizontal" class="h-4 w-4" aria-hidden="true"></i>
                <span>Ubah Pengaturan</span>
              </button>
            ` : ""}
            ${config.onReset ? `
              <button type="button" data-result-reset class="${focusResult ? "btn-ghost text-sm text-muted-neutral" : "btn-secondary"}">
                <i data-lucide="rotate-ccw" class="h-4 w-4" aria-hidden="true"></i>
                <span>${escapeHtml(config.resetLabel || "Proses File Lain")}</span>
              </button>
            ` : ""}
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelector("[data-result-download]")?.addEventListener("click", config.onDownload);

  if (focusResult) {
    container.querySelector("[data-result-edit]")?.addEventListener("click", () => {
      container.innerHTML = "";
      workspaceView?.removeAttribute("data-has-result");
      siblingWorkspace.classList.remove("hidden");
      delete siblingWorkspace.dataset.hiddenByResult;
      window.dispatchEvent(new Event("resize"));
      config.onEdit?.();
    });
  }

  if (config.onReset) {
    container.querySelector("[data-result-reset]")?.addEventListener("click", () => {
      workspaceView?.removeAttribute("data-has-result");
      if (siblingWorkspace) delete siblingWorkspace.dataset.hiddenByResult;
      config.onReset();
    });
  }

  refreshIcons(container);
  if (focusResult) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

export function createPdfPreviewStage(container, config) {
  let currentUrl = null;
  let cachedBytes = null;
  let currentPage = 1;
  let totalPages = 1;
  let lastPageInfo = null;
  let renderToken = 0;
  let destroyed = false;

  function revokeCurrent() {
    if (currentUrl) {
      URL.revokeObjectURL(currentUrl);
      currentUrl = null;
    }
  }

  if (!container || !config) {
    if (container) container.innerHTML = "";
    return { destroy: () => {}, getState: () => null, goToPage: () => {} };
  }

  const locked = Boolean(config.locked);

  container.innerHTML = `
    <div class="folioz-card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#DEE2E6] bg-surface px-4 py-3">
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-ink" title="${escapeHtml(config.filename)}">${escapeHtml(config.filename)}</p>
          <p data-stage-meta class="font-mono-tech mt-0.5 text-xs text-muted">${escapeHtml(config.meta || "")}</p>
        </div>

        <div class="flex shrink-0 items-center gap-1.5">
          ${locked ? "" : `
            <div data-stage-pager class="hidden items-center gap-1">
              <button type="button" data-stage-prev class="btn-ghost px-2" aria-label="Halaman sebelumnya">
                <i data-lucide="chevron-left" class="h-4 w-4" aria-hidden="true"></i>
              </button>
              <span data-stage-page-label class="font-mono-tech min-w-[52px] text-center text-xs text-muted">1 / 1</span>
              <button type="button" data-stage-next class="btn-ghost px-2" aria-label="Halaman berikutnya">
                <i data-lucide="chevron-right" class="h-4 w-4" aria-hidden="true"></i>
              </button>
            </div>
          `}
          ${config.onReplace ? `
            <button type="button" data-stage-replace class="btn-ghost btn-ghost-danger text-xs sm:text-sm">
              <i data-lucide="refresh-cw" class="h-4 w-4" aria-hidden="true"></i>
              <span>Ganti File</span>
            </button>
          ` : ""}
        </div>
      </div>

      <div class="flex min-h-[380px] items-center justify-center bg-subtle p-5 sm:min-h-[460px] sm:p-6">
        ${locked ? `
          <div class="max-w-xs text-center">
            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-sm border border-[#DEE2E6] bg-surface text-[#856404]">
              <i data-lucide="lock" class="h-6 w-6" aria-hidden="true"></i>
            </div>
            <p class="mt-3 text-sm font-semibold text-ink">File PDF ini terkunci</p>
            <p class="mt-1 text-xs text-muted-neutral">Masukkan kata sandi di panel kanan untuk membuka file ini.</p>
          </div>
        ` : `
          <div data-stage-skel class="skeleton-shimmer h-[360px] w-[260px]"></div>
          <div data-stage-frame class="relative hidden max-w-full overflow-hidden rounded-sm border border-[#ADB5BD] bg-surface shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
            <img
              data-stage-img
              src=""
              alt="Pratinjau halaman ${escapeHtml(config.filename)}"
              class="block max-h-[520px] w-auto max-w-full select-none"
            >
            <div data-stage-overlay class="pointer-events-none absolute inset-0 overflow-hidden"></div>
          </div>
          <div data-stage-fallback class="hidden max-w-xs text-center">
            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-sm border border-[#DEE2E6] bg-surface text-muted-neutral">
              <i data-lucide="file-text" class="h-6 w-6" aria-hidden="true"></i>
            </div>
            <p class="mt-3 text-sm font-medium text-ink">Pratinjau tidak dapat ditampilkan</p>
            <p class="mt-1 text-xs text-muted-neutral">File tetap bisa diproses lewat pengaturan di sebelah kanan.</p>
          </div>
        `}
      </div>
    </div>
  `;

  if (config.onReplace) {
    container.querySelector("[data-stage-replace]")?.addEventListener("click", config.onReplace);
  }
  refreshIcons(container);

  const pagerEl = container.querySelector("[data-stage-pager]");
  const prevBtn = container.querySelector("[data-stage-prev]");
  const nextBtn = container.querySelector("[data-stage-next]");
  const pageLabel = container.querySelector("[data-stage-page-label]");
  const skelEl = container.querySelector("[data-stage-skel]");
  const frameEl = container.querySelector("[data-stage-frame]");
  const imgEl = container.querySelector("[data-stage-img]");
  const overlayEl = container.querySelector("[data-stage-overlay]");
  const fallbackEl = container.querySelector("[data-stage-fallback]");

  function buildState() {
    if (!lastPageInfo || !overlayEl || !imgEl) return null;
    return {
      ...lastPageInfo,
      overlayEl,
      imgEl,
      displayWidth: imgEl.clientWidth || lastPageInfo.width,
      displayHeight: imgEl.clientHeight || lastPageInfo.height
    };
  }

  function notifyRendered() {
    if (destroyed || typeof config.onPageRendered !== "function") return;
    const state = buildState();
    if (state) config.onPageRendered(state);
  }

  const handleResize = () => notifyRendered();

  async function renderPage(pageNum) {
    if (destroyed || locked || !config.source) return;
    const token = ++renderToken;
    skelEl?.classList.remove("hidden");
    frameEl?.classList.add("hidden");
    fallbackEl?.classList.add("hidden");

    try {
      if (!cachedBytes) {
        cachedBytes = config.source instanceof Uint8Array
          ? config.source
          : new Uint8Array(await config.source.arrayBuffer());
      }
      const result = await renderPdfPagePreview(cachedBytes, pageNum, 600);
      if (destroyed || token !== renderToken || !container.isConnected) {
        URL.revokeObjectURL(result.url);
        return;
      }

      revokeCurrent();
      currentUrl = result.url;
      currentPage = result.pageNum;
      totalPages = result.pageCount;
      lastPageInfo = result;

      if (imgEl && frameEl) {
        imgEl.onload = () => notifyRendered();
        imgEl.src = result.url;
        imgEl.width = result.width;
        imgEl.height = result.height;
        frameEl.classList.remove("hidden");
      }
      skelEl?.classList.add("hidden");

      if (pagerEl && pageLabel && prevBtn && nextBtn) {
        pagerEl.classList.toggle("hidden", totalPages <= 1);
        pagerEl.classList.toggle("flex", totalPages > 1);
        pageLabel.textContent = `${currentPage} / ${totalPages}`;
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages;
      }

      window.requestAnimationFrame(notifyRendered);
    } catch {
      if (destroyed || token !== renderToken || !container.isConnected) return;
      skelEl?.classList.add("hidden");
      fallbackEl?.classList.remove("hidden");
    }
  }

  if (!locked && config.source) {
    prevBtn?.addEventListener("click", () => {
      if (currentPage > 1) renderPage(currentPage - 1);
    });
    nextBtn?.addEventListener("click", () => {
      if (currentPage < totalPages) renderPage(currentPage + 1);
    });
    window.addEventListener("resize", handleResize);
    renderPage(1);
  }

  return {
    goToPage: renderPage,
    getState: buildState,
    destroy() {
      destroyed = true;
      renderToken += 1;
      window.removeEventListener("resize", handleResize);
      revokeCurrent();
      cachedBytes = null;
      lastPageInfo = null;
      container.innerHTML = "";
    }
  };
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
  let loadingState = null;
  let unbindDropTarget = null;

  function syncWorkspaceState() {
    const workspaceView = document.getElementById("workspace-view");
    if (workspaceView) {
      workspaceView.setAttribute("data-has-files", String(compact));
    }
  }

  function render() {
    syncWorkspaceState();
    if (loadingState) {
      if (typeof unbindDropTarget === "function") {
        unbindDropTarget();
        unbindDropTarget = null;
      }
      const pct = Number.isFinite(loadingState.percent)
        ? Math.max(0, Math.min(100, Math.round(loadingState.percent)))
        : null;
      container.innerHTML = `
        <div role="status" aria-live="polite" class="mx-auto w-full max-w-lg rounded-sm border border-[#DEE2E6] bg-surface p-5 shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
          <div class="flex items-center justify-between gap-3">
            <p class="truncate text-sm font-semibold text-ink">${escapeHtml(loadingState.label)}</p>
            ${pct !== null ? `<span class="font-mono-tech shrink-0 text-xs font-medium text-muted">${pct}%</span>` : ""}
          </div>
          ${loadingState.detail ? `<p class="font-mono-tech mt-1 truncate text-xs text-muted">${escapeHtml(loadingState.detail)}</p>` : ""}
          <div class="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-[#E9ECEF]">
            ${pct !== null
              ? `<div class="h-full bg-brand-fill transition-[width] duration-150 ease-out" style="width: ${pct}%"></div>`
              : `<div class="skeleton-shimmer h-full w-full"></div>`
            }
          </div>
        </div>
      `;
      return;
    }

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
      const dropPrompt = enablePaste
        ? "atau tarik file ke sini, atau tempel dengan Ctrl+V"
        : "atau tarik dan lepas file ke sini";

      container.innerHTML = `
        <div data-dz-area class="dropzone-minimal">
          <input id="${inputId}" type="file" class="sr-only" ${accept ? `accept="${escapeHtml(accept)}"` : ""} ${multiple ? "multiple" : ""}>
          <button type="button" data-dz-trigger class="btn-primary dropzone-cta">
            <span>${escapeHtml(buttonLabel)}</span>
          </button>
          <p class="mt-3.5 text-sm text-muted">${escapeHtml(dropPrompt)}</p>
        </div>
      `;
    }

    bindAreaEvents();
    refreshIcons(container);
  }

  async function handleFileList(fileList) {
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
    if (invalidType.length > 0) errors.push(`Format file tidak didukung: ${invalidType.join(", ")}.`);
    if (emptyFiles.length > 0) errors.push(`File kosong tidak dapat diproses: ${emptyFiles.join(", ")}.`);
    if (oversized.length > 0) errors.push(`Ukuran file melebihi batas ${formatBytes(maxFileSizeBytes)}: ${oversized.join(", ")}.`);

    if (errors.length > 0 && typeof onError === "function") {
      onError(errors.join(" "));
    }

    if (valid.length > 0 && typeof onFiles === "function") {
      const selected = multiple ? valid : [valid[0]];
      const totalSize = selected.reduce((sum, f) => sum + f.size, 0);
      loadingState = {
        label: selected.length === 1 ? "Memuat file..." : `Memuat ${selected.length} file...`,
        detail: selected.length === 1
          ? `${selected[0].name} (${formatBytes(selected[0].size)})`
          : `${selected.length} file (${formatBytes(totalSize)})`,
        percent: null
      };
      render();

      try {
        await onFiles(selected, {
          setProgress(next) {
            if (!loadingState) return;
            loadingState = { ...loadingState, ...next };
            render();
          }
        });
      } finally {
        loadingState = null;
        render();
      }
    }
  }

  function bindAreaEvents() {
    if (typeof unbindDropTarget === "function") {
      unbindDropTarget();
      unbindDropTarget = null;
    }

    const area = container.querySelector("[data-dz-area]");
    const input = container.querySelector(`#${inputId}`);
    const trigger = container.querySelector("[data-dz-trigger]");
    if (!area || !input || !trigger) return;

    trigger.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      handleFileList(input.files);
      input.value = "";
    });

    // In empty state, accept drops across the full main area between navbar and footer.
    const dropTarget = !compact ? (document.getElementById("main-content") || area) : area;
    const highlightTarget = !compact ? dropTarget : area;
    let dragDepth = 0;

    const isFileDrag = (event) => Array.from(event.dataTransfer?.types || []).includes("Files");

    const onDragEnter = (event) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      dragDepth += 1;
      highlightTarget.classList.add("is-dragover");
    };

    const onDragOver = (event) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };

    const onDragLeave = (event) => {
      if (!isFileDrag(event)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) highlightTarget.classList.remove("is-dragover");
    };

    const onDrop = (event) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      dragDepth = 0;
      highlightTarget.classList.remove("is-dragover");
      handleFileList(event.dataTransfer?.files);
    };

    dropTarget.addEventListener("dragenter", onDragEnter);
    dropTarget.addEventListener("dragover", onDragOver);
    dropTarget.addEventListener("dragleave", onDragLeave);
    dropTarget.addEventListener("drop", onDrop);

    unbindDropTarget = () => {
      highlightTarget.classList.remove("is-dragover");
      dropTarget.removeEventListener("dragenter", onDragEnter);
      dropTarget.removeEventListener("dragover", onDragOver);
      dropTarget.removeEventListener("dragleave", onDragLeave);
      dropTarget.removeEventListener("drop", onDrop);
    };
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
      if (typeof unbindDropTarget === "function") {
        unbindDropTarget();
        unbindDropTarget = null;
      }
      if (enablePaste) {
        window.removeEventListener("paste", handlePaste);
      }
    }
  };
}

let megaMenuOpen = false;
let megaCloseTimer = null;
let megaOpenedByHoverAt = 0;

function setMegaMenuOpen(open, { restoreFocus = false, viaHover = false } = {}) {
  const dropdown = document.getElementById("all-tools-dropdown");
  const trigger = document.getElementById("all-tools-trigger");
  if (!dropdown || !trigger) return;

  if (megaCloseTimer) {
    clearTimeout(megaCloseTimer);
    megaCloseTimer = null;
  }

  megaMenuOpen = open;
  if (open && viaHover) megaOpenedByHoverAt = Date.now();
  dropdown.classList.toggle("hidden", !open);
  trigger.setAttribute("aria-expanded", String(open));

  if (!open && restoreFocus) {
    trigger.focus();
  }
}

function scheduleCloseMegaMenu() {
  if (megaCloseTimer) clearTimeout(megaCloseTimer);
  megaCloseTimer = setTimeout(() => {
    setMegaMenuOpen(false);
  }, 150);
}

function renderAllToolsDropdown() {
  const dropdown = document.getElementById("all-tools-dropdown");
  if (!dropdown) return;

  const columnsHtml = CATEGORY_ORDER.map((category) => {
    const tools = TOOL_REGISTRY.filter((tool) => tool.category === category);
    const itemsHtml = tools
      .map((tool) => `
        <a
          href="#${tool.id}"
          data-mega-item
          ${activeRoute === tool.id ? 'aria-current="page"' : ""}
          class="mega-tool-link"
        >
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm ${tool.iconTone}">
            <i data-lucide="${tool.icon}" class="h-4 w-4" aria-hidden="true"></i>
          </span>
          <span class="truncate">${escapeHtml(tool.name)}</span>
        </a>
      `)
      .join("");

    return `
      <div class="min-w-0">
        <p class="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-muted-neutral">${escapeHtml(category)}</p>
        <div class="space-y-0.5">${itemsHtml}</div>
      </div>
    `;
  }).join("");

  dropdown.innerHTML = `
    <div class="mega-dropdown-panel">
      <div class="grid grid-cols-5 gap-4 p-5">${columnsHtml}</div>
      <div class="flex items-center justify-between border-t border-[#DEE2E6] bg-subtle px-5 py-2.5 text-xs text-muted-neutral">
        <span>${TOOL_REGISTRY.length} alat PDF dan gambar siap digunakan di perangkat Anda.</span>
        <a href="#home" data-mega-item class="font-semibold text-brand-fill no-underline hover:underline">
          Lihat semua alat
        </a>
      </div>
    </div>
  `;

  dropdown.querySelectorAll("[data-mega-item]").forEach((link) => {
    link.addEventListener("click", () => setMegaMenuOpen(false));
  });
  refreshIcons(dropdown);
}

function renderNavigation() {
  const topNav = document.getElementById("top-nav-links");
  const mobileNav = document.getElementById("mobile-nav-links");

  if (topNav) {
    const featuredTools = NAV_FEATURED_IDS.map((id) => TOOL_REGISTRY.find((tool) => tool.id === id)).filter(Boolean);
    const featuredLinks = featuredTools
      .map((tool) => `
        <a
          href="#${tool.id}"
          class="top-nav-link"
          ${activeRoute === tool.id ? 'aria-current="page"' : ""}
        >${escapeHtml(tool.name)}</a>
      `)
      .join("");

    topNav.innerHTML = `${featuredLinks}
      <button
        id="all-tools-trigger"
        type="button"
        class="top-nav-link"
        aria-haspopup="true"
        aria-expanded="${String(megaMenuOpen)}"
        aria-controls="all-tools-dropdown"
      >
        <span>Semua Alat</span>
        <i data-lucide="chevron-down" class="top-nav-chevron h-4 w-4" aria-hidden="true"></i>
      </button>
    `;

    const trigger = document.getElementById("all-tools-trigger");
    if (trigger) {
      trigger.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") setMegaMenuOpen(true, { viaHover: true });
      });
      trigger.addEventListener("pointerleave", (event) => {
        if (event.pointerType === "mouse") scheduleCloseMegaMenu();
      });
      trigger.addEventListener("click", (event) => {
        event.stopPropagation();
        if (megaMenuOpen && Date.now() - megaOpenedByHoverAt < 350) return;
        setMegaMenuOpen(!megaMenuOpen);
      });
    }

    refreshIcons(topNav);
    renderAllToolsDropdown();
  }

  if (mobileNav) {
    mobileNav.innerHTML = CATEGORY_ORDER.map((category) => {
      const items = TOOL_REGISTRY.filter((tool) => tool.category === category)
        .map((tool) => `
          <a
            href="#${tool.id}"
            data-mobile-nav-item
            ${activeRoute === tool.id ? 'aria-current="page"' : ""}
            class="flex min-h-[44px] items-center gap-2.5 rounded-sm px-3 py-2 text-sm no-underline ${
              activeRoute === tool.id
                ? "bg-[#F1F3F5] font-semibold text-ink"
                : "font-medium text-muted-neutral hover:bg-subtle hover:text-ink"
            }"
          >
            <i data-lucide="${tool.icon}" class="h-4 w-4 shrink-0" aria-hidden="true"></i>
            <span>${escapeHtml(tool.name)}</span>
          </a>
        `)
        .join("");

      return `
        <div class="pt-2 first:pt-0">
          <p class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-neutral">${escapeHtml(category)}</p>
          <div class="space-y-0.5">${items}</div>
        </div>
      `;
    }).join("");

    mobileNav.querySelectorAll("[data-mobile-nav-item]").forEach((link) => {
      link.addEventListener("click", closeMobileDrawer);
    });
    refreshIcons(mobileNav);
  }
}

function renderHomeCategories() {
  const tabsEl = document.getElementById("home-category-tabs");
  if (!tabsEl) return;

  const categories = ["Semua", ...CATEGORY_ORDER];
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
  if (!gridEl || !emptyEl) return;

  const query = searchQuery.trim().toLowerCase();

  const matchesQuery = (item) => {
    if (!query) return true;
    const haystack = [item.name, item.category, item.description, ...(item.keywords || [])].join(" ").toLowerCase();
    return haystack.includes(query);
  };

  const filteredActive = TOOL_REGISTRY.filter((tool) => {
    const matchesCategory = selectedCategory === "Semua" || tool.category === selectedCategory;
    return matchesCategory && matchesQuery(tool);
  });

  gridEl.classList.toggle("hidden", filteredActive.length === 0);
  gridEl.innerHTML = filteredActive
    .map((tool) => `
      <a href="#${tool.id}" class="tool-hub-card">
        <div>
          <div class="flex h-10 w-10 items-center justify-center rounded-sm ${tool.iconTone}">
            <i data-lucide="${tool.icon}" class="h-5 w-5" aria-hidden="true"></i>
          </div>
          <h2 class="mt-4 text-base font-semibold text-ink">${escapeHtml(tool.name)}</h2>
          <p class="mt-1.5 text-sm leading-relaxed text-muted">${escapeHtml(tool.description)}</p>
        </div>
      </a>
    `)
    .join("");
  refreshIcons(gridEl);

  emptyEl.classList.toggle("hidden", filteredActive.length > 0);
}

function navigateTo(route) {
  setMegaMenuOpen(false);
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
    document.title = "Folioz | Alat PDF dan Gambar";
    homeView?.classList.remove("hidden");
    workspaceView?.classList.add("hidden");
    workspaceView?.removeAttribute("data-has-result");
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
  workspaceView?.setAttribute("data-has-files", "false");
  workspaceView?.removeAttribute("data-has-result");
  workspaceView?.classList.remove("hidden");

  const titleEl = document.getElementById("tool-title");
  const descEl = document.getElementById("tool-description");

  if (titleEl) titleEl.textContent = tool.name;
  if (descEl) descEl.textContent = tool.description;

  renderNavigation();

  if (mountEl) {
    mountEl.innerHTML = "";
    activeCleanup = tool.mount(mountEl) || null;
    refreshIcons(mountEl);
  }
  window.scrollTo({ top: 0 });
}

function setBackgroundInert(isInert) {
  [document.querySelector("header"), document.getElementById("main-content"), document.querySelector("footer")].forEach(
    (el) => {
      if (el) el.inert = isInert;
    }
  );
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
  setBackgroundInert(true);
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
  setBackgroundInert(false);

  if (wasOpen && lastFocusedBeforeDrawer instanceof HTMLElement) {
    lastFocusedBeforeDrawer.focus();
    lastFocusedBeforeDrawer = null;
  }
}

function getCurrentTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function syncThemeToggleUI(theme) {
  const toggleBtn = document.getElementById("theme-toggle");
  if (!toggleBtn) return;
  const isDark = theme === "dark";
  toggleBtn.setAttribute("aria-pressed", String(isDark));
  toggleBtn.setAttribute("aria-label", isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap");
  toggleBtn.setAttribute("title", isDark ? "Mode terang" : "Mode gelap");
  toggleBtn.querySelector("[data-theme-icon-light]")?.classList.toggle("hidden", isDark);
  toggleBtn.querySelector("[data-theme-icon-dark]")?.classList.toggle("hidden", !isDark);
}

function applyTheme(theme, persist = false) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", normalized);
  document.documentElement.style.colorScheme = normalized;
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }
  syncThemeToggleUI(normalized);
}

function bindShellControls() {
  const openBtn = document.getElementById("mobile-menu-open");
  const closeBtn = document.getElementById("mobile-menu-close");
  const backdrop = document.getElementById("mobile-nav-backdrop");
  const megaDropdown = document.getElementById("all-tools-dropdown");
  const scrollTopBtn = document.getElementById("footer-scroll-top");
  const themeToggleBtn = document.getElementById("theme-toggle");
  const searchInput = document.getElementById("home-tool-search");
  const searchReset = document.getElementById("home-search-reset");

  syncThemeToggleUI(getCurrentTheme());
  themeToggleBtn?.addEventListener("click", () => {
    applyTheme(getCurrentTheme() === "dark" ? "light" : "dark", true);
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      saved = null;
    }
    if (saved !== "dark" && saved !== "light") {
      applyTheme(event.matches ? "dark" : "light", false);
    }
  });

  openBtn?.addEventListener("click", openMobileDrawer);
  closeBtn?.addEventListener("click", closeMobileDrawer);
  backdrop?.addEventListener("click", closeMobileDrawer);
  scrollTopBtn?.addEventListener("click", () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  });
  document.querySelectorAll("#mobile-nav-drawer [data-mobile-nav-item]").forEach((el) => {
    el.addEventListener("click", closeMobileDrawer);
  });

  megaDropdown?.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" && megaCloseTimer) {
      clearTimeout(megaCloseTimer);
      megaCloseTimer = null;
    }
  });

  megaDropdown?.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") scheduleCloseMegaMenu();
  });

  document.addEventListener("click", (event) => {
    if (!megaMenuOpen) return;
    const trigger = document.getElementById("all-tools-trigger");
    if (megaDropdown?.contains(event.target) || trigger?.contains(event.target)) return;
    setMegaMenuOpen(false);
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (megaMenuOpen) setMegaMenuOpen(false, { restoreFocus: true });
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
});
