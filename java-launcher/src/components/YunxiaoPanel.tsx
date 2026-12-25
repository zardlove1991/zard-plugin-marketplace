import { createElement, memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  ClipboardList,
  Clock3,
  GitPullRequest,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Settings,
  X,
} from "lucide-react";
import {
  api,
  type YunxiaoChangeRequest,
  type YunxiaoEffort,
  type YunxiaoStatus,
  type YunxiaoTask,
  type YunxiaoTaskDetail,
} from "../lib/tauri";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

function errText(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  return String(e ?? "未知错误");
}

const KNOWN_STATUS = [
  { value: "28", label: "待确认" },
  { value: "100005", label: "待处理" },
  { value: "30", label: "重新打开" },
  { value: "32", label: "已确认" },
  { value: "154395", label: "分析中" },
  { value: "165115", label: "分析完成" },
  { value: "156603", label: "设计中" },
  { value: "307012", label: "设计完成" },
  { value: "142838", label: "开发中" },
  { value: "100011", label: "开发完成" },
  { value: "100010", label: "处理中" },
  { value: "1757acca546775d33587ee0e24", label: "待测试" },
  { value: "100012", label: "测试中" },
  { value: "4bd9adb7984ecf063aaa9234e8", label: "待验收" },
  { value: "100014", label: "已完成" },
  { value: "100085", label: "已关闭" },
  { value: "141230", label: "已取消" },
];

const CATEGORY_LABEL: Record<string, string> = {
  Req: "需求",
  Task: "任务",
  Bug: "缺陷",
};

const pad = (n: number) => String(n).padStart(2, "0");

function formatTime(ms: number): string {
  if (!ms) return "—";
  const d = new Date(ms);
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function dateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function today(): string {
  return dateDaysAgo(0);
}

function weekStart(): string {
  return dateDaysAgo((new Date().getDay() + 6) % 7);
}

function categoryClass(cat: string): string {
  if (cat === "Bug") return "bg-rose-500/15 text-rose-500";
  if (cat === "Req") return "bg-sky-500/15 text-sky-500";
  return "bg-violet-500/15 text-violet-400";
}

function priorityClass(p: string): string {
  if (p === "高") return "text-rose-500";
  if (p === "中") return "text-amber-500";
  return "text-muted";
}

function statusClass(name: string): string {
  if (name === "待验收" || name === "测试中") return "bg-amber-500/15 text-amber-500";
  if (name === "开发中" || name === "处理中") return "bg-sky-500/15 text-sky-500";
  if (name === "已完成") return "bg-emerald-500/15 text-emerald-500";
  return "bg-(--surface-raised) text-muted";
}

function renderBold(s: string) {
  return s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-medium text-(--app-fg)">{part.slice(2, -2)}</strong>
    ) : (
      part
    ),
  );
}

