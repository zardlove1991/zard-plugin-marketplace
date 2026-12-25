import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Hammer,
  Play,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  X,
} from "lucide-react";
import {
  api,
  type JenkinsBuild,
  type JenkinsJob,
  type JenkinsStatus,
} from "../lib/tauri";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function errText(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  return String(e ?? "未知错误");
}

const pad = (n: number) => String(n).padStart(2, "0");

function formatTime(ms: number): string {
  if (!ms) return "—";
  const d = new Date(ms);
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDuration(ms: number): string {
  if (!ms) return "—";
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}秒`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}分${sec % 60 ? `${sec % 60}秒` : ""}`;
  return `${Math.floor(min / 60)}小时${min % 60}分`;
}

type BuildStatus = Pick<JenkinsBuild, "result" | "building"> | null;

function buildTone(build: BuildStatus, disabled: boolean): string {
  if (disabled) return "bg-(--border-strong)";
  if (build?.building) return "bg-amber-400 animate-pulse";
  switch (build?.result) {
    case "SUCCESS":
      return "bg-emerald-500";
    case "FAILURE":
      return "bg-rose-500";
    case "UNSTABLE":
      return "bg-amber-500";
    default:
      return "bg-(--border-strong)";
  }
}

function resultLabel(build: BuildStatus, disabled: boolean): string {
  if (disabled) return "已禁用";
  if (!build) return "未构建";
  if (build.building) return "构建中";
  switch (build.result) {
    case "SUCCESS":
      return "成功";
    case "FAILURE":
      return "失败";
    case "UNSTABLE":
      return "不稳定";
    case "ABORTED":
      return "已中止";
    case "NOTBUILT":
      return "未构建";
    default:
      return build.result ?? "未知";
  }
}

function resultClass(build: BuildStatus, disabled: boolean): string {
  if (disabled) return "text-muted";
  if (build?.building) return "text-amber-500 font-medium";
  switch (build?.result) {
    case "SUCCESS":
      return "text-emerald-500 font-medium";
    case "FAILURE":
      return "text-rose-500 font-medium";
    case "UNSTABLE":
      return "text-amber-500 font-medium";
    default:
      return "text-muted";
  }
}

interface LogTarget {
  name: string;
  number: number | null;
  result: string | null;
}

