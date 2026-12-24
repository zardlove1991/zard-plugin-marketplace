export interface ProjectInfo {
  path: string;
  name: string;
  build: string;
  cwd: string;
  command: string;
  port: number | null;
  running: boolean;
  building: boolean;
  installing: boolean;
  depsMissing: boolean;
  envModes: string[];
  envMode: string | null;
  envModeCustom: boolean;
  nodeRequired: string | null;
  nodeVersion: string | null;
  nodeIssue: string | null;
  pid: number | null;
  cpu: number;
  memMb: number;
  startedAt: string | null;
  logPath: string | null;
  tracked: boolean;
}

export interface JavaProc {
  pid: number;
  ppid: number;
  cpu: number;
  memMb: number;
  command: string;
}

export interface AppConfig {
  scanRoots: string[];
  extraProjects: string[];
}

type GlobalTauri = {
  __TAURI__?: {
    core?: {
      invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
    };
  };
};

/** withGlobalTauri: true 时 WebView 注入 window.__TAURI__.core.invoke。 */
export function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const core = (window as unknown as GlobalTauri).__TAURI__?.core;
  if (!core?.invoke) return Promise.reject(new Error("非桌面环境，请运行 Tauri 应用"));
  return core.invoke<T>(cmd, args);
}

export const api = {
  listProjects: () => invoke<ProjectInfo[]>("list_projects"),
  listJavaProcesses: () => invoke<JavaProc[]>("list_java_processes"),
  startProject: (path: string) => invoke<ProjectInfo>("start_project", { path }),
  rebuildAndStart: (path: string) => invoke<ProjectInfo>("rebuild_and_start", { path }),
  installDeps: (path: string) => invoke<string>("install_deps", { path }),
  setEnvMode: (path: string, mode: string | null) =>
    invoke<void>("set_env_mode", { path, mode }),
  stopProject: (path: string) => invoke<string>("stop_project", { path }),
  getLogs: (path: string, lines = 200, logPath?: string | null) =>
    invoke<string>("get_logs", { path, lines, logPath }),
  killProcess: (pid: number) => invoke<string>("kill_process", { pid }),
  pickProjectDir: () => invoke<string | null>("pick_project_dir"),
  revealInFinder: (path: string) => invoke<void>("reveal_in_finder", { path }),
  openLocalPort: (port: number) => invoke<void>("open_local_port", { port }),
  getConfig: () => invoke<AppConfig>("get_config"),
  setConfig: (config: AppConfig) => invoke<void>("set_config", { config }),
  addProject: (path: string) => invoke<ProjectInfo[]>("add_project", { path }),
  removeProject: (path: string) => invoke<ProjectInfo[]>("remove_project", { path }),
  setTheme: (mode: "system" | "light" | "dark") => invoke<void>("set_theme", { mode }),
  splashReady: () => invoke<void>("splash_ready"),
};
