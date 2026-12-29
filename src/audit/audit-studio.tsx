import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Play,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  DUEL_TIME_LIMIT_SEC,
  DUEL_TOPICS,
  generateDuelQuestions,
  type DuelDifficulty,
  type DuelQuestion,
  type DuelTopicFilter,
} from "@/lib/duel-tiu-pool";
import { MathText } from "@/components/math-text";
import { FiguralStimulusView, FiguralTileSvg } from "@/components/figural-svg";
import { auditQuestion, type AuditIssue } from "./audit-rules";
import { ALL_AUDIT_TEMPLATES, type AuditTemplateEntry } from "./template-registry";

type TemplateQaStatus = "valid" | "visual" | "wrong" | "move_level";
type QaFilter = "all" | "unreviewed" | "valid" | "visual" | "wrong" | "move_level";
type DiffFilter = "all" | DuelDifficulty;
type StudioTab = "templates" | "deep";

interface SavedTemplateDecision {
  status: TemplateQaStatus;
  note: string;
  updatedAt: number;
}

interface GeneratedSample {
  idx: number;
  seed: number;
  question: DuelQuestion;
  autoStatus: "ok" | "warn" | "error";
  issues: AuditIssue[];
}

interface DeepTopicRow {
  topic: DuelTopicFilter;
  label: string;
  stdTpl: number;
  hotsTpl: number;
  overlap: number;
  errors: number;
  warns: number;
}

interface DeepIssueSample {
  topic: DuelTopicFilter;
  difficulty: DuelDifficulty;
  seed: number;
  templateId: string;
  severity: "error" | "warn";
  code: string;
  message: string;
  prompt: string;
}

const STORAGE_KEY = "duel_tiu_template_audit_v1";

function loadDecisions(): Record<string, SavedTemplateDecision> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SavedTemplateDecision>;
  } catch {
    return {};
  }
}

