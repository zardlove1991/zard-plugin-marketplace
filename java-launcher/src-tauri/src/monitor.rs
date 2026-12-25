//! 项目进程监控：启动就绪确认、意外退出检测与报错提取。

use serde::Serialize;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

/// 发给前端的运行事件。
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum RunEvent {
    /// 启动后确认就绪（端口开始监听 / 日志出现就绪标志 / 存活超过宽限期）
    Ready {
        path: String,
        name: String,
        port: Option<u16>,
    },
    /// 进程退出。startup_failed = 拉起后从未就绪就退出
    Exited {
        path: String,
        name: String,
        startup_failed: bool,
        reason: Option<String>,
    },
    /// 运行超过阈值提醒
    LongRun {
        path: String,
        name: String,
        hours: u32,
    },
}

#[derive(Clone, Debug)]
pub struct Monitored {
    pub path: String,
    pub name: String,
    pub pid: u32,
    pub pgid: i32,
    /// 本应用启动的时刻（Unix 秒）
    pub started_at: u64,
    pub log_path: PathBuf,
    pub port: Option<u16>,
    pub ready: bool,
    pub ready_at: Option<u64>,
    /// 就绪宽限期：超过后视为就绪（Maven 下载依赖等场景）
    pub grace_secs: u64,
    /// 正在主动停止，此时退出不算意外
    pub stopping: bool,
}

#[derive(Default)]
pub struct MonitorState {
    pub monitored: Mutex<HashMap<String, Monitored>>,
    /// 已发过长时间运行提醒的小时数
    pub notified_hours: Mutex<HashMap<String, u32>>,
}

pub static WATCHER_RUNNING: AtomicBool = AtomicBool::new(false);

/// 日志中的就绪标志。
fn ready_patterns() -> [&'static str; 8] {
    [
        "Started ",             // Spring: Started WlcloudsServerApplication in 12.3 seconds
        "Tomcat started on",    // Spring Boot 2.x
        "Jetty started",        //
        "LiveReload server",    // vite 老版
        "ready in",             // vite: ready in 342 ms
        "Local:",               // vite: Local: http://localhost:80/
        "running at",           // nuxt
        "listening on",         // 通用
    ]
}

pub fn log_looks_ready(log: &str) -> bool {
    let tail = if log.len() > 64 * 1024 {
        &log[log.len() - 64 * 1024..]
    } else {
        log
    };
    ready_patterns().iter().any(|p| tail.contains(p))
}

/// 从退出前的日志里提取人能看懂的失败原因。
pub fn extract_failure_reason(log: &str) -> Option<String> {
    let needles: [&str; 10] = [
        "APPLICATION FAILED TO START",
        "BUILD FAILURE",
        "Web server failed to start. Port",
        "was already in use",
        "EADDRINUSE",
        "Command failed with exit code",
        "error Command failed",
        "Exception",
        "ERROR",
        "error:",
    ];
    let tail = if log.len() > 256 * 1024 {
        &log[log.len() - 256 * 1024..]
    } else {
        log
    };
    let lines: Vec<&str> = tail.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
    // 从后往前找第一个命中行，连同其后最多 4 行一起返回
    for i in (0..lines.len()).rev() {
        let hit = needles.iter().find(|n| lines[i].contains(*n));
        if let Some(n) = hit {
            let take = lines.len().min(i + 5);
            let joined = lines[i..take].join("\n");
            let mut out = if joined.len() > 500 {
                format!("{}…", &joined[..joined.floor_char_boundary(500)])
            } else {
                joined
            };
            if !out.contains(n) {
                out = format!("{n}\n{out}");
            }
            return Some(out);
        }
    }
    None
}

/// 单个被跟踪进程的一次巡检结果。
#[derive(Debug, PartialEq)]
pub enum Verdict {
    /// 还活着且尚未确认就绪
    Starting,
    /// 刚刚就绪（本次巡检确认）
    JustReady { port: Option<u16> },
    /// 活着且已就绪
    Running,
    /// 进程没了
    Exited { startup_failed: bool, reason: Option<String> },
}

/// 纯逻辑：结合存活状态、端口监听、日志内容与宽限期给出判定。
pub fn evaluate(
    alive: bool,
    ready_before: bool,
    port_now_listening: bool,
    log: &str,
    started_at: u64,
    now: u64,
    grace_secs: u64,
) -> Verdict {
    if !alive {
        return Verdict::Exited {
            startup_failed: !ready_before,
            reason: extract_failure_reason(log),
        };
    }
    if ready_before {
        return Verdict::Running;
    }
    let uptime = now.saturating_sub(started_at);
    if port_now_listening || log_looks_ready(log) || uptime >= grace_secs {
        return Verdict::JustReady { port: None };
    }
    Verdict::Starting
}

