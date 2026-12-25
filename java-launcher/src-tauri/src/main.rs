//! 研控台：本机 Java / 前端项目可视化启动与进程管理。

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod discover;
mod jenkins;
mod jdk;
mod monitor;
mod node_version;
mod process;
mod project_config;
mod updater;
mod yunxiao;

use discover::{discover, frontend_mode_command, project_from_path, DiscoveredProject};
use monitor::{shared as shared_monitor, Monitored, RunEvent, Verdict, WATCHER_RUNNING};
use project_config::{ConfigStore, LaunchOverrides, ProjectGroup, StoredConfig};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Child;
#[cfg(windows)]
use std::os::windows::process::CommandExt;
use std::sync::atomic::Ordering;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager, State, Theme, WebviewWindowBuilder};

use process::{spawn_project, tail_lines, tail_lines_with_stats, SpawnOptions};

struct AppState {
    config: Mutex<StoredConfig>,
    children: Mutex<HashMap<String, Child>>,
    building: Mutex<HashMap<String, u32>>,
    installing: Mutex<HashMap<String, u32>>,
    discovered: Mutex<Option<(Instant, Vec<DiscoveredProject>)>>,
    monitor: monitor::SharedMonitor,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ProjectInfo {
    path: String,
    project_root: String,
    repo_module_count: usize,
    name: String,
    build: String,
    framework: String,
    cwd: String,
    command: String,
    port: Option<u16>,
    running: bool,
    ready: bool,
    starting: bool,
    building: bool,
    installing: bool,
    deps_missing: bool,
    profiles: Vec<String>,
    profile: Option<String>,
    profile_custom: bool,
    env_modes: Vec<String>,
    env_mode: Option<String>,
    env_mode_custom: bool,
    node_required: Option<String>,
    node_version: Option<String>,
    node_issue: Option<String>,
    java_required: Option<String>,
    java_home: Option<String>,
    java_version: Option<String>,
    java_issue: Option<String>,
    pid: Option<u32>,
    cpu: f64,
    mem_mb: u64,
    started_at: Option<u64>,
    log_path: Option<String>,
    tracked: bool,
    external: bool,
    boot_module: bool,
    modules: Vec<String>,
    group_names: Vec<String>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct GroupInfo {
    name: String,
    paths: Vec<String>,
    running: usize,
    total: usize,
    all_running: bool,
    any_running: bool,
}

fn data_dir() -> PathBuf {
    #[cfg(not(windows))]
    {
        process::home_dir().join(".java-launcher")
    }
    #[cfg(windows)]
    {
        std::env::var("APPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|_| process::home_dir().join("AppData/Roaming"))
            .join("研控台")
    }
}

fn log_dir() -> PathBuf {
    data_dir().join("logs")
}

/// 日志文件名附带项目路径短哈希，避免不同目录下同名项目互相覆盖；过滤各平台文件名非法字符。
fn safe_log_name(name: &str, path: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect();
    let mut hash: u64 = 14695981039346656037;
    for b in path.as_bytes() {
        hash ^= *b as u64;
        hash = hash.wrapping_mul(1099511628211);
    }
    format!("{cleaned}-{:x}", hash & 0xffff)
}

fn build_log_path(key: &str) -> PathBuf {
    log_dir().join(format!("{}-build.log", key))
}

fn install_log_path(key: &str) -> PathBuf {
    log_dir().join(format!("{}-install.log", key))
}

fn log_key(project: &DiscoveredProject) -> String {
    safe_log_name(&project.name, &project.path)
}

/// 回收已退出的子进程句柄，避免僵尸进程。
fn reap(state: &AppState) {
    if let Ok(mut children) = state.children.lock() {
        children.retain(|_, child| matches!(child.try_wait(), Ok(None)));
    }
}

fn canonical(s: &str) -> String {
    PathBuf::from(s)
        .canonicalize()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|_| s.to_string())
}

/// 被外部（IDE / AI / 终端）启动的项目进程：按模块路径、工作目录、进程树、端口综合识别。
fn external_pids(p: &DiscoveredProject, snap: &process::Snapshot) -> Vec<u32> {
    let module = canonical(&p.path);
    let root = canonical(&p.project_root);
    let mut hits: HashSet<u32> = HashSet::new();

    let by_pid: HashMap<u32, &process::ProcSample> =
        snap.samples.iter().map(|s| (s.pid, s)).collect();
    // 沿父进程链向上找，命中即停
    let ancestor_hit = |pid: u32| -> bool {
        let mut cur = pid;
        for _ in 0..12 {
            let Some(s) = by_pid.get(&cur) else {
                return false;
            };
            let cwd_match = s
                .cwd
                .as_deref()
                .map(|c| {
                    let c = c.to_string_lossy();
                    c == module || (p.build == "vue" && c == root)
                })
                .unwrap_or(false);
            let cmd_match = s.command.contains(&module)
                || ((s.command.contains("vite") || s.command.contains("nuxt") || s.command.contains("gradle"))
                    && s.command.contains(&root));
            if cwd_match || cmd_match {
                return true;
            }
            if s.ppid == 0 || s.ppid == cur {
                return false;
            }
            cur = s.ppid;
        }
        false
    };

    for s in snap.samples.iter().filter(|s| s.is_dev) {
        if ancestor_hit(s.pid) {
            hits.insert(s.pid);
        }
    }
    // 端口兜底：监听项目端口的开发进程也计入
    if let Some(port) = p.port {
        for (pid, listen) in &snap.ports {
            if listen.contains(&port) {
                if let Some(s) = by_pid.get(pid) {
                    if s.is_dev {
                        hits.insert(*pid);
                    }
                }
            }
        }
    }
    let mut v: Vec<u32> = hits.into_iter().collect();
    v.sort_unstable();
    v
}

/// 应用启动配置后得到的实际命令与参数。
fn effective_launch(
    project: &DiscoveredProject,
    ov: &LaunchOverrides,
    env_mode: Option<&str>,
) -> (PathBuf, Vec<String>, String) {
    if let Some(cmd) = ov.custom_command.as_deref().filter(|c| !c.trim().is_empty()) {
        let mut parts = cmd.split_whitespace().map(str::to_string);
        let bin = parts.next().unwrap_or_else(|| cmd.to_string());
        let args: Vec<String> = parts.collect();
        let display = cmd.to_string();
        return (PathBuf::from(bin), args, display);
    }
    if project.build == "vue" {
        let mode = env_mode.map(str::to_string).or_else(|| project.default_mode.clone());
        if let Some(m) = mode.as_deref() {
            let (bin, args, command) =
                frontend_mode_command(Path::new(&project.project_root), &project.bin, m);
            return (PathBuf::from(bin), args, command);
        }
        return (PathBuf::from(project.bin.clone()), project.args.clone(), project.command.clone());
    }
    let profile = ov
        .profile
        .clone()
        .filter(|p| !p.trim().is_empty())
        .or_else(|| project.default_profile.clone());
    let is_maven = project.build != "gradle";
    let wrapper_name = if cfg!(windows) { "gradlew.bat" } else { "gradlew" };
    let bin = if is_maven {
        "mvn".to_string()
    } else if Path::new(&project.project_root).join(wrapper_name).is_file() {
        wrapper_name.to_string()
    } else {
        "gradle".to_string()
    };
    let mut args: Vec<String> = if is_maven {
        vec!["spring-boot:run".into()]
    } else {
        vec!["bootRun".into()]
    };
    if let Some(p) = profile.as_deref() {
        let flag = if is_maven {
            "-Dspring.profiles.active="
        } else {
            "-Pspring.profiles.active="
        };
        args.push(format!("{flag}{p}"));
    }
    if let Some(pa) = ov.program_args.as_deref().filter(|s| !s.trim().is_empty()) {
        if is_maven {
            args.push(format!("-Dspring-boot.run.arguments={pa}"));
        } else {
            args.push(format!("--args={pa}"));
        }
    }
    if let Some(jvm) = ov.jvm_args.as_deref().filter(|s| !s.trim().is_empty()) {
        if is_maven {
            args.push(format!("-Dspring-boot.run.jvmArguments={jvm}"));
        }
    }
    let display = format!("{} {}", bin, args.join(" "));
    (PathBuf::from(bin), args, display)
}

fn parse_env_vars(raw: Option<&str>) -> Vec<(String, String)> {
    raw.map(|text| {
        text.lines()
            .filter_map(|l| l.split_once('=').map(|(k, v)| (k.trim().to_string(), v.trim().to_string())))
            .filter(|(k, _)| !k.is_empty())
            .collect::<Vec<_>>()
    })
    .unwrap_or_default()
}

fn build_project_info(p: &DiscoveredProject, state: &AppState, snap: &process::Snapshot) -> ProjectInfo {
    let cfg = state.config.lock().unwrap().clone();
    let ov = cfg.overrides.get(&p.path).cloned().unwrap_or_default();
    let env_mode = cfg.env_modes.get(&p.path).map(String::as_str);
    let (_, _, command) = effective_launch(p, &ov, env_mode);

    let monitored = state.monitor.monitored.lock().unwrap().get(&p.path).cloned();
    let build_pid = state.building.lock().unwrap().get(&p.path).copied();
    let install_pid = state.installing.lock().unwrap().get(&p.path).copied();

    let external = external_pids(p, snap);
    let (pid, running, tracked_flag, started_at, ready) = match &monitored {
        Some(m) => {
            let alive = process::group_alive(m.pgid) || snap.samples.iter().any(|s| s.pid == m.pid);
            (Some(m.pid), alive, true, Some(m.started_at), m.ready)
        }
        None if !external.is_empty() => {
            let started = external
                .iter()
                .filter_map(|pid| {
                    snap.samples
                        .iter()
                        .find(|s| s.pid == *pid)
                        .and_then(|s| s.started_at)
                })
                .min();
            (external.first().copied(), true, false, started, true)
        }
        None => (None, false, false, None, false),
    };

    let agg = |pids: &[u32]| -> (f64, u64) {
        let mut cpu = 0.0;
        let mut mem = 0u64;
        for pid in pids {
            if let Some(s) = snap.samples.iter().find(|s| s.pid == *pid) {
                cpu += snap.cpu.get(pid).copied().unwrap_or(s.pcpu);
                mem += s.rss_kb / 1024;
            }
        }
        (cpu, mem)
    };
    let mut matched: Vec<u32> = external.clone();
    if let Some(m) = &monitored {
        let group_pids: Vec<u32> = snap
            .samples
            .iter()
            .filter(|s| cfg!(windows) || s.pgid == m.pgid as u32)
            .map(|s| s.pid)
            .chain(std::iter::once(m.pid))
            .collect();
        for pid in group_pids {
            if !matched.contains(&pid) {
                matched.push(pid);
            }
        }
    }
    let (cpu, mem_mb) = agg(&matched);

    let java = if p.build == "vue" {
        None
    } else {
        Some(jdk::resolve(Path::new(&p.project_root), Path::new(&p.cwd), ov.jdk_major))
    };
    let node = if p.build == "vue" {
        let rt = node_version::resolve(Path::new(&p.path));
        Some((rt.required, rt.version.map(|v| v.to_string()), rt.issue))
    } else {
        None
    };
    let (node_required, node_version, node_issue) = node.unwrap_or((None, None, None));

    let group_names = cfg
        .groups
        .iter()
        .filter(|g| g.paths.contains(&p.path))
        .map(|g| g.name.clone())
        .collect();

    let log_path = monitored
        .as_ref()
        .map(|m| m.log_path.to_string_lossy().into_owned())
        .or_else(|| external.first().map(|_| log_dir().join(log_key(p)).to_string_lossy().into_owned()));

    let mut info = ProjectInfo {
        path: p.path.clone(),
        project_root: p.project_root.clone(),
        repo_module_count: p.repo_module_count,
        name: p.name.clone(),
        build: p.build.clone(),
        framework: p.framework.clone(),
        cwd: p.cwd.clone(),
        command,
        port: p.port,
        running,
        ready,
        starting: monitored.as_ref().is_some_and(|m| !m.ready) && running,
        building: false,
        installing: false,
        deps_missing: p.build == "vue" && !Path::new(&p.path).join("node_modules").is_dir(),
        profiles: p.profiles.clone(),
        profile: ov
            .profile
            .clone()
            .filter(|s| !s.trim().is_empty())
            .or_else(|| p.default_profile.clone()),
        profile_custom: ov.profile.as_deref().is_some_and(|s| !s.trim().is_empty()),
        env_modes: p.env_modes.clone(),
        env_mode: env_mode.map(str::to_string).or_else(|| p.default_mode.clone()),
        env_mode_custom: env_mode.is_some(),
        node_required,
        node_version,
        node_issue,
        java_required: java.as_ref().and_then(|j| j.required).map(|v| format!("Java {}", v.major)),
        java_home: java.as_ref().and_then(|j| j.home.clone()),
        java_version: java.as_ref().and_then(|j| j.version).map(|v| format!("Java {}", v.major)),
        java_issue: java.as_ref().and_then(|j| j.issue.clone()),
        pid,
        cpu,
        mem_mb,
        started_at,
        log_path,
        tracked: tracked_flag,
        external: !tracked_flag && running,
        boot_module: p.boot_module,
        modules: p.modules.clone(),
        group_names,
    };
    if let Some(bpid) = build_pid {
        info.building = snap.samples.iter().any(|s| s.pid == bpid);
        info.running = false;
        info.pid = Some(bpid);
        let (cpu, mem) = agg(&[bpid]);
        info.cpu = cpu;
        info.mem_mb = mem;
        info.log_path = Some(build_log_path(&log_key(p)).to_string_lossy().into_owned());
    }
    if let Some(ipid) = install_pid {
        info.installing = snap.samples.iter().any(|s| s.pid == ipid);
        info.building = false;
        info.running = false;
        info.pid = Some(ipid);
        let (cpu, mem) = agg(&[ipid]);
        info.cpu = cpu;
        info.mem_mb = mem;
        info.log_path = Some(install_log_path(&log_key(p)).to_string_lossy().into_owned());
    }
    info
}

fn build_group_infos(state: &AppState, projects: &[ProjectInfo]) -> Vec<GroupInfo> {
    let cfg = state.config.lock().unwrap();
    cfg.groups
        .iter()
        .map(|g| {
            let members: Vec<&ProjectInfo> =
                projects.iter().filter(|p| g.paths.contains(&p.path)).collect();
            let running = members.iter().filter(|p| p.running).count();
            GroupInfo {
                name: g.name.clone(),
                paths: g.paths.clone(),
                running,
                total: g.paths.len(),
                all_running: !members.is_empty() && running == members.len(),
                any_running: running > 0,
            }
        })
        .collect()
}

/// 注意：Tauri v2 的同步命令在主线程执行，扫描/子进程操作必须放到线程池，否则会卡死事件循环。
#[tauri::command]
async fn list_projects(app: tauri::AppHandle, all: Option<bool>) -> Result<Vec<ProjectInfo>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        list_projects_blocking(&state, all)
    })
    .await
    .map_err(|e| format!("列表任务异常: {e}"))?
}

