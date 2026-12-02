import { GoogleGenAI, Type, type FunctionDeclaration } from "@google/genai";
import type { AuditFactSheet } from "@/modules/audit-engine";
import type { HealthScoreBreakdown } from "@/modules/health-score";
import type { SpreadsheetSnapshot } from "@/modules/google-connector/types";
import { prisma } from "@/lib/prisma";

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10);
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">
) {
  const candidates = Array.from(
    new Set([
      process.env.GEMINI_MODEL || "gemini-3.8-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.0-flash",
    ])
  );

  let lastError: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      return await ai.models.generateContent({ ...params, model });
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("429") ||
        msg.includes("RESOURCE_EXHAUSTED") ||
        msg.includes("404") ||
        msg.includes("NOT_FOUND");
      if (!isRetryable || i === candidates.length - 1) {
        break;
      }
      await new Promise((r) => setTimeout(r, 600));
    }
  }

  const msg = lastError instanceof Error ? lastError.message : String(lastError);
  if (msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("429")) {
    throw new Error(
      "Máy chủ Gemini AI đang quá tải tạm thời (503). Vui lòng thử gửi lại sau vài giây."
    );
  }
  throw lastError;
}

function maskSensitiveText(text: string): string {
  return text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL_ẨN]")
    .replace(/\b0\d{8,10}\b/g, "[SĐT_ẨN]");
}

function sanitizeSnapshotForAI(snapshot: SpreadsheetSnapshot, maskSensitive: boolean) {
  return snapshot.tabs.map((t) => ({
    title: t.title,
    headers: t.formattedValues[0] || [],
    rowCount: t.formattedValues.length,
    sampleRows: t.formattedValues.slice(0, 6).map((row) =>
      row.map((cell) => (maskSensitive ? maskSensitiveText(cell) : cell))
    ),
  }));
}

export async function generateAuditExecutiveSummary(
  snapshot: SpreadsheetSnapshot,
  factSheet: AuditFactSheet,
  score: HealthScoreBreakdown,
  maskSensitive: boolean
): Promise<{ summary: string; aiMode: "gemini" | "heuristic" }> {
  if (!isGeminiConfigured()) {
    const crit = factSheet.issues.filter((i) => i.severity === "critical").length;
    const high = factSheet.issues.filter((i) => i.severity === "high").length;
    const tabNames = factSheet.tabs.map((t) => t.title).join(", ");
    const summary = [
      `Bảng tính "${snapshot.title}" gồm ${factSheet.tabCount} tab (${tabNames}) với tổng ${factSheet.totalRows} dòng dữ liệu và ${factSheet.totalFormulas} công thức.`,
      `Điểm sức khỏe AI Health Score đạt ${score.overall}/100 (Công thức: ${score.formula}, Dữ liệu: ${score.data}, Cấu trúc: ${score.structure}, Hiệu năng: ${score.performance}, Trình bày: ${score.format}).`,
      crit > 0 || high > 0
        ? `Phát hiện ${crit} lỗi nghiêm trọng (Critical) và ${high} cảnh báo ưu tiên cao (High) cần xử lý sớm để tránh sai lệch số liệu tổng hợp.`
        : `Chưa phát hiện lỗi nghiêm trọng, tuy nhiên vẫn có một số điểm có thể tối ưu thêm về trình bày và hiệu năng.`,
      `(Lưu ý: Thêm GEMINI_API_KEY vào .env để kích hoạt phân tích ngữ cảnh chuyên sâu từ Gemini AI.)`,
    ].join(" ");
    return { summary, aiMode: "heuristic" };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    const prompt = `Bạn là chuyên gia kiểm toán Google Sheets. Dựa trên dữ liệu thực tế dưới đây, hãy viết một bản tóm tắt điều hành (Executive Summary) ngắn gọn, súc tích bằng tiếng Việt (tối đa 4-5 câu):
1. Bảng tính này đang quản lý dữ liệu nghiệp vụ gì?
2. Đánh giá tổng quan sức khỏe (${score.overall}/100) và các rủi ro lớn nhất.
3. Gợi ý 1-2 hướng nâng cấp giá trị nhất (VD: dùng ARRAYFORMULA, QUERY, chuẩn hóa dữ liệu, hoặc tạo Dashboard).
TUYỆT ĐỐI không bịa số liệu ngoài dữ liệu được cung cấp.

Thông tin bảng tính:
- Tên: ${snapshot.title}
- Cấu trúc các tab: ${JSON.stringify(sanitizeSnapshotForAI(snapshot, maskSensitive))}
- Kết quả quét lỗi tĩnh: ${JSON.stringify({
      totalFormulas: factSheet.totalFormulas,
      totalErrors: factSheet.totalErrors,
      issues: factSheet.issues.slice(0, 15).map((i) => ({
        severity: i.severity,
        certainty: i.certainty,
        location: i.location,
        problem: i.problem,
      })),
    })}`;

    const response = await generateWithFallback(ai, {
      contents: prompt,
    });

    return {
      summary: response.text?.trim() || "Đã hoàn tất kiểm toán bảng tính.",
      aiMode: "gemini",
    };
  } catch (err) {
    console.error("Gemini audit summary fallback:", err);
    return {
      summary: `Đã hoàn tất kiểm toán "${snapshot.title}" (${factSheet.tabCount} tab, ${factSheet.totalFormulas} công thức, ${factSheet.totalErrors} lỗi). Điểm sức khỏe: ${score.overall}/100.`,
      aiMode: "heuristic",
    };
  }
}

