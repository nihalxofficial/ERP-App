import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { formatMoney } from "./format";
import { showToast } from "./toast";
import type { CourierBookingRow } from "./types";

const CODE128_PATTERNS =
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 " +
  "221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 " +
  "221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 " +
  "212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 " +
  "231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 " +
  "231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 " +
  "314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 " +
  "112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
  "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 " +
  "214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 " +
  "114131 311141 411131 211412 211214 211232 2331112";

function code128Svg(value: string, height = 34): string {
  const patterns = CODE128_PATTERNS.split(" ");
  const codes: number[] = [104];
  for (const char of value) {
    const code = char.charCodeAt(0) - 32;
    codes.push(code >= 0 && code <= 94 ? code : 0);
  }
  let checksum = codes[0];
  codes.slice(1).forEach((code, index) => {
    checksum += code * (index + 1);
  });
  codes.push(checksum % 103, 106);
  let x = 0;
  let bars = "";
  for (const code of codes) {
    const pattern = patterns[code];
    if (!pattern) continue;
    for (let index = 0; index < pattern.length; index += 1) {
      const width = Number(pattern[index]);
      if (index % 2 === 0) {
        bars += `<rect x="${x}" y="0" width="${width}" height="${height}"/>`;
      }
      x += width;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${height}" preserveAspectRatio="none" style="width:100%;height:${height}px;display:block"><g fill="#000">${bars}</g></svg>`;
}

function escapeHtml(value?: string | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function row(label: string, value?: string | null, bold = false): string {
  if (!value) return "";
  return `<tr><td class="k">${label}</td><td class="v${bold ? " b" : ""}">${escapeHtml(value)}</td></tr>`;
}

function buildLabel(
  booking: CourierBookingRow,
  storeName: string,
  currencySymbol: string,
  printedAt: string,
): string {
  const barcodeValue =
    booking.consignmentId || booking.trackingCode || booking.invoice || "";
  const product = (booking.productName || "").trim();
  const size = (booking.size || "").trim();
  return `<section class="label">
    <header>
      <div class="store">${escapeHtml(storeName)}</div>
      <div class="merchant">SteadFast Parcel</div>
    </header>
    ${product ? `<div class="item">${escapeHtml(product)}${size ? ` · ${escapeHtml(size)}` : ""}</div>` : ""}
    <div class="barcode">${code128Svg(barcodeValue)}<div class="barcode-text">${escapeHtml(barcodeValue)}</div></div>
    <table class="main">
      ${row("INVOICE", booking.invoice, true)}
      ${row("SF-ID", booking.consignmentId)}
      ${row("TRACKING", booking.trackingCode)}
      ${row("ORDER", booking.orderId ? `#${booking.orderId}` : "")}
      ${row("SIZE", size)}
    </table>
    <table class="customer">
      ${row("NAME", booking.recipientName, true)}
      ${row("PHONE", booking.recipientPhone, true)}
      ${row("ADDRESS", booking.recipientAddress)}
      ${row("NOTE", booking.note || "")}
    </table>
    <div class="cod"><span>${booking.codAmount > 0 ? "CASH ON DELIVERY" : "PAID / NO COD"}</span><strong>${escapeHtml(formatMoney(booking.codAmount, currencySymbol))}</strong></div>
    <footer><span>Printed: ${escapeHtml(printedAt)}</span><span>${escapeHtml(storeName)}</span></footer>
  </section>`;
}

export function buildCourierLabelsHtml(
  bookings: CourierBookingRow[],
  storeName: string,
  currencySymbol: string,
): string {
  const printedAt = new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const labels = bookings
    .map((booking) => buildLabel(booking, storeName, currencySymbol, printedAt))
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8" /><title>Courier Labels (${bookings.length})</title><style>
    @page { size: 3in 3in; margin: 2mm; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
    body { margin: 0; color: #111; background: #fff; }
    .label { width: 72.2mm; height: 72.2mm; page-break-after: always; break-after: page; padding: 1.5mm; border: 1px solid #ccc; display: flex; flex-direction: column; overflow: hidden; }
    .label:last-child { page-break-after: auto; break-after: auto; }
    header { display: flex; justify-content: space-between; gap: 2mm; border-bottom: 1.2px solid #111; padding-bottom: 0.8mm; }
    .store { font-size: 13px; font-weight: 800; line-height: 1.05; }
    .merchant { font-size: 7px; color: #333; }
    .item { margin-top: 0.7mm; font-size: 8.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .barcode { margin: 1.2mm 0 0.4mm; }
    .barcode-text { text-align: center; font-size: 9px; letter-spacing: 1.5px; font-weight: 700; margin-top: .3mm; }
    table { border-collapse: collapse; font-size: 8.5px; width: 100%; }
    td { padding: 0.35mm 1mm 0.35mm 0; vertical-align: top; line-height: 1.15; }
    .k { font-size: 7px; font-weight: 700; color: #555; letter-spacing: .2px; white-space: nowrap; width: 15mm; }
    .v { font-weight: 600; }
    .b { font-weight: 800; font-size: 9.5px; }
    .customer { margin-top: 1.2mm; border-top: 0.8px solid #ccc; table-layout: fixed; }
    .customer .v { font-size: 8px; }
    .cod { margin-top: auto; border: 1.2px solid #111; display: flex; justify-content: space-between; align-items: center; padding: 1mm 2mm; }
    .cod span { font-size: 7px; font-weight: 700; letter-spacing: .4px; }
    .cod strong { font-size: 15px; }
    footer { display: flex; justify-content: space-between; gap: 2mm; font-size: 6.5px; color: #555; margin-top: 0.9mm; }
  </style></head><body>${labels}</body></html>`;
}

export async function printCourierLabels(
  bookings: CourierBookingRow[],
  storeName: string,
  currencySymbol: string,
): Promise<void> {
  if (bookings.length === 0) {
    showToast("Select at least one parcel to print.", "warning");
    return;
  }
  const html = buildCourierLabelsHtml(bookings, storeName, currencySymbol);
  try {
    await Print.printAsync({ html });
    showToast(`Printing ${bookings.length} label${bookings.length === 1 ? "" : "s"}.`, "success");
  } catch {
    try {
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Courier labels PDF" });
      }
      showToast(`Labels PDF ready (${bookings.length}).`, "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Label printing failed.", "error");
    }
  }
}