fn list_projects_blocking(state: &AppState, all: Option<bool>) -> Result<Vec<ProjectInfo>, String> {
    reap(state);
    let cfg = state.config.lock().unwrap().clone();
    // 目录扫描结果缓存 10 秒；进程/端口仍实时采集
    let projects = {
        let mut cache = state.discovered.lock().unwrap();
        if cache
            .as_ref()
            .is_some_and(|(at, _)| at.elapsed() < Duration::from_secs(10))
        {
            cache.as_ref().unwrap().1.clone()
        } else {
            let list = discover(&cfg.scan_roots, &cfg.extra_projects);
            *cache = Some((Instant::now(), list.clone()));
            list
        }
    };
    let snap = process::snapshot();
    let mut result: Vec<ProjectInfo> = projects
        .iter()
        .map(|p| build_project_info(p, state, &snap))
        .filter(|info| {
            all.unwrap_or(false)
                || info.repo_module_count <= 1
                || info.boot_module
                || info.running
                || info.building
                || info.installing
        })
        .collect();
    result.sort_by(|a, b| {
        b.installing
            .cmp(&a.installing)
            .then_with(|| b.building.cmp(&a.building))
            .then_with(|| b.running.cmp(&a.running))
            .then_with(|| a.name.cmp(&b.name))
    });
    Ok(result)
}