/// 长时间运行提醒：返回本次应提醒的小时数（0 = 不提醒）。
pub fn long_run_due(
    path: &str,
    started_at: u64,
    now: u64,
    threshold_hours: u32,
    notified: &mut HashMap<String, u32>,
) -> Option<u32> {
    if threshold_hours == 0 {
        return None;
    }
    let hours = ((now.saturating_sub(started_at)) / 3600) as u32;
    if hours < threshold_hours {
        return None;
    }
    let last = notified.get(path).copied().unwrap_or(0);
    if hours >= threshold_hours && hours > last {
        notified.insert(path.to_string(), hours);
        return Some(hours);
    }
    None
}

pub type SharedMonitor = Arc<MonitorState>;

pub fn shared() -> SharedMonitor {
    static STATE: std::sync::OnceLock<SharedMonitor> = std::sync::OnceLock::new();
    STATE.get_or_init(|| Arc::new(MonitorState::default())).clone()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn started(minutes_ago: u64) -> u64 {
        1_800_000_000 - minutes_ago * 60
    }

    #[test]
    fn ready_by_log_and_port_and_grace() {
        let now = started(0);
        // vite 日志就绪标志
        assert!(matches!(
            evaluate(true, false, false, "  VITE v5 ready in 342 ms", started(1), now, 90),
            Verdict::JustReady { .. }
        ));
        // 端口监听
        assert!(matches!(
            evaluate(true, false, true, "", started(1), now, 90),
            Verdict::JustReady { .. }
        ));
        // Spring 就绪
        assert!(matches!(
            evaluate(true, false, false, "2026-12-25 10:00:00 INFO Started DemoApplication in 8.2 seconds", started(1), now, 90),
            Verdict::JustReady { .. }
        ));
        // 还没就绪
        assert_eq!(
            evaluate(true, false, false, "downloading...", started(1), now, 90),
            Verdict::Starting
        );
        // 超过宽限期按就绪处理
        assert!(matches!(
            evaluate(true, false, false, "nothing here", started(2), started(0), 90),
            Verdict::JustReady { .. }
        ));
        // 已就绪后保持 Running
        assert_eq!(evaluate(true, true, true, "", started(1), now, 90), Verdict::Running);
    }

    #[test]
    fn exit_distinguishes_startup_failure_and_reason() {
        // 端口占用报错
        let log = "Description:\nWeb server failed to start. Port 51000 was already in use\nAction: identify and stop";
        match evaluate(false, false, false, log, started(1), started(0), 90) {
            Verdict::Exited { startup_failed, reason } => {
                assert!(startup_failed);
                assert!(reason.unwrap().contains("Port 51000 was already in use"));
            }
            v => panic!("应为 Exited：{v:?}"),
        }
        // 已就绪后退出不算启动失败
        match evaluate(false, true, false, "killed", started(1), started(0), 90) {
            Verdict::Exited { startup_failed, reason } => {
                assert!(!startup_failed);
                assert_eq!(reason, None);
            }
            v => panic!("应为 Exited：{v:?}"),
        }
        // Maven 构建失败
        let mvn = "[ERROR] Failed to execute goal ... maven-compiler-plugin\n[INFO] BUILD FAILURE\n[INFO] Total time: 12 s";
        match evaluate(false, false, false, mvn, started(1), started(0), 90) {
            Verdict::Exited { reason, .. } => assert!(reason.unwrap().contains("BUILD FAILURE")),
            v => panic!("应为 Exited：{v:?}"),
        }
    }

    #[test]
    fn long_run_reminds_once_per_hour_mark() {
        let mut notified = HashMap::new();
        let start = 1_000_000u64;
        assert_eq!(long_run_due("/a", start, start + 23 * 3600, 24, &mut notified), None);
        assert_eq!(long_run_due("/a", start, start + 24 * 3600, 24, &mut notified), Some(24));
        assert_eq!(long_run_due("/a", start, start + 24 * 3600 + 600, 24, &mut notified), None, "同一小时内不重复");
        assert_eq!(long_run_due("/a", start, start + 25 * 3600, 24, &mut notified), Some(25));
        assert_eq!(long_run_due("/b", start, start + 48 * 3600, 0, &mut notified), None, "阈值为 0 表示关闭");
    }
}
