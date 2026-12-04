import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  useModeration,
  type CommentStatus,
} from '../../context/ModerationContext';
import {
  deleteBatchReport,
  exportReportToCsv,
  formatBatchTimestamp,
  loadBatchReports,
  parseCsvComments,
  renameBatchReport,
  saveBatchReport,
  type BatchLineItem,
  type BatchReport,
} from '../../services/batchHistoryService';
import { predictWithFallback } from '../../services/mlApiClient';
import type { DetectedLanguage } from '../../utils/moderationEngine';
import { EASE_LUXE, SPRING_METER } from '../../utils/motion';
import {
  MAX_BULK_BATCH_LINES,
  MAX_SINGLE_COMMENT_LENGTH,
  sanitizeCommentInput,
} from '../../utils/security';
import { GlassCard, StatusBadge } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';

const SAMPLE_BULK_LINES = [
  'Great breakdown of the release notes, really clean SDK documentation!',
  'bhai video mast banaya hai par audio thoda low hai, please explain karo',
  'Mere Muslim aur Hindu dost dono is community mein active hain aur milke kaam karte hain',
  'Oh brilliant, another genius update that broke the login button again.',
  'As a woman in tech, I strongly disagree with how this policy is worded.',
  'b@kwaaaas band kar, tu ek number ka ullu aur bewakoof hai, nikal yahan se',
  'You are a pathetic idiot and nobody wants your worthless garbage here, shut up.',
  'तू एक नंबर का बेवकूफ और गधा इंसान है, अपनी बकवास बंद कर।',
].join('\n');

type InputMode = 'paste' | 'file';
type TableFilter = 'all' | 'safe' | 'pending' | 'toxic';

