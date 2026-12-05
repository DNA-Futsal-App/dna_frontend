import type { AwardTopFiveReport } from "./award-results-dashboard";

type ReportOptions = {
  editionName: string;
  final: boolean;
  updatedAt: string;
  contextLabel: (context: AwardTopFiveReport["context"]) => string;
};

const width = 595;
const height = 842;
const scale = 2;
const margin = 42;
const navy = "#122439";
const muted = "#526176";
const accent = "#08798b";
const encoder = new TextEncoder();

// One JPEG per page: native browser fonts preserve accents and other Unicode names.
// The PDF container uses byte offsets, not character offsets, for its cross-reference table.
export function awardPdfFromJpegs(images: Uint8Array[]): Blob {
  if (!images.length) throw new Error("Nenhuma página para exportar.");
  const chunks: ArrayBuffer[] = [];
  const offsets = [0];
  let length = 0;
  function append(value: string | Uint8Array) {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    chunks.push(copy.buffer);
    length += copy.byteLength;
  }
  function object(id: number, body: string, stream?: Uint8Array) {
    offsets[id] = length;
    append(`${id} 0 obj\n${body}`);
    if (stream) { append("\nstream\n"); append(stream); append("\nendstream"); }
    append("\nendobj\n");
  }
  append("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`);
  images.forEach((jpeg, i) => {
    const page = 3 + i * 3;
    const content = encoder.encode(`q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`);
    object(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 ${page + 1} 0 R >> >> /Contents ${page + 2} 0 R >>`);
    object(page + 1, `<< /Type /XObject /Subtype /Image /Width ${width * scale} /Height ${height * scale} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
    object(page + 2, `<< /Length ${content.length} >>`, content);
  });
  const xref = length;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) append(`${String(offset).padStart(10, "0")} 00000 n \n`);
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}

function lines(ctx: CanvasRenderingContext2D, value: string, maxWidth: number): string[] {
  const result: string[] = [];
  let line = "";
  for (const word of value.replace(/\s+/g, " ").trim().split(" ")) {
    if (ctx.measureText(line ? `${line} ${word}` : word).width <= maxWidth) {
      line = line ? `${line} ${word}` : word;
      continue;
    }
    if (line) result.push(line);
    line = "";
    for (const char of word) {
      if (line && ctx.measureText(line + char).width > maxWidth) { result.push(line); line = ""; }
      line += char;
    }
  }
  if (line) result.push(line);
  return result.length ? result : ["—"];
}

export function createAwardTopFivePdf(reports: AwardTopFiveReport[], options: ReportOptions): Blob {
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("O navegador não suporta a geração do PDF.");
  ctx.scale(scale, scale);
  const images: Uint8Array[] = [];
  const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" }).format(new Date(options.updatedAt));
  const fmt = (value: number) => value.toLocaleString("pt-BR");
  function text(value: string, x: number, y: number, size = 11, bold = false, color = navy) {
    ctx!.font = `${bold ? "bold " : ""}${size}px Arial, sans-serif`;
    ctx!.fillStyle = color;
    ctx!.fillText(value, x, y);
  }
  function start(report: AwardTopFiveReport, continuation: boolean) {
    ctx!.fillStyle = "#ffffff";
    ctx!.fillRect(0, 0, width, height);
    ctx!.fillStyle = navy;
    ctx!.fillRect(0, 0, width, 104);
    text("DNA FUTSAL  /  JÚRI TÉCNICO", margin, 29, 11, true, "#bdebf1");
    text("TOP 5 • JOGADORES MAIS VOTADOS", margin, 58, 21, true, "#ffffff");
    text(options.final ? "APURAÇÃO FINAL" : "APURAÇÃO PARCIAL • SUJEITA A ALTERAÇÃO", margin, 81, 10, true, "#ffffff");
    let y = 128;
    ctx!.font = "bold 15px Arial, sans-serif";
    for (const line of lines(ctx!, options.editionName, width - margin * 2)) { text(line, margin, y, 15, true); y += 19; }
    ctx!.font = "bold 13px Arial, sans-serif";
    for (const line of lines(ctx!, options.contextLabel(report.context), width - margin * 2)) { text(line, margin, y, 13, true, accent); y += 17; }
    text(`Cédulas: ${fmt(report.context.ballotsSubmitted)}   |   Votos em atletas: ${fmt(report.totalVotes)}`, margin, y + 6, 10, false, muted);
    y += 25;
    text(`Contagem recebida em ${date} (Brasília)${continuation ? " • Continuação" : ""}`, margin, y, 10, false, muted);
    y += 22;
    ctx!.fillStyle = navy;
    ctx!.fillRect(margin, y, width - margin * 2, 30);
    text("POS.", margin + 9, y + 19, 10, true, "#ffffff");
    text("ATLETA", 101, y + 19, 10, true, "#ffffff");
    text("EQUIPE", 315, y + 19, 10, true, "#ffffff");
    ctx!.textAlign = "right";
    text("VOTOS", width - margin - 9, y + 19, 10, true, "#ffffff");
    ctx!.textAlign = "left";
    return y + 30;
  }
  function finish() {
    text("Soma de todas as posições de atleta. Técnicos não entram no ranking.", margin, 775, 9, false, muted);
    text("Empates mantêm a mesma colocação, inclusive no limite do Top 5.", margin, 789, 9, false, muted);
    text("DNA Futsal • Uso administrativo", margin, 811, 9, true, muted);
    ctx!.textAlign = "right";
    text(`Página ${images.length + 1}`, width - margin, 811, 9, false, muted);
    ctx!.textAlign = "left";
    const data = canvas.toDataURL("image/jpeg", 0.92);
    if (!data.startsWith("data:image/jpeg;base64,")) throw new Error("Falha ao renderizar a página do PDF.");
    images.push(Uint8Array.from(atob(data.split(",")[1]), (char) => char.charCodeAt(0)));
  }
  for (const report of reports) {
    let y = start(report, false);
    if (!report.players.length) text("Nenhum atleta recebeu votos neste contexto.", margin + 9, y + 30, 12, false, muted);
    for (const [i, player] of report.players.entries()) {
      ctx.font = "bold 12px Arial, sans-serif";
      const names = lines(ctx, player.candidateName, 201);
      ctx.font = "11px Arial, sans-serif";
      const teams = lines(ctx, player.teamName, 164);
      // Keep a single row together; reject pathological data instead of clipping it.
      const rowHeight = Math.max(48, 18 + Math.max(names.length, teams.length) * 15);
      if (y + rowHeight > 748) { finish(); y = start(report, true); }
      if (y + rowHeight > 748) throw new Error("Nome ou equipe excede o tamanho de uma página.");
      ctx.fillStyle = i % 2 ? "#f0f5f8" : "#ffffff";
      ctx.fillRect(margin, y, width - margin * 2, rowHeight);
      text(`${player.rank}º`, margin + 9, y + 24, 14, true, accent);
      names.forEach((line, index) => text(line, 101, y + 20 + index * 15, 12, true));
      teams.forEach((line, index) => text(line, 315, y + 20 + index * 15, 11));
      ctx.textAlign = "right";
      text(fmt(player.votes), width - margin - 9, y + 24, 14, true);
      ctx.textAlign = "left";
      y += rowHeight;
    }
    finish();
  }
  return awardPdfFromJpegs(images);
}
