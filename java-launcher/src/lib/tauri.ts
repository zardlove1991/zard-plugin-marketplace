export interface ProjectInfo {
  path: string;
  projectRoot: string;
  repoModuleCount: number;
  name: string;
  build: string;
  cwd: string;
  command: string;
  port: number | null;
  running: boolean;
  ready: boolean;
  starting: boolean;
  building: boolean;
  installing: boolean;
  depsMissing: boolean;
  profiles: string[];
  profile: string | null;
  profileCustom: boolean;
  envModes: string[];
  envMode: string | null;
  envModeCustom: boolean;
  nodeRequired: string | null;
  nodeVersion: string | null;
  nodeIssue: string | null;
  javaRequired: string | null;
  javaHome: string | null;
  javaVersion: string | null;
  javaIssue: string | null;
  pid: number | null;
  cpu: number;
  memMb: number;
  startedAt: number | null;
  logPath: string | null;
  tracked: boolean;
  external: boolean;
  bootModule: boolean;
  modules: string[];
  groupNames: string[];
}

export interface JavaProc {
  pid: number;
  ppid: number;
  cpu: number;
  memMb: number;
  startedAt: number | null;
  command: string;
}

export interface LaunchOverrides {
  jvmArgs: string | null;
  programArgs: string | null;
  profile: string | null;
  customCommand: string | null;
  envVars: string | null;
  jdkMajor: number | null;
}

export const emptyOverrides: LaunchOverrides = {
  jvmArgs: null,
  programArgs: null,
  profile: null,
  customCommand: null,
  envVars: null,
  jdkMajor: null,
};

export interface ProjectGroup {
  name: string;
  paths: string[];
}

export interface GroupInfo {
  name: string;
  paths: string[];
  running: number;
  total: number;
  allRunning: boolean;
  anyRunning: boolean;
}

export interface AppConfig {
  scanRoots: string[];
  extraProjects: string[];
  envModes: Record<string, string>;
  overrides: Record<string, LaunchOverrides>;
  groups: ProjectGroup[];
  notifyOnExit: boolean;
  longRunHours: number;
}

export interface InstalledJdk {
  version: { major: number; update?: number };
  home: string;
  vendor: string;
}

export interface JavaRuntime {
  required: { major: number; update?: number } | null;
  home: string | null;
  version: { major: number; update?: number } | null;
  vendor: string | null;
  issue: string | null;
  jdks: InstalledJdk[];
}

export type RunEvent =
  | { kind: "ready"; path: string; name: string; port: number | null }
  | { kind: "exited"; path: string; name: string; startupFailed: boolean; reason: string | null }
  | { kind: "longRun"; path: string; name: string; hours: number };

type GlobalTauri = {
  __TAURI__?: {
    core?: {
      invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
    };
    event?: {
      listen?: <T>(event: string, handler: (e: { payload: T }) => void) => Promise<() => void>;
    };
  };
};

/** withGlobalTauri: true 时 WebView 注入 window.__TAURI__.core.invoke。 */
export function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const core = (window as unknown as GlobalTauri).__TAURI__?.core;
  if (!core?.invoke) return Promise.reject(new Error("非桌面环境，请运行 Tauri 应用"));
  return core.invoke<T>(cmd, args);
}

/** 订阅后端事件，返回取消订阅函数。 */
export function listen<T>(event: string, handler: (payload: T) => void): Promise<() => void> {
  const api = (window as unknown as GlobalTauri).__TAURI__?.event;
  if (!api?.listen) return Promise.resolve(() => {});
  return api.listen<T>(event, (e) => handler(e.payload));
}

export const api = {
  listProjects: (all = false) => invoke<ProjectInfo[]>("list_projects", { all }),
  listGroups: () => invoke<GroupInfo[]>("list_groups"),
  listJavaProcesses: () => invoke<JavaProc[]>("list_java_processes"),
  startProject: (path: string) => invoke<void>("start_project", { path }),
  rebuildAndStart: (path: string) => invoke<void>("rebuild_and_start", { path }),
  installDeps: (path: string) => invoke<string>("install_deps", { path }),
  setEnvMode: (path: string, mode: string | null) =>
    invoke<void>("set_env_mode", { path, mode }),
  stopProject: (path: string) => invoke<string>("stop_project", { path }),
  stopAll: () => invoke<string[]>("stop_all"),
  startGroup: (name: string) => invoke<string[]>("start_group", { name }),
  stopGroup: (name: string) => invoke<string[]>("stop_group", { name }),
  saveGroup: (name: string, paths: string[]) => invoke<void>("save_group", { name, paths }),
  deleteGroup: (name: string) => invoke<void>("delete_group", { name }),
  getLogs: (path: string, lines = 200, logPath?: string | null) =>
    invoke<string>("get_logs", { path, lines, logPath }),
  killProcess: (pid: number) => invoke<string>("kill_process", { pid }),
  pickProjectDir: () => invoke<string | null>("pick_project_dir"),
  revealInFinder: (path: string) => invoke<void>("reveal_in_finder", { path }),
  openLocalPort: (port: number) => invoke<void>("open_local_port", { port }),
  getConfig: () => invoke<AppConfig>("get_config"),
  setConfig: (config: AppConfig) => invoke<void>("set_config", { config }),
  setLaunchConfig: (path: string, overrides: LaunchOverrides) =>
    invoke<void>("set_launch_config", { path, overrides }),
  listJdks: (path: string) => invoke<JavaRuntime>("list_jdks", { path }),
  addProject: (path: string) => invoke<string[]>("add_project", { path }),
  removeProject: (path: string) => invoke<void>("remove_project", { path }),
  setTheme: (mode: "system" | "light" | "dark") => invoke<void>("set_theme", { mode }),
  splashReady: () => invoke<void>("splash_ready"),
  showMainWindow: () => invoke<void>("show_main_window"),
};
