import zlib from "node:zlib";
import type { FundReportDTO } from "@/modules/reports/reports.service";

/**
 * Prevents CSV/Excel formula injection (DDE / spreadsheet execution attacks).
 */
export function sanitizeSpreadsheetCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsvLines(rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

/**
 * Generates UTF-8 with BOM CSV so Thai characters open cleanly in Microsoft Excel & Google Sheets.
 */
export function buildFundReportCsv(report: FundReportDTO): Buffer {
  const rows: Array<Array<string | number>> = [
    ["รายงานสรุปกองกลาง (KongKlang)"],
    ["องค์กร/กลุ่ม", report.fund.organizationName],
    ["กองทุน", `${report.fund.name} (${report.fund.code})`],
    ["สถานะกองทุน", report.fund.status],
    ["สกุลเงิน", report.fund.currency],
    [
      "ช่วงเวลา",
      report.range.from || report.range.to
        ? `${report.range.from ?? "เริ่มต้น"} ถึง ${report.range.to ?? "ปัจจุบัน"}`
        : "ทั้งหมด",
    ],
    ["สร้างรายงานเมื่อ", report.generatedAt],
    [],
    ["สรุปภาพรวม (จาก Ledger ที่ยืนยันแล้ว)", "จำนวนเงิน"],
    ["ยอดคงเหลือยืนยันแล้ว", report.summary.confirmedBalance],
    ["เงินเข้าสะสมยืนยันแล้ว", report.summary.totalConfirmedIn],
    ["เงินออกสะสมยืนยันแล้ว", report.summary.totalConfirmedOut],
    ["เงินเข้าในช่วงเวลา", report.summary.periodIn],
    ["เงินออกในช่วงเวลา", report.summary.periodOut],
    ["สุทธิในช่วงเวลา", report.summary.periodNet],
    ["ยอดค้างชำระระหว่างสมาชิก", report.settlements.totalUnsettledAmount],
    [],
    ["รายงานแยกหมวดรายจ่าย", "จำนวนรายการ", "ยอดรวม", "สัดส่วน (%)"],
    ...report.byCategory.map((c) => [
      c.categoryName,
      c.count,
      c.totalAmount,
      c.percentOfExpenses,
    ]),
    [],
    [
      "รายงานแยกสมาชิก",
      "เงินสมทบเข้ากองทุน",
      "รายจ่ายจากกองทุน",
      "สำรองจ่ายส่วนตัว",
      "ส่วนแบ่งค่าใช้จ่ายร่วม",
      "โอนเคลียร์แล้ว",
      "รับโอนเคลียร์แล้ว",
      "ยอดสุทธิระหว่างสมาชิก",
    ],
    ...report.byMember.map((m) => [
      m.displayName,
      m.contributedAmount,
      m.fundExpenseAmount,
      m.outOfPocketAmount,
      m.shareAmount,
      m.settlementPaid,
      m.settlementReceived,
      m.netSettlementBalance,
    ]),
    [],
    [
      "รายการธุรกรรมที่ยืนยันแล้ว (เลขอ้างอิง)",
      "ประเภท",
      "รายละเอียด",
      "จำนวนเงิน",
      "สกุลเงิน",
      "วันที่เกิดรายการ",
      "ผู้บันทึก",
      "หมายเหตุ Reversal",
    ],
    ...report.transactions.map((t) => [
      t.referenceNumber,
      t.type,
      t.description,
      t.amount,
      t.currency,
      t.occurredAt,
      t.postedByName,
      t.reversalReason ?? "",
    ]),
  ];

  // UTF-8 BOM + CRLF CSV
  return Buffer.concat([
    Buffer.from([0xef, 0xbb, 0xbf]),
    Buffer.from(toCsvLines(rows), "utf8"),
  ]);
}

// -----------------------------------------------------------------------------
// Pure-TypeScript Multi-sheet OOXML (.xlsx) Generator (Zero external CVE deps)
// -----------------------------------------------------------------------------

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function columnLetters(colIndex: number): string {
  let n = colIndex + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

type CellValue = string | number | null | undefined;

function buildSheetXml(rows: ReadonlyArray<ReadonlyArray<CellValue>>): string {
  const rowXmls = rows.map((row, rIdx) => {
    const rowNum = rIdx + 1;
    const cellsXml = row
      .map((val, cIdx) => {
        const ref = `${columnLetters(cIdx)}${rowNum}`;
        if (typeof val === "number" && Number.isFinite(val)) {
          return `<c r="${ref}" t="n"><v>${val}</v></c>`;
        }
        const safeText = sanitizeSpreadsheetCell(val);
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(safeText)}</t></is></c>`;
      })
      .join("");
    return `<row r="${rowNum}">${cellsXml}</row>`;
  });

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetData>${rowXmls.join("")}</sheetData>` +
    `</worksheet>`
  );
}

// Standard CRC32 table for ZIP archive entries
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = (CRC32_TABLE[(crc ^ buf[i]!) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipArchive(
  entries: ReadonlyArray<{ name: string; content: Buffer }>
): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const uncompressed = entry.content;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 6 });
    const checksum = crc32(uncompressed);

    // Local file header (30 bytes)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate compression
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // central dir disk
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export function buildFundReportXlsx(report: FundReportDTO): Buffer {
  const sheets: Array<{ name: string; rows: CellValue[][] }> = [
    {
      name: "Summary",
      rows: [
        ["รายการ", "ข้อมูล"],
        ["องค์กร/กลุ่ม", report.fund.organizationName],
        ["ชื่อกองทุน", report.fund.name],
        ["รหัสกองทุน", report.fund.code],
        ["สถานะกองทุน", report.fund.status],
        ["สกุลเงิน", report.fund.currency],
        [
          "ช่วงวันที่รายงาน",
          report.range.from || report.range.to
            ? `${report.range.from ?? "เริ่มต้น"} - ${report.range.to ?? "ปัจจุบัน"}`
            : "ทั้งหมด",
        ],
        ["ยอดคงเหลือยืนยันแล้ว (Ledger)", report.summary.confirmedBalance],
        ["เงินเข้าสะสมยืนยันแล้ว", report.summary.totalConfirmedIn],
        ["เงินออกสะสมยืนยันแล้ว", report.summary.totalConfirmedOut],
        ["เงินเข้าช่วงเวลาที่เลือก", report.summary.periodIn],
        ["เงินออกช่วงเวลาที่เลือก", report.summary.periodOut],
        ["ยอดสุทธิช่วงเวลาที่เลือก", report.summary.periodNet],
        ["จำนวนธุรกรรมที่ยืนยันแล้ว", report.summary.postedTransactionCount],
        ["รายการรออนุมัติ (รายจ่าย)", report.summary.pendingExpenseCount],
        ["รายการรอยืนยัน (เงินเข้า)", report.summary.pendingContributionCount],
        ["ยอดค้างชำระระหว่างสมาชิก", report.settlements.totalUnsettledAmount],
        ...(report.closing
          ? [
              ["ยอดเงินจริง ณ วันปิดกองทุน", report.closing.actualCashBalance],
              ["ส่วนต่างกระทบยอด", report.closing.varianceAmount],
              ["ปิดกองทุนโดย", report.closing.closedByName],
              ["วันที่ปิดกองทุน", report.closing.closedAt],
            ]
          : []),
      ],
    },
    {
      name: "ByCategory",
      rows: [
        ["หมวดหมู่รายจ่าย", "จำนวนรายการ", "ยอดรวม", "สัดส่วน (%)"],
        ...report.byCategory.map((c) => [
          c.categoryName,
          c.count,
          c.totalAmount,
          c.percentOfExpenses,
        ]),
      ],
    },
    {
      name: "ByMember",
      rows: [
        [
          "สมาชิก",
          "เงินสมทบเข้ากองทุน",
          "รายจ่ายจากกองทุน",
          "สำรองจ่ายส่วนตัว",
          "ส่วนแบ่งค่าใช้จ่ายร่วม",
          "โอนเคลียร์แล้ว",
          "รับโอนเคลียร์แล้ว",
          "ยอดสุทธิระหว่างสมาชิก",
        ],
        ...report.byMember.map((m) => [
          m.displayName,
          m.contributedAmount,
          m.fundExpenseAmount,
          m.outOfPocketAmount,
          m.shareAmount,
          m.settlementPaid,
          m.settlementReceived,
          m.netSettlementBalance,
        ]),
      ],
    },
    {
      name: "Transactions",
      rows: [
        [
          "เลขอ้างอิง",
          "ประเภท",
          "รายละเอียด",
          "จำนวนเงิน",
          "สกุลเงิน",
          "วันที่เกิดรายการ",
          "วันที่ Post",
          "ผู้บันทึก",
          "หมายเหตุ Reversal",
        ],
        ...report.transactions.map((t) => [
          t.referenceNumber,
          t.type,
          t.description,
          t.amount,
          t.currency,
          t.occurredAt,
          t.postedAt,
          t.postedByName,
          t.reversalReason ?? "",
        ]),
      ],
    },
    {
      name: "Settlements",
      rows: [
        ["ผู้โอน", "ผู้รับ", "จำนวนเงินที่ควรโอนเคลียร์", "สกุลเงิน"],
        ...report.settlements.suggestedTransfers.map((tr) => [
          tr.fromName,
          tr.toName,
          tr.amount,
          tr.currency,
        ]),
      ],
    },
  ];

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join("") +
    `</Types>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>` +
    sheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join("") +
    `</sheets></workbook>`;

  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join("") +
    `</Relationships>`;

  const zipEntries: Array<{ name: string; content: Buffer }> = [
    { name: "[Content_Types].xml", content: Buffer.from(contentTypesXml, "utf8") },
    { name: "_rels/.rels", content: Buffer.from(rootRelsXml, "utf8") },
    { name: "xl/workbook.xml", content: Buffer.from(workbookXml, "utf8") },
    {
      name: "xl/_rels/workbook.xml.rels",
      content: Buffer.from(workbookRelsXml, "utf8"),
    },
    ...sheets.map((sheet, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      content: Buffer.from(buildSheetXml(sheet.rows), "utf8"),
    })),
  ];

  return createZipArchive(zipEntries);
}
