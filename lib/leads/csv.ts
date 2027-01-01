/**
 * A small CSV reader that handles quoted cells, commas and line breaks inside
 * quotes, and doubled quotes. Returns rows of strings; the caller maps the
 * header. Only relative imports here so scripts can load it with plain Node.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.startsWith("\uFEFF") ? text.slice(1) : text;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((value) => value.trim().length > 0));
}

export type CsvTable = { header: string[]; rows: Record<string, string>[] };

/** Rows keyed by their header text, trimmed. Missing cells read as empty strings. */
export function csvToRecords(text: string): CsvTable {
  const rows = parseCsv(text);
  if (rows.length === 0) return { header: [], rows: [] };
  const header = rows[0].map((value) => value.trim());
  const records = rows.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    header.forEach((key, index) => {
      record[key] = (cells[index] ?? "").trim();
    });
    return record;
  });
  return { header, rows: records };
}
