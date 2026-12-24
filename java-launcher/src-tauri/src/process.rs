//! 本机进程与端口采集、进程组启停。

use crate::node_version;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
#[cfg(not(windows))]
use std::fs::OpenOptions;
#[cfg(not(windows))]
use std::os::unix::fs::PermissionsExt;
#[cfg(not(windows))]
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command};
#[cfg(not(windows))]
use std::process::Stdio;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

#[cfg(windows)]
pub(crate) mod win_impl;

pub const PATH_SEP: char = if cfg!(windows) { ';' } else { ':' };

pub fn home_dir() -> PathBuf {
    let key = if cfg!(windows) { "USERPROFILE" } else { "HOME" };
    std::env::var(key)
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."))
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
        if let Ok(out) = Command::new("zsh").args(["-lic", "printf %s \"$PATH\""]).output() {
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
        if let Ok(out) = Command::new("powershell")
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
        let appdata = std::env::var("APPDATA").map(PathBuf::from).unwrap_or_else(|_| home.join("AppData/Roaming"));
        let local = std::env::var("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(|_| home.join("AppData/Local"));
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
    let exts = ["", ".exe", ".cmd", ".bat"];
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
    #[cfg(not(windows))]
    {
        let _ = force;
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

pub(crate) struct ProcSample {
    pub(crate) pid: u32,
    pub(crate) ppid: u32,
    pub(crate) time_sec: f64,
    pub(crate) rss_kb: u64,
    pub(crate) pcpu: f64,
    pub(crate) command: String,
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

#[cfg(not(windows))]
fn collect_samples() -> Vec<ProcSample> {
    let Some(out) = run_output("ps", &["-axo", "pid,ppid,time,rss,pcpu,command"]) else {
        return Vec::new();
    };
    let samples: Vec<ProcSample> = out
        .lines()
        .skip(1)
        .filter_map(|line| {
            let mut parts = line.split_whitespace();
            let pid: u32 = parts.next()?.parse().ok()?;
            let ppid: u32 = parts.next()?.parse().ok()?;
            let time_sec = parse_ps_time(parts.next()?);
            let rss_kb: u64 = parts.next()?.parse().unwrap_or(0);
            let pcpu: f64 = parts.next()?.parse().unwrap_or(0.0);
            let command = parts.collect::<Vec<_>>().join(" ");
            let lower = command.to_lowercase();
            // 排除命令自身和 IDE 的 jps 调用（IDE 的 JDT.LS 保留，便于观察）
            if lower.contains("ps -axo")
                || lower.contains("java-launcher")
                || lower.contains("sun.tools.jps.jps")
            {
                return None;
            }
            let is_dev = lower.contains("java")
                || lower.contains("mvn")
                || lower.contains("classworlds.launcher")
                || lower.contains("vite")
                || lower.contains("nuxt")
                || lower.contains("pnpm dev")
                || lower.contains("npm run dev");
            if !is_dev {
                return None;
            }
            Some(ProcSample {
                pid,
                ppid,
                time_sec,
                rss_kb,
                pcpu,
                command,
            })
        })
        .collect();
    samples
}

#[cfg(windows)]
fn collect_samples() -> Vec<ProcSample> {
    win_impl::collect_samples()
}

/// 采集本机所有 Java / Maven / 前端开发进程（含实时 CPU、RSS、完整命令行）。
pub fn list_java_procs() -> Vec<JavaProc> {
    let samples = collect_samples();
    let cpu = compute_cpu(&samples);
    samples
        .into_iter()
        .map(|s| JavaProc {
            pid: s.pid,
            ppid: s.ppid,
            cpu: cpu.get(&s.pid).copied().unwrap_or(s.pcpu),
            mem_mb: s.rss_kb / 1024,
            command: s.command,
        })
        .collect()
}

/// 结束单个开发进程（只允许结束列表中可识别的 Java / 前端开发进程）。
pub fn kill_dev_process(pid: u32) -> Result<String, String> {
    if pid <= 1 || pid == std::process::id() {
        return Err("拒绝结束系统或启停台自身进程".into());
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
    #[cfg(not(windows))]
    {
        pid > 1
            && Command::new("kill")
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
    if let Some(out) = run_output("lsof", &["-nP", "-iTCP", "-sTCP:LISTEN", "-F", "pn"]) {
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
    pub bin: &'a str,
    pub args: &'a [String],
    pub log_path: &'a Path,
}

fn resolve_project_bin(bin: &str, cwd: &Path, path: &str) -> Result<PathBuf, String> {
    if bin.starts_with("./") || bin.ends_with("gradlew") || bin.ends_with("gradlew.bat") {
        let candidate = cwd.join(bin);
        if candidate.is_file() {
            return Ok(candidate);
        }
    }
    resolve_bin_with_path(bin, path)
}

/// 以独立进程组启动项目，输出重定向到日志文件。
#[cfg(not(windows))]
pub fn spawn_project(opts: &SpawnOptions<'_>) -> Result<Child, String> {
    let path = node_version::effective_path(opts.cwd)?;
    let bin = resolve_project_bin(opts.bin, opts.cwd, &path)?;
    let log = OpenOptions::new()
        .create(true)
        .append(true)
        .open(opts.log_path)
        .map_err(|e| format!("无法打开日志文件 {}: {e}", opts.log_path.display()))?;
    let mut cmd = Command::new(&bin);
    cmd.current_dir(opts.cwd)
        .args(opts.args)
        .env("PATH", &path)
        .stdout(Stdio::from(
            log.try_clone()
                .map_err(|e| format!("无法复制日志句柄: {e}"))?,
        ))
        .stderr(Stdio::from(log));
    cmd.process_group(0);
    cmd.spawn()
        .map_err(|e| format!("启动 {} 失败: {e}", bin.display()))
}

#[cfg(windows)]
pub fn spawn_project(opts: &SpawnOptions<'_>) -> Result<Child, String> {
    let path = node_version::effective_path(opts.cwd)?;
    let bin = resolve_project_bin(opts.bin, opts.cwd, &path)?;
    win_impl::spawn_child(&bin, opts.cwd, opts.args, &path, opts.log_path)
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

/// 终止进程组；必要时按端口兜底清理属于该项目的残留 Java 进程。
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
            let _ = Command::new("kill").args(["-TERM", &pid.to_string()]).output();
        }
    }
}

/// 读取日志末尾最多 max_lines 行（从文件尾部回读，避免大日志全量加载）。
pub fn tail_lines(path: &Path, max_lines: usize) -> String {
    use std::io::{Read, Seek, SeekFrom};
    let Ok(mut file) = fs::File::open(path) else {
        return String::new();
    };
    let Ok(len) = file.metadata().map(|m| m.len()) else {
        return String::new();
    };
    let read_len = len.min(2 * 1024 * 1024);
    let start = len.saturating_sub(read_len);
    if file.seek(SeekFrom::Start(start)).is_err() {
        return String::new();
    }
    let mut buf = vec![0u8; read_len as usize];
    if file.read_exact(&mut buf).is_err() {
        return String::new();
    }
    let text = String::from_utf8_lossy(&buf);
    let lines: Vec<&str> = text.lines().collect();
    let take = max_lines.min(lines.len());
    lines[lines.len() - take..].join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(not(windows))]
    #[test]
    fn parse_ps_time_handles_all_formats() {
        assert_eq!(parse_ps_time("0:03.50"), 3.5);
        assert_eq!(parse_ps_time("1:23.45"), 83.45);
        assert_eq!(parse_ps_time("1:02:03"), 3723.0);
        assert_eq!(parse_ps_time("1-02:03:04"), 93784.0);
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