#[tauri::command]
async fn list_groups(app: tauri::AppHandle) -> Result<Vec<GroupInfo>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let snap = process::snapshot();
        let cfg = state.config.lock().unwrap().clone();
        let projects: Vec<ProjectInfo> = discover(&cfg.scan_roots, &cfg.extra_projects)
            .iter()
            .map(|p| build_project_info(p, &state, &snap))
            .collect();
        Ok(build_group_infos(&state, &projects))
    })
    .await
    .map_err(|e| format!("分组任务异常: {e}"))?
}

#[tauri::command]
async fn list_java_processes() -> Vec<process::JavaProc> {
    tauri::async_runtime::spawn_blocking(process::list_java_procs)
        .await
        .unwrap_or_default()
}

/// 启动一个项目：应用启动配置（profile / JVM 参数 / 环境变量 / JDK / 自定义命令）后拉起进程并纳入监控。
fn launch_project(project: &DiscoveredProject, state: &AppState) -> Result<(), String> {
    let cfg = state.config.lock().unwrap().clone();
    let ov = cfg.overrides.get(&project.path).cloned().unwrap_or_default();
    let env_mode = cfg.env_modes.get(&project.path).map(String::as_str);
    let (bin, args, _display) = effective_launch(project, &ov, env_mode);

    reap(state);
    {
        let monitored = state.monitor.monitored.lock().unwrap();
        if let Some(m) = monitored.get(&project.path) {
            if process::group_alive(m.pgid) || process::pid_alive(m.pid) {
                return Err(format!("{} 已经在运行（PID {}）", project.name, m.pid));
            }
        }
    }
    // 端口已被外部进程占用时直接拒绝
    if let Some(port) = project.port {
        let snap = process::snapshot();
        let owned = external_pids(project, &snap);
        for (pid, listen) in &snap.ports {
            if listen.contains(&port) && !owned.contains(pid) {
                return Err(format!("端口 {port} 已被 PID {pid} 占用，请先确认并释放后再启动"));
            }
        }
    }

    let logs = log_dir();
    fs::create_dir_all(&logs).map_err(|e| format!("无法创建日志目录: {e}"))?;
    let key = log_key(project);
    let log_path = logs.join(&key);
    let _ = fs::write(&log_path, "");

    // 环境变量：PATH 基础 + JAVA_HOME / Node 版本目录 + 用户自定义
    let mut envs: Vec<(String, String)> = Vec::new();
    let mut path = if project.build == "vue" {
        node_version::effective_path(Path::new(&project.path))?
    } else {
        process::base_path().clone()
    };
    if project.build != "vue" {
        if let Some(java_home) = jdk::effective_home(
            Path::new(&project.project_root),
            Path::new(&project.cwd),
            ov.jdk_major,
        )? {
            envs.push(("JAVA_HOME".into(), java_home.to_string_lossy().into_owned()));
            let bin_dir = java_home.join("bin");
            path = format!("{}{}{}", bin_dir.to_string_lossy(), process::PATH_SEP, path);
        }
    }
    for (k, v) in parse_env_vars(ov.env_vars.as_deref()) {
        if k == "PATH" {
            path = format!("{v}{}{path}", process::PATH_SEP);
        } else {
            envs.push((k, v));
        }
    }
    envs.push(("PATH".into(), path));

    let bin = if bin.is_absolute() {
        bin
    } else {
        let search_path = envs
            .iter()
            .find(|(k, _)| k == "PATH")
            .map(|(_, v)| v.as_str())
            .unwrap_or(process::base_path().as_str())
            .to_string();
        process::resolve_bin_with_path(&bin.to_string_lossy(), &search_path)?
    };

    let child = spawn_project(&SpawnOptions {
        cwd: Path::new(&project.cwd),
        bin: &bin,
        args: &args,
        envs: &envs,
        log_path: &log_path,
    })?;
    let pid = child.id();
    state
        .children
        .lock()
        .unwrap()
        .insert(project.path.clone(), child);
    state
        .monitor
        .monitored
        .lock()
        .unwrap()
        .insert(
            project.path.clone(),
            Monitored {
                path: project.path.clone(),
                name: project.name.clone(),
                pid,
                pgid: pid as i32,
                started_at: process::now_secs(),
                log_path: log_path.clone(),
                port: project.port,
                ready: false,
                ready_at: None,
                grace_secs: 90,
                stopping: false,
            },
        );
    state
        .monitor
        .notified_hours
        .lock()
        .unwrap()
        .remove(&project.path);
    Ok(())
}

#[tauri::command]
fn start_project(path: String, state: State<'_, AppState>) -> Result<(), String> {
    let project = project_from_path(&path).ok_or_else(|| format!("不是有效的项目：{path}"))?;
    launch_project(&project, &state)
}