function PreviewableImage({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <img
        src={src}
        alt={alt}
        title="点击放大预览"
        onClick={() => setOpen(true)}
        className="max-w-full rounded-lg border border-(--border) cursor-zoom-in"
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-auto max-w-[96vw] max-h-[96vh] p-2 overflow-hidden bg-transparent border-0 shadow-none">
          <DialogTitle className="sr-only">{alt || "图片预览"}</DialogTitle>
          <img
            src={src}
            alt={alt}
            className="max-w-[92vw] max-h-[90vh] object-contain rounded-lg"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function YunxiaoImage({
  workitemId,
  fileIdentifier,
  alt,
}: {
  workitemId: string;
  fileIdentifier: string;
  alt: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setSrc(null);
    setFailed(false);
    api.yunxiaoWorkitemFileUrl(workitemId, fileIdentifier)
      .then((url) => { if (active) setSrc(url); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [workitemId, fileIdentifier]);

  if (failed) {
    return <div className="text-xs text-muted">图片加载失败（{alt || fileIdentifier}）</div>;
  }
  if (!src) {
    return <div className="skeleton h-24 rounded-lg" />;
  }
  return <PreviewableImage src={src} alt={alt} />;
}

/** 轻量 Markdown 展示：标题、列表、加粗、云效图片，纯文本渲染不插入 HTML。 */
function MarkdownView({ text, workitemId }: { text: string; workitemId: string }) {
  return (
    <div className="space-y-1 text-xs text-secondary leading-relaxed">
      {text.split(/\r?\n/).map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1.5" />;
        const image = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
        if (image) {
          const fileIdentifier = image[2].match(/[?&]fileIdentifier=([^&#]+)/)?.[1];
          return (
            <div key={i} className="py-1">
              {fileIdentifier ? (
                <YunxiaoImage
                  workitemId={workitemId}
                  fileIdentifier={decodeURIComponent(fileIdentifier)}
                  alt={image[1]}
                />
              ) : (
                <PreviewableImage src={image[2]} alt={image[1]} />
              )}
            </div>
          );
        }
        const heading = line.match(/^(#{1,4})\s+(.*)$/);
        if (heading) {
          return (
            <div key={i} className="font-semibold text-[13px] text-(--app-fg) mt-1.5">
              {renderBold(heading[2])}
            </div>
          );
        }
        const bullet = line.match(/^[-*]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={i} className="flex gap-1.5 pl-2">
              <span className="text-(--accent) shrink-0">•</span>
              <span>{renderBold(bullet[1])}</span>
            </div>
          );
        }
        return <div key={i}>{renderBold(line)}</div>;
      })}
    </div>
  );
}

const RICH_TEXT_CLASS: Record<string, string> = {
  article: "",
  div: "",
  p: "my-1",
  ul: "list-disc pl-4 my-1",
  ol: "list-decimal pl-4 my-1",
  li: "my-0.5",
  strong: "font-semibold text-(--app-fg)",
  b: "font-semibold text-(--app-fg)",
  em: "italic",
  i: "italic",
  u: "underline",
  s: "line-through",
  blockquote: "border-l-2 border-(--border) pl-2 my-1",
  pre: "surface-raised rounded p-2 overflow-auto my-1",
  code: "mono surface-raised px-1 rounded",
  h1: "font-semibold text-[13px] text-(--app-fg) mt-1.5",
  h2: "font-semibold text-[13px] text-(--app-fg) mt-1.5",
  h3: "font-semibold text-[13px] text-(--app-fg) mt-1.5",
  h4: "font-semibold text-[13px] text-(--app-fg) mt-1.5",
  h5: "font-semibold text-[13px] text-(--app-fg) mt-1.5",
  h6: "font-semibold text-[13px] text-(--app-fg) mt-1.5",
  table: "w-full border-collapse text-[11px]",
  thead: "",
  tbody: "",
  tfoot: "",
  tr: "",
  th: "border border-(--border) px-2 py-1 text-left align-top font-semibold text-(--app-fg) surface-raised",
  td: "border border-(--border) px-2 py-1 text-left align-top",
  caption: "text-[11px] text-muted mb-1 text-left",
};

/** 云效 RICHTEXT（htmlValue）安全渲染：只用白名单标签构造 React 元素，不插入原始 HTML。 */
function RichTextView({ html, workitemId }: { html: string; workitemId: string }) {
  const nodes = useMemo(() => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const render = (node: Node, key: string): ReactNode => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent;
      if (node.nodeType !== Node.ELEMENT_NODE) return null;
      const el = node as Element;
      const tag = el.tagName.toLowerCase();
      const children: ReactNode[] = Array.from(el.childNodes).map((c, i) =>
        render(c, `${key}-${i}`),
      );
      if (tag === "br") return <br key={key} />;
      if (tag === "hr") return <hr key={key} className="my-2 border-(--border)" />;
      if (tag === "img") {
        const src = el.getAttribute("src") || "";
        const alt = el.getAttribute("alt") || "";
        const fileIdentifier = src.match(/[?&]fileIdentifier=([^&#]+)/)?.[1];
        if (fileIdentifier) {
          return (
            <YunxiaoImage
              key={key}
              workitemId={workitemId}
              fileIdentifier={decodeURIComponent(fileIdentifier)}
              alt={alt}
            />
          );
        }
        return /^https?:\/\//i.test(src) ? <PreviewableImage key={key} src={src} alt={alt} /> : null;
      }
      if (tag === "a") {
        const href = el.getAttribute("href") || "";
        return /^https?:\/\//i.test(href) ? (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="text-(--accent) underline">
            {children}
          </a>
        ) : (
          <span key={key}>{children}</span>
        );
      }
      if (tag === "span") {
        const style = el.getAttribute("style") || "";
        let content: ReactNode = children;
        if (/font-weight\s*:\s*(bold|[6-9]00)/i.test(style)) content = <strong>{content}</strong>;
        if (/font-style\s*:\s*italic/i.test(style)) content = <em>{content}</em>;
        if (/text-decoration(-line)?\s*:[^;]*underline/i.test(style)) content = <u>{content}</u>;
        return <span key={key}>{content}</span>;
      }
      if (!(tag in RICH_TEXT_CLASS)) {
        return <>{children}</>;
      }
      if (tag === "table") {
        return (
          <div key={key} className="overflow-auto my-1.5">
            {createElement(tag, { className: RICH_TEXT_CLASS[tag] }, ...children)}
          </div>
        );
      }
      const props: {
        key: string;
        className?: string;
        colSpan?: number;
        rowSpan?: number;
      } = { key, className: RICH_TEXT_CLASS[tag] || undefined };
      if (tag === "td" || tag === "th") {
        const colspan = Number(el.getAttribute("colspan"));
        const rowspan = Number(el.getAttribute("rowspan"));
        if (colspan > 1) props.colSpan = colspan;
        if (rowspan > 1) props.rowSpan = rowspan;
      }
      return createElement(tag, props, ...children);
    };
    return Array.from(doc.body.childNodes).map((n, i) => render(n, `r-${i}`));
  }, [html, workitemId]);

  return <div className="space-y-1 text-xs text-secondary leading-relaxed">{nodes}</div>;
}

function TaskDetail({
  task,
  statuses,
  onClose,
  onUpdated,
  onSelectSerial,
}: {
  task: YunxiaoTask;
  statuses: { value: string; label: string }[];
  onClose: () => void;
  onUpdated: () => void;
  onSelectSerial: (serial: string) => void;
}) {
  const [statusId, setStatusId] = useState(task.statusId);
  const [detail, setDetail] = useState<YunxiaoTaskDetail | null>(null);
  const [efforts, setEfforts] = useState<YunxiaoEffort[]>([]);
  const [detailLoading, setDetailLoading] = useState(true);
  const [hours, setHours] = useState("");
  const [date, setDate] = useState(today());
  const [effortNote, setEffortNote] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setDetailLoading(true);
    try {
      const [d, e] = await Promise.all([
        api.yunxiaoGetTaskDetail(task.id),
        api.yunxiaoListEffortRecords(task.id),
      ]);
      setDetail(d);
      setEfforts(e);
    } catch (e) {
      toast.error("加载任务详情失败：" + errText(e));
    } finally {
      setDetailLoading(false);
    }
  }, [task.id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const run = async (key: string, fn: () => Promise<void>, ok: string): Promise<boolean> => {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
      onUpdated();
      return true;
    } catch (e) {
      toast.error(errText(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const effortTotal = efforts.reduce((sum, e) => sum + e.hours, 0);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="w-full max-w-2xl max-h-[86vh] flex flex-col p-0">
        <div
          className="px-5 py-3.5 flex items-start justify-between gap-3 shrink-0"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="mono text-xs text-muted">{task.serialNumber}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${categoryClass(task.category)}`}>
                {CATEGORY_LABEL[task.category] ?? task.workitemType ?? task.category}
              </span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${statusClass(task.statusName)}`}>
                {task.statusName}
              </span>
              {detail?.parentSerial && (
                <button
                  onClick={() => onSelectSerial(detail.parentSerial)}
                  className="text-[10px] px-1.5 py-0.5 rounded-md surface-raised text-secondary hover:text-(--accent)"
                  title="查看父任务"
                >
                  ↳ 父任务 {detail.parentSerial}
                </button>
              )}
            </div>
            <DialogTitle asChild>
              <h2 className="font-semibold text-[15px] leading-snug">{task.subject}</h2>
            </DialogTitle>
          </div>
          <button onClick={onClose} title="关闭" className="btn-icon shrink-0">
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-5 overflow-auto space-y-5">
          <div className="grid grid-cols-4 gap-x-4 gap-y-2 text-xs">
            <div>
              <span className="text-muted">优先级：</span>
              <span className={`font-medium ${priorityClass(task.priority)}`}>{task.priority || "—"}</span>
            </div>
            <div>
              <span className="text-muted">产品线：</span>
              <span>{task.productLine || "—"}</span>
            </div>
            <div>
              <span className="text-muted">迭代：</span>
              <span>{task.sprint || "—"}</span>
            </div>
            <div>
              <span className="text-muted">工时（实际/预计）：</span>
              <span className="mono">
                {detail?.actualHours || task.actualHours || "—"}h
                {detail?.estimateHours ? ` / ${detail.estimateHours}h` : ""}
              </span>
            </div>
            <div>
              <span className="text-muted">负责人：</span>
              <span>{task.assignee || "—"}</span>
            </div>
            <div>
              <span className="text-muted">创建人：</span>
              <span>{task.creator || "—"}</span>
            </div>
            <div>
              <span className="text-muted">验证人：</span>
              <span>{detail?.verifier || "—"}</span>
            </div>
            <div>
              <span className="text-muted">参与人：</span>
              <span>{detail?.participants.length ? detail.participants.join("、") : "—"}</span>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-muted mb-1.5">需求描述</div>
            <div className="surface-raised rounded-lg p-3 max-h-64 overflow-auto">
              {detailLoading ? (
                <div className="h-14 rounded bg-(--surface-hover) animate-pulse" />
              ) : detail?.description ? (
                detail.formatType === "RICHTEXT" ? (
                  <RichTextView html={detail.description} workitemId={task.id} />
                ) : (
                  <MarkdownView text={detail.description} workitemId={task.id} />
                )
              ) : (
                <span className="text-xs text-muted">暂无描述</span>
              )}
            </div>
          </div>

          {task.customFields.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {task.customFields.map((f) => (
                <span
                  key={f.name}
                  className="text-[10px] px-2 py-0.5 rounded-md surface-raised text-secondary"
                  title={`${f.name}: ${f.value}`}
                >
                  {f.name} · {f.value}
                </span>
              ))}
            </div>
          )}

          <div className="pt-4 space-y-4" style={{ borderTop: "1px solid var(--border)" }}>
            <div>
              <div className="text-xs font-medium mb-2 flex items-center gap-1.5">
                <CheckCircle2 size={13} strokeWidth={1.75} className="text-(--accent)" />
                修改状态
              </div>
              <div className="flex gap-2">
                <Select value={statusId} onValueChange={setStatusId}>
                  <SelectTrigger className="flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statuses.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button
                  className="btn btn-primary"
                  disabled={busy !== null || !statusId || statusId === task.statusId}
                  onClick={() =>
                    void run("status", () => api.yunxiaoUpdateStatus(task.id, statusId), "状态已更新")
                  }
                >
                  保存状态
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Clock3 size={13} strokeWidth={1.75} className="text-sky-500" />
                  工时账本
                </span>
                <span className="mono text-[11px] text-muted">
                  {efforts.length} 条 · 合计 {effortTotal}h
                </span>
              </div>
              {efforts.length > 0 && (
                <div className="surface-raised rounded-lg mb-2 max-h-32 overflow-auto divide-y divide-(--border)">
                  {efforts.map((e) => (
                    <div key={e.id} className="px-2.5 py-1.5 flex items-center gap-2 text-[11px]">
                      <span className="mono text-muted shrink-0">{e.date}</span>
                      <span className="mono font-medium text-(--app-fg) shrink-0">{e.hours}h</span>
                      <span className="text-secondary truncate" title={e.description}>
                        {e.description || e.creator}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  min="0.1"
                  step="0.5"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  placeholder="小时，如 2"
                  className="field w-24 px-2.5 py-1.5 mono"
                />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="field w-40 px-2.5 py-1.5 mono"
                />
                <input
                  value={effortNote}
                  onChange={(e) => setEffortNote(e.target.value)}
                  placeholder="工作内容（可选）"
                  className="field flex-1 min-w-[160px] px-2.5 py-1.5"
                />
                <button
                  className="btn shrink-0"
                  disabled={busy !== null || !(Number(hours) > 0)}
                  onClick={() =>
                    void run(
                      "effort",
                      () => api.yunxiaoAddEffort(task.id, Number(hours), date, effortNote || undefined),
                      "工时已登记",
                    ).then((ok) => {
                      if (!ok) return;
                      setHours("");
                      setEffortNote("");
                      void loadDetail();
                    })
                  }
                >
                  登记
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium mb-2 flex items-center gap-1.5">
                <MessageSquarePlus size={13} strokeWidth={1.75} className="text-violet-400" />
                添加评论
              </div>
              <div className="flex gap-2">
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && comment.trim() && busy === null) {
                      void run("comment", () => api.yunxiaoAddComment(task.id, comment), "评论已提交")
                        .then((ok) => { if (ok) setComment(""); });
                    }
                  }}
                  placeholder="输入评论，回车提交"
                  className="field flex-1 px-2.5 py-1.5"
                />
                <button
                  className="btn"
                  disabled={busy !== null || !comment.trim()}
                  onClick={() =>
                    void run("comment", () => api.yunxiaoAddComment(task.id, comment), "评论已提交")
                      .then((ok) => { if (ok) setComment(""); })
                  }
                >
                  发送
                </button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function YunxiaoPanel({
  onOpenSettings,
  onRegisterRefresh,
  onRefreshingChange,
}: {
  onOpenSettings: () => void;
  onRegisterRefresh?: (fn: ((silent?: boolean) => Promise<boolean>) | null) => void;
  onRefreshingChange?: (refreshing: boolean) => void;
}) {
  const [info, setInfo] = useState<YunxiaoStatus | null>(null);
  const [tasks, setTasks] = useState<YunxiaoTask[]>([]);
  const [myEfforts, setMyEfforts] = useState<YunxiaoEffort[]>([]);
  const [mrs, setMrs] = useState<YunxiaoChangeRequest[]>([]);
  const [showMrs, setShowMrs] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<"assigned" | "created" | "related">("assigned");
  const [includeDone, setIncludeDone] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async (showLoading = false, notify = false): Promise<boolean> => {
    if (showLoading) setLoading(true);
    try {
      const [s, list, efforts, pendingMrs] = await Promise.all([
        api.yunxiaoStatus(),
        api.yunxiaoListTasks(includeDone, scope),
        api.yunxiaoListMyEfforts(dateDaysAgo(30), today()),
        api.yunxiaoListMyChangeRequests(),
      ]);
      setInfo(s);
      setTasks(list);
      setMyEfforts(efforts);
      setMrs(pendingMrs);
      setError(s.connected ? null : s.message);
      if (notify && !s.connected) toast.error(s.message);
      return true;
    } catch (e) {
      setError(errText(e));
      if (notify) toast.error("同步云效失败：" + errText(e));
      return false;
    } finally {
      setLoading(false);
    }
  }, [includeDone, scope]);

  useEffect(() => {
    void load(true);
    const timer = setInterval(() => void load(), 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [load]);

  const handleRefresh = useCallback(async (silent = false): Promise<boolean> => {
    setRefreshing(true);
    onRefreshingChange?.(true);
    const started = Date.now();
    try {
      const ok = await load(false, true);
      if (ok) {
        setLastRefreshAt(Date.now());
        if (!silent) toast.success("云效任务已同步");
      }
      return ok;
    } finally {
      const elapsed = Date.now() - started;
      if (elapsed < 400) await new Promise((r) => setTimeout(r, 400 - elapsed));
      setRefreshing(false);
      onRefreshingChange?.(false);
    }
  }, [load, onRefreshingChange]);

  useEffect(() => {
    onRegisterRefresh?.(handleRefresh);
    return () => onRegisterRefresh?.(null);
  }, [handleRefresh, onRegisterRefresh]);

  const statuses = useMemo(() => {
    const seen = new Map(KNOWN_STATUS.map((s) => [s.value, s.label]));
    for (const t of tasks) {
      if (t.statusId && t.statusName) seen.set(t.statusId, t.statusName);
    }
    return [...seen].map(([value, label]) => ({ value, label }));
  }, [tasks]);

  const activeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of tasks) counts[t.statusName] = (counts[t.statusName] ?? 0) + 1;
    return counts;
  }, [tasks]);

  const effortSummary = useMemo(() => {
    const day = today();
    const week = weekStart();
    const todayHours = myEfforts.filter((e) => e.date === day).reduce((s, e) => s + e.hours, 0);
    const weekHours = myEfforts.filter((e) => e.date >= week).reduce((s, e) => s + e.hours, 0);
    return { todayHours, weekHours };
  }, [myEfforts]);

  const visible = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter && t.statusId !== statusFilter) return false;
      if (!kw) return true;
      return [t.serialNumber, t.subject, t.productLine, t.sprint, t.workitemType, t.statusName]
        .some((f) => f.toLowerCase().includes(kw));
    });
  }, [tasks, keyword, statusFilter]);

  const selected = tasks.find((t) => t.id === selectedId) ?? null;

  if (!info?.connected && !loading) {
    return (
      <div className="panel p-10 text-center">
        <ClipboardList size={26} strokeWidth={1.5} className="text-muted mx-auto mb-3" />
        <div className="text-sm font-medium">尚未连接云效</div>
        <p className="text-xs text-muted mt-1.5 max-w-md mx-auto leading-relaxed">
          {error || "未找到本地云效访问令牌"}
        </p>
        <button onClick={onOpenSettings} className="btn btn-primary mt-4">
          <Settings size={13} strokeWidth={1.75} /> 打开设置
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-3">
        {refreshing
          ? ["未完成任务", "开发中 / 处理中", "测试中 / 待验收", "今日 / 本周工时"].map((label) => (
              <div key={label} className="panel px-4 py-3">
                <div className="text-[11px] text-muted">{label}</div>
                <div className="skeleton h-6 w-20 mt-1.5" />
              </div>
            ))
          : [
              { label: "未完成任务", value: tasks.length, color: "var(--accent)" },
              { label: "开发中 / 处理中", value: (activeCounts["开发中"] ?? 0) + (activeCounts["处理中"] ?? 0), color: "var(--chart-cpu)" },
              { label: "测试中 / 待验收", value: (activeCounts["测试中"] ?? 0) + (activeCounts["待验收"] ?? 0), color: "var(--chart-mem)" },
              {
                label: "今日 / 本周工时",
                value: `${effortSummary.todayHours}h / ${effortSummary.weekHours}h`,
                color: "var(--app-fg)",
                small: true,
              },
            ].map((c) => (
              <div key={c.label} className="panel px-4 py-3">
                <div className="text-[11px] text-muted">{c.label}</div>
                <div
                  className={c.small ? "text-sm font-medium mt-1 truncate mono" : "text-[22px] font-semibold mt-0.5 tabular-nums"}
                  style={{ color: c.color }}
                >
                  {c.value}
                </div>
              </div>
            ))}
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-lg surface-raised shrink-0">
            {(
              [
                ["assigned", "指派给我"],
                ["created", "我创建的"],
                ["related", "全部相关"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                onClick={() => { setScope(value); setStatusFilter(""); }}
                className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  scope === value
                    ? "surface text-(--app-fg)"
                    : "text-secondary hover:text-(--app-fg)"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg surface-raised shrink-0">
            <button
              onClick={() => { setIncludeDone(false); setStatusFilter(""); }}
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                !includeDone ? "surface text-(--app-fg)" : "text-secondary hover:text-(--app-fg)"
              }`}
            >
              未完成
            </button>
            <button
              onClick={() => { setIncludeDone(true); setStatusFilter(""); }}
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                includeDone ? "surface text-(--app-fg)" : "text-secondary hover:text-(--app-fg)"
              }`}
            >
              含已完成
            </button>
          </div>
          <Select
            value={statusFilter || "__all__"}
            onValueChange={(v) => setStatusFilter(v === "__all__" ? "" : v)}
          >
            <SelectTrigger className="w-32" aria-label="按状态筛选">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">全部状态</SelectItem>
              {statuses.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs text-muted tabular-nums whitespace-nowrap">{visible.length} 条</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative w-56">
            <Search size={13} strokeWidth={1.75} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索编号 / 标题 / 产品线"
              className="field h-8 pl-8 pr-2 py-1.5 text-xs"
            />
          </div>
          <button
            onClick={() => setShowMrs(true)}
            className={`btn h-8 py-1.5 text-xs ${mrs.length > 0 ? "border-amber-500/40 text-amber-500" : ""}`}
            title="待我评审的合并请求"
          >
            <GitPullRequest size={13} strokeWidth={1.75} /> 待评审 {mrs.length}
          </button>
          <button
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="btn h-8 py-1.5 text-xs"
            title={
              lastRefreshAt
                ? `上次同步 ${new Date(lastRefreshAt).toLocaleTimeString("zh-CN", { hour12: false })}`
                : "重新从云效拉取任务与工时"
            }
          >
            <RefreshCw
              size={13}
              strokeWidth={1.75}
              className={refreshing || loading ? "animate-spin" : ""}
            />{" "}
            {refreshing ? "刷新中…" : "刷新"}
          </button>
          {refreshing ? (
            <span
              className="inline-flex items-center gap-1 text-[11px] whitespace-nowrap"
              style={{ color: "var(--accent)" }}
            >
              <RefreshCw size={11} strokeWidth={1.75} className="animate-spin" /> 同步中…
            </span>
          ) : lastRefreshAt ? (
            <span className="text-[11px] text-muted tabular-nums whitespace-nowrap">
              已同步 {new Date(lastRefreshAt).toLocaleTimeString("zh-CN", { hour12: false })}
            </span>
          ) : null}
        </div>
      </div>

      {error && (
        <div className="surface-raised rounded-lg px-3 py-2 text-xs text-amber-500">
          同步云效失败：{error}
        </div>
      )}

      <div className="panel overflow-hidden">
        <table className="w-full table-fixed text-sm">
          <colgroup>
            <col className="w-[11%]" />
            <col className="w-[7%]" />
            <col className="w-[42%]" />
            <col className="w-[10%]" />
            <col className="w-[7%]" />
            <col className="w-[11%]" />
            <col className="w-[12%]" />
          </colgroup>
          <thead className="text-[11px] font-medium text-muted" style={{ background: "var(--surface-raised)" }}>
            <tr>
              <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">编号</th>
              <th className="text-left px-3 py-2.5 font-medium whitespace-nowrap">类型</th>
              <th className="text-left px-3 py-2.5 font-medium whitespace-nowrap">标题</th>
              <th className="text-left px-3 py-2.5 font-medium whitespace-nowrap">状态</th>
              <th className="text-left px-3 py-2.5 font-medium whitespace-nowrap">优先级</th>
              <th className="text-left px-3 py-2.5 font-medium whitespace-nowrap">产品线 / 迭代</th>
              <th className="text-right px-4 py-2.5 font-medium whitespace-nowrap">更新 / 工时</th>
            </tr>
          </thead>
          <tbody className="table-divide">
            {(loading && tasks.length === 0) || refreshing ? (
              [0, 1, 2, 3, 4, 5].map((i) => (
                <tr key={i}>
                  <td className="px-4 py-3"><div className="skeleton h-3.5 w-20" /></td>
                  <td className="px-3 py-3"><div className="skeleton h-3.5 w-8" /></td>
                  <td className="px-3 py-3"><div className="skeleton h-3.5" style={{ width: `${88 - i * 8}%` }} /></td>
                  <td className="px-3 py-3"><div className="skeleton h-3.5 w-12" /></td>
                  <td className="px-3 py-3"><div className="skeleton h-3.5 w-6" /></td>
                  <td className="px-3 py-3"><div className="skeleton h-3.5 w-16" /></td>
                  <td className="px-4 py-3"><div className="skeleton h-3.5 w-16 ml-auto" /></td>
                </tr>
              ))
            ) : (
              visible.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className="cursor-pointer hover:bg-(--surface-hover) transition-colors"
                >
                  <td className="px-4 py-2.5 mono text-xs text-secondary whitespace-nowrap">
                    {t.parentId && t.parentId !== "EMPTY_VALUE" && (
                      <span className="text-muted mr-1" title="子任务">↳</span>
                    )}
                    {t.serialNumber}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${categoryClass(t.category)}`}>
                      {CATEGORY_LABEL[t.category] ?? t.category}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-xs font-medium truncate" title={t.subject}>
                    {t.subject}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${statusClass(t.statusName)}`}>
                      {t.statusName}
                    </span>
                  </td>
                  <td className={`px-3 py-2.5 text-xs font-medium ${priorityClass(t.priority)}`}>{t.priority || "—"}</td>
                  <td className="px-3 py-2.5 text-xs text-secondary whitespace-nowrap">
                    <div className="truncate">{t.productLine || "—"}</div>
                    <div className="text-[10px] text-muted truncate" title={t.sprint}>{t.sprint}</div>
                  </td>
                  <td className="px-4 py-2.5 text-right mono text-[11px] text-muted whitespace-nowrap">
                    <div>{formatTime(t.gmtModified)}</div>
                    <div className={t.actualHours ? "text-secondary" : ""}>
                      {t.actualHours ? `${t.actualHours}h` : "—"}
                    </div>
                  </td>
                </tr>
              ))
            )}
            {!loading && visible.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-xs text-muted">
                  {keyword || statusFilter ? "没有匹配的任务" : includeDone ? "暂无工作项" : "太好了，没有未完成任务"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-[11px] text-muted px-1">
        <span>令牌来源：{info?.tokenSource || "—"} · 组织 {info?.orgId} · 项目 {info?.spaceId}</span>
        <button onClick={onOpenSettings} className="hover:text-(--app-fg) inline-flex items-center gap-1">
          <Settings size={11} strokeWidth={1.75} /> 配置云效
        </button>
      </div>

      {selected && (
        <TaskDetail
          key={selected.id}
          task={selected}
          statuses={statuses}
          onClose={() => setSelectedId(null)}
          onUpdated={() => void load()}
          onSelectSerial={(serial) => {
            const found = tasks.find((t) => t.serialNumber === serial);
            if (found) setSelectedId(found.id);
            else toast.info(`父任务 ${serial} 不在当前列表中`);
          }}
        />
      )}

      <Dialog open={showMrs} onOpenChange={setShowMrs}>
        <DialogContent className="w-full max-w-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <DialogTitle className="font-semibold text-[15px]">待我评审的合并请求</DialogTitle>
            <button onClick={() => setShowMrs(false)} title="关闭" className="btn-icon">
              <X size={15} strokeWidth={1.75} />
            </button>
          </div>
          {mrs.length === 0 ? (
            <div className="text-xs text-muted py-6 text-center">暂无待评审的 MR</div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-auto">
              {mrs.map((mr) => (
                <div key={mr.id} className="surface-raised rounded-lg px-3 py-2">
                  <div className="text-xs font-medium">{mr.title}</div>
                  <div className="text-[11px] text-muted mt-1">
                    {mr.author} · {formatTime(mr.createdAt)} · {mr.repositoryId}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default memo(YunxiaoPanel);
