import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Toaster, toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  Hammer,
  Layers,
  Monitor,
  Moon,
  Package,
  Play,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  Settings2,
  Square,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import {
  api,
  emptyOverrides,
  listen,
  type AppConfig,
  type GroupInfo,
  type JavaProc,
  type JavaRuntime,
  type LaunchOverrides,
  type ProjectInfo,
  type RunEvent,
} from "./lib/tauri";

// Tauri v2 的命令 Err(String) 在前端 reject 出的是字符串，不是 Error 对象
function errText(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  return String(e ?? "未知错误");
}

function formatMem(mb: number): string {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
}

/** 运行时长：秒 -> 人话 */
function formatDuration(sec: number): string {
  if (sec < 60) return `${sec}秒`;
  if (sec < 3600) return `${Math.floor(sec / 60)}分钟`;
  const h = Math.floor(sec / 3600);
  if (h < 24) {
    const m = Math.floor((sec % 3600) / 60);
    return m > 0 ? `${h}小时${m}分` : `${h}小时`;
  }
  const d = Math.floor(h / 24);
  return `${d}天${h % 24}小时`;
}

function formatClock(epochSec: number | null): string {
  if (!epochSec || epochSec <= 0) return "—";
  return new Date(epochSec * 1000).toLocaleTimeString("zh-CN", { hour12: false });
}