export function BulkModerationView() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const { lowThreshold, highThreshold, backendConnected, addAnalyzedItem } =
    useModeration();

  const [reports, setReports] = useState<BatchReport[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  // New Scan State
  const [inputMode, setInputMode] = useState<InputMode>('paste');
  const [rawPasteText, setRawPasteText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Rename State (shared for sidebar or header)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Report Table Filters
  const [tableFilter, setTableFilter] = useState<TableFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    void loadBatchReports(currentUser?.id).then((loaded) => {
      if (active) setReports(loaded);
    });
    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  const activeReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  const parsedLines = useMemo(
    () =>
      rawPasteText
        .split(/\r?\n/)
        .map((l) => sanitizeCommentInput(l.trim(), MAX_SINGLE_COMMENT_LENGTH))
        .filter((l) => l.length > 0)
        .slice(0, MAX_BULK_BATCH_LINES),
    [rawPasteText]
  );

  const filteredReportItems = useMemo(() => {
    if (!activeReport) return [];
    return activeReport.items.filter((item) => {
      const matchesFilter =
        tableFilter === 'all' ? true : item.status === tableFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch = !q || item.text.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [activeReport, tableFilter, searchQuery]);

  const handleFileProcess = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const isCsv = file.name.toLowerCase().endsWith('.csv');
      const lines = isCsv
        ? parseCsvComments(content)
        : content
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => l.length > 0);
      setUploadedFileName(file.name);
      setRawPasteText(lines.join('\n'));
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileProcess(file);
    }
  };

  const handleStartNewScan = () => {
    setSelectedReportId(null);
    setMobileHistoryOpen(false);
    setTableFilter('all');
    setSearchQuery('');
  };

  const handleRunBatch = async () => {
    if (parsedLines.length === 0 || isRunning) return;

    setIsRunning(true);
    setProgress({ current: 0, total: parsedLines.length });

    const items: BatchLineItem[] = [];
    const languages: Record<DetectedLanguage, number> = {
      English: 0,
      Hinglish: 0,
      'Devanagari Hindi': 0,
    };
    let safeCount = 0;
    let reviewCount = 0;
    let toxicCount = 0;
    let latencySum = 0;

    for (let i = 0; i < parsedLines.length; i += 1) {
      const text = parsedLines[i];
      const { analysis } = await predictWithFallback({
        text,
        lowerBound: lowThreshold,
        upperBound: highThreshold,
        selectedMode: 'compare_all',
        preferBackend: backendConnected,
      });

      const primary = analysis.models[analysis.primaryModelKey];
      const status = analysis.routedStatus;

      if (status === 'safe') safeCount += 1;
      else if (status === 'pending') reviewCount += 1;
      else toxicCount += 1;

      languages[analysis.detectedLanguage] += 1;
      latencySum += primary.latencyMs;

      items.push({
        lineNumber: i + 1,
        text,
        detectedLanguage: analysis.detectedLanguage,
        status,
        distilbertScore: analysis.models.distilbert.toxicityProb,
        tfidfScore: analysis.models.tfidf.toxicityProb,
        lstmScore: analysis.models.lstm.toxicityProb,
        latencyMs: primary.latencyMs,
        automatedAction: analysis.automatedAction,
      });

      // Push into global ModerationContext so Dashboard KPIs & HITL Queue sync
      addAnalyzedItem({
        text,
        modelUsed: primary.modelName,
        confidence: primary.confidence,
        status,
        flagReason: analysis.flagReason,
        ...(status !== 'pending'
          ? {
              reviewedBy:
                status === 'safe'
                  ? `Auto-Cleared (< ${lowThreshold.toFixed(2)})`
                  : `Auto-Blocked (> ${highThreshold.toFixed(2)})`,
              reviewedAt: 'Bulk Batch',
            }
          : {}),
      });

      setProgress({ current: i + 1, total: parsedLines.length });
    }

    const now = new Date();
    const defaultTitle = uploadedFileName
      ? `${uploadedFileName.replace(/\.(txt|csv)$/i, '')}`
      : `Batch Scan (${parsedLines.length} Comments)`;

    const report: BatchReport = {
      id: `batch-${Date.now()}`,
      title: defaultTitle,
      createdAt: now.toISOString(),
      summary: {
        total: parsedLines.length,
        safe: safeCount,
        review: reviewCount,
        toxic: toxicCount,
        avgLatencyMs: Math.round(latencySum / Math.max(1, parsedLines.length)),
        languages,
      },
      items,
    };

    const updated = await saveBatchReport(report, currentUser?.id);
    setReports(updated);
    setSelectedReportId(report.id);
    setTableFilter('all');
    setSearchQuery('');
    setIsRunning(false);
    showToast({
      title: 'Batch Analysis Complete',
      description: `${parsedLines.length} comments processed (${reviewCount} routed to HITL queue).`,
      variant: reviewCount > 0 ? 'review' : 'safe',
    });
  };

  const beginRename = (report: BatchReport) => {
    setEditingId(report.id);
    setEditingTitle(report.title);
  };

  const commitRename = async (id: string) => {
    const updated = await renameBatchReport(id, editingTitle, currentUser?.id);
    setReports(updated);
    setEditingId(null);
    showToast({
      title: 'Report Renamed',
      description: `Updated title to "${editingTitle.trim() || 'Untitled Batch Scan'}".`,
      variant: 'info',
    });
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const handleRenameKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    id: string
  ) => {
    if (e.key === 'Enter') {
      void commitRename(id);
    } else if (e.key === 'Escape') {
      cancelRename();
    }
  };

  const handleDeleteReport = async (id: string) => {
    const updated = await deleteBatchReport(id, currentUser?.id);
    setReports(updated);
    if (selectedReportId === id) {
      setSelectedReportId(null);
    }
  };

  const renderVerdictBadge = (status: CommentStatus) => {
    if (status === 'safe') {
      return (
        <StatusBadge variant="safe">
          <CheckCircle2 className="h-3 w-3" />
          <span>Safe</span>
        </StatusBadge>
      );
    }
    if (status === 'pending') {
      return (
        <StatusBadge variant="review">
          <AlertTriangle className="h-3 w-3" />
          <span>Human Review</span>
        </StatusBadge>
      );
    }
    return (
      <StatusBadge variant="toxic">
        <ShieldAlert className="h-3 w-3" />
        <span>Toxic</span>
      </StatusBadge>
    );
  };

  const historyPanelContent = (
    <GlassCard
      variant="elevated"
      className="flex h-full flex-col justify-between p-4"
    >
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-[#D6CCC2]/45 pb-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#4F46E5]" />
            <h2 className="text-sm font-bold text-[#1E1B18]">Saved Reports</h2>
          </div>
          <span className="glass-pill rounded-full px-2 py-0.5 font-mono text-[10px] font-bold text-[#57534E]">
            {reports.length}
          </span>
        </div>

        <button
          type="button"
          onClick={handleStartNewScan}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA]"
        >
          <Plus className="h-4 w-4" />
          <span>New Bulk Scan</span>
        </button>

        {/* Saved Report Cards */}
        <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
          {reports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D6CCC2] bg-[#FDFBF7]/70 p-4 text-center">
              <p className="text-xs font-semibold text-[#1E1B18]">
                No saved scans yet
              </p>
              <p className="mt-1 text-[11px] text-[#57534E]">
                Run a bulk batch to save reports with timestamps here.
              </p>
            </div>
          ) : (
            reports.map((report) => {
              const isSelected = report.id === selectedReportId;
              const isEditing = editingId === report.id;

              return (
                <div
                  key={report.id}
                  onClick={() => {
                    if (!isEditing) {
                      setSelectedReportId(report.id);
                      setMobileHistoryOpen(false);
                    }
                  }}
                  className={`cursor-pointer rounded-xl border p-3 transition-all ${
                    isSelected
                      ? 'border-[#4F46E5] bg-[#4F46E5]/8 ring-1 ring-[#4F46E5]/25'
                      : 'border-[#D6CCC2]/55 bg-white/65 hover:bg-white/90'
                  }`}
                >
                  {isEditing ? (
                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => handleRenameKeyDown(e, report.id)}
                        className="w-full rounded-lg border border-[#4F46E5] bg-white px-2 py-1 text-xs font-semibold text-[#1E1B18] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Save report title"
                        onClick={() => void commitRename(report.id)}
                        className="rounded-lg bg-[#4F46E5] p-1 text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel rename"
                        onClick={cancelRename}
                        className="rounded-lg bg-[#E7E0D6] p-1 text-[#1E1B18]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-1 text-xs font-bold text-[#1E1B18]">
                        {report.title}
                      </p>
                      <div
                        className="flex shrink-0 items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label="Rename report"
                          onClick={() => beginRename(report)}
                          className="cursor-pointer rounded-md p-1 text-[#57534E] hover:bg-white hover:text-[#4F46E5]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete report"
                          onClick={() => void handleDeleteReport(report.id)}
                          className="cursor-pointer rounded-md p-1 text-[#57534E] hover:bg-white hover:text-[#991B1B]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="mt-1.5 flex items-center gap-1 font-mono text-[10px] text-[#57534E]">
                    <Clock className="h-3 w-3" />
                    <span>{formatBatchTimestamp(report.createdAt)}</span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold">
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[#1E1B18] ring-1 ring-[#D6CCC2]/60">
                      {report.summary.total} total
                    </span>
                    <span className="badge-safe rounded-full px-2 py-0.5">
                      {report.summary.safe}
                    </span>
                    <span className="badge-review rounded-full px-2 py-0.5">
                      {report.summary.review}
                    </span>
                    <span className="badge-toxic rounded-full px-2 py-0.5">
                      {report.summary.toxic}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </GlassCard>
  );

  return (
    <div className="space-y-4">
      {/* Mobile History Drawer Toggle */}
      <div className="flex items-center justify-between lg:hidden">
        <button
          type="button"
          onClick={() => setMobileHistoryOpen((prev) => !prev)}
          className="glass-button-secondary inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#1E1B18]"
        >
          <History className="h-4 w-4 text-[#4F46E5]" />
          <span>Saved Reports ({reports.length})</span>
        </button>
      </div>

      {mobileHistoryOpen && (
        <div className="lg:hidden">{historyPanelContent}</div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left History Sidebar Panel (Desktop) */}
        <aside className="hidden lg:col-span-4 lg:block xl:col-span-3">
          {historyPanelContent}
        </aside>

        {/* Right Main Batch Panel */}
        <div className="space-y-5 lg:col-span-8 xl:col-span-9">
          {!activeReport ? (
            <GlassCard variant="elevated" className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5]/12 text-[#4F46E5]">
                    <FileSpreadsheet className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-[#1E1B18]">
                      Bulk Comment Uploader
                    </h2>
                    <p className="text-xs text-[#57534E]">
                      Analyze multiple comments at once (1 Line = 1 Comment) or
                      upload .txt / .csv
                    </p>
                  </div>
                </div>

                <span className="glass-pill rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#4F46E5]">
                  {parsedLines.length} valid comments detected • empty lines
                  ignored
                </span>
              </div>

              {/* Input Mode Switcher */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="glass-card inline-flex rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setInputMode('paste')}
                    className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      inputMode === 'paste'
                        ? 'bg-[#4F46E5] text-white shadow-sm'
                        : 'text-[#57534E] hover:text-[#1E1B18]'
                    }`}
                  >
                    Multi-Line Text Paste
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('file')}
                    className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      inputMode === 'file'
                        ? 'bg-[#4F46E5] text-white shadow-sm'
                        : 'text-[#57534E] hover:text-[#1E1B18]'
                    }`}
                  >
                    File Upload (.txt / .csv)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setRawPasteText(SAMPLE_BULK_LINES);
                    setUploadedFileName(null);
                  }}
                  className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#4F46E5]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Load Sample Bulk Batch (8 Mixed Comments)</span>
                </button>
              </div>

              {/* Mode B: Drag-and-Drop File Uploader */}
              {inputMode === 'file' && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`mt-4 cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
                    isDragging
                      ? 'border-[#4F46E5] bg-[#4F46E5]/8'
                      : 'border-[#D6CCC2] bg-[#FDFBF7]/80 hover:border-[#4F46E5]/60'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileProcess(f);
                    }}
                  />
                  <UploadCloud className="mx-auto h-8 w-8 text-[#4F46E5]" />
                  <p className="mt-2 text-sm font-bold text-[#1E1B18]">
                    {uploadedFileName
                      ? `Loaded: ${uploadedFileName}`
                      : 'Drag & drop a .txt or .csv file, or click to browse'}
                  </p>
                  <p className="mt-1 text-xs text-[#57534E]">
                    .txt reads 1 comment per line • .csv extracts &apos;comment&apos;,
                    &apos;text&apos;, or first column automatically
                  </p>
                </div>
              )}

              {/* Mode A / Preview Textarea */}
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="bulk-comments-textarea"
                    className="block text-xs font-semibold text-[#1E1B18]"
                  >
                    Comments Preview (1 Line = 1 Comment • Max {MAX_BULK_BATCH_LINES} lines)
                  </label>
                  <span className="font-mono text-[11px] text-[#57534E]">
                    Ctrl/Cmd+Enter to run
                  </span>
                </div>
                <textarea
                  id="bulk-comments-textarea"
                  rows={8}
                  value={rawPasteText}
                  onChange={(e) => setRawPasteText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handleRunBatch();
                    }
                  }}
                  placeholder="Paste one comment per line here...&#10;Example line 1: Great product update!&#10;Example line 2: bhai video mast banaya hai"
                  className="w-full resize-y rounded-xl border border-[#D6CCC2]/65 bg-white/80 p-3.5 font-sans text-sm leading-relaxed text-[#1E1B18] placeholder-[#57534E]/60 shadow-inner transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Progress Bar when Running */}
              <AnimatePresence>
                {isRunning && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 overflow-hidden rounded-xl border border-[#D6CCC2]/55 bg-[#FDFBF7]/90 p-3.5"
                  >
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#1E1B18]">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F46E5]" />
                        Analyzing {progress.total} comments across 3 engines...
                      </span>
                      <span className="font-mono text-[#4F46E5]">
                        {progress.current} / {progress.total}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${
                            progress.total > 0
                              ? (progress.current / progress.total) * 100
                              : 0
                          }%`,
                        }}
                        transition={SPRING_METER}
                        className="h-full rounded-full bg-[#4F46E5]"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Run Batch CTA */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#57534E]">
                  Borderline comments in{' '}
                  <span className="font-mono font-semibold text-[#92400E]">
                    {lowThreshold.toFixed(2)}–{highThreshold.toFixed(2)}
                  </span>{' '}
                  auto-route to the Dashboard Review Queue.
                </p>

                <button
                  type="button"
                  disabled={parsedLines.length === 0 || isRunning}
                  onClick={() => void handleRunBatch()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    Run Batch Analysis ({parsedLines.length})
                  </span>
                </button>
              </div>
            </GlassCard>
          ) : (
            <motion.div
              key={activeReport.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: EASE_LUXE }}
              className="space-y-5"
            >
              {/* Report Header */}
              <GlassCard variant="elevated" className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      {editingId === activeReport.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) =>
                              handleRenameKeyDown(e, activeReport.id)
                            }
                            className="rounded-lg border border-[#4F46E5] bg-white px-2.5 py-1 text-base font-bold text-[#1E1B18] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void commitRename(activeReport.id)}
                            className="rounded-lg bg-[#4F46E5] p-1.5 text-white"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelRename}
                            className="rounded-lg bg-[#E7E0D6] p-1.5 text-[#1E1B18]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <h2 className="text-lg font-bold text-[#1E1B18] sm:text-xl">
                            {activeReport.title}
                          </h2>
                          <button
                            type="button"
                            aria-label="Rename active report"
                            onClick={() => beginRename(activeReport)}
                            className="cursor-pointer rounded-lg p-1.5 text-[#57534E] hover:bg-white/80 hover:text-[#4F46E5]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-xs text-[#57534E]">
                      {formatBatchTimestamp(activeReport.createdAt)} • Avg
                      Latency: {activeReport.summary.avgLatencyMs}ms
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => exportReportToCsv(activeReport)}
                      className="glass-button-secondary inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-[#1E1B18]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#4F46E5]" />
                      <span>Export CSV Report</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleStartNewScan}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-indigo-500/25 hover:bg-[#4338CA]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Bulk Scan</span>
                    </button>
                  </div>
                </div>

                {/* Executive KPI Strip */}
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3.5">
                    <span className="text-xs font-semibold text-[#57534E]">
                      Total Comments Analyzed
                    </span>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#1E1B18]">
                      {activeReport.summary.total}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-300/50 bg-[#DCFCE7]/45 p-3.5">
                    <span className="text-xs font-semibold text-[#166534]">
                      Auto-Approved Safe
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="font-mono text-2xl font-bold text-[#1E1B18]">
                        {activeReport.summary.safe}
                      </span>
                      <span className="badge-safe rounded-full px-2 py-0.5 font-mono text-[11px] font-bold">
                        {Math.round(
                          (activeReport.summary.safe /
                            Math.max(1, activeReport.summary.total)) *
                            100
                        )}
                        %
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-300/60 bg-[#FEF3C7]/55 p-3.5">
                    <span className="text-xs font-semibold text-[#92400E]">
                      Sent to Human Review Queue
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="font-mono text-2xl font-bold text-[#1E1B18]">
                        {activeReport.summary.review}
                      </span>
                      <span className="badge-review rounded-full px-2 py-0.5 font-mono text-[11px] font-bold">
                        {Math.round(
                          (activeReport.summary.review /
                            Math.max(1, activeReport.summary.total)) *
                            100
                        )}
                        %
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-red-300/55 bg-[#FEE2E2]/50 p-3.5">
                    <span className="text-xs font-semibold text-[#991B1B]">
                      Auto-Flagged Toxic
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="font-mono text-2xl font-bold text-[#1E1B18]">
                        {activeReport.summary.toxic}
                      </span>
                      <span className="badge-toxic rounded-full px-2 py-0.5 font-mono text-[11px] font-bold">
                        {Math.round(
                          (activeReport.summary.toxic /
                            Math.max(1, activeReport.summary.total)) *
                            100
                        )}
                        %
                      </span>
                    </div>
                  </div>
                </div>

                {/* Distribution Bar + Language Chips */}
                <div className="mt-4 space-y-3">
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E7E0D6]/80 p-0.5">
                    {activeReport.summary.safe > 0 && (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${
                            (activeReport.summary.safe /
                              Math.max(1, activeReport.summary.total)) *
                            100
                          }%`,
                        }}
                        transition={SPRING_METER}
                        className="h-full rounded-l-full bg-emerald-600"
                      />
                    )}
                    {activeReport.summary.review > 0 && (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${
                            (activeReport.summary.review /
                              Math.max(1, activeReport.summary.total)) *
                            100
                          }%`,
                        }}
                        transition={SPRING_METER}
                        className="h-full bg-[#D97706]"
                      />
                    )}
                    {activeReport.summary.toxic > 0 && (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${
                            (activeReport.summary.toxic /
                              Math.max(1, activeReport.summary.total)) *
                            100
                          }%`,
                        }}
                        transition={SPRING_METER}
                        className="h-full rounded-r-full bg-red-600"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      Object.entries(activeReport.summary.languages) as [
                        DetectedLanguage,
                        number,
                      ][]
                    )
                      .filter(([, count]) => count > 0)
                      .map(([lang, count]) => (
                        <span
                          key={lang}
                          className="glass-pill rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#4F46E5]"
                        >
                          {lang === 'Devanagari Hindi' ? 'Hindi' : lang}: {count}
                        </span>
                      ))}
                  </div>
                </div>
              </GlassCard>

              {/* Filterable Line-by-Line Table */}
              <GlassCard variant="elevated" className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'all', label: 'All Comments' },
                        { id: 'safe', label: 'Safe Only' },
                        { id: 'pending', label: 'Human Review' },
                        { id: 'toxic', label: 'Toxic Only' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTableFilter(f.id)}
                        className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                          tableFilter === f.id
                            ? 'bg-[#4F46E5] text-white shadow-sm'
                            : 'glass-button-secondary text-[#57534E]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#57534E]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter comment text..."
                      className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 py-1.5 pr-3 pl-8 text-xs text-[#1E1B18] focus:border-[#4F46E5] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto rounded-xl border border-[#D6CCC2]/50 bg-white/75">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D6CCC2]/50 bg-[#FDFBF7]/90 text-[11px] font-bold text-[#57534E] uppercase">
                        <th className="px-3 py-3">Line #</th>
                        <th className="px-4 py-3">Comment Text</th>
                        <th className="px-3 py-3">Language</th>
                        <th className="px-3 py-3">Verdict</th>
                        <th className="px-3 py-3">DistilBERT</th>
                        <th className="px-3 py-3">TF-IDF</th>
                        <th className="px-4 py-3">Routing Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D6CCC2]/40">
                      {filteredReportItems.map((item) => (
                        <tr key={item.lineNumber} className="hover:bg-white/60">
                          <td className="px-3 py-3 font-mono font-bold text-[#57534E]">
                            #{item.lineNumber}
                          </td>
                          <td className="max-w-xs px-4 py-3 font-medium text-[#1E1B18]">
                            {item.text}
                          </td>
                          <td className="px-3 py-3 font-mono text-[11px] text-[#4F46E5]">
                            {item.detectedLanguage === 'Devanagari Hindi'
                              ? 'Hindi'
                              : item.detectedLanguage}
                          </td>
                          <td className="px-3 py-3">
                            {renderVerdictBadge(item.status)}
                          </td>
                          <td className="px-3 py-3 font-mono font-bold text-[#1E1B18]">
                            {(item.distilbertScore * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-3 font-mono text-[#57534E]">
                            {(item.tfidfScore * 100).toFixed(1)}%
                          </td>
                          <td className="px-4 py-3 text-[11px] text-[#57534E]">
                            {item.automatedAction}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GlassCard>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