fn halt_project(project: &DiscoveredProject, state: &AppState) -> Result<(), String> {
    let monitored = state.monitor.monitored.lock().unwrap().remove(&project.path);
    let mut child = state.children.lock().unwrap().remove(&project.path);
    if let Some(mut m) = monitored {
        m.stopping = true;
        process::stop_project(m.pgid, project.port, &project.path)?;
        if let Some(ref mut c) = child {
            let _ = c.wait();
        }
        return Ok(());
    }
    // 非本应用启动的进程：按项目归属精准查找，不碰 IDE / Gradle daemon
    let snap = process::snapshot();
    let pids = external_pids(project, &snap);
    if !pids.is_empty() {
        process::terminate_pids(&pids);
        let _ = process::stop_project(-1, project.port, &project.path);
    }
    Ok(())
}

#[tauri::command]
fn stop_project(path: String, state: State<'_, AppState>) -> Result<String, String> {
    let project = project_from_path(&path).ok_or_else(|| format!("不是有效的项目：{path}"))?;
    let had_tracked = state.monitor.monitored.lock().unwrap().contains_key(&project.path);
    let snap = process::snapshot();
    let had_external = !external_pids(&project, &snap).is_empty();
    if !had_tracked && !had_external {
        return Err(format!("{} 当前未运行", project.name));
    }
    halt_project(&project, &state)?;
    if had_tracked {
        Ok(format!("已停止 {}", project.name))
    } else {
        Ok(format!("已停止 {}（外部进程）", project.name))
    }
}

#[tauri::command]
async fn stop_all(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let mut projects: Vec<DiscoveredProject> = Vec::new();
        {
            let monitored = state.monitor.monitored.lock().unwrap();
            for path in monitored.keys() {
                if let Some(p) = project_from_path(path) {
                    projects.push(p);
                }
            }
        }
        {
            let cfg = state.config.lock().unwrap().clone();
            for p in discover(&cfg.scan_roots, &cfg.extra_projects) {
                if !projects.iter().any(|x| x.path == p.path) {
                    projects.push(p);
                }
            }
        }
        let snap = process::snapshot();
        let mut stopped = Vec::new();
        for p in &projects {
            let tracked = state.monitor.monitored.lock().unwrap().contains_key(&p.path);
            let external = !external_pids(p, &snap).is_empty();
            if tracked || external {
                if halt_project(p, &state).is_ok() {
                    stopped.push(p.name.clone());
                }
            }
        }
        Ok(stopped)
    })
    .await
    .map_err(|e| format!("停止任务异常: {e}"))?
}

#[tauri::command]
async fn start_group(name: String, app: tauri::AppHandle) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let group = {
            let cfg = state.config.lock().unwrap();
            cfg.groups
                .iter()
                .find(|g| g.name == name)
                .cloned()
                .ok_or_else(|| format!("分组不存在：{name}"))?
        };
        let mut log = Vec::new();
        for (i, path) in group.paths.iter().enumerate() {
            if i > 0 {
                std::thread::sleep(Duration::from_millis(1200));
            }
            let Some(project) = project_from_path(path) else {
                log.push(format!("✗ {path}：不是有效的项目"));
                continue;
            };
            match launch_project(&project, &state) {
                Ok(()) => log.push(format!("✓ 已启动 {}", project.name)),
                Err(e) => log.push(format!("✗ {}：{e}", project.name)),
            }
        }
        Ok(log)
    })
    .await
    .map_err(|e| format!("分组启动异常: {e}"))?
}

#[tauri::command]
async fn stop_group(name: String, app: tauri::AppHandle) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let group = {
            let cfg = state.config.lock().unwrap();
            cfg.groups
                .iter()
                .find(|g| g.name == name)
                .cloned()
                .ok_or_else(|| format!("分组不存在：{name}"))?
        };
        let mut log = Vec::new();
        for path in &group.paths {
            let Some(project) = project_from_path(path) else {
                continue;
            };
            match halt_project(&project, &state) {
                Ok(()) => log.push(format!("✓ 已停止 {}", project.name)),
                Err(e) => log.push(format!("✗ {}：{e}", project.name)),
            }
        }
        Ok(log)
    })
    .await
    .map_err(|e| format!("分组停止异常: {e}"))?
}

#[tauri::command]
fn save_group(name: String, paths: Vec<String>, state: State<'_, AppState>) -> Result<(), String> {
    if name.trim().is_empty() {
        return Err("分组名不能为空".into());
    }
    if paths.is_empty() {
        return Err("分组至少包含一个项目".into());
    }
    let mut cfg = state.config.lock().unwrap().clone();
    if let Some(g) = cfg.groups.iter_mut().find(|g| g.name == name) {
        g.paths = paths;
    } else {
        cfg.groups.push(ProjectGroup {
            name: name.clone(),
            paths,
        });
    }
    let store = ConfigStore::new(&data_dir());
    store.save(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    Ok(())
}

#[tauri::command]
fn delete_group(name: String, state: State<'_, AppState>) -> Result<(), String> {
    let mut cfg = state.config.lock().unwrap().clone();
    cfg.groups.retain(|g| g.name != name);
    let store = ConfigStore::new(&data_dir());
    store.save(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    Ok(())
}

fn build_command_for(project: &DiscoveredProject) -> Option<(String, Vec<String>, String)> {
    match project.build.as_str() {
        "maven" => Some((
            "mvn".into(),
            vec!["clean".into(), "install".into(), "-DskipTests".into()],
            "mvn clean install -DskipTests".into(),
        )),
        "gradle" => {
            let wrapper = Path::new(&project.project_root)
                .join(if cfg!(windows) { "gradlew.bat" } else { "gradlew" });
            let bin = if wrapper.is_file() {
                if cfg!(windows) { "gradlew.bat" } else { "./gradlew" }
            } else {
                "gradle"
            };
            Some((
                bin.into(),
                vec!["build".into(), "-x".into(), "test".into()],
                format!("{bin} build -x test"),
            ))
        }
        _ => None,
    }
}

/// 安装前端依赖：按锁文件选择 pnpm / yarn / npm install，日志写入 *-install.log。
#[tauri::command]
async fn install_deps(path: String, app: tauri::AppHandle) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let project = project_from_path(&path).ok_or_else(|| format!("不是有效的项目：{path}"))?;
        if project.build != "vue" {
            return Err("只有前端 Vue 项目需要安装依赖".into());
        }
        if state.installing.lock().unwrap().contains_key(&project.path) {
            return Err("该项目依赖安装已在进行中".into());
        }
        let node_path = node_version::effective_path(Path::new(&project.path))?;
        let bin = process::resolve_bin_with_path(&project.bin, &node_path)?;
        let display = format!("{} install", project.bin);
        let key = log_key(&project);
        let log_path = install_log_path(&key);
        fs::create_dir_all(log_dir()).map_err(|e| format!("无法创建日志目录: {e}"))?;
        let mut child = spawn_project(&SpawnOptions {
            cwd: Path::new(&project.path),
            bin: &bin,
            args: &["install".to_string()],
            envs: &[("PATH".to_string(), node_path)],
            log_path: &log_path,
        })
        .map_err(|e| format!("执行 {display} 失败: {e}"))?;
        let pid = child.id();
        state
            .installing
            .lock()
            .unwrap()
            .insert(project.path.clone(), pid);
        let status = child.wait();
        state.installing.lock().unwrap().remove(&project.path);
        let status = status.map_err(|e| format!("等待 {display} 失败: {e}"))?;
        if !status.success() {
            let tail = tail_lines(&log_path, 25);
            return Err(format!(
                "安装依赖失败（{display}），详情见 {}\n{tail}",
                log_path.display()
            ));
        }
        Ok(format!("已安装 {} 的依赖（{display}）", project.name))
    })
    .await
    .map_err(|e| format!("安装任务异常: {e}"))?
}