/** 路径按平台分隔符取最后一段 */
function lastSegment(p: string): string {
  const parts = p.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? p;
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

/** 通用下拉选择器（前端 .env 模式 / 后端 Spring profile 共用）。 */
function ModePicker({
  label,
  options,
  active,
  fallbackHint,
  onChange,
}: {
  label: string;
  options: { value: string; label?: string; hint: string }[];
  active: string;
  fallbackHint: string | null;
  onChange: (mode: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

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
      const menuH = 38 + options.length * 30;
      const top = r.bottom + 6 + menuH > window.innerHeight ? r.top - menuH - 6 : r.bottom + 6;
      setPos({ top: Math.max(8, top), left: Math.min(r.left, window.innerWidth - 168) });
    }
    setOpen((v) => !v);
  };

  const all: { value: string; label: string; hint: string }[] = [
    { value: "", label: "默认", hint: fallbackHint ?? "不指定" },
    ...options.map((o) => ({ value: o.value, label: o.label ?? o.value, hint: o.hint })),
  ];

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-label={label}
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
            className="fixed z-50 w-[168px] p-1 rounded-lg border shadow-xl"
            style={{
              top: pos.top,
              left: pos.left,
              background: "var(--surface-raised)",
              borderColor: "var(--border-strong)",
            }}
          >
            {all.map((o) => (
              <button
                key={o.value}
                onClick={() => {
                  setOpen(false);
                  onChange(o.value);
                }}
                className="w-full text-left px-2 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-colors hover:bg-(--surface-hover)"
              >
                <span className={o.value === active ? "text-violet-500 font-medium" : "text-(--app-fg)"}>
                  {o.label}
                </span>
                <span className="text-[10px] text-muted truncate max-w-[90px]" title={o.hint}>
                  {o.hint}
                </span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

/** 启动配置弹窗：后端项目的 profile / JVM 参数 / 环境变量 / JDK / 自定义命令。 */
function LaunchConfigModal({
  project,
  overrides,
  onClose,
  onSaved,
}: {
  project: ProjectInfo;
  overrides: LaunchOverrides;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<LaunchOverrides>({ ...emptyOverrides, ...overrides });
  const [jdk, setJdk] = useState<JavaRuntime | null>(null);
  const [saving, setSaving] = useState(false);
  const isVue = project.build === "vue";

  useEffect(() => {
    if (isVue) return;
    api
      .listJdks(project.path)
      .then(setJdk)
      .catch((e) => toast.error("读取 JDK 信息失败：" + errText(e)));
  }, [project.path, isVue]);

  const set = <K extends keyof LaunchOverrides>(key: K, value: LaunchOverrides[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await api.setLaunchConfig(project.path, form);
      toast.success(`已保存 ${project.name} 的启动配置`);
      onSaved();
      onClose();
    } catch (e) {
      toast.error("保存失败：" + errText(e));
    } finally {
      setSaving(false);
    }
  };

  const dirty = JSON.stringify(form) !== JSON.stringify({ ...emptyOverrides, ...overrides });

  return (
    <div className="fixed inset-0 scrim flex items-center justify-center p-6 z-40">
      <div className="modal w-full max-w-lg p-5 max-h-[85vh] overflow-auto">
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-semibold text-[15px]">启动配置 · {project.name}</h2>
          <button onClick={onClose} title="关闭" className="btn-icon">
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>
        <p className="text-xs text-muted mb-4 mono truncate" title={project.cwd}>
          {project.cwd}
        </p>

        {isVue ? (
          <div className="text-xs text-secondary surface-raised rounded-lg p-3 leading-relaxed">
            前端项目的环境在列表行内切换（.env 模式 + Node 版本自动匹配）。
            如需自定义命令，仍可在下方「自定义启动命令」填写。
          </div>
        ) : (
          <>
            <label className="block text-xs text-secondary mb-1.5" htmlFor="lc-profile">
              Spring Profile（当前：{project.profile ?? "跟随 application.yaml"}）
            </label>
            <select
              id="lc-profile"
              value={form.profile ?? ""}
              onChange={(e) => set("profile", e.target.value || null)}
              className="field mono p-2 mb-4"
            >
              <option value="">默认（{project.profile ?? "未指定"}）</option>
              {project.profiles.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <label className="block text-xs text-secondary mb-1.5" htmlFor="lc-jvm">
              JVM 参数（如 -Xmx1g -Dserver.port=8081）
            </label>
            <input
              id="lc-jvm"
              value={form.jvmArgs ?? ""}
              onChange={(e) => set("jvmArgs", e.target.value || null)}
              className="field mono p-2 mb-4"
              placeholder="-Xmx1g -Dserver.port=8081"
            />

            <label className="block text-xs text-secondary mb-1.5" htmlFor="lc-args">
              程序参数（传给 main 方法）
            </label>
            <input
              id="lc-args"
              value={form.programArgs ?? ""}
              onChange={(e) => set("programArgs", e.target.value || null)}
              className="field mono p-2 mb-4"
              placeholder="--debug --custom-flag=value"
            />

            <label className="block text-xs text-secondary mb-1.5" htmlFor="lc-jdk">
              JDK（项目要求：{project.javaRequired ?? "未声明"}；实际使用：{project.javaVersion ?? "自动"}）
            </label>
            <select
              id="lc-jdk"
              value={form.jdkMajor ?? ""}
              onChange={(e) => set("jdkMajor", e.target.value ? Number(e.target.value) : null)}
              className="field mono p-2 mb-1"
            >
              <option value="">自动匹配（{project.javaRequired ?? "最新可用"}）</option>
              {(jdk?.jdks ?? []).map((j) => (
                <option key={j.home} value={j.version.major}>
                  Java {j.version.major} — {j.vendor}（{j.home}）
                </option>
              ))}
            </select>
            {jdk?.issue && (
              <p className="text-[11px] text-amber-500 mb-4 flex items-start gap-1">
                <AlertTriangle size={12} className="shrink-0 mt-0.5" />
                {jdk.issue}
              </p>
            )}
            {!jdk?.issue && <div className="mb-4" />}
          </>
        )}

        <label className="block text-xs text-secondary mb-1.5" htmlFor="lc-env">
          环境变量（每行一个 KEY=VALUE）
        </label>
        <textarea
          id="lc-env"
          value={form.envVars ?? ""}
          onChange={(e) => set("envVars", e.target.value || null)}
          rows={3}
          className="field mono p-2 mb-4"
          placeholder={"SPRING_PROFILES_ACTIVE=test\nMAVEN_OPTS=-Xmx2g"}
        />

        <label className="block text-xs text-secondary mb-1.5" htmlFor="lc-cmd">
          自定义启动命令（完全替代默认命令，留空使用默认）
        </label>
        <input
          id="lc-cmd"
          value={form.customCommand ?? ""}
          onChange={(e) => set("customCommand", e.target.value || null)}
          className="field mono p-2"
          placeholder={project.command}
        />

        <div className="mt-5 flex justify-between items-center">
          <button
            onClick={() => setForm({ ...emptyOverrides })}
            className="text-xs text-muted hover:text-rose-500 transition-colors"
            disabled={!dirty}
          >
            恢复默认
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn">
              取消
            </button>
            <button onClick={() => void save()} disabled={saving} className="btn btn-primary">
              {saving ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
      </div>
    </div>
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
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const [procQuery, setProcQuery] = useState("");
  const [procSort, setProcSort] = useState<"cpu" | "mem" | "pid">("cpu");
  const searchRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLPreElement>(null);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [groups, setGroups] = useState<GroupInfo[]>([]);
  const [procs, setProcs] = useState<JavaProc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [stoppingAll, setStoppingAll] = useState(false);
  const [groupBusy, setGroupBusy] = useState<string | null>(null);
  const [buildingPath, setBuildingPath] = useState<string | null>(null);
  const [installingPath, setInstallingPath] = useState<string | null>(null);
  const [logProject, setLogProject] = useState<ProjectInfo | null>(null);
  const [logs, setLogs] = useState("");
  const [showProcs, setShowProcs] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addPath, setAddPath] = useState("");
  const [configProject, setConfigProject] = useState<ProjectInfo | null>(null);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [config, setConfig] = useState<AppConfig>({
    scanRoots: [],
    extraProjects: [],
    envModes: {},
    overrides: {},
    groups: [],
    notifyOnExit: true,
    longRunHours: 24,
  });
  const [rootsText, setRootsText] = useState("");
  const bootedRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const [list, javaProcs] = await Promise.all([
        api.listProjects(showAll),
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
  }, [showAll]);

  const refreshGroups = useCallback(async () => {
    try {
      setGroups(await api.listGroups());
    } catch {
      // 分组信息是辅助展示，失败不打扰
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 3000);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    void refreshGroups();
    const timer = setInterval(() => void refreshGroups(), 8000);
    return () => clearInterval(timer);
  }, [refreshGroups]);

  // 每秒走一次本地时钟，用于运行时长显示（不触发数据刷新）
  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  // 后端运行事件：就绪 / 退出 / 长时间运行
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    void listen<RunEvent>("run-event", (ev) => {
      if (ev.kind === "ready") {
        toast.success(`${ev.name} 已就绪${ev.port ? `（:${ev.port}）` : ""}`);
      } else if (ev.kind === "exited") {
        const detail = ev.reason?.split("\n").slice(0, 4).join("\n") ?? "";
        if (ev.startupFailed) {
          toast.error(`${ev.name} 启动失败${detail ? `\n${detail}` : ""}`, { duration: 10000 });
        } else {
          toast.warning(`${ev.name} 已退出${detail ? `\n${detail}` : ""}`, { duration: 8000 });
        }
      } else if (ev.kind === "longRun") {
        toast.warning(`${ev.name} 已运行 ${ev.hours} 小时，确认是否还需要`, { duration: 8000 });
      }
      void refresh();
    }).then((d) => {
      if (cancelled) d();
      else dispose = d;
    });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [refresh]);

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

  const handleSetProfile = async (p: ProjectInfo, profile: string) => {
    try {
      await api.setLaunchConfig(p.path, {
        ...(config.overrides[p.path] ?? emptyOverrides),
        profile: profile || null,
      });
      void refresh();
    } catch (e) {
      toast.error("切换 Profile 失败：" + errText(e));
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
      toast.success(`${p.name} 启动中，就绪后会再提醒`);
    } catch (e) {
      toast.error("启动失败：" + errText(e));
    } finally {
      setBusy(null);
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

  const handleStopAll = async () => {
    const running = projects.filter((p) => p.running).length;
    if (running === 0) {
      toast.info("当前没有运行中的项目");
      return;
    }
    if (!window.confirm(`确定停止全部 ${running} 个运行中的项目？`)) return;
    setStoppingAll(true);
    try {
      const stopped = await api.stopAll();
      toast.success(stopped.length ? `已停止 ${stopped.length} 个项目：${stopped.join("、")}` : "没有需要停止的项目");
    } catch (e) {
      toast.error("全部停止失败：" + errText(e));
    } finally {
      setStoppingAll(false);
      void refresh();
    }
  };

  const handleGroupToggle = async (g: GroupInfo) => {
    setGroupBusy(g.name);
    try {
      const log = g.anyRunning ? await api.stopGroup(g.name) : await api.startGroup(g.name);
      const ok = log.filter((l) => l.startsWith("✓")).length;
      const failed = log.filter((l) => l.startsWith("✗"));
      toast.success(`分组「${g.name}」${g.anyRunning ? "停止" : "启动"} ${ok}/${log.length}`);
      if (failed.length) toast.error(failed.join("\n").slice(0, 400), { duration: 8000 });
    } catch (e) {
      toast.error("分组操作失败：" + errText(e));
    } finally {
      setGroupBusy(null);
      void refresh();
      void refreshGroups();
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
        [p.name, p.path, p.command, p.port?.toString() ?? ""].some((field) =>
          field.toLowerCase().includes(keyword),
        ),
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
  const longRunHours = config.longRunHours;

  // 编组草稿：勾选项目 + 组名
  const [draftGroupName, setDraftGroupName] = useState("");
  const [draftPaths, setDraftPaths] = useState<string[]>([]);
  const saveDraftGroup = async () => {
    const name = draftGroupName.trim();
    if (!name || draftPaths.length === 0) {
      toast.warning("请填写组名并至少勾选一个项目");
      return;
    }
    try {
      await api.saveGroup(name, draftPaths);
      toast.success(`分组「${name}」已保存（${draftPaths.length} 个项目）`);
      setDraftGroupName("");
      setDraftPaths([]);
      void refreshGroups();
      void openSettings();
    } catch (e) {
      toast.error("保存分组失败：" + errText(e));
    }
  };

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
            onClick={() => void handleStopAll()}
            disabled={stoppingAll}
            title="停止所有运行中的项目（含外部启动的）"
            className={`btn !border-rose-500/35 !text-rose-500 hover:!bg-rose-500/15 ${runningCount === 0 ? "opacity-50" : ""}`}
          >
            <Square size={13} strokeWidth={1.75} className={stoppingAll ? "animate-pulse" : ""} />
            全部停止
          </button>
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
        {groups.length > 0 && (
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <Layers size={13} strokeWidth={1.75} className="text-muted shrink-0" />
            {groups.map((g) => (
              <div
                key={g.name}
                className="surface-raised rounded-lg pl-2.5 pr-1 py-1 flex items-center gap-1.5"
                title={g.paths.map((p) => lastSegment(p)).join(" + ")}
              >
                <span className="text-xs font-medium">{g.name}</span>
                <span
                  className={`text-[10px] tabular-nums px-1 rounded ${
                    g.allRunning
                      ? "bg-emerald-500/15 text-emerald-500"
                      : g.anyRunning
                        ? "bg-amber-500/15 text-amber-500"
                        : "text-muted"
                  }`}
                >
                  {g.running}/{g.total}
                </span>
                <button
                  onClick={() => void handleGroupToggle(g)}
                  disabled={groupBusy === g.name}
                  title={g.anyRunning ? "停止整组" : "按顺序启动整组"}
                  className={`px-1.5 py-0.5 rounded-md transition-colors ${
                    g.anyRunning
                      ? "bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-500"
                      : "bg-(--accent-soft) hover:bg-emerald-500/20 border border-(--accent-border) text-(--accent)"
                  }`}
                >
                  {groupBusy === g.name ? (
                    <RefreshCw size={11} className="animate-spin" />
                  ) : g.anyRunning ? (
                    <Square size={11} strokeWidth={2} />
                  ) : (
                    <Play size={11} strokeWidth={2} />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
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
            {(backendProjects.some((p) => p.repoModuleCount > 1) ||
              frontendProjects.some((p) => p.repoModuleCount > 1)) && (
              <label
                className="flex items-center gap-1.5 text-xs text-secondary cursor-pointer select-none"
                title="多模块仓库默认只显示主模块，勾选后显示全部模块"
              >
                <input
                  type="checkbox"
                  checked={showAll}
                  onChange={(e) => setShowAll(e.target.checked)}
                  className="accent-(--accent-solid)"
                />
                显示全部模块
              </label>
            )}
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
                <col className="w-[24%]" />
                <col className="w-[21%]" />
                <col className="w-[6%]" />
                <col className="w-[20%]" />
                <col className="w-[12%]" />
                <col className="w-[17%]" />
              </colgroup>
              <thead
                className="text-[11px] font-medium tracking-wide text-muted"
                style={{ background: "var(--surface-raised)" }}
              >
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">项目</th>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">启动命令</th>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">端口</th>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">状态</th>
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
                  visibleProjects.map((p) => {
                    const ageSec = p.startedAt ? now - p.startedAt : null;
                    const longRun = longRunHours > 0 && ageSec != null && ageSec >= longRunHours * 3600;
                    return (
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
                              p.building || p.installing || p.starting
                                ? "bg-amber-400 animate-pulse"
                                : p.running
                                  ? "bg-emerald-400"
                                  : "bg-(--border-strong)"
                            }`}
                          />
                          <span className="font-medium text-(--app-fg) truncate" title={p.path}>{p.name}</span>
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
                          {p.repoModuleCount > 1 && !p.bootModule && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-(--surface-raised) text-muted border" style={{ borderColor: "var(--border)" }} title="非主启动模块">
                              子模块
                            </span>
                          )}
                          {p.depsMissing && !p.installing && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 font-medium">
                              缺依赖
                            </span>
                          )}
                          {p.groupNames.map((g) => (
                            <span key={g} className="text-[10px] px-1.5 py-0.5 rounded-md bg-violet-500/10 text-violet-400 font-medium" title={`分组：${g}`}>
                              {g}
                            </span>
                          ))}
                        </div>
                        <div className="mono text-[11px] text-muted mt-1 truncate" title={p.path}>
                          {p.path}
                        </div>
                      </td>
                      <td className="px-4 py-3 mono text-xs text-secondary whitespace-nowrap">
                        <div className="truncate" title={p.command}>{p.command}</div>
                        <div className="flex items-center gap-1.5 min-w-0 mt-1 text-[11px] text-muted" title={p.nodeIssue ?? p.javaIssue ?? p.cwd}>
                          {p.build === "vue" && p.envModes.length > 0 && (
                            <ModePicker
                              label="选择前端启动环境"
                              options={p.envModes.map((m) => ({ value: m, hint: `.env.${m}` }))}
                              active={p.envModeCustom ? (p.envMode ?? "") : ""}
                              fallbackHint={p.envMode ? `跟随项目 (${p.envMode})` : "不指定模式"}
                              onChange={(mode) => void handleSetEnvMode(p, mode)}
                            />
                          )}
                          {p.build !== "vue" && p.profiles.length > 0 && (
                            <ModePicker
                              label="选择 Spring Profile"
                              options={p.profiles.map((m) => ({ value: m, hint: `application-{m}.yml`.replace("{m}", m) }))}
                              active={p.profileCustom ? (p.profile ?? "") : ""}
                              fallbackHint={p.profile ? `跟随配置 (${p.profile})` : "不指定"}
                              onChange={(mode) => void handleSetProfile(p, mode)}
                            />
                          )}
                          {p.build === "vue" && p.nodeRequired && (
                            <span className={p.nodeIssue ? "text-rose-500 font-medium shrink-0" : "text-violet-400 shrink-0"}>
                              Node {p.nodeVersion ?? p.nodeRequired}{p.nodeIssue ? "（未安装）" : ""}
                            </span>
                          )}
                          {p.build !== "vue" && (
                            <span
                              className={`shrink-0 ${p.javaIssue ? "text-amber-500 font-medium" : "text-violet-400"}`}
                              title={p.javaHome ?? ""}
                            >
                              {p.javaVersion ?? p.javaRequired ?? "Java"}{p.javaIssue ? "（版本不符）" : ""}
                            </span>
                          )}
                          <span className="truncate">{lastSegment(p.cwd)}</span>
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
                        ) : p.starting ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-amber-500 font-medium animate-pulse">启动中…</span>
                            <span className="mono text-[11px] text-muted">PID {p.pid} · 等待就绪</span>
                          </div>
                        ) : p.running ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium flex items-center gap-1" style={{ color: "var(--accent)" }}>
                              运行中
                              {p.external && (
                                <span
                                  className="text-[10px] px-1 rounded bg-(--surface-raised) text-muted border"
                                  style={{ borderColor: "var(--border)" }}
                                  title="该进程不是启停台启动的（IDE / 终端 / AI）"
                                >
                                  外部
                                </span>
                              )}
                              {longRun && (
                                <span className="text-[10px] px-1 rounded bg-amber-500/15 text-amber-500" title={`已超过 ${longRunHours} 小时`}>
                                  久
                                </span>
                              )}
                            </span>
                            <span
                              className="mono text-[11px] text-muted truncate"
                              title={`PID ${p.pid} / ${p.external ? "外部启动" : "本应用启动"} / ${formatClock(p.startedAt)} 启动`}
                            >
                              PID {p.pid} · {ageSec != null ? formatDuration(ageSec) : formatClock(p.startedAt)}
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
                            disabled={busy === p.path || p.building || p.installing || p.starting}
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
                          <button
                            onClick={() => setConfigProject(p)}
                            title="启动配置（Profile / JVM 参数 / 环境变量 / JDK）"
                            className="btn-icon"
                          >
                            <Settings2 size={14} strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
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
                      <th className="text-left px-4 py-2 font-medium">已运行</th>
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
                        <td className="px-4 py-2 mono text-muted whitespace-nowrap" title={formatClock(proc.startedAt)}>
                          {proc.startedAt ? formatDuration(now - proc.startedAt) : "—"}
                        </td>
                        <td className="px-4 py-2 mono text-secondary truncate max-w-[560px]" title={proc.command}>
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
                        <td colSpan={7} className="px-4 py-6 text-center text-muted">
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

      {configProject && (
        <LaunchConfigModal
          project={configProject}
          overrides={config.overrides[configProject.path] ?? emptyOverrides}
          onClose={() => setConfigProject(null)}
          onSaved={() => {
            void openSettings().then(() => setShowSettings(false));
            void refresh();
          }}
        />
      )}

      {showSettings && (
        <div className="fixed inset-0 scrim flex items-center justify-center p-6 z-40">
          <div className="modal w-full max-w-xl p-5 max-h-[85vh] overflow-auto">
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

            <div className="mt-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-secondary">退出 / 长时间运行时发系统通知</div>
                <div className="text-[11px] text-muted mt-0.5">进程意外退出、启动失败时弹系统通知</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={config.notifyOnExit}
                  onChange={(e) => setConfig({ ...config, notifyOnExit: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 rounded-full bg-(--border-strong) peer-checked:bg-(--accent-solid) transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
              </label>
            </div>

            <div className="mt-4">
              <label className="block text-xs text-secondary mb-1.5" htmlFor="long-run">
                长时间运行提醒阈值（小时，0 表示关闭）
              </label>
              <input
                id="long-run"
                type="number"
                min={0}
                max={720}
                value={config.longRunHours}
                onChange={(e) => setConfig({ ...config, longRunHours: Math.max(0, Number(e.target.value) || 0) })}
                className="field mono w-28 p-2"
              />
            </div>

            <div className="mt-4">
              <div className="text-xs text-secondary mb-1.5">手动添加的项目</div>
              <div className="space-y-1.5 max-h-36 overflow-auto">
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

            <div className="mt-4">
              <div className="text-xs text-secondary mb-1.5">
                分组（一键按顺序启动整组，表格上方会显示分组开关）
              </div>
              <div className="space-y-1.5">
                {config.groups.map((g) => (
                  <div key={g.name} className="surface-raised rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-medium">{g.name}</span>
                      <span className="mono text-[11px] text-muted ml-2 truncate" title={g.paths.join("\n")}>
                        {g.paths.map((p) => lastSegment(p)).join(" + ")}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setConfig({ ...config, groups: config.groups.filter((x) => x.name !== g.name) });
                        void api.deleteGroup(g.name).then(() => void refreshGroups()).catch(() => {});
                      }}
                      title="删除分组"
                      className="text-muted hover:text-rose-500 transition-colors shrink-0"
                    >
                      <Trash2 size={13} strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="surface-raised rounded-lg p-2.5 mt-2">
                <div className="flex gap-2 mb-2">
                  <input
                    value={draftGroupName}
                    onChange={(e) => setDraftGroupName(e.target.value)}
                    placeholder="新分组名称，如「联调」"
                    className="field flex-1 min-w-0 px-2 py-1 !text-xs"
                  />
                  <button onClick={() => void saveDraftGroup()} className="btn !py-1 !text-xs shrink-0" disabled={!draftGroupName.trim() || draftPaths.length === 0}>
                    保存分组
                  </button>
                </div>
                <div className="max-h-40 overflow-auto space-y-0.5">
                  {projects.map((p) => (
                    <label key={p.path} className="flex items-center gap-2 px-1 py-0.5 rounded cursor-pointer hover:bg-(--surface-hover) text-xs">
                      <input
                        type="checkbox"
                        checked={draftPaths.includes(p.path)}
                        onChange={(e) =>
                          setDraftPaths((prev) =>
                            e.target.checked ? [...prev, p.path] : prev.filter((x) => x !== p.path),
                          )
                        }
                        className="accent-(--accent-solid)"
                      />
                      <span className="truncate">{p.name}</span>
                      <span className="text-[10px] text-muted mono truncate">{lastSegment(p.cwd)}</span>
                    </label>
                  ))}
                  {projects.length === 0 && <div className="text-xs text-muted py-1">暂无可选项目</div>}
                </div>
                {draftPaths.length > 0 && (
                  <div className="text-[11px] text-muted mt-1.5">
                    已选 {draftPaths.length} 个，按勾选顺序启动
                  </div>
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
