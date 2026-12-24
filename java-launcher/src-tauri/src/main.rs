//! 启停台：本机 Java 项目可视化启动与进程管理。

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod discover;
mod node_version;
mod process;

use discover::{discover, project_from_path, vue_mode_command, DiscoveredProject};
use process::{spawn_project, tail_lines, JavaProc, SpawnOptions};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Child, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{Manager, State, Theme, WebviewWindowBuilder};

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Config {
    scan_roots: Vec<String>,
    extra_projects: Vec<String>,
    #[serde(default)]
    env_modes: HashMap<String, String>,
}

impl Default for Config {
    fn default() -> Self {
        let home = process::home_dir().to_string_lossy().into_owned();
        Self {
            scan_roots: vec![home],
            extra_projects: Vec::new(),
            env_modes: HashMap::new(),
        }
    }
}

#[derive(Clone)]
struct Tracked {
    pgid: i32,
    pid: u32,
    started_at: String,
    log_path: PathBuf,
}

struct AppState {
    config: Mutex<Config>,
    running: Mutex<HashMap<String, Tracked>>,
    children: Mutex<HashMap<String, Child>>,
    building: Mutex<HashMap<String, u32>>,
    installing: Mutex<HashMap<String, u32>>,
    discovered: Mutex<Option<(Instant, Vec<DiscoveredProject>)>>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ProjectInfo {
    path: String,
    name: String,
    build: String,
    cwd: String,
    command: String,
    port: Option<u16>,
    running: bool,
    building: bool,
    installing: bool,
    deps_missing: bool,
    env_modes: Vec<String>,
    env_mode: Option<String>,
    env_mode_custom: bool,
    node_required: Option<String>,
    node_version: Option<String>,
    node_issue: Option<String>,
    pid: Option<u32>,
    cpu: f64,
    mem_mb: u64,
    started_at: Option<String>,
    log_path: Option<String>,
    tracked: bool,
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
            .join("启停台")
    }
}

fn config_file() -> PathBuf {
    data_dir().join("config.json")
}

fn log_dir() -> PathBuf {
    data_dir().join("logs")
}

fn load_config() -> Config {
    let Ok(text) = fs::read_to_string(config_file()) else {
        return Config::default();
    };
    serde_json::from_str(&text).unwrap_or_default()
}

fn save_config(cfg: &Config) -> Result<(), String> {
    fs::create_dir_all(data_dir()).map_err(|e| format!("无法创建配置目录: {e}"))?;
    let text = serde_json::to_string_pretty(cfg).map_err(|e| format!("配置序列化失败: {e}"))?;
    fs::write(config_file(), text).map_err(|e| format!("无法保存配置: {e}"))
}

/// 日志文件名附带项目路径短哈希，避免不同目录下同名项目互相覆盖。
fn safe_log_name(name: &str, path: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .collect();
    let mut hash: u64 = 14695981039346656037;
    for b in path.as_bytes() {
        hash ^= *b as u64;
        hash = hash.wrapping_mul(1099511628211);
    }
    format!("{cleaned}-{:x}", hash & 0xffff)
}

fn now_string() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    // UTC -> 本地展示由前端完成，这里只存秒级时间戳
    secs.to_string()
}

/// 回收已退出的子进程，避免僵尸进程；同时移除失效的跟踪记录。
fn reap(state: &AppState) {
    if let Ok(mut children) = state.children.lock() {
        children.retain(|_, child| matches!(child.try_wait(), Ok(None)));
    }
    if let Ok(mut running) = state.running.lock() {
        running.retain(|_, t| process::group_alive(t.pgid));
    }
}