/// 重新编译并启动：先停旧进程，执行完整构建，成功后启动。
#[tauri::command]
async fn rebuild_and_start(path: String, app: tauri::AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let project = project_from_path(&path).ok_or_else(|| format!("不是有效的项目：{path}"))?;
        halt_project(&project, &state)?;

        if let Some((bin, args, display)) = build_command_for(&project) {
            let node_path = node_version::effective_path(Path::new(&project.path))?;
            let key = log_key(&project);
            let log_path = build_log_path(&key);
            fs::create_dir_all(log_dir()).map_err(|e| format!("无法创建日志目录: {e}"))?;
            let cfg = state.config.lock().unwrap().clone();
            let ov = cfg.overrides.get(&project.path).cloned().unwrap_or_default();
            let mut envs: Vec<(String, String)> = Vec::new();
            let mut path_env = node_path;
            if project.build != "vue" {
                if let Some(java_home) = jdk::effective_home(
                    Path::new(&project.project_root),
                    Path::new(&project.cwd),
                    ov.jdk_major,
                )? {
                    envs.push(("JAVA_HOME".into(), java_home.to_string_lossy().into_owned()));
                    let bin_dir = java_home.join("bin");
                    path_env = format!(
                        "{}{}{}",
                        bin_dir.to_string_lossy(),
                        process::PATH_SEP,
                        path_env
                    );
                }
            }
            envs.push(("PATH".into(), path_env.clone()));
            let resolved = if bin.starts_with("./") || bin.ends_with(".bat") {
                let candidate = Path::new(&project.cwd).join(&bin);
                if candidate.is_file() {
                    candidate
                } else {
                    process::resolve_bin_with_path(&bin, &path_env)?
                }
            } else {
                process::resolve_bin_with_path(&bin, &path_env)?
            };
            let mut child = spawn_project(&SpawnOptions {
                cwd: Path::new(&project.cwd),
                bin: &resolved,
                args: &args,
                envs: &envs,
                log_path: &log_path,
            })
            .map_err(|e| format!("执行 {display} 失败: {e}"))?;
            let build_pid = child.id();
            state
                .building
                .lock()
                .unwrap()
                .insert(project.path.clone(), build_pid);
            let status = child
                .wait()
                .map_err(|e| format!("等待 {display} 失败: {e}"));
            state.building.lock().unwrap().remove(&project.path);
            let status = status?;
            if !status.success() {
                let tail = tail_lines(&log_path, 25);
                return Err(format!(
                    "编译失败（{display}），详情见 {}\n{tail}",
                    log_path.display()
                ));
            }
        }
        launch_project(&project, &state)
    })
    .await
    .map_err(|e| format!("构建任务异常: {e}"))?
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct LogResult {
    text: String,
    total_lines: usize,
    error_count: usize,
    warn_count: usize,
}

#[tauri::command]
fn get_logs(
    path: String,
    lines: usize,
    log_path: Option<String>,
    state: State<'_, AppState>,
) -> LogResult {
    let dir = log_dir();
    // 优先使用前端传入的日志路径（编译中是 *-build.log），限制在日志目录内
    let selected = log_path
        .map(PathBuf::from)
        .filter(|p| p.parent() == Some(dir.as_path()))
        .or_else(|| {
            state
                .monitor
                .monitored
                .lock()
                .unwrap()
                .get(&path)
                .map(|m| m.log_path.clone())
        })
        .unwrap_or_else(|| {
            let p = project_from_path(&path);
            let name = p
                .as_ref()
                .map(|p| p.name.clone())
                .unwrap_or_else(|| "project".into());
            dir.join(safe_log_name(&name, &path))
        });
    let (text, total_lines, error_count, warn_count) =
        tail_lines_with_stats(&selected, lines.min(500));
    LogResult {
        text,
        total_lines,
        error_count,
        warn_count,
    }
}

#[tauri::command]
fn get_config(state: State<'_, AppState>) -> StoredConfig {
    state.config.lock().unwrap().clone()
}

