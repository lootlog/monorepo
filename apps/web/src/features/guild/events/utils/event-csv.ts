type CsvCell = string | number | null | undefined;

const encode = (value: CsvCell) => {
  const text = String(value ?? "");

  const safe =
    !Number.isFinite(value) && /^\s*[=+@-]|^[\t\r\n]/.test(text)
      ? "'" + text
      : text;

  return '"' + safe.replace(/"/g, '""') + '"';
};

export function downloadEventCsv(file: string, rows: CsvCell[][]) {
  const csv = rows.map((row) => row.map(encode).join(";")).join("\r\n");

  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );

  const link = document.createElement("a");
  link.href = url;
  link.download = file + ".csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
