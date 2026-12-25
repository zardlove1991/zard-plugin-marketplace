//! Windows 平台实现：进程/端口采集、进程树终止、系统 shell 集成。

use std::collections::HashMap;
use std::path::Path;
use std::process::Command;

use crate::process::ProcSample;

/// 与 Windows API 的 CREATE_NEW_PROCESS_GROUP 对应，让项目进程成为独立的控制台进程组。
pub const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;

/// 控制台默认按系统代码页输出，中文路径会变成乱码；统一改成 UTF-8 再由 Rust 按 UTF-8 解析。
const UTF8_OUTPUT: &str = "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ";

/// 通过 PowerShell 采集全部有命令行的进程（PID、PPID、启动时间、累计 CPU 秒、RSS KB、命令行）。
/// 开发进程的筛选由 Rust 侧统一完成，这样进程树统计不会断在 cmd.exe 这类中间进程上。
pub fn collect_samples() -> Vec<ProcSample> {
    let ps = [
        UTF8_OUTPUT,
        "Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate,KernelModeTime,UserModeTime,WorkingSetSize,CommandLine",
        "| Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine } | ForEach-Object {",
        "'{0}|{1}|{2}|{3}|{4}|{5}' -f $_.ProcessId, $_.ParentProcessId,",
        "([DateTimeOffset]$_.CreationDate).ToUnixTimeSeconds(),",
        "((([double]($_.KernelModeTime + $_.UserModeTime)) / 10000000).ToString('0.###', [Globalization.CultureInfo]::InvariantCulture)),",
        "[math]::Round($_.WorkingSetSize / 1024),",
        "($_.CommandLine -replace '[\\r\\n]', ' ') }",
    ]
    .join(" ");
    let Ok(out) = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", &ps])
        .output()
    else {
        return Vec::new();
    };
    if !out.status.success() {
        return Vec::new();
    }
    String::from_utf8_lossy(&out.stdout)
        .lines()
        .filter_map(|line| {
            let mut parts = line.splitn(6, '|');
            let pid: u32 = parts.next()?.trim().parse().ok()?;
            let ppid: u32 = parts.next()?.trim().parse().ok()?;
            let started_at: u64 = parts.next()?.trim().parse().ok()?;
            let time_sec: f64 = parts.next()?.trim().parse().unwrap_or(0.0);
            let rss_kb: u64 = parts.next()?.trim().parse().unwrap_or(0);
            let command = parts.next()?.trim().to_string();
            let is_dev = crate::process::classify(&command)?;
            Some(ProcSample {
                pid,
                ppid,
                // Windows 没有进程组，归属关系通过父子进程链判断
                pgid: 0,
                started_at: Some(started_at),
                time_sec,
                rss_kb,
                pcpu: 0.0,
                command,
                cwd: None,
                is_dev,
            })
        })
        .collect()
}

/// 监听中的 TCP 端口（netstat 输出语言无关，按列结构解析）。
pub fn listening_ports() -> HashMap<u32, Vec<u16>> {
    let mut map: HashMap<u32, Vec<u16>> = HashMap::new();
    let Ok(out) = Command::new("netstat")
        .args(["-ano", "-p", "TCP"])
        .output()
    else {
        return map;
    };
    if !out.status.success() {
        return map;
    }
    for line in String::from_utf8_lossy(&out.stdout).lines().skip(4) {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.len() < 5 || !parts[1].contains(':') {
            continue;
        }
        if !parts[3].eq_ignore_ascii_case("LISTENING") && !parts[3].contains("监听") {
            continue;
        }
        let Ok(port) = parts[1].rsplit(':').next().unwrap_or("").parse::<u16>() else {
            continue;
        };
        let Ok(pid) = parts[4].parse::<u32>() else {
            continue;
        };
        let entry = map.entry(pid).or_default();
        if !entry.contains(&port) {
            entry.push(port);
        }
    }
    map
}

/// cmd / .bat 脚本需经 cmd.exe 执行，否则 CreateProcess 会失败。
pub fn build_command(bin: &Path, args: &[String]) -> Command {
    let ext = bin
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if ext == "cmd" || ext == "bat" {
        let mut cmd = Command::new("cmd");
        cmd.arg("/C").arg(bin).args(args);
        cmd
    } else {
        let mut cmd = Command::new(bin);
        cmd.args(args);
        cmd
    }
}

pub fn pid_alive(pid: u32) -> bool {
    if pid <= 1 {
        return false;
    }
    let needle = pid.to_string();
    Command::new("tasklist")
        .args(["/FI", &format!("PID eq {pid}"), "/NH"])
        .output()
        .map(|o| {
            String::from_utf8_lossy(&o.stdout)
                .lines()
                .any(|l| l.split_whitespace().next() == Some(needle.as_str()))
        })
        .unwrap_or(false)
}

pub fn terminate_pid(pid: u32, force: bool) -> bool {
    let mut cmd = Command::new("taskkill");
    cmd.args(["/PID", &pid.to_string(), "/T"]);
    if force {
        cmd.arg("/F");
    }
    cmd.output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

pub fn process_cmdline(pid: u32) -> String {
    let ps = format!(
        "{UTF8_OUTPUT}(Get-CimInstance Win32_Process -Property CommandLine -Filter \"ProcessId={pid}\").CommandLine"
    );
    Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", &ps])
        .output()
        .ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_default()
}

pub fn open_url(url: &str) -> Result<(), String> {
    Command::new("cmd")
        .args(["/C", "start", "", url])
        .status()
        .map_err(|e| format!("打开浏览器失败: {e}"))?;
    Ok(())
}

pub fn reveal_file(path: &str) -> Result<(), String> {
    Command::new("explorer")
        .arg(format!("/select,{path}"))
        .status()
        .map_err(|e| format!("打开资源管理器失败: {e}"))?;
    Ok(())
}

pub fn pick_dir() -> Result<Option<String>, String> {
    // 使用 Windows 自带的 .NET FolderBrowserDialog，无需额外依赖
    let ps = concat!(
        "Add-Type -AssemblyName System.Windows.Forms; ",
        "$d = New-Object System.Windows.Forms.FolderBrowserDialog; ",
        "$d.Description = '选择项目根目录'; ",
        "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { $d.SelectedPath } else { '' }"
    );
    let out = Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", ps])
        .output()
        .map_err(|e| format!("无法打开目录选择框: {e}"))?;
    if !out.status.success() {
        return Err("目录选择失败".into());
    }
    let path = String::from_utf8_lossy(&out.stdout).trim().to_string();
    Ok((!path.is_empty()).then_some(path))
}
