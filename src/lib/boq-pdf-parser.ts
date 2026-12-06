export interface ParsedPdfBoqRow {
  "Item No": string;
  Description: string;
  Unit: string;
  Qty: number;
  Rate: number;
  Amount: number;
}

const KNOWN_UNITS = new Set([
  "m3",
  "m³",
  "cum",
  "cu.m",
  "cft",
  "cuft",
  "m2",
  "m²",
  "sqm",
  "sq.m",
  "sft",
  "sqft",
  "rm",
  "rft",
  "m",
  "mtr",
  "km",
  "kg",
  "kgs",
  "ton",
  "tons",
  "mt",
  "bag",
  "bags",
  "no",
  "nos",
  "ea",
  "each",
  "pc",
  "pcs",
  "ls",
  "l.s",
  "lump",
  "job",
  "set",
  "sets",
  "lit",
  "ltr",
  "l",
  "day",
  "days",
  "month",
  "months",
  "ft",
  "point",
  "pts",
]);

function normalizeUnit(u: string): string {
  const clean = u.trim().replace(/[()]/g, "");
  if (clean.toLowerCase() === "m³" || clean.toLowerCase() === "cum" || clean.toLowerCase() === "cu.m") {
    return "m3";
  }
  if (clean.toLowerCase() === "m²" || clean.toLowerCase() === "sqm" || clean.toLowerCase() === "sq.m") {
    return "m2";
  }
  return clean || "LS";
}

