//! 本机进程与端口采集、进程组启停。

use serde::Serialize;
use std::collections::HashMap;
#[cfg(not(windows))]
use std::collections::HashSet;
use std::fs;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

#[cfg(not(windows))]
use std::os::unix::fs::PermissionsExt;
#[cfg(not(windows))]
use std::os::unix::process::CommandExt;
#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
pub(crate) mod win_impl;

pub const PATH_SEP: char = if cfg!(windows) { ';' } else { ':' };

/// Windows 下创建子进程时不弹出控制台窗口的标志（CREATE_NO_WINDOW）。
#[cfg(windows)]
pub const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// 构造外部命令的统一入口：Windows 下一律带上 CREATE_NO_WINDOW。
/// 发布版以 windows 子系统运行、自身没有控制台，直接 spawn powershell / netstat / tasklist /
/// curl 这类控制台程序时，系统会为它们新建可见的黑框窗口；轮询采集时就会不停闪 cmd 弹窗。
pub fn command(program: impl AsRef<std::ffi::OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

pub fn home_dir() -> PathBuf {
    let key = if cfg!(windows) { "USERPROFILE" } else { "HOME" };
    std::env::var(key)
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."))
}

pub fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

#[cfg(not(windows))]
const KNOWN_BIN_DIRS: &[&str] = &[
    "/opt/homebrew/bin",
    "/usr/local/bin",
    "/usr/bin",
    "/bin",
    "/usr/sbin",
    "/sbin",
];

static BASE_PATH: OnceLock<String> = OnceLock::new();

fn join_path(parts: Vec<String>) -> String {
    let mut seen = std::collections::HashSet::new();
    parts
        .into_iter()
        .flat_map(|p| p.split(PATH_SEP).map(|s| s.trim().to_string()).collect::<Vec<_>>())
        .filter(|s| !s.is_empty() && seen.insert(s.clone()))
        .collect::<Vec<_>>()
        .join(&PATH_SEP.to_string())
}

/// GUI 应用（Finder / Dock / 资源管理器启动）不继承终端 PATH，需主动探测登录 shell 或注册表环境变量。
#[cfg(not(windows))]
pub fn base_path() -> &'static String {
    BASE_PATH.get_or_init(|| {
        let mut parts: Vec<String> = Vec::new();
        // 登录交互式 shell 的 PATH 优先：nvm / fnm / volta 注入的版本应排在 /usr/local/bin 等旧系统 node 之前
        if let Ok(out) = Command::new("zsh")
            .args(["-lic", "printf %s \"$PATH\""])
            .output()
        {
            if out.status.success() {
                if let Ok(s) = String::from_utf8(out.stdout) {
                    if let Some(line) = s.lines().last().map(str::trim).filter(|l| !l.is_empty()) {
                        parts.push(line.to_string());
                    }
                }
            }
        }
        if let Ok(v) = std::env::var("PATH") {
            parts.push(v);
        }
        for dir in KNOWN_BIN_DIRS {
            parts.push((*dir).to_string());
        }
        join_path(parts)
    })
}

#[cfg(windows)]
pub fn base_path() -> &'static String {
    BASE_PATH.get_or_init(|| {
        let mut parts: Vec<String> = Vec::new();
        // GUI 启动的 PATH 可能不含用户 PATH 中后装的 node / pnpm / Maven，读取系统+用户注册表环境变量
        let ps = "([Environment]::GetEnvironmentVariable('Path','User'), [Environment]::GetEnvironmentVariable('Path','Machine')) -join ';'";
        if let Ok(out) = command("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", ps])
            .output()
        {
            if out.status.success() {
                parts.push(String::from_utf8_lossy(&out.stdout).into_owned());
            }
        }
        if let Ok(v) = std::env::var("PATH") {
            parts.push(v);
        }
        let home = home_dir();
        let appdata = std::env::var("APPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join("AppData/Roaming"));
        let local = std::env::var("LOCALAPPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join("AppData/Local"));
        for dir in [
            PathBuf::from("C:\\Program Files\\nodejs"),
            appdata.join("npm"),
            local.join("Programs"),
            local.join("Volta\\tools\\image\\node\\current"),
            home.join(".cargo\\bin"),
            PathBuf::from("C:\\Program Files\\Apache\\Maven\\bin"),
        ] {
            parts.push(dir.to_string_lossy().into_owned());
        }
        join_path(parts)
    })
}

