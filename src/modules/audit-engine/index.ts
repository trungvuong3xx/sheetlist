import crypto from "crypto";
import type { SpreadsheetSnapshot, TabSnapshot } from "@/modules/google-connector/types";

export interface DetectedIssue {
  category: "structure" | "formula" | "data" | "format" | "performance";
  severity: "critical" | "high" | "medium" | "low";
  certainty: "confirmed" | "suspected";
  location: string;
  problem: string;
  cause: string;
  impact: string;
  recommendation: string;
  expectedBenefit: string;
  difficulty: "easy" | "medium" | "hard";
}

export interface TabSummary {
  title: string;
  usedRows: number;
  usedCols: number;
  formulaCount: number;
  errorCount: number;
  headers: string[];
  crossSheetRefs: string[];
  sampleRows: string[][];
}

export interface AuditFactSheet {
  structureHash: string;
  tabCount: number;
  totalRows: number;
  totalCols: number;
  totalFormulas: number;
  totalErrors: number;
  tabs: TabSummary[];
  issues: DetectedIssue[];
}

const SHEET_ERRORS = ["#REF!", "#VALUE!", "#N/A", "#DIV/0!", "#NAME?", "#ERROR!", "#NUM!"];
const VOLATILE_REGEX = /\b(NOW|TODAY|RAND|RANDBETWEEN|INDIRECT|OFFSET)\s*\(/i;
const IMPORTRANGE_REGEX = /\bIMPORTRANGE\s*\(/i;
const WIDE_RANGE_REGEX = /[A-Z]+(\d+):[A-Z]+(\d+)/gi;

function colIndexToLetter(index: number): string {
  let label = "";
  let n = index;
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

function normalizeFormulaPattern(formula: string, rowNumber: number): string {
  return formula.replace(new RegExp(`\\b([A-Z]+)${rowNumber}\\b`, "g"), "$1{R}");
}

function detectDateFormatKind(val: string): "iso" | "dmy_slash" | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return "iso";
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(val.trim())) return "dmy_slash";
  return null;
}

function auditSingleTab(tab: TabSnapshot, issues: DetectedIssue[]): TabSummary {
  const rows = tab.formattedValues;
  const formulas = tab.formulas;
  const usedRows = rows.length;
  const usedCols = Math.max(...rows.map((r) => r.length), 0);
  const headers = (rows[0] || []).slice(0, usedCols);

  let formulaCount = 0;
  let errorCount = 0;
  const crossSheetRefs = new Set<string>();

  // 1. Scan cells for errors, formulas, volatile, wide ranges, IMPORTRANGE
  for (let r = 0; r < usedRows; r++) {
    const fRow = formulas[r] || [];
    const vRow = rows[r] || [];
    for (let c = 0; c < usedCols; c++) {
      const cellRef = `${tab.title}!${colIndexToLetter(c)}${r + 1}`;
      const val = (vRow[c] || "").trim();
      const rawFormula = (fRow[c] || "").trim();

      if (SHEET_ERRORS.some((err) => val.toUpperCase().includes(err))) {
        errorCount++;
        issues.push({
          category: "formula",
          severity: "critical",
          certainty: "confirmed",
          location: cellRef,
          problem: `Ô ${cellRef} đang hiển thị lỗi công thức (${val}).`,
          cause: rawFormula
            ? `Công thức "${rawFormula}" gặp lỗi tính toán hoặc chia cho 0 / sai tham chiếu.`
            : `Giá trị lỗi phát sinh từ công thức hoặc dữ liệu nguồn.`,
          impact: "Làm sai lệch các ô tổng hợp (SUM/AVERAGE) tham chiếu tới ô này.",
          recommendation: `Kiểm tra dữ liệu đầu vào tại ${cellRef} và bọc công thức bằng IFERROR(..., 0) nếu hợp lệ.`,
          expectedBenefit: "Loại bỏ lỗi dây chuyền sang các Sheet tổng hợp.",
          difficulty: "easy",
        });
      }

      if (rawFormula.startsWith("=")) {
        formulaCount++;

        // Cross-sheet reference detection
        const refMatches = rawFormula.match(/([A-Za-z0-9_'\s]+)!/g);
        if (refMatches) {
          refMatches.forEach((m) => {
            const refTab = m.replace(/!$/, "").replace(/^'|'$/g, "").trim();
            if (refTab && refTab !== tab.title) {
              crossSheetRefs.add(refTab);
            }
          });
        }

        if (IMPORTRANGE_REGEX.test(rawFormula)) {
          issues.push({
            category: "performance",
            severity: "medium",
            certainty: "confirmed",
            location: cellRef,
            problem: `Sử dụng IMPORTRANGE tại ${cellRef}.`,
            cause: "Hàm IMPORTRANGE tải dữ liệu từ bảng tính bên ngoài qua mạng.",
            impact: "Có thể gây chậm khi mở file hoặc lỗi #REF! nếu mất quyền truy cập file nguồn.",
            recommendation: "Đảm bảo file nguồn ổn định; cân nhắc gom dữ liệu vào cùng workbook nếu không cần tách file.",
            expectedBenefit: "Giảm độ trễ tải dữ liệu và tránh lỗi phân quyền ngoài.",
            difficulty: "medium",
          });
        }

        if (VOLATILE_REGEX.test(rawFormula)) {
          issues.push({
            category: "performance",
            severity: "low",
            certainty: "confirmed",
            location: cellRef,
            problem: `Công thức dùng hàm Volatile tại ${cellRef} (${rawFormula}).`,
            cause: "Các hàm NOW(), TODAY(), RAND(), INDIRECT(), OFFSET() buộc Google Sheets tính toán lại mỗi lần có bất kỳ ô nào thay đổi.",
            impact: "Giảm hiệu năng khi bảng tính có nhiều nghìn dòng.",
            recommendation: "Hạn chế dùng hàm volatile trong các cột lớn; thay bằng giá trị tĩnh hoặc Apps Script timestamp nếu chỉ cần ghi nhận thời điểm.",
            expectedBenefit: "Tăng tốc độ tính toán lại của bảng tính.",
            difficulty: "easy",
          });
        }

        // Wide range check
        let match: RegExpExecArray | null;
        const rangeRegex = new RegExp(WIDE_RANGE_REGEX);
        while ((match = rangeRegex.exec(rawFormula)) !== null) {
          const startRow = parseInt(match[1], 10);
          const endRow = parseInt(match[2], 10);
          if (endRow - startRow >= 2000 && usedRows < 500) {
            issues.push({
              category: "performance",
              severity: "medium",
              certainty: "confirmed",
              location: cellRef,
              problem: `Vùng tham chiếu quá rộng (${match[0]}) tại ${cellRef} trong khi dữ liệu chỉ có ${usedRows} dòng.`,
              cause: "Công thức quét hàng nghìn dòng trống không cần thiết.",
              impact: "Lãng phí tài nguyên tính toán khi file mở rộng.",
              recommendation: `Thu gọn vùng tham chiếu hoặc chuyển sang cấu trúc bảng chuẩn kết hợp FILTER/QUERY.`,
              expectedBenefit: "Giảm tải tính toán dư thừa.",
              difficulty: "easy",
            });
          }
        }
      }
    }
  }

  // 2. Column-level checks: formula consistency, overwritten formulas, missing values, mixed dates
  if (usedRows >= 3) {
    for (let c = 0; c < usedCols; c++) {
      const colLetter = colIndexToLetter(c);
      const colHeader = headers[c] || `Cột ${colLetter}`;
      let colFormulas = 0;
      let colNonEmpty = 0;
      const patterns = new Map<string, number>();
      const dateKinds = new Set<string>();

      for (let r = 1; r < usedRows; r++) {
        const f = (formulas[r]?.[c] || "").trim();
        const v = (rows[r]?.[c] || "").trim();
        if (v !== "") colNonEmpty++;
        if (f.startsWith("=")) {
          colFormulas++;
          const pat = normalizeFormulaPattern(f, r + 1);
          patterns.set(pat, (patterns.get(pat) || 0) + 1);
        }
        const dk = detectDateFormatKind(v);
        if (dk) dateKinds.add(dk);
      }

      const dataRowCount = usedRows - 1;

      // Overwritten formula or missing formula in a formula column
      if (colFormulas >= Math.max(2, Math.floor(dataRowCount * 0.6)) && colFormulas < dataRowCount) {
        for (let r = 1; r < usedRows; r++) {
          const f = (formulas[r]?.[c] || "").trim();
          const v = (rows[r]?.[c] || "").trim();
          const cellRef = `${tab.title}!${colLetter}${r + 1}`;
          if (!f.startsWith("=") && v !== "") {
            issues.push({
              category: "formula",
              severity: "high",
              certainty: "suspected",
              location: cellRef,
              problem: `Ô ${cellRef} (cột "${colHeader}") chứa giá trị tĩnh "${v}" trong khi phần lớn cột dùng công thức.`,
              cause: "Có thể người dùng đã nhập đè giá trị cứng làm mất công thức tự động.",
              impact: "Số liệu dòng này không tự động cập nhật khi dữ liệu nguồn thay đổi.",
              recommendation: `Kiểm tra lại ${cellRef}; nếu không phải dòng tổng kết đặc biệt, hãy khôi phục công thức đồng nhất với các dòng trên.`,
              expectedBenefit: "Đảm bảo tính nhất quán và tự động của bảng tính.",
              difficulty: "easy",
            });
          } else if (!f.startsWith("=") && v === "") {
            issues.push({
              category: "formula",
              severity: "medium",
              certainty: "suspected",
              location: cellRef,
              problem: `Ô ${cellRef} (cột "${colHeader}") bị bỏ trống trong khi các dòng khác có công thức.`,
              cause: "Quên kéo công thức khi thêm dòng dữ liệu mới.",
              impact: "Dữ liệu dòng này bị thiếu kết quả tính toán.",
              recommendation: `Cân nhắc chuyển cột "${colHeader}" sang ARRAYFORMULA ở dòng tiêu đề/dòng 2 để tự động áp dụng cho mọi dòng mới.`,
              expectedBenefit: "Loại bỏ hoàn toàn thao tác kéo công thức thủ công.",
              difficulty: "medium",
            });
          }
        }
      }

      // Formula pattern inconsistency
      if (patterns.size > 1 && colFormulas >= 3) {
        issues.push({
          category: "formula",
          severity: "medium",
          certainty: "suspected",
          location: `${tab.title}!${colLetter}2:${colLetter}${usedRows}`,
          problem: `Cột "${colHeader}" có ${patterns.size} mẫu công thức khác nhau giữa các dòng.`,
          cause: "Công thức bị chỉnh sửa cục bộ ở một vài dòng.",
          impact: "Dễ gây sai lệch logic tính toán khi bảo trì hoặc thêm dòng mới.",
          recommendation: `Rà soát lại logic các dòng trong cột ${colLetter} và chuẩn hóa về một công thức thống nhất.`,
          expectedBenefit: "Dễ bảo trì và tránh lỗi âm thầm.",
          difficulty: "medium",
        });
      }

      // Mixed date formats
      if (dateKinds.size > 1) {
        issues.push({
          category: "data",
          severity: "medium",
          certainty: "confirmed",
          location: `${tab.title}!${colLetter}2:${colLetter}${usedRows}`,
          problem: `Cột "${colHeader}" trộn lẫn nhiều định dạng ngày tháng (VD: YYYY-MM-DD và DD/MM/YYYY).`,
          cause: "Dữ liệu được nhập thủ công từ nhiều nguồn không chuẩn hóa.",
          impact: "Các hàm lọc theo ngày, Pivot Table hoặc QUERY có thể hiểu sai ngày tháng.",
          recommendation: `Chuẩn hóa định dạng cột ${colLetter} về kiểu Date thống nhất và bật Data Validation (Is valid date).`,
          expectedBenefit: "Lọc và tổng hợp báo cáo theo thời gian chính xác.",
          difficulty: "easy",
        });
      }

      // Missing required cells
      if (colNonEmpty >= Math.floor(dataRowCount * 0.7) && colNonEmpty < dataRowCount && colFormulas === 0) {
        for (let r = 1; r < usedRows; r++) {
          const v = (rows[r]?.[c] || "").trim();
          if (v === "") {
            issues.push({
              category: "data",
              severity: "low",
              certainty: "suspected",
              location: `${tab.title}!${colLetter}${r + 1}`,
              problem: `Thiếu dữ liệu tại ${tab.title}!${colLetter}${r + 1} (cột "${colHeader}").`,
              cause: "Ô bị bỏ trống trong cột dữ liệu chính.",
              impact: "Có thể làm thiếu thông tin khi lọc hoặc đối chiếu.",
              recommendation: `Kiểm tra và bổ sung dữ liệu còn thiếu tại ${tab.title}!${colLetter}${r + 1}.`,
              expectedBenefit: "Dữ liệu đầy đủ và sạch hơn.",
              difficulty: "easy",
            });
          }
        }
      }
    }
  }

  // 3. Duplicate rows detection
  const seenRows = new Map<string, number>();
  for (let r = 1; r < usedRows; r++) {
    const rowKey = (rows[r] || []).map((x) => x.trim()).join("|");
    if (!rowKey.replace(/\|/g, "")) continue;
    const prevRow = seenRows.get(rowKey);
    if (prevRow !== undefined) {
      issues.push({
        category: "data",
        severity: "high",
        certainty: "confirmed",
        location: `${tab.title}!A${r + 1}`,
        problem: `Dòng ${r + 1} tại tab "${tab.title}" bị trùng lặp hoàn toàn với dòng ${prevRow}.`,
        cause: "Dữ liệu bị nhập hoặc dán lặp 2 lần.",
        impact: "Làm sai lệch tổng số lượng, doanh thu hoặc thống kê đếm.",
        recommendation: `Kiểm tra và xóa dòng trùng lặp tại ${tab.title}!A${r + 1}, bật Remove Duplicates hoặc Conditional Formatting tô màu trùng.`,
        expectedBenefit: "Đảm bảo số liệu tổng hợp chính xác.",
        difficulty: "easy",
      });
    } else {
      seenRows.set(rowKey, r + 1);
    }
  }

  // 4. Formatting & Usability checks
  if (usedRows >= 4 && tab.frozenRowCount === 0) {
    issues.push({
      category: "format",
      severity: "low",
      certainty: "confirmed",
      location: `${tab.title}!1:1`,
      problem: `Tab "${tab.title}" chưa cố định dòng tiêu đề (Freeze Row).`,
      cause: "Chưa thiết lập View -> Freeze -> 1 row.",
      impact: "Khi cuộn xuống xem nhiều dòng (đặc biệt trên điện thoại), người dùng không thấy tên cột.",
      recommendation: `Cố định dòng 1 (Freeze 1 row) tại tab "${tab.title}".`,
      expectedBenefit: "Trải nghiệm đọc và nhập liệu dễ dàng hơn.",
      difficulty: "easy",
    });
  }

  if (usedRows >= 4 && !tab.hasFilter) {
    issues.push({
      category: "format",
      severity: "low",
      certainty: "confirmed",
      location: `${tab.title}!A1`,
      problem: `Tab "${tab.title}" chưa bật bộ lọc (Filter) cho bảng dữ liệu.`,
      cause: "Chưa tạo Basic Filter.",
      impact: "Khó lọc nhanh theo điều kiện trên bảng tính.",
      recommendation: `Bật Filter cho vùng tiêu đề của tab "${tab.title}".`,
      expectedBenefit: "Tra cứu và lọc dữ liệu nhanh chóng.",
      difficulty: "easy",
    });
  }

  return {
    title: tab.title,
    usedRows,
    usedCols,
    formulaCount,
    errorCount,
    headers,
    crossSheetRefs: Array.from(crossSheetRefs),
    sampleRows: rows.slice(0, 6),
  };
}

export function runDeterministicAudit(snapshot: SpreadsheetSnapshot): AuditFactSheet {
  const issues: DetectedIssue[] = [];
  const tabs: TabSummary[] = [];

  let totalRows = 0;
  let totalCols = 0;
  let totalFormulas = 0;
  let totalErrors = 0;

  for (const tab of snapshot.tabs) {
    const summary = auditSingleTab(tab, issues);
    tabs.push(summary);
    totalRows += summary.usedRows;
    totalCols = Math.max(totalCols, summary.usedCols);
    totalFormulas += summary.formulaCount;
    totalErrors += summary.errorCount;
  }

  const hashPayload = snapshot.tabs.map((t) => ({
    title: t.title,
    formulas: t.formulas,
    rows: t.formattedValues.length,
  }));
  const structureHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(hashPayload))
    .digest("hex")
    .slice(0, 16);

  return {
    structureHash,
    tabCount: snapshot.tabs.length,
    totalRows,
    totalCols,
    totalFormulas,
    totalErrors,
    tabs,
    issues,
  };
}
