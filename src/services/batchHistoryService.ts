import type { CommentStatus } from '../context/ModerationContext';
import { supabase } from '../lib/supabaseClient';
import type { DetectedLanguage } from '../utils/moderationEngine';

export interface BatchLineItem {
  lineNumber: number;
  text: string;
  detectedLanguage: DetectedLanguage;
  status: CommentStatus;
  distilbertScore: number; // 0 to 1
  tfidfScore: number; // 0 to 1
  lstmScore: number; // 0 to 1
  latencyMs: number;
  automatedAction: string;
}

export interface BatchReportSummary {
  total: number;
  safe: number;
  review: number;
  toxic: number;
  avgLatencyMs: number;
  languages: Record<DetectedLanguage, number>;
}

export interface BatchReport {
  id: string;
  title: string;
  createdAt: string; // ISO timestamp
  summary: BatchReportSummary;
  items: BatchLineItem[];
}

const STORAGE_KEY = 'acm_batch_reports';

export function formatBatchTimestamp(isoString: string): string {
  try {
    const d = new Date(isoString);
    const datePart = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} • ${timePart}`;
  } catch {
    return isoString;
  }
}

export function readLocalBatchReports(): BatchReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BatchReport[];
    if (!Array.isArray(parsed)) return [];
    return parsed.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return [];
  }
}

function writeLocalBatchReports(reports: BatchReport[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadBatchReports(userId?: string): Promise<BatchReport[]> {
  const local = readLocalBatchReports();
  if (!supabase || !userId || userId.startsWith('demo-')) {
    return local;
  }

  try {
    const { data, error } = await supabase
      .from('batch_reports')
      .select('id, title, created_at, summary, items')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) {
      return local;
    }

    const remoteReports: BatchReport[] = data.map((row) => ({
      id: String(row.id),
      title: String(row.title),
      createdAt: String(row.created_at),
      summary: row.summary as BatchReportSummary,
      items: row.items as BatchLineItem[],
    }));

    // Merge remote + any unsynced local reports
    const mergedMap = new Map<string, BatchReport>();
    for (const r of [...remoteReports, ...local]) {
      if (!mergedMap.has(r.id)) mergedMap.set(r.id, r);
    }
    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    writeLocalBatchReports(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function saveBatchReport(
  report: BatchReport,
  userId?: string
): Promise<BatchReport[]> {
  const current = readLocalBatchReports().filter((r) => r.id !== report.id);
  const next = [report, ...current];
  writeLocalBatchReports(next);

  if (supabase && userId && !userId.startsWith('demo-')) {
    try {
      await supabase.from('batch_reports').upsert({
        id: report.id,
        user_id: userId,
        title: report.title,
        created_at: report.createdAt,
        summary: report.summary,
        items: report.items,
      });
    } catch {
      // Graceful fallback to localStorage
    }
  }

  return next;
}

export async function renameBatchReport(
  id: string,
  newTitle: string,
  userId?: string
): Promise<BatchReport[]> {
  const cleanTitle = newTitle.trim() || 'Untitled Batch Scan';
  const next = readLocalBatchReports().map((r) =>
    r.id === id ? { ...r, title: cleanTitle } : r
  );
  writeLocalBatchReports(next);

  if (supabase && userId && !userId.startsWith('demo-')) {
    try {
      await supabase
        .from('batch_reports')
        .update({ title: cleanTitle })
        .eq('id', id)
        .eq('user_id', userId);
    } catch {
      // Graceful fallback
    }
  }

  return next;
}

export async function deleteBatchReport(
  id: string,
  userId?: string
): Promise<BatchReport[]> {
  const next = readLocalBatchReports().filter((r) => r.id !== id);
  writeLocalBatchReports(next);

  if (supabase && userId && !userId.startsWith('demo-')) {
    try {
      await supabase
        .from('batch_reports')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);
    } catch {
      // Graceful fallback
    }
  }

  return next;
}

/**
 * Parse a CSV string, automatically extracting the 'comment', 'text', or first column
 * and skipping the header row when present.
 */
export function parseCsvComments(csvText: string): string[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const splitCsvRow = (row: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < row.length; i += 1) {
      const ch = row[i];
      if (ch === '"') {
        if (inQuotes && row[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const firstRowCells = splitCsvRow(lines[0]).map((c) => c.toLowerCase());
  const commentColIdx = firstRowCells.findIndex(
    (h) => h === 'comment' || h === 'comment_text' || h === 'text' || h === 'message'
  );

  const hasHeader =
    commentColIdx !== -1 ||
    firstRowCells[0] === 'id' ||
    firstRowCells[0] === 'line';
  const targetCol = commentColIdx !== -1 ? commentColIdx : 0;
  const startIdx = hasHeader ? 1 : 0;

  const extracted: string[] = [];
  for (let i = startIdx; i < lines.length; i += 1) {
    const cells = splitCsvRow(lines[i]);
    const val = (cells[targetCol] ?? '').trim();
    if (val.length > 0) {
      extracted.push(val);
    }
  }
  return extracted;
}

export function exportReportToCsv(report: BatchReport): void {
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const headers = [
    'Line #',
    'Comment Text',
    'Language',
    'Verdict',
    'DistilBERT Score (%)',
    'TF-IDF Score (%)',
    'Bi-LSTM Score (%)',
    'Latency (ms)',
    'Routing Action',
  ];

  const rows = report.items.map((item) => [
    String(item.lineNumber),
    escapeCsv(item.text),
    escapeCsv(item.detectedLanguage),
    escapeCsv(
      item.status === 'safe'
        ? 'Safe'
        : item.status === 'pending'
          ? 'Human Review'
          : 'Toxic'
    ),
    (item.distilbertScore * 100).toFixed(1),
    (item.tfidfScore * 100).toFixed(1),
    (item.lstmScore * 100).toFixed(1),
    String(item.latencyMs),
    escapeCsv(item.automatedAction),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = report.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'batch-report';
  link.href = url;
  link.download = `${slug}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