pub fn resolve_bin(name: &str) -> Result<PathBuf, String> {
    resolve_bin_with_path(name, base_path())
}

#[cfg(not(windows))]
pub fn resolve_bin_with_path(name: &str, path: &str) -> Result<PathBuf, String> {
    for dir in path.split(PATH_SEP) {
        let candidate = Path::new(dir).join(name);
        if let Ok(meta) = fs::metadata(&candidate) {
            if meta.is_file() && meta.permissions().mode() & 0o111 != 0 {
                return Ok(candidate);
            }
        }
    }
    Err(format!("PATH 中找不到可执行文件：{name}"))
}

#[cfg(windows)]
pub fn resolve_bin_with_path(name: &str, path: &str) -> Result<PathBuf, String> {
    // nvm 等工具会在同一目录放无扩展名的 POSIX 脚本（如 pnpm）和 pnpm.cmd，
    // CreateProcess 无法直接执行前者（os error 193），优先找 .exe/.cmd/.bat。
    let exts: &[&str] = if Path::new(name).extension().is_some() {
        &[""]
    } else {
        &[".exe", ".cmd", ".bat"]
    };
    for dir in path.split(PATH_SEP) {
        for ext in exts {
            let candidate = Path::new(dir).join(format!("{name}{ext}"));
            if candidate.is_file() {
                return Ok(candidate);
            }
        }
    }
    Err(format!("PATH 中找不到可执行文件：{name}"))
}

/// 构建外部命令（Windows 下 .cmd/.bat 需经 cmd.exe 执行）。
#[cfg(not(windows))]
pub fn build_command(bin: &Path, args: &[String]) -> Command {
    let mut cmd = Command::new(bin);
    cmd.args(args);
    cmd
}

#[cfg(windows)]
pub fn build_command(bin: &Path, args: &[String]) -> Command {
    win_impl::build_command(bin, args)
}