#[tauri::command]
fn set_config(cfg: StoredConfig, state: State<'_, AppState>) -> Result<(), String> {
    for root in &cfg.scan_roots {
        if !Path::new(root).is_dir() {
            return Err(format!("扫描目录不存在：{root}"));
        }
    }
    let store = ConfigStore::new(&data_dir());
    store.save(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    *state.discovered.lock().unwrap() = None;
    Ok(())
}

/// 保存单个项目的启动配置（profile / JVM 参数 / 环境变量 / JDK / 自定义命令）。
#[tauri::command]
fn set_launch_config(
    path: String,
    overrides: LaunchOverrides,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut cfg = state.config.lock().unwrap().clone();
    if overrides == LaunchOverrides::default() {
        cfg.overrides.remove(&path);
    } else {
        cfg.overrides.insert(path.clone(), overrides);
    }
    let store = ConfigStore::new(&data_dir());
    store.save(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    *state.discovered.lock().unwrap() = None;
    Ok(())
}

/// 查看某个项目可用的 JDK 信息（本机安装列表 + 版本匹配结果）。
#[tauri::command]
fn list_jdks(path: String) -> Result<jdk::JavaRuntime, String> {
    let Some(project) = project_from_path(&path) else {
        return Err(format!("不是有效的项目：{path}"));
    };
    let preferred = ConfigStore::new(&data_dir())
        .load()
        .overrides
        .get(&path)
        .and_then(|o| o.jdk_major);
    Ok(jdk::resolve(
        Path::new(&project.project_root),
        Path::new(&project.cwd),
        preferred,
    ))
}

/// 设置前端项目的启动环境（None 表示恢复默认，即 dev 脚本里的 --mode）。
#[tauri::command]
fn set_env_mode(
    path: String,
    mode: Option<String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let project = project_from_path(&path).ok_or_else(|| format!("不是有效的项目：{path}"))?;
    if let Some(ref m) = mode {
        if !project.env_modes.contains(m) {
            return Err(format!("项目没有 .env.{m} 文件"));
        }
    }
    let mut cfg = state.config.lock().unwrap().clone();
    match mode {
        Some(m) => {
            cfg.env_modes.insert(project.path.clone(), m);
        }
        None => {
            cfg.env_modes.remove(&project.path);
        }
    }
    let store = ConfigStore::new(&data_dir());
    store.save(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    Ok(())
}

#[tauri::command]
fn add_project(path: String, state: State<'_, AppState>) -> Result<Vec<String>, String> {
    let canonical = PathBuf::from(&path)
        .canonicalize()
        .map_err(|_| format!("路径不存在：{path}"))?;
    let key = canonical.to_string_lossy().into_owned();
    if project_from_path(&key).is_none() {
        return Err(format!(
            "该目录下没有 pom.xml、build.gradle 或可用的 package.json：{key}"
        ));
    }
    let mut cfg = state.config.lock().unwrap().clone();
    if !cfg.extra_projects.contains(&key) {
        cfg.extra_projects.push(key);
        let store = ConfigStore::new(&data_dir());
        store.save(&cfg)?;
    }
    *state.config.lock().unwrap() = cfg.clone();
    *state.discovered.lock().unwrap() = None;
    Ok(discover(&cfg.scan_roots, &cfg.extra_projects)
        .iter()
        .map(|p| p.path.clone())
        .collect())
}

#[tauri::command]
fn remove_project(path: String, state: State<'_, AppState>) -> Result<(), String> {
    let mut cfg = state.config.lock().unwrap().clone();
    cfg.extra_projects.retain(|p| p != &path);
    let store = ConfigStore::new(&data_dir());
    store.save(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    *state.discovered.lock().unwrap() = None;
    Ok(())
}

#[tauri::command]
fn kill_process(pid: u32) -> Result<String, String> {
    process::kill_dev_process(pid)
}

/// 原生文件夹选择框，取消时返回 null。
#[tauri::command]
fn pick_project_dir() -> Result<Option<String>, String> {
    #[cfg(not(windows))]
    {
        let script = "try\nPOSIX path of (choose folder with prompt \"选择项目根目录\")\non error number -128\nreturn \"\"\nend try";
        let out = std::process::Command::new("osascript")
            .args(["-e", script])
            .output()
            .map_err(|e| format!("无法打开目录选择框: {e}"))?;
        if !out.status.success() {
            return Err("目录选择失败".into());
        }
        let path = String::from_utf8_lossy(&out.stdout).trim().to_string();
        Ok((!path.is_empty()).then_some(path))
    }
    #[cfg(windows)]
    {
        process::win_impl::pick_dir()
    }
}

/// 用系统默认浏览器打开 HTTPS 外部链接（如 Release 下载页）。
#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("只允许打开 HTTPS 链接".into());
    }
    #[cfg(not(windows))]
    std::process::Command::new("open")
        .arg(&url)
        .status()
        .map_err(|e| format!("打开浏览器失败: {e}"))?;
    #[cfg(windows)]
    process::win_impl::open_url(&url)?;
    Ok(())
}

#[tauri::command]
fn app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[tauri::command]
fn app_platform() -> String {
    std::env::consts::OS.to_string()
}

/// 用系统默认浏览器打开本机项目端口（仅允许 localhost / 127.0.0.1）。
#[tauri::command]
fn open_local_port(port: u16) -> Result<(), String> {
    if port == 0 {
        return Err("无效端口".into());
    }
    let url = format!("http://localhost:{port}");
    #[cfg(not(windows))]
    {
        std::process::Command::new("open")
            .arg(&url)
            .status()
            .map_err(|e| format!("打开浏览器失败: {e}"))?;
    }
    #[cfg(windows)]
    {
        process::win_impl::open_url(&url)?;
    }
    Ok(())
}

#[tauri::command]
fn reveal_in_finder(path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if p.parent() != Some(log_dir().as_path()) {
        return Err("只允许打开日志目录中的文件".into());
    }
    #[cfg(not(windows))]
    {
        std::process::Command::new("open")
            .args(["-R", &path])
            .status()
            .map_err(|e| format!("打开 Finder 失败: {e}"))?;
    }
    #[cfg(windows)]
    {
        process::win_impl::reveal_file(&path)?;
    }
    Ok(())
}

/// 只更新默认编辑器，不触碰扫描目录等其他配置，也不触发重新扫描。
#[tauri::command]
fn set_editor(editor: Option<String>, state: State<'_, AppState>) -> Result<(), String> {
    let value = editor.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let mut cfg = state.config.lock().unwrap().clone();
    cfg.editor = value;
    ConfigStore::new(&data_dir()).save(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    Ok(())
}

/// 用指定编辑器打开项目目录；留空或 default 时交给系统默认程序。
#[tauri::command]
fn open_in_editor(
    path: String,
    editor: Option<String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let dir = PathBuf::from(&path);
    if !dir.is_dir() {
        return Err(format!("目录不存在：{path}"));
    }
    let chosen = editor
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| {
            state
                .config
                .lock()
                .unwrap()
                .editor
                .clone()
                .filter(|s| !s.trim().is_empty())
        })
        .unwrap_or_else(|| "default".into());
    launch_editor(&dir, chosen.trim())
}

#[cfg(target_os = "macos")]
fn launch_editor(dir: &Path, editor: &str) -> Result<(), String> {
    let app = match editor.to_ascii_lowercase().as_str() {
        "default" => {
            return process::command("open")
                .arg(dir)
                .status()
                .map(|_| ())
                .map_err(|e| format!("打开目录失败: {e}"));
        }
        "cursor" => "Cursor",
        "vscode" => "Visual Studio Code",
        "idea" => "IntelliJ IDEA",
        "webstorm" => "WebStorm",
        "sublime" => "Sublime Text",
        _ => {
            let custom = Path::new(editor);
            if custom.is_absolute() && custom.is_file() {
                return process::command(custom)
                    .arg(dir)
                    .status()
                    .map(|_| ())
                    .map_err(|e| format!("打开编辑器失败: {e}"));
            }
            editor
        }
    };
    process::command("open")
        .args(["-a", app])
        .arg(dir)
        .status()
        .map(|_| ())
        .map_err(|e| format!("打开 {app} 失败: {e}"))
}

#[cfg(target_os = "windows")]
fn launch_editor(dir: &Path, editor: &str) -> Result<(), String> {
    let key = editor.to_ascii_lowercase();
    if key == "default" {
        return process::command("explorer")
            .arg(dir)
            .status()
            .map(|_| ())
            .map_err(|e| format!("打开资源管理器失败: {e}"));
    }
    let custom = Path::new(editor);
    if custom.is_absolute() && custom.is_file() {
        return process::command(custom)
            .arg(dir)
            .status()
            .map(|_| ())
            .map_err(|e| format!("打开编辑器失败: {e}"));
    }
    let local = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| process::home_dir().join("AppData/Local"));
    let (names, extra): (&[&str], Vec<PathBuf>) = match key.as_str() {
        "cursor" => (
            &["cursor", "cursor.cmd", "cursor.exe"],
            vec![local.join("Programs/cursor/Cursor.exe")],
        ),
        "vscode" => (
            &["code", "code.cmd", "code.exe"],
            vec![
                local.join("Programs/Microsoft VS Code/Code.exe"),
                PathBuf::from("C:\\Program Files\\Microsoft VS Code\\Code.exe"),
            ],
        ),
        "idea" => (
            &["idea64", "idea64.exe", "idea", "idea.cmd"],
            vec![local.join("Programs/JetBrains/IntelliJ IDEA/bin/idea64.exe")],
        ),
        "webstorm" => (
            &["webstorm64", "webstorm64.exe", "webstorm", "webstorm.cmd"],
            vec![local.join("Programs/JetBrains/WebStorm/bin/webstorm64.exe")],
        ),
        "sublime" => (
            &["subl", "subl.exe", "sublime_text"],
            vec![PathBuf::from("C:\\Program Files\\Sublime Text\\sublime_text.exe")],
        ),
        _ => (&[], Vec::new()),
    };
    let path_env = process::base_path();
    for name in names {
        if let Ok(bin) = process::resolve_bin_with_path(name, path_env) {
            let mut cmd = process::win_impl::build_command(&bin, &[dir.to_string_lossy().into_owned()]);
            cmd.creation_flags(process::CREATE_NO_WINDOW);
            return cmd
                .status()
                .map(|_| ())
                .map_err(|e| format!("打开 {name} 失败: {e}"));
        }
    }
    for bin in extra {
        if bin.is_file() {
            return process::command(&bin)
                .arg(dir)
                .status()
                .map(|_| ())
                .map_err(|e| format!("打开编辑器失败: {e}"));
        }
    }
    // 自定义命令名交给 start 按 PATH / 文件关联解析
    process::command("cmd")
        .args(["/C", "start", "", editor])
        .arg(dir)
        .status()
        .map(|_| ())
        .map_err(|e| format!("打开 {editor} 失败: {e}"))
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn launch_editor(dir: &Path, editor: &str) -> Result<(), String> {
    let prog = match editor.to_ascii_lowercase().as_str() {
        "default" => "xdg-open",
        "cursor" => "cursor",
        "vscode" => "code",
        "idea" => "idea",
        "webstorm" => "webstorm",
        "sublime" => "subl",
        _ => editor,
    };
    process::command(prog)
        .arg(dir)
        .status()
        .map(|_| ())
        .map_err(|e| format!("打开 {prog} 失败: {e}"))
}

/// 同步原生窗口外观：system 时跟随系统深浅色。
#[tauri::command]
fn set_theme(mode: String, app: tauri::AppHandle) -> Result<(), String> {
    let theme = match mode.as_str() {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        _ => None,
    };
    if let Some(win) = app.get_webview_window("main") {
        win.set_theme(theme).map_err(|e| format!("设置外观失败: {e}"))?;
    }
    Ok(())
}

/// 淡出启动画面并显示主窗口。
fn finish_boot(app: &tauri::AppHandle) {
    if let Some(splash) = app.get_webview_window("splash") {
        let _ = splash.eval("document.body.classList.add('fade-out')");
        let handle = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(260));
            if let Some(s) = handle.get_webview_window("splash") {
                let _ = s.close();
            }
        });
    }
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }
}