function parseNum(s: string): number {
  const n = parseFloat(s.replace(/,/g, "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function isNoiseLine(line: string): boolean {
  const low = line.toLowerCase();
  if (low.length < 4) return true;
  if (/^page\s+\d+(\s+of\s+\d+)?$/i.test(line)) return true;
  if (
    /^(sr\.?\s*no|item\s*no|description|bill of quantities|summary|grand total|sub[- ]?total|total\s+amount|carried\s+forward|brought\s+forward)/i.test(
      low
    ) &&
    !/\d+\s+[a-zA-Z]{1,6}\s+[\d,]+/.test(line)
  ) {
    return true;
  }
  return false;
}

export function parseBoqTextToRows(pagesText: string[]): {
  columns: string[];
  rows: ParsedPdfBoqRow[];
  isScannedOrEmpty: boolean;
  extractedChars: number;
} {
  const combined = pagesText.join("\n");
  const extractedChars = combined.replace(/\s+/g, "").length;
  if (extractedChars < 30) {
    return {
      columns: ["Item No", "Description", "Unit", "Qty", "Rate", "Amount"],
      rows: [],
      isScannedOrEmpty: true,
      extractedChars,
    };
  }

  const lines = combined
    .split(/\r?\n/)
    .map((l) => l.replace(/\u00a0/g, " ").trim())
    .filter(Boolean);

  const rows: ParsedPdfBoqRow[] = [];
  let pendingDesc = "";

  for (const line of lines) {
    if (isNoiseLine(line)) {
      pendingDesc = "";
      continue;
    }

    // Strategy 1: Multi-space / tab / pipe tabular split
    const cols = line
      .split(/\t+|\s{2,}|\|/)
      .map((c) => c.trim())
      .filter(Boolean);

    if (cols.length >= 4) {
      // Find trailing numeric values from right to left
      const trailingNums: number[] = [];
      let idx = cols.length - 1;
      while (idx >= 0 && trailingNums.length < 3 && /^[\d,]+(\.\d+)?$/.test(cols[idx])) {
        trailingNums.unshift(parseNum(cols[idx]));
        idx--;
      }
      if (trailingNums.length >= 1 && idx >= 1) {
        let unit = "LS";
        if (KNOWN_UNITS.has(cols[idx].toLowerCase())) {
          unit = normalizeUnit(cols[idx]);
          idx--;
        }
        const leftCols = cols.slice(0, idx + 1);
        let itemNo = "";
        let desc = "";
        if (leftCols.length >= 2 && /^[A-Za-z]?\d+(?:\.\d+)*$/.test(leftCols[0])) {
          itemNo = leftCols[0];
          desc = leftCols.slice(1).join(" ");
        } else {
          itemNo = `${rows.length + 1}.1`;
          desc = leftCols.join(" ");
        }

        if (pendingDesc && !desc.toLowerCase().startsWith(pendingDesc.toLowerCase())) {
          desc = `${pendingDesc} ${desc}`.trim();
        }
        pendingDesc = "";

        const [n1, n2, n3] = trailingNums;
        const qty = n1 || 0;
        const rate = n2 ?? 0;
        const amount = n3 ?? (rate > 0 ? qty * rate : 0);

        if (desc.length >= 3 && qty > 0) {
          rows.push({
            "Item No": itemNo,
            Description: desc,
            Unit: unit,
            Qty: qty,
            Rate: rate,
            Amount: amount,
          });
          continue;
        }
      }
    }

    // Strategy 2: Single-space line with Unit + trailing 1..3 numbers (e.g. "1.1 PCC 1:2:4 m3 200 14000 2800000")
    const tokens = line.split(/\s+/);
    if (tokens.length >= 4) {
      const nums: number[] = [];
      let ptr = tokens.length - 1;
      while (ptr >= 0 && nums.length < 3 && /^(PKR|Rs\.?)?[\d,]+(\.\d+)?$/i.test(tokens[ptr])) {
        nums.unshift(parseNum(tokens[ptr]));
        ptr--;
      }

      if (nums.length >= 1 && ptr >= 1) {
        let unit = "";
        // Unit just before trailing numbers ("Desc m3 200 14000")
        if (KNOWN_UNITS.has(tokens[ptr].toLowerCase())) {
          unit = normalizeUnit(tokens[ptr]);
          ptr--;
        } else if (nums.length >= 2 && KNOWN_UNITS.has(tokens[ptr]?.toLowerCase() || "")) {
          unit = normalizeUnit(tokens[ptr]);
          ptr--;
        }

        // Also handle "Desc 200 m3 14000 2800000" where Qty appears before Unit
        let qtyVal = nums[0] || 0;
        let rateVal = nums[1] || 0;
        let amtVal = nums[2] ?? (rateVal > 0 ? qtyVal * rateVal : 0);

        if (!unit && nums.length <= 2) {
          // Check if one token earlier is a unit and before it is Qty
          const unitIdx = tokens.findIndex(
            (t, i) => i >= 1 && i <= ptr && KNOWN_UNITS.has(t.toLowerCase())
          );
          if (unitIdx > 1 && /^[\d,]+(\.\d+)?$/.test(tokens[unitIdx - 1])) {
            unit = normalizeUnit(tokens[unitIdx]);
            qtyVal = parseNum(tokens[unitIdx - 1]);
            ptr = unitIdx - 2;
            rateVal = nums[0] || 0;
            amtVal = nums[1] ?? qtyVal * rateVal;
          }
        }

        if (unit && ptr >= 0 && qtyVal > 0) {
          let itemNo = `${rows.length + 1}.1`;
          let descStart = 0;
          if (/^[A-Za-z]?\d+(?:\.\d+)*\.?$/.test(tokens[0]) && ptr >= 1) {
            itemNo = tokens[0].replace(/\.$/, "");
            descStart = 1;
          }
          let desc = tokens.slice(descStart, ptr + 1).join(" ").trim();
          if (pendingDesc) {
            desc = `${pendingDesc} ${desc}`.trim();
          }
          pendingDesc = "";

          if (desc.length >= 3) {
            rows.push({
              "Item No": itemNo,
              Description: desc,
              Unit: unit,
              Qty: qtyVal,
              Rate: rateVal,
              Amount: amtVal,
            });
            continue;
          }
        }
      }
    }

    // Save short wrapped descriptive line for the next BOQ row
    if (/[a-zA-Z]{4,}/.test(line) && line.length <= 90) {
      pendingDesc = pendingDesc ? `${pendingDesc} ${line}`.slice(0, 140) : line;
    } else {
      pendingDesc = "";
    }
  }

  return {
    columns: ["Item No", "Description", "Unit", "Qty", "Rate", "Amount"],
    rows,
    isScannedOrEmpty: false,
    extractedChars,
  };
}