/// 结束进程（跨平台入口，by-pid 白名单校验由调用方完成）。
pub fn terminate_pid(pid: u32, force: bool) -> bool {
    if pid <= 1 {
        return false;
    }
    #[cfg(not(windows))]
    {
        Command::new("kill")
            .args([if force { "-KILL" } else { "-TERM" }, &pid.to_string()])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
    #[cfg(windows)]
    {
        win_impl::terminate_pid(pid, force)
    }
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct JavaProc {
    pub pid: u32,
    pub ppid: u32,
    pub cpu: f64,
    pub mem_mb: u64,
    /// 进程启动时间（Unix 秒），取不到时为 None
    pub started_at: Option<u64>,
    pub command: String,
}

#[cfg(not(windows))]
fn run_output(bin: &str, args: &[&str]) -> Option<String> {
    Command::new(bin)
        .args(args)
        .env("PATH", base_path().as_str())
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
}

/// 一次进程采样。`is_dev` 为 true 的才是界面可管理的开发进程；其余仅用于统计进程树占用。
#[derive(Clone, Debug)]
pub(crate) struct ProcSample {
    pub(crate) pid: u32,
    pub(crate) ppid: u32,
    pub(crate) pgid: u32,
    pub(crate) started_at: Option<u64>,
    pub(crate) time_sec: f64,
    pub(crate) rss_kb: u64,
    pub(crate) pcpu: f64,
    pub(crate) command: String,
    /// 进程工作目录（仅对开发进程采集，用于识别命令行里没有项目路径的外部进程）
    pub(crate) cwd: Option<PathBuf>,
    pub(crate) is_dev: bool,
}

/// 命令自身、研控台自身和 IDE 的 jps 调用不参与进程列表。
fn is_excluded(lower: &str) -> bool {
    lower.contains("ps -axo")
        || lower.contains("get-ciminstance")
        || lower.contains("java-launcher")
        || lower.contains("sun.tools.jps.jps")
}

/// Java / Maven / 前端开发进程。IDE 的 JDT 语言服务器保留在列表中，便于观察。
fn is_dev_command(lower: &str) -> bool {
    lower.contains("java")
        || lower.contains("mvn")
        || lower.contains("classworlds.launcher")
        || lower.contains("vite")
        || lower.contains("nuxt")
        || lower.contains("pnpm dev")
        || lower.contains("npm run dev")
        || lower.contains("yarn dev")
}

/// 按命令行给进程归类：None 表示不应进入列表，Some(is_dev) 表示是否为可管理的开发进程。
pub(crate) fn classify(command: &str) -> Option<bool> {
    let lower = command.to_lowercase();
    if is_excluded(&lower) {
        None
    } else {
        Some(is_dev_command(&lower))
    }
}

struct CpuCache {
    at: Instant,
    ticks: HashMap<u32, f64>,
    cpu: HashMap<u32, f64>,
}

static CPU_CACHE: OnceLock<Mutex<Option<CpuCache>>> = OnceLock::new();
static PORTS_CACHE: OnceLock<Mutex<Option<(Instant, HashMap<u32, Vec<u16>>)>>> = OnceLock::new();

/// 解析 macOS `ps -o time` 的累计 CPU 时间（mm:ss.ss / hh:mm:ss / dd-hh:mm:ss）。
#[cfg(not(windows))]
fn parse_ps_time(s: &str) -> f64 {
    let s = s.trim();
    let (days, rest) = if let Some((d, r)) = s.split_once('-') {
        (d.parse::<f64>().unwrap_or(0.0), r)
    } else {
        (0.0, s)
    };
    let mut total = 0.0;
    for part in rest.split(':') {
        total = total * 60.0 + part.parse::<f64>().unwrap_or(0.0);
    }
    total + days * 86400.0
}

/// 解析 `ps -o etime` 的已运行时长：`ss`、`mm:ss`、`hh:mm:ss`、`dd-hh:mm:ss`。
#[cfg(not(windows))]
fn parse_etime(s: &str) -> Option<f64> {
    let s = s.trim();
    if s.is_empty() {
        return None;
    }
    let (days, rest) = match s.split_once('-') {
        Some((d, r)) => (d.parse::<f64>().ok()?, r),
        None => (0.0, s),
    };
    let mut total = 0.0;
    for part in rest.split(':') {
        total = total * 60.0 + part.parse::<f64>().ok()?;
    }
    Some(total + days * 86400.0)
}

/// 用两次采样的累计 CPU 时间差计算实时占用（macOS 的 %CPU 是启动以来的平均值）。
fn compute_cpu(samples: &[ProcSample]) -> HashMap<u32, f64> {
    let now = Instant::now();
    let cache = CPU_CACHE.get_or_init(|| Mutex::new(None));
    let mut guard = cache.lock().unwrap();
    let dt = guard
        .as_ref()
        .map(|c| now.duration_since(c.at).as_secs_f64())
        .unwrap_or(0.0);
    let cpu: HashMap<u32, f64> = if dt >= 0.35 {
        let prev = guard.as_ref();
        samples
            .iter()
            .map(|s| {
                let live = prev
                    .and_then(|c| c.ticks.get(&s.pid))
                    .map(|t| {
                        let delta = s.time_sec - t;
                        if delta >= 0.0 {
                            (100.0 * delta / dt).min(1000.0)
                        } else {
                            s.pcpu
                        }
                    })
                    .unwrap_or(s.pcpu);
                (s.pid, live)
            })
            .collect()
    } else if let Some(c) = guard.as_ref() {
        // 同一轮刷新内重复调用，直接复用结果
        samples
            .iter()
            .map(|s| (s.pid, *c.cpu.get(&s.pid).unwrap_or(&s.pcpu)))
            .collect()
    } else {
        samples.iter().map(|s| (s.pid, s.pcpu)).collect()
    };
    *guard = Some(CpuCache {
        at: now,
        ticks: samples.iter().map(|s| (s.pid, s.time_sec)).collect(),
        cpu: cpu.clone(),
    });
    cpu
}

/// 采集全部进程。只有一次 `ps` 调用，开发进程的筛选留给调用方，这样进程树统计不会断在 shell / cmd 这类中间进程上。
#[cfg(not(windows))]
fn collect_samples() -> Vec<ProcSample> {
    let now = now_secs();
    let Some(out) = run_output(
        "ps",
        &["-axo", "pid,ppid,pgid,etime,time,rss,pcpu,command"],
    ) else {
        return Vec::new();
    };
    out.lines()
        .skip(1)
        .filter_map(|line| {
            let mut parts = line.split_whitespace();
            let pid: u32 = parts.next()?.parse().ok()?;
            let ppid: u32 = parts.next()?.parse().ok()?;
            let pgid: u32 = parts.next()?.parse().ok()?;
            let started_at = parts
                .next()
                .and_then(parse_etime)
                .map(|e| now.saturating_sub(e as u64));
            let time_sec = parse_ps_time(parts.next()?);
            let rss_kb: u64 = parts.next()?.parse().unwrap_or(0);
            let pcpu: f64 = parts.next()?.parse().unwrap_or(0.0);
            let command = parts.collect::<Vec<_>>().join(" ");
            let is_dev = classify(&command)?;
            Some(ProcSample {
                pid,
                ppid,
                pgid,
                started_at,
                time_sec,
                rss_kb,
                pcpu,
                command,
                cwd: None,
                is_dev,
            })
        })
        .collect()
}

#[cfg(windows)]
fn collect_samples() -> Vec<ProcSample> {
    win_impl::collect_samples()
}

/// 为开发进程补上工作目录。只对新出现的 PID 调用一次 lsof，结果按 (PID, 启动时间) 缓存。
#[cfg(not(windows))]
fn attach_cwd(samples: &mut [ProcSample]) {
    static CACHE: OnceLock<Mutex<HashMap<u32, (Option<u64>, Option<PathBuf>)>>> = OnceLock::new();
    let cache = CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    let Ok(mut cache) = cache.lock() else {
        return;
    };
    let missing: Vec<String> = samples
        .iter()
        .filter(|s| s.is_dev)
        .filter(|s| cache.get(&s.pid).is_none_or(|(at, _)| *at != s.started_at))
        .map(|s| s.pid.to_string())
        .collect();
    if !missing.is_empty() {
        let joined = missing.join(",");
        // 部分 PID 已退出时 lsof 会返回非 0，但其余结果仍然有效，所以不看退出码；
        // -F pn 只输出 PID 与文件名字段（-d cwd 时 n 即工作目录）
        if let Ok(out) = Command::new("lsof")
            .args(["-a", "-w", "-d", "cwd", "-F", "pn", "-p", &joined])
            .env("PATH", base_path().as_str())
            .output()
        {
            let mut pid: Option<u32> = None;
            for line in String::from_utf8_lossy(&out.stdout).lines() {
                if let Some(rest) = line.strip_prefix('p') {
                    pid = rest.trim().parse().ok();
                } else if let Some(rest) = line.strip_prefix('n') {
                    if let Some(p) = pid {
                        let started_at = samples.iter().find(|s| s.pid == p).and_then(|s| s.started_at);
                        cache.insert(p, (started_at, Some(PathBuf::from(rest.trim()))));
                    }
                }
            }
        }
        // 取不到工作目录的也记一笔，避免每次轮询都重试
        for s in samples.iter().filter(|s| s.is_dev) {
            cache.entry(s.pid).or_insert((s.started_at, None));
        }
    }
    let seen: HashSet<u32> = samples.iter().map(|s| s.pid).collect();
    cache.retain(|pid, _| seen.contains(pid));
    for s in samples.iter_mut() {
        if let Some((_, cwd)) = cache.get(&s.pid) {
            s.cwd = cwd.clone();
        }
    }
}

#[cfg(windows)]
fn attach_cwd(_samples: &mut [ProcSample]) {}

/// 进程 + 端口的一次采集结果。
#[derive(Clone)]
pub struct Snapshot {
    pub samples: Vec<ProcSample>,
    pub cpu: HashMap<u32, f64>,
    pub ports: HashMap<u32, Vec<u16>>,
}

static SNAPSHOT: OnceLock<Mutex<Option<(Instant, Snapshot)>>> = OnceLock::new();

/// 采集本机全部进程、实时 CPU 和监听端口；700ms 内复用上一次结果，避免同一次刷新里重复调用 ps / lsof。
pub fn snapshot() -> Snapshot {
    let cache = SNAPSHOT.get_or_init(|| Mutex::new(None));
    if let Ok(guard) = cache.lock() {
        if let Some((at, snap)) = guard.as_ref() {
            if at.elapsed() < Duration::from_millis(700) {
                return snap.clone();
            }
        }
    }
    let mut samples = collect_samples();
    attach_cwd(&mut samples);
    let cpu = compute_cpu(&samples);
    let ports = listening_ports();
    let snap = Snapshot {
        samples,
        cpu,
        ports,
    };
    if let Ok(mut guard) = cache.lock() {
        *guard = Some((Instant::now(), snap.clone()));
    }
    snap
}

/// 采集本机所有 Java / Maven / 前端开发进程（含实时 CPU、RSS、完整命令行、启动时间）。
pub fn list_java_procs() -> Vec<JavaProc> {
    let snap = snapshot();
    snap.samples
        .iter()
        .filter(|s| s.is_dev)
        .map(|s| JavaProc {
            pid: s.pid,
            ppid: s.ppid,
            cpu: snap.cpu.get(&s.pid).copied().unwrap_or(s.pcpu),
            mem_mb: s.rss_kb / 1024,
            started_at: s.started_at,
            command: s.command.clone(),
        })
        .collect()
}

/// 结束单个开发进程（只允许结束列表中可识别的 Java / 前端开发进程）。
pub fn kill_dev_process(pid: u32) -> Result<String, String> {
    if pid <= 1 || pid == std::process::id() {
        return Err("拒绝结束系统或研控台自身进程".into());
    }
    if !list_java_procs().iter().any(|p| p.pid == pid) {
        return Err(format!("PID {pid} 不在可管理的开发进程列表中"));
    }
    let alive = || pid_alive(pid);
    let _ = terminate_pid(pid, false);
    for _ in 0..10 {
        if !alive() {
            return Ok(format!("已结束 PID {pid}"));
        }
        std::thread::sleep(Duration::from_millis(150));
    }
    let _ = terminate_pid(pid, true);
    Ok(format!("已强制结束 PID {pid}"))
}

pub fn pid_alive(pid: u32) -> bool {
    if pid <= 1 {
        return false;
    }
    #[cfg(not(windows))]
    {
        Command::new("kill")
            .args(["-0", &pid.to_string()])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
    #[cfg(windows)]
    {
        win_impl::pid_alive(pid)
    }
}

/// 监听中的 TCP 端口：pid -> 端口列表（短时缓存，避免每轮重复扫描）。
pub fn listening_ports() -> HashMap<u32, Vec<u16>> {
    let cache = PORTS_CACHE.get_or_init(|| Mutex::new(None));
    {
        let guard = cache.lock().unwrap();
        if let Some((at, map)) = guard.as_ref() {
            if at.elapsed() < Duration::from_millis(500) {
                return map.clone();
            }
        }
    }
    let map = collect_listening_ports();
    *cache.lock().unwrap() = Some((Instant::now(), map.clone()));
    map
}

#[cfg(not(windows))]
fn collect_listening_ports() -> HashMap<u32, Vec<u16>> {
    let mut map: HashMap<u32, Vec<u16>> = HashMap::new();
    if let Some(out) = run_output(
        "lsof",
        &["-nP", "-iTCP", "-sTCP:LISTEN", "-F", "pn"],
    ) {
        let mut pid: Option<u32> = None;
        for line in out.lines() {
            if let Some(rest) = line.strip_prefix('p') {
                pid = rest.trim().parse().ok();
            } else if let Some(rest) = line.strip_prefix('n') {
                if let (Some(p), Some(port_str)) = (pid, rest.rsplit(':').next()) {
                    if let Ok(port) = port_str.trim().parse::<u16>() {
                        let entry = map.entry(p).or_default();
                        if !entry.contains(&port) {
                            entry.push(port);
                        }
                    }
                }
            }
        }
    }
    map
}

#[cfg(windows)]
fn collect_listening_ports() -> HashMap<u32, Vec<u16>> {
    win_impl::listening_ports()
}

pub struct SpawnOptions<'a> {
    pub cwd: &'a Path,
    /// 可执行文件的绝对路径
    pub bin: &'a Path,
    pub args: &'a [String],
    /// 追加的环境变量（PATH、JAVA_HOME、用户自定义等）
    pub envs: &'a [(String, String)],
    pub log_path: &'a Path,
}

/// 以独立进程组启动项目，输出重定向到日志文件。
pub fn spawn_project(opts: &SpawnOptions<'_>) -> Result<Child, String> {
    let log = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(opts.log_path)
        .map_err(|e| format!("无法打开日志文件 {}: {e}", opts.log_path.display()))?;
    let mut cmd = build_command(opts.bin, opts.args);
    cmd.current_dir(opts.cwd)
        .envs(opts.envs.iter().map(|(k, v)| (k, v)))
        .stdout(Stdio::from(
            log.try_clone()
                .map_err(|e| format!("无法复制日志句柄: {e}"))?,
        ))
        .stderr(Stdio::from(log));
    #[cfg(not(windows))]
    cmd.process_group(0);
    // 独立进程组 + 隐藏控制台窗口：项目进程（含经 cmd /C 启动的 pnpm / mvn）不能弹出黑框
    #[cfg(windows)]
    cmd.creation_flags(win_impl::CREATE_NEW_PROCESS_GROUP | CREATE_NO_WINDOW);
    cmd.spawn()
        .map_err(|e| format!("启动 {} 失败: {e}", opts.bin.display()))
}

pub fn group_alive(pgid: i32) -> bool {
    if pgid <= 0 {
        return false;
    }
    #[cfg(not(windows))]
    {
        Command::new("kill")
            .args(["-0", &format!("-{pgid}")])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
    #[cfg(windows)]
    {
        win_impl::pid_alive(pgid as u32)
    }
}

fn signal_group(pgid: i32, sig: &str) {
    if pgid <= 0 {
        return;
    }
    #[cfg(not(windows))]
    {
        let _ = Command::new("kill").args([sig, &format!("-{pgid}")]).output();
    }
    #[cfg(windows)]
    {
        let _ = win_impl::terminate_pid(pgid as u32, sig == "-KILL");
    }
}

/// 终止进程组；必要时按端口兜底清理属于该项目的残留进程。
pub fn stop_project(pgid: i32, port: Option<u16>, project_path: &str) -> Result<(), String> {
    if !group_alive(pgid) {
        cleanup_port(port, project_path);
        return Ok(());
    }
    signal_group(pgid, "-TERM");
    let deadline = Instant::now() + Duration::from_secs(4);
    while Instant::now() < deadline && group_alive(pgid) {
        std::thread::sleep(Duration::from_millis(150));
    }
    if group_alive(pgid) {
        signal_group(pgid, "-KILL");
        std::thread::sleep(Duration::from_millis(200));
    }
    cleanup_port(port, project_path);
    Ok(())
}

fn cleanup_port(port: Option<u16>, project_path: &str) {
    let Some(port) = port else { return };
    let ports = listening_ports();
    for (pid, listen) in ports {
        if !listen.contains(&port) {
            continue;
        }
        // 只清理命令行确实属于该项目或 Java 服务的进程，避免误杀无关服务
        #[cfg(not(windows))]
        let cmdline = run_output("ps", &["-p", &pid.to_string(), "-o", "command="])
            .unwrap_or_default()
            .trim()
            .to_string();
        #[cfg(windows)]
        let cmdline = win_impl::process_cmdline(pid);
        let owned = cmdline.contains(project_path)
            || cmdline.contains("spring-boot")
            || cmdline.contains("classworlds.launcher")
            || cmdline.contains("vite")
            || cmdline.contains("nuxt");
        if owned {
            let _ = terminate_pid(pid, false);
        }
    }
}

/// 结束一组外部启动的进程：先礼貌终止，超时后强制结束。
pub fn terminate_pids(pids: &[u32]) {
    for pid in pids {
        let _ = terminate_pid(*pid, false);
    }
    let deadline = Instant::now() + Duration::from_secs(4);
    while Instant::now() < deadline && pids.iter().any(|p| pid_alive(*p)) {
        std::thread::sleep(Duration::from_millis(150));
    }
    for pid in pids {
        if pid_alive(*pid) {
            let _ = terminate_pid(*pid, true);
        }
    }
}

/// 读取文件末尾最多 `max_bytes` 字节（从尾部回读，避免大日志全量加载）。
fn read_tail(path: &Path, max_bytes: u64) -> Vec<u8> {
    let Ok(mut file) = fs::File::open(path) else {
        return Vec::new();
    };
    let Ok(len) = file.metadata().map(|m| m.len()) else {
        return Vec::new();
    };
    let read_len = len.min(max_bytes);
    if file.seek(SeekFrom::Start(len - read_len)).is_err() {
        return Vec::new();
    }
    let mut buf = vec![0u8; read_len as usize];
    // 日志在读取期间被重置（重新启动会清空日志）时长度对不上，按没有内容处理
    if file.read_exact(&mut buf).is_err() {
        return Vec::new();
    }
    buf
}

/// 日志末尾的若干字节，供就绪判断和报错提取使用。
pub fn tail_bytes(path: &Path, max_bytes: u64) -> String {
    String::from_utf8_lossy(&read_tail(path, max_bytes)).into_owned()
}

/// 读取日志末尾最多 max_lines 行，并顺带统计尾部总行数及 ERROR / WARN 数量。
pub fn tail_lines_with_stats(path: &Path, max_lines: usize) -> (String, usize, usize, usize) {
    let text = tail_bytes(path, 2 * 1024 * 1024);
    let lines: Vec<&str> = text.lines().collect();
    let total = lines.len();
    let take = max_lines.min(total);
    let shown = &lines[total - take..];
    let mut error_count = 0;
    let mut warn_count = 0;
    for line in shown {
        let upper = line.to_ascii_uppercase();
        if upper.contains("ERROR")
            || upper.contains("FATAL")
            || upper.contains("EXCEPTION")
            || upper.contains("CAUSED BY")
        {
            error_count += 1;
        } else if upper.contains("WARN") || line.contains("警告") {
            warn_count += 1;
        }
    }
    (shown.join("\n"), total, error_count, warn_count)
}

/// 读取日志末尾最多 max_lines 行。
pub fn tail_lines(path: &Path, max_lines: usize) -> String {
    tail_lines_with_stats(path, max_lines).0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(not(windows))]
    #[test]
    fn parse_etime_handles_ps_formats() {
        assert_eq!(parse_etime("05"), Some(5.0));
        assert_eq!(parse_etime("00:05"), Some(5.0));
        assert_eq!(parse_etime("1:05"), Some(65.0));
        assert_eq!(parse_etime("22:27:38"), Some(80858.0));
        assert_eq!(parse_etime("3-16:46:59"), Some(319619.0));
        assert_eq!(parse_etime("abc"), None);
        assert_eq!(parse_etime(""), None);
    }

    #[cfg(not(windows))]
    #[test]
    fn parse_ps_time_handles_all_formats() {
        assert_eq!(parse_ps_time("0:03.50"), 3.5);
        assert_eq!(parse_ps_time("1:23.45"), 83.45);
        assert_eq!(parse_ps_time("1:02:03"), 3723.0);
        assert_eq!(parse_ps_time("1-02:03:04"), 93784.0);
    }

    #[test]
    fn dev_command_filter_matches_launchers_only() {
        assert!(is_dev_command("java -cp app.jar main"));
        assert!(is_dev_command("node ./node_modules/.bin/../vite/bin/vite.js --mode test"));
        assert!(is_dev_command("node /usr/bin/pnpm dev"));
        assert!(!is_dev_command("node scripts/build.js"));
        assert!(!is_dev_command("/bin/zsh -lc ls"));
        assert!(is_excluded("ps -axo pid,command"), "采集命令自身不应进入列表");
    }

    /// 真实进程：父进程 + 子进程在同一进程组，应能采集到启动时间与工作目录。
    #[cfg(not(windows))]
    #[test]
    fn snapshot_collects_start_time_and_cwd() {
        let tmp = std::env::temp_dir().join(format!("qitingtai-proc-{}", std::process::id()));
        fs::create_dir_all(&tmp).unwrap();
        let real_tmp = fs::canonicalize(&tmp).expect("临时目录应存在");
        let script = tmp.join("vite-fake.js");
        fs::write(&script, "setTimeout(() => {}, 8000);\n").unwrap();
        let mut child = Command::new("node")
            .arg(&script)
            .current_dir(&tmp)
            .process_group(0)
            .spawn()
            .expect("启动测试子进程");
        let pid = child.id();
        // 等两次轮询，让快照缓存和 lsof 缓存都建好
        let mut found = None;
        for _ in 0..8 {
            std::thread::sleep(Duration::from_millis(350));
            let snap = snapshot();
            if let Some(s) = snap.samples.iter().find(|s| s.pid == pid) {
                found = Some((s.started_at, s.cwd.clone(), s.pgid, s.is_dev));
                if found.as_ref().is_some_and(|f| f.1.is_some()) {
                    break;
                }
            }
        }
        let _ = child.kill();
        let _ = child.wait();
        let _ = fs::remove_dir_all(&tmp);
        let (started_at, cwd, pgid, is_dev) = found.expect("应采集到测试子进程");
        let elapsed = now_secs().saturating_sub(started_at.expect("应有启动时间"));
        assert!(elapsed <= 10, "启动时间应在 10 秒内，实际 {elapsed}");
        // lsof 返回的是真实路径（/var 是 /private/var 的软链），比较用预先还原的路径
        assert_eq!(cwd.as_deref(), Some(real_tmp.as_path()), "应采集到工作目录");
        assert_eq!(pgid, pid as u32, "测试子进程应是自己的进程组组长");
        assert!(is_dev, "命令行含 vite，应识别为开发进程");
    }

    #[test]
    fn tail_lines_counts_errors_and_warnings() {
        let tmp = std::env::temp_dir().join(format!("qitingtai-log-{}", std::process::id()));
        fs::create_dir_all(&tmp).unwrap();
        let file = tmp.join("app.log");
        fs::write(
            &file,
            "INFO started\nWARN cache miss\nERROR db failed\nDEBUG tick\njava.lang.RuntimeException: boom\n警告：连接超时\n",
        )
        .unwrap();
        let (text, total, errors, warns) = tail_lines_with_stats(&file, 4);
        assert_eq!(total, 6);
        assert_eq!(errors, 2, "ERROR 与 Exception 行都应计入错误");
        assert_eq!(warns, 1, "仅统计展示窗口内的 WARN");
        assert_eq!(text.lines().count(), 4);
        let _ = fs::remove_dir_all(&tmp);
    }

    #[cfg(not(windows))]
    #[test]
    fn list_java_procs_parses_resources() {
        let procs = list_java_procs();
        assert!(!procs.is_empty(), "应能解析到本机 Java 进程");
        for p in procs.iter().filter(|p| p.command.contains("tiejiantou-api")) {
            println!("pid={} cpu={} mem_mb={}", p.pid, p.cpu, p.mem_mb);
            assert!(p.mem_mb > 0, "RSS 应被正确解析");
        }
    }
}