#[tauri::command]
fn splash_ready(app: tauri::AppHandle) {
    finish_boot(&app);
}

#[tauri::command]
fn show_main_window(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.unminimize();
        let _ = main.show();
        let _ = main.set_focus();
    }
    Ok(())
}

/// 系统通知（macOS 用 osascript；失败静默，前端事件仍然会有）。
fn os_notify(title: &str, body: &str) {
    #[cfg(target_os = "macos")]
    {
        let script = format!(
            "display notification {} with title {}",
            shell_quote(body),
            shell_quote(title)
        );
        let _ = std::process::Command::new("osascript")
            .args(["-e", &script])
            .output();
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (title, body);
    }
}

#[cfg(target_os = "macos")]
fn shell_quote(s: &str) -> String {
    format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\""))
}

/// 后台巡检：确认启动就绪、检测意外退出、发长时间运行提醒，并更新托盘数字。
fn start_watcher(app: tauri::AppHandle) {
    if WATCHER_RUNNING.swap(true, Ordering::SeqCst) {
        return;
    }
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(2));
        let state = app.state::<AppState>();
        let (notify, threshold) = {
            let cfg = state.config.lock().unwrap();
            (cfg.notify_on_exit, cfg.long_run_hours)
        };
        let now = process::now_secs();
        let snap = process::snapshot();
        let ports_have = |port: Option<u16>| {
            port.is_some_and(|p| snap.ports.values().any(|l| l.contains(&p)))
        };

        let mut events: Vec<RunEvent> = Vec::new();
        {
            let mut monitored = state.monitor.monitored.lock().unwrap();
            let keys: Vec<String> = monitored.keys().cloned().collect();
            for key in keys {
                // 先拷出判定需要的字段，避免拿着可变借用做 remove
                let Some(m) = monitored.get(&key).cloned() else {
                    continue;
                };
                let alive =
                    process::group_alive(m.pgid) || snap.samples.iter().any(|s| s.pid == m.pid);
                let port_listen = ports_have(m.port);
                let log = process::tail_bytes(&m.log_path, 128 * 1024);
                match monitor::evaluate(
                    alive, m.ready, port_listen, &log, m.started_at, now, m.grace_secs,
                ) {
                    Verdict::JustReady { .. } => {
                        if let Some(m) = monitored.get_mut(&key) {
                            m.ready = true;
                            m.ready_at = Some(now);
                        }
                        events.push(RunEvent::Ready {
                            path: m.path.clone(),
                            name: m.name.clone(),
                            port: m.port,
                        });
                    }
                    Verdict::Exited {
                        startup_failed,
                        reason,
                    } => {
                        monitored.remove(&key);
                        state.children.lock().unwrap().remove(&key);
                        if !m.stopping {
                            events.push(RunEvent::Exited {
                                path: key.clone(),
                                name: m.name.clone(),
                                startup_failed,
                                reason: reason.clone(),
                            });
                            if notify {
                                let title = if startup_failed {
                                    format!("{} 启动失败", m.name)
                                } else {
                                    format!("{} 已退出", m.name)
                                };
                                let body = reason
                                    .as_deref()
                                    .map(|r| {
                                        r.lines()
                                            .next()
                                            .unwrap_or("")
                                            .chars()
                                            .take(120)
                                            .collect::<String>()
                                    })
                                    .unwrap_or_else(|| "进程意外退出".into());
                                os_notify(&title, &body);
                            }
                        }
                    }
                    Verdict::Running => {
                        let mut notified = state.monitor.notified_hours.lock().unwrap();
                        if let Some(hours) =
                            monitor::long_run_due(&key, m.started_at, now, threshold, &mut notified)
                        {
                            events.push(RunEvent::LongRun {
                                path: key.clone(),
                                name: m.name.clone(),
                                hours,
                            });
                            if notify {
                                os_notify(
                                    "研控台 · 长时间运行",
                                    &format!("{} 已运行 {} 小时，确认是否还需要", m.name, hours),
                                );
                            }
                        }
                    }
                    Verdict::Starting => {}
                }
            }
        }
        for ev in events {
            let _ = app.emit("run-event", &ev);
        }
        update_tray_title(&app);
    });
}

/// 托盘标题显示当前运行的项目数。
fn update_tray_title(app: &tauri::AppHandle) {
    let count = {
        let state = app.state::<AppState>();
        let monitored = state.monitor.monitored.lock().unwrap();
        monitored
            .values()
            .filter(|m| process::group_alive(m.pgid) || process::pid_alive(m.pid))
            .count()
    };
    if let Some(tray) = app.tray_by_id("main") {
        let title = if count > 0 {
            Some(count.to_string())
        } else {
            None
        };
        let _ = tray.set_title(title);
        let _ = tray.set_tooltip(if count > 0 {
            Some(format!("研控台：{} 个项目运行中", count))
        } else {
            Some("研控台".to_string())
        });
    }
}

