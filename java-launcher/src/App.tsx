import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Toaster, toast } from "sonner";
import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  Hammer,
  Monitor,
  Moon,
  Package,
  Play,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  Square,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { api, type AppConfig, type JavaProc, type ProjectInfo } from "./lib/tauri";

function formatTime(epochSec: string | null): string {
  if (!epochSec) return "—";
  const ts = Number(epochSec);
  if (!Number.isFinite(ts) || ts <= 0) return "—";
  return new Date(ts * 1000).toLocaleTimeString("zh-CN", { hour12: false });
}

function formatMem(mb: number): string {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
}

// Tauri v2 的命令 Err(String) 在前端 reject 出的是字符串，不是 Error 对象
function errText(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  return String(e ?? "未知错误");
}

type ThemeMode = "system" | "light" | "dark";

const THEME_NEXT: Record<ThemeMode, ThemeMode> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const THEME_LABEL: Record<ThemeMode, string> = {
  system: "跟随系统",
  light: "浅色",
  dark: "深色",
};

function EnvModePicker({
  project,
  onChange,
}: {
  project: ProjectInfo;
  onChange: (mode: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const active = project.envModeCustom ? (project.envMode ?? "") : "";

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || btnRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const menuH = 38 + project.envModes.length * 30;
      const top = r.bottom + 6 + menuH > window.innerHeight ? r.top - menuH - 6 : r.bottom + 6;
      setPos({ top: Math.max(8, top), left: Math.min(r.left, window.innerWidth - 168) });
    }
    setOpen((v) => !v);
  };

  const options = [
    { value: "", label: "默认", hint: project.envMode ? `跟随项目 (${project.envMode})` : "不指定模式" },
    ...project.envModes.map((m) => ({ value: m, label: m, hint: `.env.${m}` })),
  ];

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-label="选择前端启动环境"
        aria-expanded={open}
        className={`inline-flex items-center gap-0.5 h-[19px] px-1.5 rounded-md text-[10px] font-medium border transition-colors shrink-0 ${
          active
            ? "!bg-violet-500/15 !border-violet-500/35 !text-violet-500 hover:!bg-violet-500/25"
            : "bg-(--surface-raised) text-secondary hover:text-(--app-fg)"
        }`}
        style={active ? undefined : { borderColor: "var(--border)" }}
      >
        {active || "默认"}
        <ChevronDown size={10} strokeWidth={2} className="opacity-70" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed z-50 w-[156px] p-1 rounded-lg border shadow-xl"
            style={{
              top: pos.top,
              left: pos.left,
              background: "var(--surface-raised)",
              borderColor: "var(--border-strong)",
            }}
          >
            <div className="px-2 py-1 text-[10px] text-muted">启动环境</div>
            {options.map((opt) => {
              const selected = active === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-left text-[11px] transition-colors ${
                    selected ? "bg-violet-500/15 text-violet-500" : "text-secondary hover:bg-(--surface-hover)"
                  }`}
                >
                  <span className="mono font-medium">{opt.label}</span>
                  <span className="flex items-center gap-1 text-[10px] text-muted truncate">
                    {opt.hint}
                    {selected && <Check size={11} strokeWidth={2} />}
                  </span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

export default function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem("qitingtai-theme");
    return saved === "light" || saved === "dark" || saved === "system" ? saved : "system";
  });
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true,
  );
  const [tab, setTab] = useState<"backend" | "frontend">("backend");
  const [query, setQuery] = useState("");
  const [procQuery, setProcQuery] = useState("");
  const [procSort, setProcSort] = useState<"cpu" | "mem" | "pid">("cpu");
  const searchRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLPreElement>(null);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [procs, setProcs] = useState<JavaProc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [buildingPath, setBuildingPath] = useState<string | null>(null);
  const [installingPath, setInstallingPath] = useState<string | null>(null);
  const [logProject, setLogProject] = useState<ProjectInfo | null>(null);
  const [logs, setLogs] = useState("");
  const [showProcs, setShowProcs] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addPath, setAddPath] = useState("");
  const [config, setConfig] = useState<AppConfig>({ scanRoots: [], extraProjects: [] });
  const [rootsText, setRootsText] = useState("");
  const bootedRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const [list, javaProcs] = await Promise.all([
        api.listProjects(),
        api.listJavaProcesses(),
      ]);
      setProjects(list);
      setProcs(javaProcs);
      setLogProject((prev) =>
        prev ? list.find((p) => p.path === prev.path) ?? prev : null,
      );
    } catch (e) {
      toast.error("刷新失败：" + errText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const resolved = themeMode === "system" ? (systemDark ? "dark" : "light") : themeMode;
    document.documentElement.dataset.theme = resolved;
    localStorage.setItem("qitingtai-theme", themeMode);
    void api.setTheme(themeMode).catch(() => {});
  }, [themeMode, systemDark]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 3000);
    return () => clearInterval(timer);
  }, [refresh]);

  // ⌘K / Ctrl+K 聚焦搜索，Esc 清空并退出
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === "Escape" && document.activeElement === searchRef.current) {
        setQuery("");
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // 首屏数据就绪后淡出启动画面，显示主窗口
  useEffect(() => {
    if (loading || bootedRef.current) return;
    bootedRef.current = true;
    const timer = setTimeout(() => void api.splashReady().catch(() => {}), 260);
    return () => clearTimeout(timer);
  }, [loading]);

  const loadLogs = useCallback(async (path: string, logPath?: string | null) => {
    try {
      setLogs(await api.getLogs(path, 250, logPath));
    } catch (e) {
      setLogs("读取日志失败：" + errText(e));
    }
  }, []);

  useEffect(() => {
    if (!logProject) return;
    void loadLogs(logProject.path, logProject.logPath);
    const timer = setInterval(() => void loadLogs(logProject.path, logProject.logPath), 2000);
    return () => clearInterval(timer);
  }, [logProject, loadLogs]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs, logProject]);

  const handleKillProc = async (proc: JavaProc) => {
    if (!window.confirm(`确定结束进程 PID ${proc.pid}？\n${proc.command.slice(0, 160)}`)) return;
    try {
      toast.success(await api.killProcess(proc.pid));
      void refresh();
    } catch (e) {
      toast.error("结束进程失败：" + errText(e));
    }
  };

  const handleOpenPort = async (port: number) => {
    try {
      await api.openLocalPort(port);
    } catch (e) {
      toast.error("打开链接失败：" + errText(e));
    }
  };

  const handleSetEnvMode = async (p: ProjectInfo, mode: string) => {
    try {
      await api.setEnvMode(p.path, mode || null);
      void refresh();
    } catch (e) {
      toast.error("切换环境失败：" + errText(e));
    }
  };

  const handleBrowseDir = async () => {
    try {
      const dir = await api.pickProjectDir();
      if (dir) setAddPath(dir);
    } catch (e) {
      toast.error("选择目录失败：" + errText(e));
    }
  };

  const handleInstallDeps = async (p: ProjectInfo) => {
    setInstallingPath(p.path);
    try {
      toast.success(await api.installDeps(p.path));
    } catch (e) {
      toast.error(errText(e).slice(0, 400));
    } finally {
      setInstallingPath(null);
      void refresh();
    }
  };

  const handleStart = async (p: ProjectInfo) => {
    if (p.depsMissing) {
      toast.warning(`${p.name} 尚未安装依赖，请先点右侧「安装依赖」按钮`);
      return;
    }
    setBusy(p.path);
    try {
      await api.startProject(p.path);
      toast.success(`已启动 ${p.name}`);
    } catch (e) {
      toast.error("启动失败：" + errText(e));
    } finally {
      setBusy(null);
      void refresh();
    }
  };

  const handleRebuild = async (p: ProjectInfo) => {
    setBuildingPath(p.path);
    try {
      await api.rebuildAndStart(p.path);
      toast.success(`已重新编译并启动 ${p.name}`);
    } catch (e) {
      toast.error(errText(e).slice(0, 400));
    } finally {
      setBuildingPath(null);
      void refresh();
    }
  };

  const handleStop = async (p: ProjectInfo) => {
    setBusy(p.path);
    try {
      const msg = await api.stopProject(p.path);
      toast.success(msg);
    } catch (e) {
      toast.error("停止失败：" + errText(e));
    } finally {
      setBusy(null);
      void refresh();
    }
  };

  const openSettings = async () => {
    try {
      const cfg = await api.getConfig();
      setConfig(cfg);
      setRootsText(cfg.scanRoots.join("\n"));
      setShowSettings(true);
    } catch (e) {
      toast.error("读取配置失败：" + errText(e));
    }
  };

  const saveSettings = async () => {
    const roots = rootsText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await api.setConfig({ ...config, scanRoots: roots });
      toast.success("配置已保存");
      setShowSettings(false);
      void refresh();
    } catch (e) {
      toast.error("保存失败：" + errText(e));
    }
  };

  const handleAdd = async () => {
    const path = addPath.trim();
    if (!path) return;
    try {
      await api.addProject(path);
      toast.success("已添加项目");
      setShowAdd(false);
      setAddPath("");
      void refresh();
    } catch (e) {
      toast.error("添加失败：" + errText(e));
    }
  };

  const handleRemove = async (path: string) => {
    try {
      await api.removeProject(path);
      void refresh();
      void openSettings();
    } catch (e) {
      toast.error("移除失败：" + errText(e));
    }
  };

  const resolvedTheme = themeMode === "system" ? (systemDark ? "dark" : "light") : themeMode;
  const runningCount = projects.filter((p) => p.running).length;
  const backendProjects = projects.filter((p) => p.build !== "vue");
  const frontendProjects = projects.filter((p) => p.build === "vue");
  const keyword = query.trim().toLowerCase();
  const visibleProjects = keyword
    ? projects.filter((p) =>
        [p.name, p.path, p.command, p.port?.toString() ?? ""]
          .some((field) => field.toLowerCase().includes(keyword)),
      )
    : tab === "backend"
      ? backendProjects
      : frontendProjects;
  const procKeyword = procQuery.trim().toLowerCase();
  const visibleProcs = procs
    .filter((p) => !procKeyword || `${p.pid} ${p.ppid} ${p.command}`.toLowerCase().includes(procKeyword))
    .sort((a, b) =>
      procSort === "mem"
        ? b.memMb - a.memMb
        : procSort === "pid"
          ? a.pid - b.pid
          : b.cpu - a.cpu,
    );

  return (
    <div className="app-enter min-h-screen px-6 pb-5 max-w-[1400px] mx-auto">
      <header
        data-tauri-drag-region
        className="flex items-center justify-between gap-4 pt-2 pb-4 pl-[88px] border-b"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{
              background: "var(--accent-soft)",
              border: "1px solid var(--accent-border)",
              color: "var(--accent)",
            }}
          >
            <Cpu size={19} strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="text-[17px] font-semibold tracking-tight leading-tight">启停台</h1>
            <p className="text-xs text-muted mt-0.5 tabular-nums">
              {runningCount} 个运行中 / 共 {projects.length} 个项目
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setThemeMode(THEME_NEXT[themeMode])}
            title="切换外观：跟随系统 / 浅色 / 深色"
            className="btn"
          >
            {themeMode === "system" ? (
              <Monitor size={14} strokeWidth={1.75} />
            ) : themeMode === "light" ? (
              <Sun size={14} strokeWidth={1.75} />
            ) : (
              <Moon size={14} strokeWidth={1.75} />
            )}
            {THEME_LABEL[themeMode]}
          </button>
          <button onClick={() => void refresh()} className="btn">
            <RefreshCw size={14} strokeWidth={1.75} className={loading ? "animate-spin" : ""} /> 刷新
          </button>
          <button onClick={() => setShowAdd(true)} className="btn btn-primary">
            <FolderPlus size={14} strokeWidth={1.75} /> 添加项目
          </button>
          <button onClick={() => void openSettings()} className="btn">
            <Settings size={14} strokeWidth={1.75} /> 设置
          </button>
        </div>
      </header>

      <main className="mt-4">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-1 w-fit p-1 rounded-lg surface-raised">
            <button
              onClick={() => { setTab("backend"); setQuery(""); }}
              className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-2 transition-colors ${
                tab === "backend"
                  ? "surface text-(--app-fg) shadow-sm"
                  : "text-secondary hover:text-(--app-fg)"
              }`}
            >
              后端 Java
              <span className="text-xs text-muted tabular-nums">{backendProjects.length}</span>
            </button>
            <button
              onClick={() => { setTab("frontend"); setQuery(""); }}
              className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-2 transition-colors ${
                tab === "frontend"
                  ? "surface text-(--app-fg) shadow-sm"
                  : "text-secondary hover:text-(--app-fg)"
              }`}
            >
              前端 Vue
              <span className="text-xs text-muted tabular-nums">{frontendProjects.length}</span>
            </button>
          </div>
          <div className="relative w-64 shrink-0">
            <Search
              size={14}
              strokeWidth={1.75}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
            />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索项目 / 路径 / 端口"
              title="⌘K 快速搜索，Esc 清空"
              className="field pl-8 pr-14 py-1.5"
            />
            {query ? (
              <button
                onClick={() => { setQuery(""); searchRef.current?.focus(); }}
                title="清空搜索"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-secondary hover:text-(--app-fg)"
              >
                <X size={13} />
              </button>
            ) : (
              <kbd
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded border text-muted pointer-events-none"
                style={{ borderColor: "var(--border-strong)" }}
              >
                ⌘K
              </kbd>
            )}
          </div>
        </div>
        {visibleProjects.length === 0 && !loading ? (
          <div className="panel p-10 text-center text-secondary">
            <div className="text-sm font-medium">
              {keyword
                ? `没有匹配「${query.trim()}」的项目`
                : tab === "backend"
                  ? "未发现 Java 项目"
                  : "未发现 Vue 项目"}
            </div>
            <div className="text-xs text-muted mt-1.5">
              可在「设置」中调整扫描目录，或手动添加项目路径。
            </div>
          </div>
        ) : (
          <div className="panel overflow-hidden">
            <table className="w-full table-fixed text-sm">
              <colgroup>
                <col className="w-[27%]" />
                <col className="w-[21%]" />
                <col className="w-[6%]" />
                <col className="w-[18%]" />
                <col className="w-[10%]" />
                <col className="w-[18%]" />
              </colgroup>
              <thead
                className="text-[11px] font-medium tracking-wide text-muted"
                style={{ background: "var(--surface-raised)" }}
              >
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">项目</th>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">启动命令</th>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">端口</th>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">状态 / PID</th>
                  <th
                    className="text-right px-4 py-2.5 font-medium whitespace-nowrap"
                    title="近几秒实时 CPU 占用，超过 100% 表示多核并行"
                  >
                    CPU / 内存
                  </th>
                  <th className="text-right px-4 py-2.5 font-medium whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody className="table-divide">
                {loading && visibleProjects.length === 0 ? (
                  [0, 1, 2].map((i) => (
                    <tr key={i}>
                      <td className="px-4 py-3.5" colSpan={6}>
                        <div className="h-4 rounded bg-(--surface-raised) animate-pulse" style={{ width: `${68 - i * 9}%` }} />
                      </td>
                    </tr>
                  ))
                ) : (
                  visibleProjects.map((p) => (
                    <tr
                      key={p.path}
                      className={
                        p.building || p.installing
                          ? "bg-amber-500/5"
                          : p.running
                            ? "bg-emerald-500/5 hover:bg-emerald-500/10"
                            : "hover:bg-(--surface-hover)"
                      }
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 min-w-0 whitespace-nowrap">
                          <span
                            className={`w-1.5 h-1.5 shrink-0 rounded-full ${
                              p.building || p.installing
                                ? "bg-amber-400 animate-pulse"
                                : p.running
                                  ? "bg-emerald-400"
                                  : "bg-(--border-strong)"
                            }`}
                          />
                          <span className="font-medium text-(--app-fg) truncate" title={p.name}>{p.name}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${
                              p.build === "vue"
                                ? "bg-sky-500/15 text-sky-500"
                                : "bg-(--surface-raised) text-secondary border"
                            }`}
                            style={p.build !== "vue" ? { borderColor: "var(--border)" } : undefined}
                          >
                            {p.build}
                          </span>
                          {p.depsMissing && !p.installing && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 font-medium">
                              缺依赖
                            </span>
                          )}
                        </div>
                        <div className="mono text-[11px] text-muted mt-1 truncate" title={p.path}>
                          {p.path}
                        </div>
                      </td>
                      <td className="px-4 py-3 mono text-xs text-secondary whitespace-nowrap">
                        <div className="truncate" title={p.command}>{p.command}</div>
                        <div className="flex items-center gap-1.5 min-w-0 mt-1 text-[11px] text-muted" title={p.nodeIssue ?? (p.nodeRequired ? `${p.nodeRequired} (${p.nodeVersion ?? "未安装"}) · ${p.cwd}` : p.cwd)}>
                          {p.build === "vue" && p.envModes.length > 0 && (
                            <EnvModePicker
                              project={p}
                              onChange={(mode) => void handleSetEnvMode(p, mode)}
                            />
                          )}
                          {p.build === "vue" && p.nodeRequired && (
                            <span className={p.nodeIssue ? "text-rose-500 font-medium shrink-0" : "text-violet-400 shrink-0"}>
                              Node {p.nodeVersion ?? p.nodeRequired}{p.nodeIssue ? "（未安装）" : ""}
                            </span>
                          )}
                          <span className="truncate">{p.cwd.split("/").pop()}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 mono text-xs whitespace-nowrap">
                        {p.port ? (
                          <button
                            onClick={() => void handleOpenPort(p.port!)}
                            title={`在浏览器打开 http://localhost:${p.port}`}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md transition-colors ${
                              p.running
                                ? "text-sky-500 hover:bg-sky-500/10 underline decoration-sky-500/40 underline-offset-2"
                                : "text-muted hover:text-sky-500 hover:bg-sky-500/10"
                            }`}
                          >
                            {p.port}
                            <ExternalLink size={11} strokeWidth={1.75} className="opacity-70" />
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {p.installing ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-amber-500 font-medium">安装依赖中</span>
                            <span className="mono text-[11px] text-muted">PID {p.pid}</span>
                          </div>
                        ) : p.building ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-amber-500 font-medium">编译中</span>
                            <span className="mono text-[11px] text-muted">构建 PID {p.pid}</span>
                          </div>
                        ) : p.running ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium" style={{ color: "var(--accent)" }}>运行中</span>
                            <span
                              className="mono text-[11px] text-muted truncate"
                              title={`PID ${p.pid} / ${p.tracked ? "本应用启动" : "外部启动"} / ${formatTime(p.startedAt)}`}
                            >
                              PID {p.pid} / {p.tracked ? "本应用启动" : "外部启动"} / {formatTime(p.startedAt)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted">未运行</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right mono text-xs text-secondary whitespace-nowrap">
                        {p.installing || p.building || p.running
                          ? `${p.cpu.toFixed(1)}% / ${formatMem(p.memMb)}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            disabled={busy === p.path || p.building || p.installing}
                            onClick={() => (p.running ? void handleStop(p) : void handleStart(p))}
                            className={`btn !px-2.5 !py-1.5 shrink-0 ${
                              p.running
                                ? "!bg-rose-500/15 !border-rose-500/35 !text-rose-500 hover:!bg-rose-500/25"
                                : "!bg-(--accent-soft) !border-(--accent-border) !text-(--accent) hover:!bg-emerald-500/25"
                            }`}
                          >
                            {p.running ? <Square size={12} strokeWidth={1.75} /> : <Play size={12} strokeWidth={1.75} />}
                            {p.running ? "停止" : "启动"}
                          </button>
                          {p.build === "vue" && (
                            <button
                              disabled={installingPath === p.path || p.installing || busy === p.path}
                              onClick={() => void handleInstallDeps(p)}
                              title={`安装依赖（${p.command.split(" ")[0]} install）`}
                              className={`btn-icon ${p.depsMissing ? "!bg-sky-500/15 !border-sky-500/35 !text-sky-500" : ""}`}
                            >
                              <Package
                                size={14}
                                strokeWidth={1.75}
                                className={installingPath === p.path || p.installing ? "animate-pulse" : ""}
                              />
                            </button>
                          )}
                          <button
                            disabled={buildingPath === p.path || busy === p.path || p.installing}
                            onClick={() => void handleRebuild(p)}
                            title={
                              p.build === "vue"
                                ? "重启开发服务"
                                : "重新编译并启动（mvn clean install -DskipTests）"
                            }
                            className="btn-icon !bg-amber-500/15 !border-amber-500/35 !text-amber-500 hover:!bg-amber-500/25"
                          >
                            <Hammer
                              size={14}
                              strokeWidth={1.75}
                              className={buildingPath === p.path ? "animate-pulse" : ""}
                            />
                          </button>
                          <button onClick={() => setLogProject(p)} title="查看日志" className="btn-icon">
                            <ScrollText size={14} strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <section className="panel mt-6 overflow-hidden">
          <button
            onClick={() => setShowProcs(!showProcs)}
            className="w-full px-4 py-3 flex items-center justify-between text-sm font-medium hover:bg-(--surface-hover) transition-colors"
          >
            <span className="flex items-center gap-2">
              <Activity size={15} strokeWidth={1.75} className="text-sky-500" />
              本机运行进程
              <span className="text-xs text-muted font-normal tabular-nums">{procs.length}</span>
            </span>
            {showProcs ? <ChevronUp size={15} strokeWidth={1.75} className="text-muted" /> : <ChevronDown size={15} strokeWidth={1.75} className="text-muted" />}
          </button>
          {showProcs && (
            <>
              <div
                className="px-4 py-2 flex items-center justify-between gap-3 text-xs text-muted"
                style={{ borderTop: "1px solid var(--border)" }}
              >
                <div className="flex items-center gap-2">
                  <span>实时 CPU</span>
                  <input
                    value={procQuery}
                    onChange={(e) => setProcQuery(e.target.value)}
                    placeholder="过滤进程 / PID"
                    className="field w-40 px-2 py-0.5 !text-xs"
                  />
                </div>
                <div className="flex items-center gap-1">
                  {(
                    [
                      ["cpu", "CPU"],
                      ["mem", "内存"],
                      ["pid", "PID"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setProcSort(key)}
                      className={`px-2 py-0.5 rounded-md transition-colors ${
                        procSort === key
                          ? "surface-raised text-(--app-fg)"
                          : "text-muted hover:text-secondary"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="max-h-72 overflow-auto" style={{ borderTop: "1px solid var(--border)" }}>
                <table className="w-full text-xs">
                  <thead
                    className="sticky top-0 text-[11px] font-medium text-muted"
                    style={{ background: "var(--surface-raised)" }}
                  >
                    <tr>
                      <th className="text-left px-4 py-2 font-medium">PID</th>
                      <th className="text-left px-4 py-2 font-medium">PPID</th>
                      <th className="text-right px-4 py-2 font-medium">CPU</th>
                      <th className="text-right px-4 py-2 font-medium">内存</th>
                      <th className="text-left px-4 py-2 font-medium">命令行</th>
                      <th className="text-right px-4 py-2 font-medium">操作</th>
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {visibleProcs.map((proc) => (
                      <tr key={proc.pid} className="hover:bg-(--surface-hover)">
                        <td className="px-4 py-2 mono text-secondary">{proc.pid}</td>
                        <td className="px-4 py-2 mono text-muted">{proc.ppid}</td>
                        <td className="px-4 py-2 mono text-right text-secondary">{proc.cpu.toFixed(1)}%</td>
                        <td className="px-4 py-2 mono text-right text-secondary">{formatMem(proc.memMb)}</td>
                        <td className="px-4 py-2 mono text-secondary truncate max-w-[620px]" title={proc.command}>
                          {proc.command}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <button
                            onClick={() => void handleKillProc(proc)}
                            title={`结束 PID ${proc.pid}`}
                            className="px-2 py-0.5 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-500 transition-colors"
                          >
                            结束
                          </button>
                        </td>
                      </tr>
                    ))}
                    {visibleProcs.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-muted">
                          {procKeyword ? "没有匹配的进程" : "暂无 Java / 前端开发进程"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </main>

      {logProject && (
        <div className="fixed inset-0 scrim flex items-center justify-center p-6 z-40">
          <div className="modal w-full max-w-4xl h-[75vh] flex flex-col">
            <div
              className="px-4 py-3 flex items-center justify-between"
              style={{ borderBottom: "1px solid var(--border)" }}
            >
              <div>
                <div className="font-medium text-sm">
                  {logProject.name} /{" "}
                  {logProject.installing
                    ? "依赖安装日志"
                    : logProject.building
                      ? "构建日志"
                      : "运行日志"}
                </div>
                <div className="mono text-[11px] text-muted mt-0.5">{logProject.logPath ?? "尚无日志"}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => void navigator.clipboard.writeText(logs)}
                  title="复制日志"
                  className="btn !px-2.5 !py-1 !text-xs"
                >
                  <Copy size={13} strokeWidth={1.75} /> 复制
                </button>
                <button
                  onClick={() => logProject.logPath && void api.revealInFinder(logProject.logPath).catch((e) => toast.error("打开失败：" + errText(e)))}
                  disabled={!logProject.logPath}
                  title="在 Finder 中打开日志文件"
                  className="btn !px-2.5 !py-1 !text-xs"
                >
                  <ExternalLink size={13} strokeWidth={1.75} /> Finder
                </button>
                <button onClick={() => setLogProject(null)} title="关闭" className="btn-icon">
                  <X size={15} strokeWidth={1.75} />
                </button>
              </div>
            </div>
            <pre
              ref={logRef}
              className="mono text-xs text-secondary p-4 overflow-auto flex-1 whitespace-pre-wrap break-all leading-relaxed"
            >
              {logs || "（暂无日志输出，启动项目后将自动写入）"}
            </pre>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="fixed inset-0 scrim flex items-center justify-center p-6 z-40">
          <div className="modal w-full max-w-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-[15px]">设置</h2>
              <button onClick={() => setShowSettings(false)} title="关闭" className="btn-icon">
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>
            <label className="block text-xs text-secondary mb-1.5" htmlFor="scan-roots">
              扫描目录（每行一个，深度 3 层，自动忽略 node_modules / target 等）
            </label>
            <textarea
              id="scan-roots"
              value={rootsText}
              onChange={(e) => setRootsText(e.target.value)}
              rows={4}
              className="field mono p-2.5"
              placeholder="/Users/songyu"
            />
            <div className="mt-4">
              <div className="text-xs text-secondary mb-1.5">手动添加的项目</div>
              <div className="space-y-1.5 max-h-40 overflow-auto">
                {config.extraProjects.length === 0 ? (
                  <div className="text-xs text-muted py-1">无</div>
                ) : (
                  config.extraProjects.map((path) => (
                    <div key={path} className="surface-raised rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                      <span className="mono text-[11px] text-secondary truncate" title={path}>{path}</span>
                      <button onClick={() => void handleRemove(path)} title="移除" className="text-muted hover:text-rose-500 transition-colors">
                        <Trash2 size={13} strokeWidth={1.75} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowSettings(false)} className="btn">
                取消
              </button>
              <button onClick={() => void saveSettings()} className="btn btn-primary">
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 scrim flex items-center justify-center p-6 z-40">
          <div className="modal w-full max-w-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-[15px]">添加项目（Java / Vue）</h2>
              <button onClick={() => setShowAdd(false)} title="关闭" className="btn-icon">
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>
            <label className="block text-xs text-secondary mb-1.5" htmlFor="project-root">
              项目根目录（含 pom.xml / build.gradle / package.json）
            </label>
            <div className="flex gap-2">
              <input
                id="project-root"
                value={addPath}
                onChange={(e) => setAddPath(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void handleAdd()}
                className="field flex-1 min-w-0 mono p-2.5"
                placeholder="/Users/songyu/tiejiantou/tiejiantou-api"
                autoFocus
              />
              <button onClick={() => void handleBrowseDir()} title="在 Finder 中选择目录" className="btn shrink-0">
                <FolderOpen size={13} strokeWidth={1.75} /> 浏览
              </button>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowAdd(false)} className="btn">
                取消
              </button>
              <button onClick={() => void handleAdd()} className="btn btn-primary">
                添加
              </button>
            </div>
          </div>
        </div>
      )}

      <Toaster position="top-center" theme={resolvedTheme} richColors />
    </div>
  );
}
