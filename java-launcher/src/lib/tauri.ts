export interface ProjectInfo {
  path: string;
  projectRoot: string;
  repoModuleCount: number;
  name: string;
  build: string;
  framework: string;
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

export interface LogResult {
  text: string;
  totalLines: number;
  errorCount: number;
  warnCount: number;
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
  yunxiaoToken: string | null;
  yunxiaoOrgId: string;
  yunxiaoSpaceId: string;
  jenkinsUrl: string | null;
  jenkinsUsername: string | null;
  jenkinsToken: string | null;
  editor: string | null;
}

export interface YunxiaoField {
  name: string;
  value: string;
}

export interface YunxiaoTask {
  id: string;
  serialNumber: string;
  subject: string;
  description: string;
  category: string;
  workitemType: string;
  statusId: string;
  statusName: string;
  priority: string;
  productLine: string;
  sprint: string;
  actualHours: string;
  assignee: string;
  creator: string;
  gmtCreate: number;
  gmtModified: number;
  parentId: string;
  customFields: YunxiaoField[];
}

export interface YunxiaoTaskDetail {
  id: string;
  serialNumber: string;
  description: string;
  formatType: string;
  parentId: string;
  parentSerial: string;
  estimateHours: string;
  actualHours: string;
  verifier: string;
  participants: string[];
}

export interface YunxiaoEffort {
  id: string;
  workitemId: string;
  hours: number;
  date: string;
  description: string;
  creator: string;
  gmtCreate: number;
}

export interface YunxiaoChangeRequest {
  id: string;
  title: string;
  state: string;
  author: string;
  repositoryId: string;
  createdAt: number;
}

export interface YunxiaoStatus {
  connected: boolean;
  tokenSource: string;
  orgId: string;
  spaceId: string;
  userId: string;
  userName: string;
  message: string;
}

export interface JenkinsStatus {
  connected: boolean;
  url: string;
  tokenSource: string;
  message: string;
  jobCount: number;
}

export interface JenkinsBuild {
  number: number;
  result: string | null;
  building: boolean;
  timestamp: number;
  duration: number;
  url: string;
}

export interface JenkinsParam {
  name: string;
  paramType: string;
  defaultValue: string | null;
  choices: string[];
  description: string;
}

export interface JenkinsJob {
  name: string;
  url: string;
  color: string;
  disabled: boolean;
  kind: "frontend" | "backend";
  description: string;
  parameters: JenkinsParam[];
  lastBuild: JenkinsBuild | null;
  builds: JenkinsBuild[];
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
    invoke<LogResult>("get_logs", { path, lines, logPath }),
  killProcess: (pid: number) => invoke<string>("kill_process", { pid }),
  pickProjectDir: () => invoke<string | null>("pick_project_dir"),
  revealInFinder: (path: string) => invoke<void>("reveal_in_finder", { path }),
  openInEditor: (path: string, editor?: string | null) =>
    invoke<void>("open_in_editor", { path, editor }),
  openLocalPort: (port: number) => invoke<void>("open_local_port", { port }),
  openExternalUrl: (url: string) => invoke<void>("open_external_url", { url }),
  appVersion: () => invoke<string>("app_version"),
  appPlatform: () => invoke<string>("app_platform"),
  appInstallUpdate: (downloadUrl: string) =>
    invoke<void>("app_install_update", { downloadUrl }),
  getConfig: () => invoke<AppConfig>("get_config"),
  setConfig: (config: AppConfig) => invoke<void>("set_config", { cfg: config }),
  setEditor: (editor: string | null) => invoke<void>("set_editor", { editor }),
  setLaunchConfig: (path: string, overrides: LaunchOverrides) =>
    invoke<void>("set_launch_config", { path, overrides }),
  listJdks: (path: string) => invoke<JavaRuntime>("list_jdks", { path }),
  addProject: (path: string) => invoke<string[]>("add_project", { path }),
  removeProject: (path: string) => invoke<void>("remove_project", { path }),
  setTheme: (mode: "system" | "light" | "dark") => invoke<void>("set_theme", { mode }),
  splashReady: () => invoke<void>("splash_ready"),
  showMainWindow: () => invoke<void>("show_main_window"),
  yunxiaoStatus: () => invoke<YunxiaoStatus>("yunxiao_status"),
  yunxiaoListTasks: (includeDone = false, scope: "assigned" | "created" | "related" = "assigned") =>
    invoke<YunxiaoTask[]>("yunxiao_list_tasks", { includeDone, scope }),
  yunxiaoGetTaskDetail: (id: string) =>
    invoke<YunxiaoTaskDetail>("yunxiao_get_task_detail", { id }),
  yunxiaoWorkitemFileUrl: (id: string, fileIdentifier: string) =>
    invoke<string>("yunxiao_workitem_file_url", { id, fileIdentifier }),
  yunxiaoListEffortRecords: (id: string) =>
    invoke<YunxiaoEffort[]>("yunxiao_list_effort_records", { id }),
  yunxiaoListMyEfforts: (startDate: string, endDate: string) =>
    invoke<YunxiaoEffort[]>("yunxiao_list_my_efforts", { startDate, endDate }),
  yunxiaoListMyChangeRequests: () =>
    invoke<YunxiaoChangeRequest[]>("yunxiao_list_my_change_requests"),
  yunxiaoUpdateStatus: (id: string, statusId: string) =>
    invoke<void>("yunxiao_update_status", { id, statusId }),
  yunxiaoAddEffort: (id: string, hours: number, date: string, description?: string) =>
    invoke<void>("yunxiao_add_effort", { id, hours, date, description }),
  yunxiaoAddComment: (id: string, content: string) =>
    invoke<void>("yunxiao_add_comment", { id, content }),
  jenkinsStatus: () => invoke<JenkinsStatus>("jenkins_status"),
  jenkinsListJobs: () => invoke<JenkinsJob[]>("jenkins_list_jobs"),
  jenkinsGetBuildLog: (name: string, number?: number | null) =>
    invoke<string>("jenkins_get_build_log", { name, number: number ?? null }),
  jenkinsTriggerBuild: (name: string, params?: Record<string, string>) =>
    invoke<void>("jenkins_trigger_build", { name, params: params ?? {} }),
  jenkinsGetParamChoices: (name: string, param: string) =>
    invoke<string[]>("jenkins_get_param_choices", { name, param }),
  jenkinsOpenJob: (name: string) => invoke<void>("jenkins_open_job", { name }),
};