fn build_project_info(
    p: &DiscoveredProject,
    tracked: Option<Tracked>,
    build_pid: Option<u32>,
    install_pid: Option<u32>,
    env_mode: Option<&str>,
    procs: &[JavaProc],
    ports: &HashMap<u32, Vec<u16>>,
) -> ProjectInfo {
    let effective_mode = env_mode.map(str::to_string).or_else(|| p.default_mode.clone());
    let effective_command = match effective_mode.as_deref() {
        Some(mode) if p.build == "vue" => vue_mode_command(&p.bin, mode).2,
        _ => p.command.clone(),
    };
    let matched = tracked.or_else(|| {
        procs
            .iter()
            .find(|proc| proc.command.contains(&p.path))
            .or_else(|| {
                p.port.and_then(|port| {
                    ports
                        .iter()
                        .find(|(_, listen)| listen.contains(&port))
                        .and_then(|(pid, _)| {
                            procs.iter().find(|proc| {
                                proc.pid == *pid
                                    && (proc.command.contains("vite")
                                        || proc.command.contains("nuxt"))
                            })
                        })
                })
            })
            .map(|proc| Tracked {
                pgid: -1,
                pid: proc.pid,
                started_at: String::new(),
                log_path: log_dir().join(safe_log_name(&p.name, &p.path)),
            })
    });

    let (pid, cpu, mem_mb, started_at, log_path, is_tracked, running) = match matched {
        Some(t) => {
            let proc = procs.iter().find(|proc| proc.pid == t.pid);
            let alive = if t.pgid > 0 {
                process::group_alive(t.pgid)
            } else {
                proc.is_some()
            };
            (
                Some(t.pid),
                proc.map(|x| x.cpu).unwrap_or(0.0),
                proc.map(|x| x.mem_mb).unwrap_or(0),
                (!t.started_at.is_empty()).then(|| t.started_at.clone()),
                Some(t.log_path.to_string_lossy().into_owned()),
                t.pgid > 0,
                alive,
            )
        }
        None => (None, 0.0, 0, None, None, false, false),
    };

    let port = pid
        .and_then(|p| ports.get(&p).and_then(|v| v.first()).copied())
        .or(p.port);

    let runtime = node_version::resolve(Path::new(&p.path));
    let mut info = ProjectInfo {
        path: p.path.clone(),
        name: p.name.clone(),
        build: p.build.clone(),
        cwd: p.cwd.clone(),
        command: effective_command,
        port,
        running,
        building: false,
        installing: false,
        deps_missing: p.build == "vue" && !Path::new(&p.path).join("node_modules").is_dir(),
        env_modes: p.env_modes.clone(),
        env_mode: effective_mode,
        env_mode_custom: env_mode.is_some(),
        node_required: runtime.required,
        node_version: runtime.version.map(|v| v.to_string()),
        node_issue: runtime.issue,
        pid,
        cpu,
        mem_mb,
        started_at,
        log_path,
        tracked: is_tracked,
    };
    if let Some(bpid) = build_pid {
        let proc = procs.iter().find(|x| x.pid == bpid);
        info.building = true;
        info.running = false;
        info.pid = Some(bpid);
        info.cpu = proc.map(|x| x.cpu).unwrap_or(0.0);
        info.mem_mb = proc.map(|x| x.mem_mb).unwrap_or(0);
        info.log_path = Some(build_log_path(p).to_string_lossy().into_owned());
        info.tracked = true;
        info.port = p.port;
    }
    if let Some(ipid) = install_pid {
        let proc = procs.iter().find(|x| x.pid == ipid);
        info.installing = true;
        info.building = false;
        info.running = false;
        info.pid = Some(ipid);
        info.cpu = proc.map(|x| x.cpu).unwrap_or(0.0);
        info.mem_mb = proc.map(|x| x.mem_mb).unwrap_or(0);
        info.log_path = Some(install_log_path(p).to_string_lossy().into_owned());
        info.tracked = true;
        info.port = p.port;
    }
    info
}

