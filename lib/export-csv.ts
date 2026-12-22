import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { showToast } from "./toast";

export type CsvValue = string | number | boolean | null | undefined;

function escapeCell(value: CsvValue): string {
  if (value == null) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsv(headers: string[], rows: CsvValue[][]): string {
  return [headers, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");
}

function safeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, "-");
  return cleaned.endsWith(".csv") ? cleaned : `${cleaned}.csv`;
}

export async function shareCsvText(
  fileName: string,
  rawCsv: string,
): Promise<void> {
  const csv = rawCsv.startsWith("\uFEFF") ? rawCsv : `\uFEFF${rawCsv}`;
  const targetName = safeFileName(fileName);

  try {
    const webDocument = (globalThis as { document?: Document }).document;
    const webBlob = (globalThis as { Blob?: typeof Blob }).Blob;
    if (webDocument && webBlob) {
      const blob = new webBlob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = webDocument.createElement("a");
      link.href = url;
      link.download = targetName;
      link.click();
      URL.revokeObjectURL(url);
      showToast("CSV exported.", "success");
      return;
    }

    const file = new File(Paths.cache, targetName);
    if (file.exists) file.delete();
    file.create({ overwrite: true });
    file.write(csv);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: "text/csv",
        dialogTitle: "Export CSV",
      });
    }
    showToast("CSV exported.", "success");
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : "Could not export CSV.",
      "error",
    );
  }
}

export async function exportCsv(
  fileName: string,
  headers: string[],
  rows: CsvValue[][],
): Promise<void> {
  await shareCsvText(fileName, buildCsv(headers, rows));
}