fn build_tray(app: &tauri::AppHandle) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem};
    let show = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
    let stop_all_item = MenuItem::with_id(app, "stop-all", "全部停止", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "退出研控台", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &stop_all_item, &quit])?;
    let mut builder = tauri::tray::TrayIconBuilder::with_id("main")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => {
                if let Some(main) = app.get_webview_window("main") {
                    let _ = main.unminimize();
                    let _ = main.show();
                    let _ = main.set_focus();
                }
            }
            "stop-all" => {
                let handle = app.clone();
                tauri::async_runtime::spawn(async move {
                    if let Ok(stopped) = stop_all(handle.clone()).await {
                        if !stopped.is_empty() {
                            os_notify("研控台", &format!("已停止 {} 个项目", stopped.len()));
                        }
                    }
                });
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let tauri::tray::TrayIconEvent::Click {
                button,
                button_state,
                ..
            } = event
            {
                if button == tauri::tray::MouseButton::Left
                    && button_state == tauri::tray::MouseButtonState::Up
                {
                    let app = tray.app_handle().clone();
                    if let Some(main) = app.get_webview_window("main") {
                        let visible = main.is_visible().unwrap_or(false);
                        if visible && main.is_focused().unwrap_or(false) {
                            let _ = main.hide();
                        } else {
                            let _ = main.unminimize();
                            let _ = main.show();
                            let _ = main.set_focus();
                        }
                    }
                }
            }
        });
    #[cfg(target_os = "macos")]
    {
        builder = builder.icon_as_template(true);
    }
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

fn main() {
    let no_tray = std::env::var("QT_NO_TRAY").is_ok();
    let no_watch = std::env::var("QT_NO_WATCH").is_ok();
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(move |app| {
            let configs = app.config().app.windows.clone();
            // 先展示原生启动画面，再在后台加载主窗口，遮住 WKWebView 初始黑屏
            if let Some(cfg) = configs.iter().find(|w| w.label == "splash") {
                WebviewWindowBuilder::from_config(app.handle(), cfg)?
                    .visible(true)
                    .build()?;
            }
            if let Some(cfg) = configs.iter().find(|w| w.label == "main") {
                #[allow(unused_mut)]
                let mut builder = WebviewWindowBuilder::from_config(app.handle(), cfg)?;
                #[cfg(target_os = "macos")]
                {
                    builder = builder
                        .title_bar_style(tauri::TitleBarStyle::Overlay)
                        .hidden_title(true);
                }
                builder.build()?;
            }
            // 托盘图标：关掉主窗口后应用驻留菜单栏
            if no_tray {
                eprintln!("[qt] tray skipped");
            } else if let Err(e) = build_tray(app.handle()) {
                eprintln!("托盘初始化失败：{e}");
            }
            // 后台监控：启动确认 / 意外退出 / 长时间运行
            if no_watch {
                eprintln!("[qt] watcher skipped");
            } else {
                start_watcher(app.handle().clone());
            }
            // 兜底：前端异常时 10 秒后也进入主窗口
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(10));
                if let Some(main) = handle.get_webview_window("main") {
                    if !main.is_visible().unwrap_or(false) {
                        finish_boot(&handle);
                    }
                } else {
                    eprintln!("[qt] 主窗口未创建，启动兜底失败");
                }
            });
            Ok(())
        })
        .manage(AppState {
            config: Mutex::new(ConfigStore::new(&data_dir()).load()),
            children: Mutex::new(HashMap::new()),
            building: Mutex::new(HashMap::new()),
            installing: Mutex::new(HashMap::new()),
            discovered: Mutex::new(None),
            monitor: shared_monitor(),
        })
        .invoke_handler(tauri::generate_handler![
            list_projects,
            list_groups,
            list_java_processes,
            start_project,
            stop_project,
            stop_all,
            start_group,
            stop_group,
            save_group,
            delete_group,
            get_logs,
            get_config,
            set_config,
            set_editor,
            set_launch_config,
            list_jdks,
            set_env_mode,
            add_project,
            remove_project,
            kill_process,
            pick_project_dir,
            reveal_in_finder,
            open_in_editor,
            open_local_port,
            open_external_url,
            app_version,
            app_platform,
            updater::app_install_update,
            set_theme,
            splash_ready,
            show_main_window,
            rebuild_and_start,
            install_deps,
            yunxiao::yunxiao_status,
            yunxiao::yunxiao_list_tasks,
            yunxiao::yunxiao_get_task_detail,
            yunxiao::yunxiao_workitem_file_url,
            yunxiao::yunxiao_list_effort_records,
            yunxiao::yunxiao_list_my_efforts,
            yunxiao::yunxiao_list_my_change_requests,
            yunxiao::yunxiao_update_status,
            yunxiao::yunxiao_add_effort,
            yunxiao::yunxiao_add_comment,
            jenkins::jenkins_status,
            jenkins::jenkins_list_jobs,
            jenkins::jenkins_get_build_log,
            jenkins::jenkins_trigger_build,
            jenkins::jenkins_get_param_choices,
            jenkins::jenkins_open_job,
        ])
        .build(tauri::generate_context!())
        .expect("Tauri 应用初始化失败")
        .run(|app, event| {
            match &event {
                tauri::RunEvent::ExitRequested { code, .. } => {
                    eprintln!("[qt] ExitRequested code={code:?}");
                }
                _ => {}
            }
            match event {
            // 关窗口只隐藏，进程和托盘驻留；真正退出走托盘菜单
            tauri::RunEvent::WindowEvent {
                label,
                event: tauri::WindowEvent::CloseRequested { api, .. },
                ..
            } if label == "main" => {
                api.prevent_close();
                if let Some(main) = app.get_webview_window("main") {
                    let _ = main.hide();
                }
            }
            // macOS Dock 点击重新显示主窗口
            #[cfg(target_os = "macos")]
            tauri::RunEvent::Reopen { .. } => {
                if let Some(main) = app.get_webview_window("main") {
                    let _ = main.unminimize();
                    let _ = main.show();
                    let _ = main.set_focus();
                }
            }
            _ => {
                let _ = app;
            }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 外部启动的 vite（命令行只有相对路径，如 ./node_modules/.bin/../vite/bin/vite.js）
    /// 应通过工作目录 / 父进程链识别为对应项目的运行进程。
    #[test]
    fn external_vite_matches_by_cwd() {
        let root = "/Users/songyu/tiejiantou/tiejiantou-web";
        if !Path::new(root).is_dir() {
            return;
        }
        let project = project_from_path(root).expect("应识别 tiejiantou-web");
        let snap = process::snapshot();
        let pids = external_pids(&project, &snap);
        if pids.is_empty() {
            // vite 没在跑时跳过（本测试依赖真实进程）
            return;
        }
        let dev_pids: Vec<u32> = snap
            .samples
            .iter()
            .filter(|s| s.is_dev && s.command.contains("vite"))
            .filter(|s| {
                s.cwd
                    .as_deref()
                    .is_some_and(|c| c.to_string_lossy().starts_with(root))
            })
            .map(|s| s.pid)
            .collect();
        assert!(!dev_pids.is_empty(), "当前应有 vite 进程在 tiejiantou-web 下运行");
        for pid in &dev_pids {
            assert!(pids.contains(pid), "PID {pid} 应匹配到项目：{pids:?}");
        }
        // 匹配到的每个 PID 都应是开发进程
        for pid in &pids {
            assert!(
                snap.samples.iter().any(|s| s.pid == *pid && s.is_dev),
                "PID {pid} 不应是无关进程"
            );
        }
    }
}