#[tauri::command]
fn list_projects(state: State<'_, AppState>) -> Result<Vec<ProjectInfo>, String> {
    reap(&state);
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
    let procs = process::list_java_procs();
    let ports = process::listening_ports();
    let running = state.running.lock().unwrap();
    let building = state.building.lock().unwrap();
    let installing = state.installing.lock().unwrap();

    let mut result: Vec<ProjectInfo> = projects
        .iter()
        .map(|p| {
            build_project_info(
                p,
                running.get(&p.path).cloned(),
                building.get(&p.path).copied(),
                installing.get(&p.path).copied(),
                cfg.env_modes.get(&p.path).map(String::as_str),
                &procs,
                &ports,
            )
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
fn list_java_processes() -> Vec<JavaProc> {
    process::list_java_procs()
}

fn launch_project(project: &DiscoveredProject, state: &AppState) -> Result<ProjectInfo, String> {
    // 按用户选择或 package.json 的 --mode 决定加载哪个 .env，覆盖 dev 脚本里写死的模式
    let mut effective = project.clone();
    let mode = state
        .config
        .lock()
        .unwrap()
        .env_modes
        .get(&project.path)
        .cloned()
        .or_else(|| project.default_mode.clone());
    if effective.build == "vue" {
        if let Some(m) = mode.as_deref() {
            let (bin, args, command) = vue_mode_command(&effective.bin, m);
            effective.bin = bin;
            effective.args = args;
            effective.command = command;
        }
    }
    let project = &effective;
    reap(state);
    {
        let running = state.running.lock().unwrap();
        if let Some(t) = running.get(&project.path) {
            if process::group_alive(t.pgid) {
                return Err(format!("{} 已经在运行（PID {}）", project.name, t.pid));
            }
        }
    }
    // 端口已被外部进程占用时直接拒绝，避免启动失败或误伤
    // 注：macOS Mojave 起已放开 1024 以下端口的绑定限制，无需按特权端口拦截
    if let Some(port) = project.port {
        let ports = process::listening_ports();
        for (pid, listen) in &ports {
            if listen.contains(&port) {
                let procs = process::list_java_procs();
                let owner = procs.iter().find(|p| p.pid == *pid);
                let is_ours = owner
                    .map(|p| p.command.contains(&project.path))
                    .unwrap_or(false);
                if !is_ours {
                    return Err(format!(
                        "端口 {port} 已被 PID {pid} 占用，请先确认并释放后再启动"
                    ));
                }
            }
        }
    }

    let logs = log_dir();
    fs::create_dir_all(&logs).map_err(|e| format!("无法创建日志目录: {e}"))?;
    let log_path = logs.join(safe_log_name(&project.name, &project.path));
    let _ = fs::write(&log_path, "");

    let child = spawn_project(&SpawnOptions {
        cwd: Path::new(&project.cwd),
        bin: &project.bin,
        args: &project.args,
        log_path: &log_path,
    })?;
    let pid = child.id();
    let pgid = pid as i32;
    let tracked = Tracked {
        pgid,
        pid,
        started_at: now_string(),
        log_path: log_path.clone(),
    };
    state
        .running
        .lock()
        .unwrap()
        .insert(project.path.clone(), tracked.clone());
    state
        .children
        .lock()
        .unwrap()
        .insert(project.path.clone(), child);

    let procs = process::list_java_procs();
    let ports = process::listening_ports();
    Ok(build_project_info(
        project,
        Some(tracked),
        None,
        None,
        mode.as_deref(),
        &procs,
        &ports,
    ))
}

#[tauri::command]
fn start_project(path: String, state: State<'_, AppState>) -> Result<ProjectInfo, String> {
    let project = project_from_path(&path).ok_or_else(|| format!("不是有效的项目：{path}"))?;
    launch_project(&project, &state)
}

fn halt_project(project: &DiscoveredProject, state: &AppState) -> Result<(), String> {
    let tracked = state.running.lock().unwrap().remove(&project.path);
    let mut child = state.children.lock().unwrap().remove(&project.path);
    if let Some(t) = tracked {
        process::stop_project(t.pgid, project.port, &project.path)?;
        if let Some(ref mut c) = child {
            let _ = c.wait();
        }
        return Ok(());
    }
    // 非本应用启动的进程：只按项目路径精准查找，不碰 IDE / Gradle daemon
    let procs = process::list_java_procs();
    let pids: Vec<u32> = procs
        .iter()
        .filter(|p| p.command.contains(&project.path))
        .map(|p| p.pid)
        .collect();
    for pid in &pids {
        let _ = process::terminate_pid(*pid, false);
    }
    let _ = process::stop_project(-1, project.port, &project.path);
    Ok(())
}

#[tauri::command]
fn stop_project(path: String, state: State<'_, AppState>) -> Result<String, String> {
    let project = project_from_path(&path).ok_or_else(|| format!("不是有效的项目：{path}"))?;
    let had_tracked = state.running.lock().unwrap().contains_key(&project.path);
    halt_project(&project, &state)?;
    if had_tracked {
        Ok(format!("已停止 {}", project.name))
    } else {
        let procs = process::list_java_procs();
        let pids: Vec<u32> = procs
            .iter()
            .filter(|p| p.command.contains(&project.path))
            .map(|p| p.pid)
            .collect();
        if pids.is_empty() {
            return Err(format!("{} 当前未运行", project.name));
        }
        let pid_list = pids.iter().map(|p| p.to_string()).collect::<Vec<_>>().join(", ");
        Ok(format!("已停止 {}（PID {pid_list}）", project.name))
    }
}

fn build_command(project: &DiscoveredProject) -> Option<(String, Vec<String>, String)> {
    match project.build.as_str() {
        "maven" => Some((
            "mvn".into(),
            vec!["clean".into(), "install".into(), "-DskipTests".into()],
            "mvn clean install -DskipTests".into(),
        )),
        "gradle" => {
            let wrapper = Path::new(&project.path).join(if cfg!(windows) { "gradlew.bat" } else { "gradlew" });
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

fn build_log_path(project: &DiscoveredProject) -> PathBuf {
    log_dir().join(format!("{}-build.log", safe_log_name(&project.name, &project.path)))
}

fn install_log_path(project: &DiscoveredProject) -> PathBuf {
    log_dir().join(format!("{}-install.log", safe_log_name(&project.name, &project.path)))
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
        let log_path = install_log_path(&project);
        fs::create_dir_all(log_dir()).map_err(|e| format!("无法创建日志目录: {e}"))?;
        let log = fs::File::create(&log_path)
            .map_err(|e| format!("无法创建安装日志: {e}"))?;
        let mut cmd = std::process::Command::new(bin);
        cmd.current_dir(&project.path)
            .args(["install"])
            .env("PATH", &node_path)
            .stdout(Stdio::from(
                log.try_clone().map_err(|e| format!("日志句柄错误: {e}"))?,
            ))
            .stderr(Stdio::from(log));
        let mut child = cmd
            .spawn()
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
async fn rebuild_and_start(path: String, app: tauri::AppHandle) -> Result<ProjectInfo, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let project = project_from_path(&path).ok_or_else(|| format!("不是有效的项目：{path}"))?;
        halt_project(&project, &state)?;

        if let Some((bin, args, display)) = build_command(&project) {
            let node_path = node_version::effective_path(Path::new(&project.path))?;
            let log_path = build_log_path(&project);
            fs::create_dir_all(log_dir()).map_err(|e| format!("无法创建日志目录: {e}"))?;
            let log = fs::File::create(&log_path)
                .map_err(|e| format!("无法创建构建日志: {e}"))?;
            let resolved_bin = if Path::new(&bin).is_absolute() || bin.starts_with("./") || bin.ends_with(".bat") {
                let candidate = Path::new(&project.path).join(&bin);
                if candidate.is_file() {
                    candidate
                } else {
                    process::resolve_bin_with_path(&bin, &node_path)?
                }
            } else {
                process::resolve_bin_with_path(&bin, &node_path)?
            };
            let mut cmd = process::build_command(&resolved_bin, &args);
            cmd.current_dir(&project.path)
                .env("PATH", &node_path)
                .stdout(std::process::Stdio::from(
                    log.try_clone().map_err(|e| format!("日志句柄错误: {e}"))?,
                ))
                .stderr(std::process::Stdio::from(log));
            let mut child = cmd
                .spawn()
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

#[tauri::command]
fn get_logs(
    path: String,
    lines: usize,
    log_path: Option<String>,
    state: State<'_, AppState>,
) -> String {
    let Ok(canonical) = PathBuf::from(&path).canonicalize() else {
        return String::new();
    };
    let key = canonical.to_string_lossy().into_owned();
    let dir = log_dir();
    // 优先使用前端传入的日志路径（编译中是 *-build.log），限制在日志目录内
    let selected = log_path
        .map(PathBuf::from)
        .filter(|p| p.parent() == Some(dir.as_path()))
        .or_else(|| state.running.lock().unwrap().get(&key).map(|t| t.log_path.clone()))
        .unwrap_or_else(|| {
            let name = canonical
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| "project".into());
            dir.join(safe_log_name(&name, &key))
        });
    tail_lines(&selected, lines.min(500))
}

#[tauri::command]
fn get_config() -> Config {
    load_config()
}

#[tauri::command]
fn set_config(cfg: Config, state: State<'_, AppState>) -> Result<(), String> {
    for root in &cfg.scan_roots {
        if !Path::new(root).is_dir() {
            return Err(format!("扫描目录不存在：{root}"));
        }
    }
    save_config(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    *state.discovered.lock().unwrap() = None;
    Ok(())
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
    save_config(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    Ok(())
}

#[tauri::command]
fn add_project(path: String, state: State<'_, AppState>) -> Result<Vec<ProjectInfo>, String> {
    let canonical = PathBuf::from(&path)
        .canonicalize()
        .map_err(|_| format!("路径不存在：{path}"))?;
    let key = canonical.to_string_lossy().into_owned();
    if project_from_path(&key).is_none() {
        return Err(format!("该目录下没有 pom.xml、build.gradle 或可用的 package.json：{key}"));
    }
    let mut cfg = state.config.lock().unwrap().clone();
    if !cfg.extra_projects.contains(&key) {
        cfg.extra_projects.push(key);
        save_config(&cfg)?;
    }
    *state.config.lock().unwrap() = cfg;
    *state.discovered.lock().unwrap() = None;
    list_projects(state)
}

#[tauri::command]
fn remove_project(path: String, state: State<'_, AppState>) -> Result<Vec<ProjectInfo>, String> {
    let mut cfg = state.config.lock().unwrap().clone();
    cfg.extra_projects.retain(|p| p != &path);
    save_config(&cfg)?;
    *state.config.lock().unwrap() = cfg;
    *state.discovered.lock().unwrap() = None;
    list_projects(state)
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

/// 同步原生窗口外观：system 时跟随 macOS 系统深浅色。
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

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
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
            // 兜底：前端异常时 10 秒后也进入主窗口
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(10));
                if let Some(main) = handle.get_webview_window("main") {
                    if !main.is_visible().unwrap_or(false) {
                        finish_boot(&handle);
                    }
                }
            });
            Ok(())
        })
        .manage(AppState {
            config: Mutex::new(load_config()),
            running: Mutex::new(HashMap::new()),
            children: Mutex::new(HashMap::new()),
            building: Mutex::new(HashMap::new()),
            installing: Mutex::new(HashMap::new()),
            discovered: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            list_projects,
            list_java_processes,
            start_project,
            stop_project,
            get_logs,
            get_config,
            set_config,
            add_project,
            remove_project,
            set_theme,
            splash_ready,
            rebuild_and_start,
            install_deps,
            set_env_mode,
            kill_process,
            pick_project_dir,
            reveal_in_finder,
            open_local_port,
        ])
        .build(tauri::generate_context!())
        .expect("Tauri 应用初始化失败")
        .run(|app, event| {
            if let tauri::RunEvent::ExitRequested { .. } = event {
                // 应用退出时不动已启动的 Java 服务：让项目继续运行，下次打开仍可见
                let _ = app;
            }
        });
}
