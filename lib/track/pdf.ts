// "Export for CDC visit": a plain PDF of the last 2 or 4 weeks, made from the parent's own entries.
// Uses PDFKit's built-in Helvetica, which only covers Latin text (see DECISIONS.md).
import PDFDocument from "pdfkit";
import { formatDay } from "./dates";
import type { EntryRow, Sheet } from "./sheet";

const TEAL = "#0F766E";
const INK = "#1F2A2E";
const MUTED = "#55656A";
const WARM = "#9A3412";
const LINE = "#E4DFD5";

/** Helvetica can't draw Telugu or Devanagari; show a short marker instead of garbage glyphs. */
export function pdfSafe(text: string | null | undefined): string {
  if (!text) return "";
  const cleaned = text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...");
  return /[^\x00-\xFF]/.test(cleaned) ? "(written in another script - see the app)" : cleaned;
}

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIME_LABELS: Record<string, string> = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" };

export async function renderTrackPdf(opts: { childName: string; weeks: Sheet[]; generatedOn: string }): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 40, info: { Title: `Sethu track sheet - ${pdfSafe(opts.childName)}` } });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  const ensure = (h: number) => {
    if (doc.y + h > bottom()) doc.addPage();
  };
  const heading = (text: string) => {
    ensure(40);
    doc.moveDown(0.8).font("Helvetica-Bold").fontSize(13).fillColor(INK).text(text, left, doc.y);
    doc.moveDown(0.3);
  };

  const first = opts.weeks[0]!;
  const last = opts.weeks[opts.weeks.length - 1]!;

  // ---- Title ----
  doc.font("Helvetica-Bold").fontSize(20).fillColor(TEAL).text("Sethu track sheet");
  doc.font("Helvetica-Bold").fontSize(14).fillColor(INK).text(pdfSafe(opts.childName));
  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor(MUTED)
    .text(
      `${formatDay(first.weekStart, "en-IN", { day: "numeric", month: "short", year: "numeric" })} to ` +
        `${formatDay(last.days[6]!, "en-IN", { day: "numeric", month: "short", year: "numeric" })}` +
        ` - prepared by the parent on ${formatDay(opts.generatedOn, "en-IN", { day: "numeric", month: "short", year: "numeric" })}.`,
    )
    .text("Counts are what the parent noted down. This sheet is a conversation starter for a CDC visit.");

  // ---- Worth discussing ----
  const badgeNames = [...new Set(opts.weeks.flatMap((w) => w.badges.map((b) => b.name)))];
  if (badgeNames.length) {
    heading("Worth discussing with a CDC");
    doc.font("Helvetica").fontSize(10).fillColor(WARM);
    for (const name of badgeNames) doc.text(`- ${pdfSafe(name)}: it came up more lately.`, left);
  }

  // ---- Weekly grids ----
  const nameW = 170;
  const dayW = (width - nameW - 50) / 7;
  for (const week of opts.weeks) {
    heading(`Week of ${formatDay(week.weekStart, "en-IN", { day: "numeric", month: "short", year: "numeric" })}`);
    if (!week.rows.length) {
      doc.font("Helvetica").fontSize(10).fillColor(MUTED).text("Nothing tracked this week.", left);
      continue;
    }
    ensure(20);
    let y = doc.y;
    doc.font("Helvetica-Bold").fontSize(9).fillColor(MUTED);
    doc.text("Behaviour", left, y, { width: nameW });
    week.days.forEach((d, i) =>
      doc.text(`${DAY_LABELS[i]} ${formatDay(d, "en-IN", { day: "numeric" })}`, left + nameW + i * dayW, y, { width: dayW, align: "center" }),
    );
    doc.text("Total", left + nameW + 7 * dayW, y, { width: 50, align: "center" });
    y += 14;
    for (const row of week.rows) {
      if (y + 18 > bottom()) {
        doc.addPage();
        y = doc.y;
      }
      doc.moveTo(left, y - 2).lineTo(left + width, y - 2).strokeColor(LINE).lineWidth(0.5).stroke();
      doc.font("Helvetica").fontSize(10).fillColor(INK).text(pdfSafe(row.name), left, y + 2, { width: nameW, ellipsis: true, lineBreak: false });
      row.cells.forEach((c, i) => {
        const label = c.count ? `${c.count}${c.strong ? "*" : ""}` : "-";
        doc.fillColor(c.strong ? WARM : c.count ? INK : MUTED).text(label, left + nameW + i * dayW, y + 2, { width: dayW, align: "center" });
      });
      doc.font("Helvetica-Bold").fillColor(INK).text(String(row.total), left + nameW + 7 * dayW, y + 2, { width: 50, align: "center" });
      y += 18;
    }
    doc.y = y + 2;
    doc.x = left;
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text("* = at least one strong moment that day", left);
  }

  // ---- ABC notes ----
  const notes = opts.weeks.flatMap((w) => w.entries).filter((e) => e.before || e.after);
  heading("What happened before and after");
  if (!notes.length) {
    doc.font("Helvetica").fontSize(10).fillColor(MUTED).text("No before/after notes in this period.", left);
  } else {
    const cols = [70, 140, 150, width - 360];
    const headers = ["Date", "Before", "Behaviour", "After"];
    const drawRow = (cells: string[], bold: boolean) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9);
      const h = Math.max(...cells.map((c, i) => doc.heightOfString(c, { width: cols[i]! - 6 }))) + 6;
      if (doc.y + h > bottom()) doc.addPage();
      const y = doc.y;
      let x = left;
      cells.forEach((c, i) => {
        doc.fillColor(bold ? MUTED : INK).text(c, x, y + 3, { width: cols[i]! - 6 });
        x += cols[i]!;
      });
      doc.moveTo(left, y + h).lineTo(left + width, y + h).strokeColor(LINE).lineWidth(0.5).stroke();
      doc.y = y + h;
    };
    drawRow(headers, true);
    for (const e of notes) drawRow(noteCells(e), false);
    doc.x = left;
  }

  // ---- Positive firsts ----
  const firsts = [...new Map(opts.weeks.flatMap((w) => w.firsts).map((f) => [f.id, f])).values()];
  heading("Positive firsts");
  doc.font("Helvetica").fontSize(10).fillColor(firsts.length ? INK : MUTED);
  if (!firsts.length) doc.text("None noted in this period yet.", left);
  for (const f of firsts) doc.text(`${formatDay(f.date)} - ${pdfSafe(f.behaviour)}`, left);

  doc.end();
  return done;
}

function noteCells(e: EntryRow): string[] {
  const meta = [
    e.timeOfDay ? TIME_LABELS[e.timeOfDay] : null,
    e.count > 1 ? `x${e.count}` : null,
    e.intensity,
    e.durationMin ? `${e.durationMin} min` : null,
  ].filter(Boolean);
  return [
    formatDay(e.date),
    pdfSafe(e.before) || "-",
    `${pdfSafe(e.behaviour)}${meta.length ? ` (${meta.join(", ")})` : ""}`,
    pdfSafe(e.after) || "-",
  ];
}