function saveDecisions(data: Record<string, SavedTemplateDecision>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function statusBadgeMeta(status?: TemplateQaStatus): {
  symbol: string;
  label: string;
  cls: string;
} {
  if (status === "valid") {
    return { symbol: "✓", label: "Valid", cls: "text-[#5fd38a] bg-[#5fd38a]/15 border-[#5fd38a]/40" };
  }
  if (status === "visual") {
    return { symbol: "⚠", label: "Revisi", cls: "text-amber-300 bg-amber-400/15 border-amber-400/40" };
  }
  if (status === "wrong") {
    return { symbol: "✕", label: "Salah/Bug", cls: "text-[#ff8b80] bg-[#e43d2f]/20 border-[#e43d2f]/50" };
  }
  if (status === "move_level") {
    return { symbol: "⇄", label: "Pindah Level", cls: "text-sky-300 bg-sky-400/15 border-sky-400/40" };
  }
  return { symbol: "○", label: "Belum", cls: "text-[#dce5ff]/55 bg-[#0a1438]/60 border-[#dce5ff]/15" };
}

export function AuditStudio() {
  const [tab, setTab] = useState<StudioTab>("templates");
  const [topicFilter, setTopicFilter] = useState<DuelTopicFilter>("campuran"); // "campuran" = Semua topik
  const [diffFilter, setDiffFilter] = useState<DiffFilter>("all");
  const [qaFilter, setQaFilter] = useState<QaFilter>("all");
  const [search, setSearch] = useState("");

  const [selectedId, setSelectedId] = useState<string>(ALL_AUDIT_TEMPLATES[0]?.id ?? "");
  const [sampleCount, setSampleCount] = useState<3 | 5 | 10>(5);
  const [baseSeed, setBaseSeed] = useState<number>(1001);
  const [showExplanation, setShowExplanation] = useState(true);

  const [decisions, setDecisions] = useState<Record<string, SavedTemplateDecision>>(loadDecisions);
  const [toast, setToast] = useState<string | null>(null);

  // Deep audit state
  const [deepRunning, setDeepRunning] = useState(false);
  const [deepTotal, setDeepTotal] = useState(0);
  const [deepRows, setDeepRows] = useState<DeepTopicRow[]>([]);
  const [deepIssues, setDeepIssues] = useState<DeepIssueSample[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_AUDIT_TEMPLATES.filter((tpl) => {
      if (topicFilter !== "campuran" && tpl.topic !== topicFilter) return false;
      if (diffFilter !== "all" && tpl.difficulty !== diffFilter) return false;
      const d = decisions[tpl.id];
      if (qaFilter === "unreviewed" && d) return false;
      if (qaFilter !== "all" && qaFilter !== "unreviewed" && d?.status !== qaFilter) return false;
      if (q && !tpl.id.toLowerCase().includes(q) && !tpl.label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [topicFilter, diffFilter, qaFilter, search, decisions]);

  const selectedTemplate: AuditTemplateEntry | null = useMemo(() => {
    return (
      filteredTemplates.find((t) => t.id === selectedId) ??
      ALL_AUDIT_TEMPLATES.find((t) => t.id === selectedId) ??
      filteredTemplates[0] ??
      null
    );
  }, [filteredTemplates, selectedId]);

  const selectedIdxInList = useMemo(() => {
    if (!selectedTemplate) return -1;
    return filteredTemplates.findIndex((t) => t.id === selectedTemplate.id);
  }, [filteredTemplates, selectedTemplate]);

  const samples: GeneratedSample[] = useMemo(() => {
    if (!selectedTemplate) return [];
    const list: GeneratedSample[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const seed = baseSeed + i * 37;
      const q = selectedTemplate.generate(seed);
      const audit = auditQuestion(q);
      list.push({
        idx: i + 1,
        seed,
        question: q,
        autoStatus: audit.status,
        issues: audit.issues,
      });
    }
    return list;
  }, [selectedTemplate, sampleCount, baseSeed]);

  const stats = useMemo(() => {
    let valid = 0;
    let visual = 0;
    let wrong = 0;
    let moveLevel = 0;
    for (const tpl of ALL_AUDIT_TEMPLATES) {
      const s = decisions[tpl.id]?.status;
      if (s === "valid") valid++;
      else if (s === "visual") visual++;
      else if (s === "wrong") wrong++;
      else if (s === "move_level") moveLevel++;
    }
    const reviewed = valid + visual + wrong + moveLevel;
    const total = ALL_AUDIT_TEMPLATES.length;
    const pct = total > 0 ? Math.round((reviewed / total) * 100) : 0;
    return { total, reviewed, valid, visual, wrong, moveLevel, pct };
  }, [decisions]);

  const updateDecision = (tplId: string, status: TemplateQaStatus) => {
    setDecisions((prev) => {
      const cur = prev[tplId];
      const next = { ...prev };
      if (cur?.status === status && !cur.note) {
        delete next[tplId];
      } else {
        next[tplId] = {
          status,
          note: cur?.note ?? "",
          updatedAt: Date.now(),
        };
      }
      saveDecisions(next);
      return next;
    });
  };

  const updateNote = (tplId: string, note: string) => {
    setDecisions((prev) => {
      const cur = prev[tplId];
      const next = {
        ...prev,
        [tplId]: {
          status: cur?.status ?? "visual",
          note,
          updatedAt: Date.now(),
        },
      };
      saveDecisions(next);
      return next;
    });
  };

  const goPrev = () => {
    if (selectedIdxInList > 0) {
      setSelectedId(filteredTemplates[selectedIdxInList - 1].id);
    }
  };

  const goNext = () => {
    if (selectedIdxInList >= 0 && selectedIdxInList + 1 < filteredTemplates.length) {
      setSelectedId(filteredTemplates[selectedIdxInList + 1].id);
    }
  };

  const buildRevisionItems = () => {
    return ALL_AUDIT_TEMPLATES.map((tpl) => ({
      tpl,
      decision: decisions[tpl.id],
    })).filter(
      ({ decision }) =>
        decision &&
        (decision.status === "visual" ||
          decision.status === "wrong" ||
          decision.status === "move_level")
    );
  };

  const handleCopyMarkdown = async () => {
    const items = buildRevisionItems();
    if (items.length === 0) {
      showToast("Belum ada template yang ditandai perlu revisi / salah / pindah level.");
      return;
    }
    const lines: string[] = [
      `# Laporan Audit Template TIU`,
      `Tanggal: ${new Date().toLocaleString("id-ID")} | Template perlu tindak lanjut: ${items.length} / ${stats.total}`,
      "",
    ];
    for (const { tpl, decision } of items) {
      const sample = tpl.generate(baseSeed);
      const stLabel = statusBadgeMeta(decision?.status).label;
      lines.push(`## \`${tpl.id}\` — ${tpl.label}`);
      lines.push(`- **Topik:** ${tpl.topic} | **Mode:** ${tpl.difficulty.toUpperCase()} | **Status QA:** ${stLabel}`);
      if (decision?.note) lines.push(`- **Catatan Revisi:** ${decision.note}`);
      lines.push(`- **Contoh Soal (seed \`${baseSeed}\`):** ${sample.prompt}`);
      lines.push(`- **Opsi:** ${sample.options.map((o) => `${o.key}. ${o.label}`).join(" | ")}`);
      lines.push(`- **Kunci:** ${sample.correctKey}`);
      lines.push("");
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast(`${items.length} template disalin ke clipboard (Markdown)!`);
    } catch {
      showToast("Gagal menyalin ke clipboard.");
    }
  };

  const handleDownloadJson = () => {
    const items = buildRevisionItems().map(({ tpl, decision }) => {
      const sample = tpl.generate(baseSeed);
      return {
        templateId: tpl.id,
        topic: tpl.topic,
        difficulty: tpl.difficulty,
        label: tpl.label,
        qaStatus: decision?.status,
        note: decision?.note ?? "",
        sampleSeed: baseSeed,
        samplePrompt: sample.prompt,
        sampleOptions: sample.options,
        sampleCorrectKey: sample.correctKey,
      };
    });
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-template-tiu-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`File JSON (${items.length} template) diunduh.`);
  };

  const handleResetQa = () => {
    setDecisions({});
    saveDecisions({});
    showToast("Semua tanda QA template telah direset.");
  };

  const runBrowserDeepAudit = () => {
    setDeepRunning(true);
    window.setTimeout(() => {
      const specificTopics = DUEL_TOPICS.filter((t) => t.id !== "campuran");
      const rows: DeepTopicRow[] = [];
      const samplesOut: DeepIssueSample[] = [];
      let total = 0;

      for (const t of specificTopics) {
        const stdTpls = new Set<string>();
        const hotsTpls = new Set<string>();
        let errors = 0;
        let warns = 0;

        for (const diff of ["standard", "hots"] as DuelDifficulty[]) {
          for (let r = 0; r < 20; r++) {
            const seed = 500_000 + r * 17 + t.id.length * 11 + diff.length * 5;
            const qs = generateDuelQuestions(t.id, diff, 5, seed);
            for (const q of qs) {
              total++;
              const tpl = q.templateId ?? "(tanpa-id)";
              if (diff === "standard") stdTpls.add(tpl);
              else hotsTpls.add(tpl);

              const res = auditQuestion(q);
              for (const issue of res.issues) {
                if (issue.severity === "error") errors++;
                else warns++;
                if (samplesOut.length < 60) {
                  samplesOut.push({
                    topic: t.id,
                    difficulty: diff,
                    seed,
                    templateId: tpl,
                    severity: issue.severity,
                    code: issue.code,
                    message: issue.message,
                    prompt: q.prompt,
                  });
                }
              }
            }
          }
        }

        const overlap = [...stdTpls].filter((id) => hotsTpls.has(id)).length;
        errors += overlap;

        rows.push({
          topic: t.id,
          label: t.label,
          stdTpl: stdTpls.size,
          hotsTpl: hotsTpls.size,
          overlap,
          errors,
          warns,
        });
      }

      setDeepTotal(total);
      setDeepRows(rows);
      setDeepIssues(samplesOut);
      setDeepRunning(false);
    }, 20);
  };

  const inspectTemplateFromDeep = (sample: DeepIssueSample) => {
    const matched = ALL_AUDIT_TEMPLATES.find((t) => t.id === sample.templateId);
    if (matched) {
      setTopicFilter("campuran");
      setDiffFilter("all");
      setQaFilter("all");
      setSearch("");
      setSelectedId(matched.id);
      setBaseSeed(sample.seed);
      setTab("templates");
      showToast(`Membuka template ${matched.id}`);
    } else {
      showToast(`Template ${sample.templateId} tidak ditemukan di katalog.`);
    }
  };

  const currentDecision = selectedTemplate ? decisions[selectedTemplate.id] : undefined;

  return (
    <div className="min-h-screen px-4 py-5 text-[#fffdf8] sm:px-6">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Top Header + Progress */}
        <header className="rounded-2xl border border-[#243980] bg-[#101b42]/92 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#d6ff43] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#09112b]">
                  Dev Only
                </span>
                <h1 className="text-xl font-black tracking-tight sm:text-2xl">
                  TIU Template Audit Studio
                </h1>
              </div>
              <p className="mt-0.5 text-xs text-[#dce5ff]/70">
                Audit seluruh <strong>{stats.total} template</strong> dengan banyak variasi angka (tidak masuk bundle produksi{" "}
                <code className="text-[#d6ff43]">dist/</code>). Standard {DUEL_TIME_LIMIT_SEC.standard} dtk · HOTS{" "}
                {DUEL_TIME_LIMIT_SEC.hots} dtk.
              </p>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-[#243980] bg-[#0a1438]/75 p-1">
              <button
                type="button"
                onClick={() => setTab("templates")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  tab === "templates"
                    ? "bg-[#d6ff43] text-[#09112b]"
                    : "text-[#dce5ff]/80 hover:text-[#fffdf8]"
                }`}
              >
                Katalog Template ({stats.total})
              </button>
              <button
                type="button"
                onClick={() => setTab("deep")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  tab === "deep"
                    ? "bg-[#d6ff43] text-[#09112b]"
                    : "text-[#dce5ff]/80 hover:text-[#fffdf8]"
                }`}
              >
                Audit Massal Otomatis
              </button>
            </div>
          </div>

          {/* Progress & Export */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dce5ff]/12 pt-3">
            <div className="flex flex-1 flex-wrap items-center gap-3 min-w-[260px]">
              <div className="text-xs font-bold tabular-nums">
                Progress: <span className="text-[#d6ff43]">{stats.reviewed}/{stats.total}</span> ({stats.pct}%)
              </div>
              <div className="h-2 flex-1 min-w-[120px] max-w-[240px] overflow-hidden rounded-full bg-[#09112b]">
                <div
                  className="h-full rounded-full bg-[#d6ff43] transition-all"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
                <span className="text-[#5fd38a]">✓ {stats.valid}</span>
                <span className="text-amber-300">⚠ {stats.visual}</span>
                <span className="text-[#ff8b80]">✕ {stats.wrong}</span>
                <span className="text-sky-300">⇄ {stats.moveLevel}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6ff43] px-3 py-1.5 text-xs font-black text-[#09112b] hover:bg-[#c3ee2a] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Salin Laporan Revisi
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce5ff]/25 bg-[#0a1438] px-3 py-1.5 text-xs font-bold text-[#fffdf8] hover:border-[#d6ff43] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> JSON
              </button>
              <button
                type="button"
                onClick={handleResetQa}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e43d2f]/45 bg-[#e43d2f]/15 px-3 py-1.5 text-xs font-bold text-[#ff8b80] hover:bg-[#e43d2f]/25 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>
        </header>

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-[#d6ff43] bg-[#09112b] px-4 py-2.5 text-xs font-bold text-[#d6ff43] shadow-xl">
            {toast}
          </div>
        )}

        {tab === "templates" ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[310px_minmax(0,1fr)] items-start">
            {/* LEFT SIDEBAR: Template Catalog */}
            <aside className="rounded-2xl border border-[#243980] bg-[#101b42]/92 p-3 lg:sticky lg:top-4 space-y-2.5">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#dce5ff]/45" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari template ID / nama..."
                  className="w-full rounded-lg border border-[#243980] bg-[#0a1438] py-2 pl-8 pr-2.5 text-xs text-[#fffdf8] placeholder:text-[#dce5ff]/40 focus:border-[#d6ff43] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value as DuelTopicFilter)}
                  className="rounded-lg border border-[#243980] bg-[#0a1438] px-2 py-1.5 text-[11px] font-bold text-[#fffdf8]"
                >
                  <option value="campuran">Semua Topik</option>
                  {DUEL_TOPICS.filter((t) => t.id !== "campuran").map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.shortLabel}
                    </option>
                  ))}
                </select>
                <select
                  value={diffFilter}
                  onChange={(e) => setDiffFilter(e.target.value as DiffFilter)}
                  className="rounded-lg border border-[#243980] bg-[#0a1438] px-2 py-1.5 text-[11px] font-bold text-[#fffdf8]"
                >
                  <option value="all">Semua Mode</option>
                  <option value="standard">Standard</option>
                  <option value="hots">HOTS</option>
                </select>
              </div>

              <select
                value={qaFilter}
                onChange={(e) => setQaFilter(e.target.value as QaFilter)}
                className="w-full rounded-lg border border-[#243980] bg-[#0a1438] px-2 py-1.5 text-[11px] font-bold text-[#fffdf8]"
              >
                <option value="all">Semua Status ({filteredTemplates.length})</option>
                <option value="unreviewed">Belum Diaudit</option>
                <option value="valid">✓ Valid</option>
                <option value="visual">⚠ Bahasa / Visual</option>
                <option value="wrong">✕ Bug / Salah</option>
                <option value="move_level">⇄ Pindah Level</option>
              </select>

              <div className="max-h-[62vh] space-y-1 overflow-y-auto pr-1">
                {filteredTemplates.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#dce5ff]/55">
                    Tidak ada template yang cocok.
                  </p>
                ) : (
                  filteredTemplates.map((tpl) => {
                    const active = selectedTemplate?.id === tpl.id;
                    const badge = statusBadgeMeta(decisions[tpl.id]?.status);
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedId(tpl.id)}
                        className={`flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? "border-[#d6ff43] bg-[#1a2c6b]"
                            : "border-transparent bg-[#0a1438]/55 hover:border-[#dce5ff]/25 hover:bg-[#132258]/70"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[10px] font-black ${badge.cls}`}
                        >
                          {badge.symbol}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-mono text-[10px] font-bold text-[#d6ff43]">
                              {tpl.id}
                            </span>
                            <span
                              className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-black uppercase ${
                                tpl.difficulty === "hots"
                                  ? "bg-[#e43d2f]/25 text-[#ff9f96]"
                                  : "bg-[#2143d8]/45 text-[#dce5ff]"
                              }`}
                            >
                              {tpl.difficulty === "hots" ? "HOTS" : "STD"}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] font-medium text-[#dce5ff]/90">
                            {tpl.label}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* RIGHT PANE: Template Inspector */}
            <main className="space-y-4 min-w-0">
              {!selectedTemplate ? (
                <div className="rounded-2xl border border-[#243980] bg-[#101b42]/80 p-10 text-center text-sm text-[#dce5ff]/75">
                  Pilih salah satu template dari katalog di sebelah kiri.
                </div>
              ) : (
                <>
                  {/* Template Header + QA Decision Bar */}
                  <section className="rounded-2xl border border-[#243980] bg-[#101b42]/92 p-4 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                          <span className="rounded bg-[#09112b] px-2 py-0.5 font-bold text-[#dce5ff]">
                            {selectedTemplate.topicLabel}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 font-black uppercase ${
                              selectedTemplate.difficulty === "hots"
                                ? "bg-[#e43d2f]/25 text-[#ff9f96]"
                                : "bg-[#2143d8]/50 text-[#dce5ff]"
                            }`}
                          >
                            {selectedTemplate.difficulty === "hots" ? "HOTS · 90 dtk" : "Standard · 45 dtk"}
                          </span>
                          <span className="rounded border border-[#d6ff43]/40 bg-[#d6ff43]/10 px-2 py-0.5 font-bold text-[#d6ff43]">
                            {selectedTemplate.id}
                          </span>
                        </div>
                        <h2 className="mt-1.5 text-lg font-black text-[#fffdf8]">
                          {selectedTemplate.label}
                        </h2>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={selectedIdxInList <= 0}
                          onClick={goPrev}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#dce5ff]/25 bg-[#0a1438] px-2.5 py-1.5 text-xs font-bold text-[#fffdf8] hover:border-[#d6ff43] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" /> Prev
                        </button>
                        <button
                          type="button"
                          disabled={
                            selectedIdxInList < 0 || selectedIdxInList + 1 >= filteredTemplates.length
                          }
                          onClick={goNext}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#dce5ff]/25 bg-[#0a1438] px-2.5 py-1.5 text-xs font-bold text-[#fffdf8] hover:border-[#d6ff43] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                        >
                          Next <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Template-level QA decision buttons + Note */}
                    <div className="flex flex-col gap-2 border-t border-[#dce5ff]/12 pt-3 sm:flex-row sm:items-center">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateDecision(selectedTemplate.id, "valid")}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                            currentDecision?.status === "valid"
                              ? "border-[#5fd38a] bg-[#5fd38a] text-[#09112b]"
                              : "border-[#5fd38a]/40 text-[#5fd38a] hover:bg-[#5fd38a]/15"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" /> Valid
                        </button>
                        <button
                          type="button"
                          onClick={() => updateDecision(selectedTemplate.id, "visual")}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                            currentDecision?.status === "visual"
                              ? "border-amber-400 bg-amber-400 text-[#09112b]"
                              : "border-amber-400/40 text-amber-300 hover:bg-amber-400/15"
                          }`}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" /> Bahasa/Visual
                        </button>
                        <button
                          type="button"
                          onClick={() => updateDecision(selectedTemplate.id, "wrong")}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                            currentDecision?.status === "wrong"
                              ? "border-[#e43d2f] bg-[#e43d2f] text-[#fffdf8]"
                              : "border-[#e43d2f]/50 text-[#ff8b80] hover:bg-[#e43d2f]/15"
                          }`}
                        >
                          <X className="h-3.5 w-3.5" /> Bug/Salah
                        </button>
                        <button
                          type="button"
                          onClick={() => updateDecision(selectedTemplate.id, "move_level")}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                            currentDecision?.status === "move_level"
                              ? "border-sky-400 bg-sky-400 text-[#09112b]"
                              : "border-sky-400/45 text-sky-300 hover:bg-sky-400/15"
                          }`}
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" /> Pindah Level
                        </button>
                      </div>

                      <input
                        type="text"
                        value={currentDecision?.note ?? ""}
                        onChange={(e) => updateNote(selectedTemplate.id, e.target.value)}
                        placeholder="Catatan revisi untuk template ini..."
                        className="flex-1 rounded-lg border border-[#243980] bg-[#0a1438] px-3 py-1.5 text-xs text-[#fffdf8] placeholder:text-[#dce5ff]/40 focus:border-[#d6ff43] focus:outline-none"
                      />
                    </div>

                    {/* Variation Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dce5ff]/12 pt-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#dce5ff]/75">Jumlah variasi:</span>
                        {([3, 5, 10] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setSampleCount(cnt)}
                            className={`rounded-md border px-2.5 py-1 font-bold cursor-pointer ${
                              sampleCount === cnt
                                ? "border-[#d6ff43] bg-[#d6ff43] text-[#09112b]"
                                : "border-[#dce5ff]/20 bg-[#0a1438] text-[#dce5ff]"
                            }`}
                          >
                            {cnt}×
                          </button>
                        ))}
                        <label className="ml-2 inline-flex items-center gap-1.5 font-semibold text-[#dce5ff]/80 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showExplanation}
                            onChange={(e) => setShowExplanation(e.target.checked)}
                            className="accent-[#d6ff43]"
                          />
                          Pembahasan
                        </label>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          value={baseSeed}
                          onChange={(e) => setBaseSeed(Number(e.target.value) || 0)}
                          className="w-24 rounded-lg border border-[#243980] bg-[#0a1438] px-2.5 py-1 font-mono text-xs text-[#fffdf8]"
                        />
                        <button
                          type="button"
                          onClick={() => setBaseSeed(Math.floor(Math.random() * 900_000) + 1000)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6ff43]/60 bg-[#d6ff43]/15 px-3 py-1 font-bold text-[#d6ff43] hover:bg-[#d6ff43]/25 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Acak Ulang Variasi
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Sample Variations */}
                  <div className="space-y-3">
                    {samples.map((s) => {
                      const q = s.question;
                      return (
                        <article
                          key={`${selectedTemplate.id}-${s.seed}`}
                          className={`rounded-2xl border p-4 space-y-3 ${
                            s.autoStatus === "error"
                              ? "border-[#e43d2f]/80 bg-[#1a1333]/92"
                              : s.autoStatus === "warn"
                              ? "border-amber-400/70 bg-[#141f46]/92"
                              : "border-[#243980] bg-[#101b42]/88"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-[#09112b] px-2 py-0.5 font-black text-[#fffdf8]">
                                Variasi #{s.idx}
                              </span>
                              <span className="text-[#dce5ff]/65">seed: {s.seed}</span>
                            </div>
                            {s.autoStatus === "ok" && (
                              <span className="rounded-full bg-[#5fd38a]/20 px-2.5 py-0.5 font-sans font-bold text-[#5fd38a]">
                                ✓ Auto Bersih
                              </span>
                            )}
                            {s.autoStatus === "warn" && (
                              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 font-sans font-bold text-amber-300">
                                ⚠ {s.issues.length} Warn
                              </span>
                            )}
                            {s.autoStatus === "error" && (
                              <span className="rounded-full bg-[#e43d2f]/25 px-2.5 py-0.5 font-sans font-bold text-[#ff8b80]">
                                ✕ {s.issues.length} Error
                              </span>
                            )}
                          </div>

                          {s.issues.length > 0 && (
                            <ul className="space-y-1 rounded-xl border border-[#e43d2f]/40 bg-[#09112b]/80 p-2.5 text-xs">
                              {s.issues.map((iss, idx) => (
                                <li
                                  key={idx}
                                  className={iss.severity === "error" ? "text-[#ff8b80]" : "text-amber-300"}
                                >
                                  <strong className="font-mono uppercase">
                                    [{iss.severity}] {iss.code}:
                                  </strong>{" "}
                                  {iss.message}
                                </li>
                              ))}
                            </ul>
                          )}

                          <div className="space-y-2.5">
                            <div className="text-base font-bold leading-relaxed text-[#fffdf8]">
                              <MathText text={q.prompt} tone="dark" />
                            </div>

                            {q.sequence && (
                              <div className="flex flex-wrap gap-2">
                                {q.sequence.map((val, idx) => (
                                  <span
                                    key={idx}
                                    className={`min-w-[44px] rounded-lg border px-2.5 py-1.5 text-center font-mono text-sm font-extrabold ${
                                      val === "?"
                                        ? "border-[#d6ff43] bg-[#d6ff43]/20 text-[#d6ff43]"
                                        : "border-[#dce5ff]/35 bg-[#0a1438] text-[#fffdf8]"
                                    }`}
                                  >
                                    {val}
                                  </span>
                                ))}
                              </div>
                            )}

                            {q.table && (
                              <div className="overflow-x-auto">
                                <table className="border-collapse border border-[#dce5ff]/40 text-center">
                                  {q.table.headers && (
                                    <thead>
                                      <tr>
                                        {q.table.headers.map((h, i) => (
                                          <th
                                            key={i}
                                            className="border border-[#dce5ff]/40 bg-[#1b2f73] px-3 py-1 text-xs font-bold text-[#d6ff43]"
                                          >
                                            {h}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                  )}
                                  <tbody>
                                    {q.table.rows.map((row, rIdx) => (
                                      <tr key={rIdx}>
                                        {row.map((cell, cIdx) => (
                                          <td
                                            key={cIdx}
                                            className={`min-w-[44px] border border-[#dce5ff]/40 px-3 py-1.5 font-mono text-sm font-bold ${
                                              cell.trim() === "?"
                                                ? "bg-[#d6ff43]/20 text-[#d6ff43]"
                                                : "bg-[#0a1438] text-[#fffdf8]"
                                            }`}
                                          >
                                            <MathText text={cell} tone="dark" />
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}

                            {q.figuralStimulus && (
                              <div className="inline-flex rounded-xl border border-[#dce5ff] bg-[#fffdf8] p-2.5">
                                <FiguralStimulusView stimulus={q.figuralStimulus} compact />
                              </div>
                            )}
                          </div>

                          {q.figuralOptions ? (
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {q.figuralOptions.map((opt) => {
                                const isCorrect = opt.key === q.correctKey;
                                return (
                                  <div
                                    key={opt.key}
                                    className={`relative flex min-h-[76px] items-center justify-center rounded-xl border-2 bg-[#fffdf8] p-2 ${
                                      isCorrect
                                        ? "border-[#d6ff43] ring-2 ring-[#d6ff43]/60"
                                        : "border-[#cbd5e1]"
                                    }`}
                                  >
                                    <span
                                      className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-black ${
                                        isCorrect
                                          ? "bg-[#d6ff43] text-[#09112b]"
                                          : "bg-[#112054] text-[#fffdf8]"
                                      }`}
                                    >
                                      {opt.key}
                                      {isCorrect ? " ✓" : ""}
                                    </span>
                                    <div className="h-14 w-14">
                                      <FiguralTileSvg spec={opt.spec} />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {q.options.map((opt) => {
                                const isCorrect = opt.key === q.correctKey;
                                return (
                                  <div
                                    key={opt.key}
                                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
                                      isCorrect
                                        ? "border-[#d6ff43] bg-[#d6ff43]/20 text-[#d6ff43]"
                                        : "border-[#dce5ff]/20 bg-[#0a1438]/70 text-[#dce5ff]/90"
                                    }`}
                                  >
                                    <span
                                      className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-black ${
                                        isCorrect
                                          ? "bg-[#d6ff43] text-[#09112b]"
                                          : "bg-[#1b2f73] text-[#dce5ff]"
                                      }`}
                                    >
                                      {opt.key}
                                    </span>
                                    <span className="flex-1">
                                      <MathText text={opt.label} tone="dark" />
                                    </span>
                                    {isCorrect && <Check className="h-4 w-4 shrink-0" />}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {showExplanation && (
                            <div className="rounded-xl border border-[#dce5ff]/15 bg-[#09112b]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#dce5ff]/85 whitespace-pre-line">
                              <span className="font-bold text-[#d6ff43]">Pembahasan: </span>
                              <MathText text={q.explanation} tone="dark" />
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </main>
          </div>
        ) : (
          /* Tab 2: Deep Automated Batch Check */
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#243980] bg-[#101b42]/90 p-5">
              <div>
                <h2 className="text-lg font-black">Audit Massal Otomatis (1.600 Soal)</h2>
                <p className="text-xs text-[#dce5ff]/75">
                  Menguji 100 soal × 8 topik × 2 mode: struktur opsi, nilai rusak, ekuivalensi
                  antaropsi, batas kewajaran angka, dan overlap Standard vs HOTS.
                </p>
              </div>
              <button
                type="button"
                disabled={deepRunning}
                onClick={runBrowserDeepAudit}
                className="inline-flex items-center gap-2 rounded-xl bg-[#d6ff43] px-4 py-2.5 text-xs font-black text-[#09112b] hover:bg-[#c3ee2a] disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {deepRunning ? "Menjalankan..." : "Jalankan Audit 1.600 Soal"}
              </button>
            </div>

            {deepRows.length > 0 && (
              <div className="rounded-2xl border border-[#243980] bg-[#101b42]/90 overflow-x-auto">
                <div className="border-b border-[#243980] px-5 py-3 text-xs font-bold text-[#dce5ff]">
                  Selesai mengaudit <strong className="text-[#d6ff43]">{deepTotal}</strong> soal.
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0a1438] text-[#dce5ff]/75">
                    <tr>
                      <th className="px-4 py-2.5">Topik</th>
                      <th className="px-4 py-2.5">Template Std</th>
                      <th className="px-4 py-2.5">Template HOTS</th>
                      <th className="px-4 py-2.5">Overlap</th>
                      <th className="px-4 py-2.5">Error</th>
                      <th className="px-4 py-2.5">Warning</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#243980]/60 font-mono">
                    {deepRows.map((r) => (
                      <tr key={r.topic}>
                        <td className="px-4 py-2.5 font-sans font-bold text-[#fffdf8]">{r.label}</td>
                        <td className="px-4 py-2.5">{r.stdTpl}</td>
                        <td className="px-4 py-2.5">{r.hotsTpl}</td>
                        <td className={`px-4 py-2.5 font-black ${r.overlap > 0 ? "text-[#ff8b80]" : "text-[#5fd38a]"}`}>
                          {r.overlap}
                        </td>
                        <td className={`px-4 py-2.5 font-black ${r.errors > 0 ? "text-[#ff8b80]" : "text-[#5fd38a]"}`}>
                          {r.errors}
                        </td>
                        <td className={`px-4 py-2.5 font-black ${r.warns > 0 ? "text-amber-300" : "text-[#dce5ff]/60"}`}>
                          {r.warns}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {deepIssues.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-black text-[#fffdf8]">
                  Contoh Temuan ({deepIssues.length} ditampilkan)
                </h3>
                {deepIssues.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#243980] bg-[#101b42]/85 p-3.5 text-xs"
                  >
                    <div className="space-y-1 flex-1 min-w-[240px]">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono">
                        <span
                          className={`rounded px-2 py-0.5 font-black uppercase ${
                            s.severity === "error"
                              ? "bg-[#e43d2f]/25 text-[#ff8b80]"
                              : "bg-amber-400/20 text-amber-300"
                          }`}
                        >
                          {s.severity}
                        </span>
                        <span className="font-bold text-[#d6ff43]">{s.code}</span>
                        <span className="text-[#dce5ff]/75">
                          {s.topic}/{s.difficulty} · {s.templateId} · seed {s.seed}
                        </span>
                      </div>
                      <p className="font-semibold text-[#fffdf8]">{s.message}</p>
                      <p className="text-[#dce5ff]/70 line-clamp-2">{s.prompt}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => inspectTemplateFromDeep(s)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#d6ff43]/60 bg-[#d6ff43]/15 px-3 py-1.5 font-bold text-[#d6ff43] hover:bg-[#d6ff43]/25 cursor-pointer"
                    >
                      <Search className="h-3.5 w-3.5" /> Buka Template
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