function JenkinsPanel({
  onOpenSettings,
  onRegisterRefresh,
  onRefreshingChange,
}: {
  onOpenSettings: () => void;
  onRegisterRefresh?: (fn: ((silent?: boolean) => Promise<boolean>) | null) => void;
  onRefreshingChange?: (refreshing: boolean) => void;
}) {
  const [status, setStatus] = useState<JenkinsStatus | null>(null);
  const [jobs, setJobs] = useState<JenkinsJob[]>([]);
  const [kind, setKind] = useState<"backend" | "frontend">("backend");
  const [query, setQuery] = useState("");
  const [showDisabled, setShowDisabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<number | null>(null);
  const [logTarget, setLogTarget] = useState<LogTarget | null>(null);
  const [logText, setLogText] = useState("");
  const [logLoading, setLogLoading] = useState(false);
  const [triggerTarget, setTriggerTarget] = useState<JenkinsJob | null>(null);
  const [triggerValues, setTriggerValues] = useState<Record<string, string>>({});
  const [gitChoices, setGitChoices] = useState<Record<string, string[]>>({});
  const [gitChoicesLoading, setGitChoicesLoading] = useState(false);
  const [gitManual, setGitManual] = useState<Record<string, boolean>>({});
  const [triggering, setTriggering] = useState(false);

  const load = useCallback(async (silent = false): Promise<boolean> => {
    try {
      const [st, list] = await Promise.all([
        api.jenkinsStatus(),
        api.jenkinsListJobs().catch(() => [] as JenkinsJob[]),
      ]);
      setStatus(st);
      setJobs(list);
      if (st.connected) setLastRefreshAt(Date.now());
      return st.connected;
    } catch (e) {
      if (!silent) toast.error("读取 Jenkins 构建失败：" + errText(e));
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(true);
    const timer = setInterval(() => void load(true), 30 * 1000);
    return () => clearInterval(timer);
  }, [load]);

  const handleRefresh = useCallback(
    async (silent = false): Promise<boolean> => {
      setRefreshing(true);
      onRefreshingChange?.(true);
      const started = Date.now();
      try {
        const ok = await load(!silent);
        if (ok && !silent) setLastRefreshAt(Date.now());
        return ok;
      } finally {
        const elapsed = Date.now() - started;
        if (elapsed < 400) await new Promise((r) => setTimeout(r, 400 - elapsed));
        setRefreshing(false);
        onRefreshingChange?.(false);
      }
    },
    [load, onRefreshingChange],
  );

  useEffect(() => {
    onRegisterRefresh?.(handleRefresh);
    return () => onRegisterRefresh?.(null);
  }, [handleRefresh, onRegisterRefresh]);

  const loadLog = useCallback(async (target: LogTarget) => {
    setLogLoading(true);
    try {
      setLogText(await api.jenkinsGetBuildLog(target.name, target.number));
    } catch (e) {
      setLogText(errText(e));
    } finally {
      setLogLoading(false);
    }
  }, []);

  useEffect(() => {
    if (logTarget) void loadLog(logTarget);
  }, [logTarget, loadLog]);

  const backendCount = jobs.filter((j) => j.kind === "backend" && (showDisabled || !j.disabled)).length;
  const frontendCount = jobs.filter((j) => j.kind === "frontend" && (showDisabled || !j.disabled)).length;
  const keyword = query.trim().toLowerCase();
  const visibleJobs = useMemo(
    () =>
      jobs.filter((j) => {
        if (j.kind !== kind) return false;
        if (!showDisabled && j.disabled) return false;
        if (keyword && !`${j.name} ${j.description}`.toLowerCase().includes(keyword)) return false;
        return true;
      }),
    [jobs, kind, showDisabled, keyword],
  );

  const openLog = (job: JenkinsJob, build: JenkinsBuild | null) => {
    setLogTarget({ name: job.name, number: build?.number ?? null, result: build?.result ?? null });
    setLogText("");
  };

  const openTrigger = (job: JenkinsJob) => {
    const initial: Record<string, string> = {};
    for (const p of job.parameters) {
      initial[p.name] = p.defaultValue ?? p.choices[0] ?? "";
    }
    setTriggerValues(initial);
    setGitChoices({});
    setGitManual({});
    setTriggerTarget(job);
  };

  useEffect(() => {
    if (!triggerTarget) return;
    const gitParams = triggerTarget.parameters.filter((p) =>
      p.paramType.includes("GitParameter"),
    );
    if (gitParams.length === 0) return;
    let cancelled = false;
    setGitChoicesLoading(true);
    void Promise.all(
      gitParams.map(async (p) => {
        try {
          return [p.name, await api.jenkinsGetParamChoices(triggerTarget.name, p.name)] as const;
        } catch {
          return [p.name, [] as string[]] as const;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      const loaded = Object.fromEntries(entries);
      setGitChoices(loaded);
      setTriggerValues((prev) => {
        const next = { ...prev };
        for (const [name, opts] of entries) {
          if (opts.length > 0 && !opts.includes(next[name] ?? "")) {
            next[name] = opts[0];
          }
        }
        return next;
      });
      setGitChoicesLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [triggerTarget]);

  const submitTrigger = async () => {
    if (!triggerTarget) return;
    setTriggering(true);
    try {
      await api.jenkinsTriggerBuild(triggerTarget.name, triggerValues);
      toast.success(`已触发 ${triggerTarget.name} 构建`);
      setTriggerTarget(null);
      void handleRefresh(true);
    } catch (e) {
      toast.error("触发构建失败：" + errText(e));
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="panel px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <Hammer size={15} strokeWidth={1.75} className="text-violet-400 shrink-0" />
          <span className="text-[13px] font-medium shrink-0">Jenkins 构建</span>
          <span
            className={`text-[11px] px-2 py-0.5 rounded-md font-medium shrink-0 ${
              status?.connected
                ? "bg-emerald-500/15 text-emerald-500"
                : "bg-amber-500/15 text-amber-500"
            }`}
          >
            {status?.connected ? "已连接" : "未连接"}
          </span>
          <span className="mono text-[11px] text-muted truncate" title={status?.url}>
            {status?.url || "未配置地址"}
          </span>
          {status?.connected && (
            <span className="text-[11px] text-muted whitespace-nowrap">
              {status.jobCount} 个 Job · 凭据来自 {status.tokenSource}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => void handleRefresh()}
            disabled={refreshing || loading}
            className="btn py-1 text-xs"
            title="刷新构建状态"
          >
            <RefreshCw size={13} strokeWidth={1.75} className={refreshing ? "animate-spin" : ""} />
            刷新
          </button>
          <button onClick={onOpenSettings} className="btn py-1 text-xs" title="Jenkins 连接设置">
            <Settings size={13} strokeWidth={1.75} /> 设置
          </button>
        </div>
      </div>

      {status && !status.connected && (
        <div className="panel p-8 text-center">
          <div className="text-sm font-medium">{status.message}</div>
          <div className="text-xs text-muted mt-1.5">
            在 CodeBuddy / Claude Code 的 MCP 配置中配好 Jenkins 后即可自动读取，也可在设置中单独填写
          </div>
          <button onClick={onOpenSettings} className="btn btn-primary mt-4">
            去设置
          </button>
        </div>
      )}

      {status?.connected && (
        <>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1 w-fit p-1 rounded-lg surface-raised shrink-0">
              <button
                onClick={() => setKind("backend")}
                className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-2 transition-colors ${
                  kind === "backend"
                    ? "surface text-(--app-fg) shadow-sm"
                    : "text-secondary hover:text-(--app-fg)"
                }`}
              >
                后端构建
                <span className="text-xs text-muted tabular-nums">{backendCount}</span>
              </button>
              <button
                onClick={() => setKind("frontend")}
                className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-2 transition-colors ${
                  kind === "frontend"
                    ? "surface text-(--app-fg) shadow-sm"
                    : "text-secondary hover:text-(--app-fg)"
                }`}
              >
                前端构建
                <span className="text-xs text-muted tabular-nums">{frontendCount}</span>
              </button>
            </div>
            <div className="flex items-center gap-3">
              <label
                className="flex items-center gap-1.5 text-xs text-secondary cursor-pointer select-none"
                title="按 Job 名称/描述区分前后端；勾选后显示已禁用任务"
              >
                <input
                  type="checkbox"
                  checked={showDisabled}
                  onChange={(e) => setShowDisabled(e.target.checked)}
                  className="accent-(--accent-solid)"
                />
                显示已禁用
              </label>
              <div className="relative w-56">
                <Search
                  size={14}
                  strokeWidth={1.75}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索 Job / 描述"
                  className="field pl-8 pr-7 py-1.5 text-xs"
                />
                {query && (
                  <button
                    onClick={() => setQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-(--app-fg)"
                    title="清空"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {visibleJobs.length === 0 && !loading ? (
            <div className="panel p-10 text-center text-secondary">
              <div className="text-sm font-medium">没有匹配的构建任务</div>
              <div className="text-xs text-muted mt-1.5">可切换前后端标签或清空搜索条件</div>
            </div>
          ) : (
            <div className="panel overflow-hidden">
              <table className="w-full table-fixed text-sm">
                <colgroup>
                  <col className="w-[28%]" />
                  <col className="w-[16%]" />
                  <col className="w-[13%]" />
                  <col className="w-[24%]" />
                  <col className="w-[19%]" />
                </colgroup>
                <thead
                  className="text-[11px] font-medium tracking-wide text-muted"
                  style={{ background: "var(--surface-raised)" }}
                >
                  <tr>
                    <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">任务</th>
                    <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">最近构建</th>
                    <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">开始时间</th>
                    <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">最近记录（点击查看日志）</th>
                    <th className="text-right px-4 py-2.5 font-medium whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="table-divide">
                  {(loading || refreshing) && jobs.length === 0
                    ? [0, 1, 2, 3].map((i) => (
                        <tr key={i}>
                          <td className="px-4 py-3" colSpan={5}>
                            <div className="skeleton h-4" style={{ width: `${70 - i * 8}%` }} />
                          </td>
                        </tr>
                      ))
                    : visibleJobs.map((job) => {
                        const last = job.lastBuild;
                        return (
                          <tr key={job.name} className="hover:bg-(--surface-hover)">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2 min-w-0 whitespace-nowrap">
                                <span className={`w-1.5 h-1.5 shrink-0 rounded-full ${buildTone(last, job.disabled)}`} />
                                <span className="font-medium text-(--app-fg) truncate" title={job.name}>
                                  {job.name}
                                </span>
                                {job.disabled && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-(--surface-raised) text-muted border" style={{ borderColor: "var(--border)" }}>
                                    禁用
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-muted mt-1 truncate" title={job.description}>
                                {job.description || "—"}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs whitespace-nowrap">
                              <div className={resultClass(last, job.disabled)}>
                                {resultLabel(last, job.disabled)}
                              </div>
                              <div className="mono text-[11px] text-muted mt-0.5">
                                {last ? `#${last.number} · ${formatDuration(last.duration)}` : "—"}
                              </div>
                            </td>
                            <td className="px-4 py-3 mono text-[11px] text-secondary whitespace-nowrap">
                              {formatTime(last?.timestamp ?? 0)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                {job.builds.map((b) => (
                                  <button
                                    key={b.number}
                                    onClick={() => openLog(job, b)}
                                    title={`#${b.number} ${resultLabel(b, false)} · ${formatTime(b.timestamp)}`}
                                    className={`w-3 h-3 rounded-sm transition-transform hover:scale-125 ${buildTone(b, false)}`}
                                  />
                                ))}
                                {job.builds.length === 0 && <span className="text-[11px] text-muted">—</span>}
                              </div>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => openTrigger(job)}
                                  disabled={job.disabled}
                                  title="触发构建（参数确认）"
                                  className="btn py-1 px-2 text-xs flex items-center gap-1 disabled:opacity-40"
                                >
                                  <Play size={12} strokeWidth={1.75} />
                                  触发
                                </button>
                                <button
                                  onClick={() => openLog(job, last)}
                                  disabled={!last}
                                  title={last ? "查看最近构建日志" : "暂无构建记录"}
                                  className="btn-icon disabled:opacity-40"
                                >
                                  <ScrollText size={14} strokeWidth={1.75} />
                                </button>
                                <button
                                  onClick={() =>
                                    void api
                                      .jenkinsOpenJob(job.name)
                                      .catch((e) => toast.error("打开失败：" + errText(e)))
                                  }
                                  title="在 Jenkins 网页中打开"
                                  className="btn-icon"
                                >
                                  <ExternalLink size={14} strokeWidth={1.75} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>
          )}
          {lastRefreshAt && (
            <div className="text-[11px] text-muted text-right tabular-nums">
              上次刷新 {new Date(lastRefreshAt).toLocaleTimeString("zh-CN", { hour12: false })}
            </div>
          )}
        </>
      )}

      {triggerTarget && (
        <Dialog open onOpenChange={(o) => { if (!o && !triggering) setTriggerTarget(null); }}>
          <DialogContent className="w-full max-w-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <DialogTitle className="font-medium text-sm flex items-center gap-2">
                <Play size={14} strokeWidth={1.75} className="text-emerald-500" />
                触发构建 · {triggerTarget.name}
              </DialogTitle>
              <button
                onClick={() => setTriggerTarget(null)}
                disabled={triggering}
                title="关闭"
                className="btn-icon"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>
            <div className="text-[11px] text-amber-500 mb-3">
              确认后将向共享 Jenkins 提交一次构建，请核对下方参数
            </div>
            {triggerTarget.parameters.length > 0 ? (
              <div className="space-y-2.5 max-h-[50vh] overflow-auto pr-1">
                {triggerTarget.parameters.map((p) => {
                  const value = triggerValues[p.name] ?? "";
                  const isGit = p.paramType.includes("GitParameter");
                  const isChoice = p.paramType.includes("Choice") && p.choices.length > 0;
                  const options = isGit ? (gitChoices[p.name] ?? []) : p.choices.filter(Boolean);
                  const useSelect = isChoice || (isGit && options.length > 0 && !gitManual[p.name]);
                  return (
                    <div key={p.name}>
                      <label className="block text-[11px] text-secondary mb-1 mono" htmlFor={`jkp-${p.name}`}>
                        {p.name}
                        {isGit && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-(--surface-raised) text-muted font-sans ml-1.5">
                            {/tag/i.test(p.name) ? "Tag" : "分支"}
                          </span>
                        )}
                        {p.description && (
                          <span className="text-muted font-sans ml-1.5">{p.description}</span>
                        )}
                      </label>
                      {useSelect ? (
                        <Select
                          value={
                            isGit
                              ? options.includes(value)
                                ? value
                                : "__manual__"
                              : value || "__empty__"
                          }
                          onValueChange={(v) => {
                            if (v === "__manual__") {
                              setGitManual((prev) => ({ ...prev, [p.name]: true }));
                              setTriggerValues((prev) => ({ ...prev, [p.name]: "" }));
                              return;
                            }
                            setTriggerValues((prev) => ({
                              ...prev,
                              [p.name]: v === "__empty__" ? "" : v,
                            }));
                          }}
                        >
                          <SelectTrigger id={`jkp-${p.name}`} className="field w-full px-2 py-1.5 text-xs font-mono">
                            <SelectValue placeholder="请选择" />
                          </SelectTrigger>
                          <SelectContent>
                            {isChoice && !value && <SelectItem value="__empty__">（不指定）</SelectItem>}
                            {options.map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                            {isGit && <SelectItem value="__manual__">手动输入…</SelectItem>}
                          </SelectContent>
                        </Select>
                      ) : (
                        <div>
                          <input
                            id={`jkp-${p.name}`}
                            value={value}
                            onChange={(e) =>
                              setTriggerValues((prev) => ({ ...prev, [p.name]: e.target.value }))
                            }
                            placeholder={
                              isGit
                                ? gitChoicesLoading
                                  ? "正在加载分支 / tag…"
                                  : "输入分支或 tag"
                                : "参数值"
                            }
                            className="field mono w-full px-2 py-1.5 text-xs"
                            autoComplete="off"
                          />
                          {isGit && options.length > 0 && gitManual[p.name] && (
                            <button
                              type="button"
                              onClick={() =>
                                setGitManual((prev) => ({ ...prev, [p.name]: false }))
                              }
                              className="text-[11px] text-muted hover:text-(--app-fg) mt-1"
                            >
                              改用列表选择
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-muted">该任务无构建参数，将直接触发一次构建。</div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setTriggerTarget(null)}
                disabled={triggering}
                className="btn"
              >
                取消
              </button>
              <button
                onClick={() => void submitTrigger()}
                disabled={triggering}
                className="btn btn-primary"
              >
                <Play size={13} strokeWidth={1.75} />
                {triggering ? "提交中…" : "确认触发"}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {logTarget && (
        <Dialog open onOpenChange={(o) => { if (!o) setLogTarget(null); }}>
          <DialogContent className="w-full max-w-4xl h-[75vh] flex flex-col p-0">
            <div
              className="px-4 py-3 flex items-center justify-between"
              style={{ borderBottom: "1px solid var(--border)" }}
            >
              <div>
                <DialogTitle className="font-medium text-sm flex items-center gap-2">
                  <CheckCircle2 size={14} strokeWidth={1.75} className="text-muted" />
                  {logTarget.name} / {logTarget.number ? `#${logTarget.number}` : "最近构建"}
                </DialogTitle>
                <div className="text-[11px] text-muted mt-0.5">
                  {logTarget.result ? `结果：${resultLabel({ result: logTarget.result, building: false }, false)}` : "构建日志（仅展示最近部分）"}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => void navigator.clipboard.writeText(logText)}
                  className="btn px-2.5 py-1 text-xs"
                  title="复制日志"
                >
                  <Copy size={13} strokeWidth={1.75} /> 复制
                </button>
                <button
                  onClick={() => void loadLog(logTarget)}
                  disabled={logLoading}
                  className="btn px-2.5 py-1 text-xs"
                  title="刷新日志"
                >
                  <RefreshCw size={13} strokeWidth={1.75} className={logLoading ? "animate-spin" : ""} />
                </button>
                <button onClick={() => setLogTarget(null)} title="关闭" className="btn-icon">
                  <X size={15} strokeWidth={1.75} />
                </button>
              </div>
            </div>
            <div className="mono text-xs text-secondary overflow-auto flex-1 p-4 whitespace-pre-wrap break-all">
              {logLoading && !logText ? "正在读取日志…" : logText || "（暂无日志）"}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export default memo(JenkinsPanel);