function runToolReadRange(
  snapshot: SpreadsheetSnapshot,
  tabName: string,
  startRow = 1,
  endRow = 50,
  maskSensitive = false
) {
  const tab = snapshot.tabs.find((t) => t.title.toLowerCase() === tabName.toLowerCase()) || snapshot.tabs[0];
  if (!tab) return { error: "Không tìm thấy tab" };
  const s = Math.max(1, startRow) - 1;
  const e = Math.min(tab.formattedValues.length, Math.max(s + 1, endRow));
  const rows = tab.formattedValues.slice(s, e).map((row, idx) => ({
    rowNumber: s + idx + 1,
    values: row.map((c) => (maskSensitive ? maskSensitiveText(c) : c)),
    formulas: (tab.formulas[s + idx] || []).map((f) => (f.startsWith("=") ? f : "")),
  }));
  return { tab: tab.title, totalRows: tab.formattedValues.length, rows };
}

function runToolAggregateColumn(
  snapshot: SpreadsheetSnapshot,
  tabName: string,
  columnNameOrLetter: string,
  operation: "sum" | "avg" | "count" | "min" | "max"
) {
  const tab = snapshot.tabs.find((t) => t.title.toLowerCase() === tabName.toLowerCase()) || snapshot.tabs[0];
  if (!tab) return { error: "Không tìm thấy tab" };
  const headers = tab.formattedValues[0] || [];
  let colIdx = headers.findIndex(
    (h) => h.trim().toLowerCase() === columnNameOrLetter.trim().toLowerCase()
  );
  if (colIdx === -1 && /^[A-Z]+$/i.test(columnNameOrLetter.trim())) {
    colIdx =
      columnNameOrLetter
        .trim()
        .toUpperCase()
        .split("")
        .reduce((acc, ch) => acc * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  }
  if (colIdx < 0 || colIdx >= headers.length) {
    return { error: `Không tìm thấy cột "${columnNameOrLetter}"` };
  }

  const nums: number[] = [];
  let nonEmpty = 0;
  for (let r = 1; r < tab.formattedValues.length; r++) {
    const raw = (tab.formattedValues[r]?.[colIdx] || "").trim();
    if (raw !== "") nonEmpty++;
    const cleaned = raw.replace(/,/g, "");
    const parsed = Number(cleaned);
    if (raw !== "" && !Number.isNaN(parsed)) {
      nums.push(parsed);
    }
  }

  let result: number = 0;
  if (operation === "count") result = nonEmpty;
  else if (nums.length === 0) result = 0;
  else if (operation === "sum") result = nums.reduce((a, b) => a + b, 0);
  else if (operation === "avg") result = nums.reduce((a, b) => a + b, 0) / nums.length;
  else if (operation === "min") result = Math.min(...nums);
  else if (operation === "max") result = Math.max(...nums);

  return {
    tab: tab.title,
    column: headers[colIdx] || columnNameOrLetter,
    operation,
    numericSampleCount: nums.length,
    result,
  };
}

export async function runSheetAIChat(params: {
  sheetId: string;
  aiPermissionLevel: string;
  maskSensitive: boolean;
  snapshot: SpreadsheetSnapshot;
  userMessage: string;
  latestIssuesSummary: string;
}): Promise<{
  reply: string;
  toolCalls: string[];
  proposalId: string | null;
}> {
  const { sheetId, aiPermissionLevel, maskSensitive, snapshot, userMessage, latestIssuesSummary } =
    params;
  const executedTools: string[] = [];
  let createdProposalId: string | null = null;

  if (!isGeminiConfigured()) {
    // Smart deterministic fallback so chat works even without GEMINI_API_KEY
    const firstTab = snapshot.tabs[0];
    const reply = [
      `Tôi đã đọc cấu trúc thực tế của "${snapshot.title}" (${snapshot.tabs.length} tab: ${snapshot.tabs.map((t) => t.title).join(", ")}).`,
      firstTab
        ? `Tab "${firstTab.title}" có ${firstTab.formattedValues.length} dòng và các cột: ${(firstTab.formattedValues[0] || []).join(", ")}.`
        : "",
      `Để AI Gemini trả lời các câu hỏi phức tạp, tính toán theo điều kiện và đề xuất sửa công thức (Cấp 2/Cấp 3), bạn hãy thêm \`GEMINI_API_KEY\` vào file \`.env\`.`,
    ]
      .filter(Boolean)
      .join("\n\n");
    return { reply, toolCalls: ["read_structure_cache"], proposalId: null };
  }

  const readRangeDecl: FunctionDeclaration = {
    name: "read_range",
    description: "Đọc giá trị và công thức thực tế trong một khoảng dòng của tab Google Sheet.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tabName: { type: Type.STRING, description: "Tên tab (sheet) cần đọc" },
        startRow: { type: Type.INTEGER, description: "Dòng bắt đầu (từ 1)" },
        endRow: { type: Type.INTEGER, description: "Dòng kết thúc (tối đa +100 dòng)" },
      },
      required: ["tabName"],
    },
  };

  const aggregateDecl: FunctionDeclaration = {
    name: "aggregate_column",
    description: "Tính tổng, trung bình, đếm, min, max chính xác trên một cột số của tab.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tabName: { type: Type.STRING, description: "Tên tab" },
        columnNameOrLetter: { type: Type.STRING, description: "Tên tiêu đề cột hoặc chữ cái cột (VD: E hoặc Thành tiền)" },
        operation: { type: Type.STRING, description: "sum | avg | count | min | max" },
      },
      required: ["tabName", "columnNameOrLetter", "operation"],
    },
  };

  const proposeEditDecl: FunctionDeclaration = {
    name: "propose_cell_edit",
    description:
      "Tạo đề xuất sửa đổi ô/công thức (Cấp 2/Cấp 3) để người dùng xem trước và xác nhận trước khi ghi lên Google Sheet.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetRange: { type: Type.STRING, description: "Vị trí ô/vùng theo chuẩn A1, VD: Thu_Chi!E6" },
        description: { type: Type.STRING, description: "Mô tả ngắn gọn lý do và thay đổi đề xuất" },
        newValueOrFormula: { type: Type.STRING, description: "Giá trị hoặc công thức mới đề xuất" },
      },
      required: ["targetRange", "description", "newValueOrFormula"],
    },
  };

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const systemInstruction = `Bạn là AI Auditor chuyên sâu cho Google Sheets "${snapshot.title}".
Quy tắc bắt buộc:
1. Luôn dùng tool \`read_range\` hoặc \`aggregate_column\` để đọc dữ liệu thật trước khi trả lời số liệu hoặc giải thích công thức. Tuyệt đối không bịa số liệu.
2. Luôn chỉ rõ Tên Tab và Địa chỉ Ô (VD: Thu_Chi!E6).
3. Quyền hiện tại của AI trên file này là: "${aiPermissionLevel}".
   - Nếu là "readonly": KHÔNG được gọi \`propose_cell_edit\`, chỉ giải thích và phân tích.
   - Nếu là "suggestion" hoặc "execute": có thể gọi \`propose_cell_edit\` để tạo thẻ đề xuất cho người dùng xác nhận.
4. Danh sách tab hiện có: ${snapshot.tabs.map((t) => `${t.title} (${t.formattedValues.length} dòng)`).join(", ")}.
5. Tóm tắt lỗi gần nhất: ${latestIssuesSummary}`;

  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = [
    { role: "user", parts: [{ text: userMessage }] },
  ];

  for (let turn = 0; turn < 4; turn++) {
    const res = await generateWithFallback(ai, {
      contents,
      config: {
        systemInstruction,
        tools: [
          {
            functionDeclarations:
              aiPermissionLevel === "readonly"
                ? [readRangeDecl, aggregateDecl]
                : [readRangeDecl, aggregateDecl, proposeEditDecl],
          },
        ],
      },
    });

    const fnCalls = res.functionCalls;
    if (!fnCalls || fnCalls.length === 0) {
      return {
        reply: res.text || "Không có phản hồi từ AI.",
        toolCalls: executedTools,
        proposalId: createdProposalId,
      };
    }

    const modelParts: Array<Record<string, unknown>> = [];
    const responseParts: Array<Record<string, unknown>> = [];

    for (const call of fnCalls) {
      modelParts.push({ functionCall: call });
      const args = (call.args || {}) as Record<string, unknown>;
      let toolResult: unknown = {};

      if (call.name === "read_range") {
        executedTools.push(`read_range(${String(args.tabName)})`);
        toolResult = runToolReadRange(
          snapshot,
          String(args.tabName || ""),
          Number(args.startRow || 1),
          Number(args.endRow || 50),
          maskSensitive
        );
      } else if (call.name === "aggregate_column") {
        executedTools.push(
          `aggregate_column(${String(args.tabName)}, ${String(args.columnNameOrLetter)}, ${String(args.operation)})`
        );
        toolResult = runToolAggregateColumn(
          snapshot,
          String(args.tabName || ""),
          String(args.columnNameOrLetter || ""),
          (String(args.operation || "sum") as "sum" | "avg" | "count" | "min" | "max")
        );
      } else if (call.name === "propose_cell_edit") {
        const targetRange = String(args.targetRange || "Sheet1!A1");
        const description = String(args.description || "Đề xuất chỉnh sửa");
        const newVal = String(args.newValueOrFormula || "");
        executedTools.push(`propose_cell_edit(${targetRange})`);

        const proposal = await prisma.actionProposal.create({
          data: {
            sheetId,
            targetRange,
            actionType: newVal.startsWith("=") ? "update_formula" : "update_value",
            description,
            beforeValueJson: JSON.stringify([["(Giá trị hiện tại trên Sheet)"]]),
            afterValueJson: JSON.stringify([[newVal]]),
            status: "pending",
          },
        });
        createdProposalId = proposal.id;
        toolResult = {
          proposalId: proposal.id,
          status: "pending_user_confirmation",
          targetRange,
          proposed: newVal,
        };
      }

      responseParts.push({
        functionResponse: {
          ...(call.id ? { id: call.id } : {}),
          name: call.name,
          response: toolResult,
        },
      });
    }

    const rawModelContent = res.candidates?.[0]?.content;
    if (rawModelContent?.parts && rawModelContent.parts.length > 0) {
      contents.push({
        role: rawModelContent.role || "model",
        parts: rawModelContent.parts as Array<Record<string, unknown>>,
      });
    } else {
      contents.push({ role: "model", parts: modelParts });
    }
    contents.push({ role: "user", parts: responseParts });
  }

  return {
    reply: "AI đã hoàn tất phân tích dữ liệu.",
    toolCalls: executedTools,
    proposalId: createdProposalId,
  };
}
