//! 应用内一键更新：从 GitHub Releases 下载当前平台安装包，替换本地应用并重启。

use crate::process::home_dir;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;
use tauri::{AppHandle, Emitter};

const ASSET_PREFIX: &str =
    "https://github.com/zardlove1991/zard-plugin-marketplace/releases/download/";

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgress {
    pub stage: String,
    pub percent: Option<u32>,
    pub message: String,
}

fn emit(app: &AppHandle, stage: &str, percent: Option<u32>, message: &str) {
    let _ = app.emit(
        "update-progress",
        UpdateProgress {
            stage: stage.into(),
            percent,
            message: message.into(),
        },
    );
}

pub fn validate_download_url(url: &str) -> Result<(), String> {
    if !url.starts_with(ASSET_PREFIX) {
        return Err("更新包地址不合法".into());
    }
    #[cfg(target_os = "macos")]
    if !url.ends_with(".dmg") {
        return Err("macOS 更新包应为 .dmg".into());
    }
    #[cfg(target_os = "windows")]
    if !url.ends_with(".exe") {
        return Err("Windows 更新包应为 .exe".into());
    }
    Ok(())
}

fn update_dir() -> PathBuf {
    home_dir()
        .join("Library/Application Support/研控台/updates")
}

fn remote_size(url: &str) -> Option<u64> {
    let out = crate::process::command("curl")
        .args(["-sIL", "--max-time", "20", url])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    String::from_utf8_lossy(&out.stdout)
        .lines()
        .filter(|l| l.to_ascii_lowercase().starts_with("content-length:"))
        .filter_map(|l| l.split(':').nth(1).and_then(|v| v.trim().parse::<u64>().ok()))
        .last()
}

fn download(url: &str, dest: &Path, app: &AppHandle) -> Result<(), String> {
    emit(app, "downloading", Some(0), "正在下载更新包…");
    let total = remote_size(url);
    let mut child = crate::process::command("curl")
        .args(["-fL", "--retry", "2", "--connect-timeout", "15", "-sS", "-o"])
        .arg(dest)
        .arg(url)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("无法启动下载: {e}"))?;

    let mut last_pct = 0;
    loop {
        match child.try_wait() {
            Ok(Some(status)) => {
                if !status.success() {
                    let _ = fs::remove_file(dest);
                    return Err(format!("下载更新包失败（curl 退出码 {:?}）", status.code()));
                }
                break;
            }
            Ok(None) => {
                if let Some(total) = total {
                    let size = fs::metadata(dest).map(|m| m.len()).unwrap_or(0);
                    let pct = ((size as f64 / total as f64) * 100.0).min(99.0) as u32;
                    if pct != last_pct {
                        last_pct = pct;
                        emit(app, "downloading", Some(pct), "正在下载更新包…");
                    }
                }
                std::thread::sleep(Duration::from_millis(250));
            }
            Err(e) => return Err(format!("等待下载失败: {e}")),
        }
    }
    emit(app, "downloading", Some(100), "下载完成");
    Ok(())
}

#[cfg(target_os = "macos")]
fn install_macos(dmg: &Path, app: &AppHandle) -> Result<(), String> {
    emit(app, "installing", None, "正在安装新版本…");
    let dir = update_dir();
    let mount = dir.join("mount");
    let _ = fs::remove_dir_all(&mount);
    fs::create_dir_all(&mount).map_err(|e| format!("创建挂载目录失败: {e}"))?;

    let attached = Command::new("hdiutil")
        .args(["attach", "-nobrowse", "-noautoopen", "-mountpoint"])
        .arg(&mount)
        .arg(dmg)
        .output()
        .map_err(|e| format!("挂载更新包失败: {e}"))?;
    if !attached.status.success() {
        return Err(format!(
            "挂载更新包失败: {}",
            String::from_utf8_lossy(&attached.stderr).trim()
        ));
    }
    let detach = || {
        let _ = Command::new("hdiutil")
            .args(["detach", "-force"])
            .arg(&mount)
            .status();
    };

    let found = fs::read_dir(&mount)
        .ok()
        .and_then(|entries| {
            entries
                .flatten()
                .map(|e| e.path())
                .find(|p| p.extension().is_some_and(|ext| ext == "app"))
        })
        .ok_or_else(|| "更新包中没有找到 .app 应用".to_string())?;

    let target = PathBuf::from("/Applications/研控台.app");
    let backup = dir.join("研控台.old.app");
    let _ = fs::remove_dir_all(&backup);
    if target.exists() {
        let moved = Command::new("mv").arg(&target).arg(&backup).status();
        if !moved.is_ok_and(|s| s.success()) {
            detach();
            return Err("无法备份旧版应用，请检查 /Applications 权限".into());
        }
    }
    let copied = Command::new("ditto").arg(&found).arg(&target).status();
    if !copied.is_ok_and(|s| s.success()) {
        if backup.exists() {
            let _ = Command::new("mv").arg(&backup).arg(&target).status();
        }
        detach();
        return Err("安装失败，已回滚到旧版本".into());
    }
    detach();
    let _ = fs::remove_dir_all(&backup);
    let _ = fs::remove_file(dmg);
    Ok(())
}

#[cfg(target_os = "windows")]
fn install_windows(exe: &Path, app: &AppHandle) -> Result<(), String> {
    emit(app, "installing", None, "正在启动安装程序…");
    Command::new(exe)
        .spawn()
        .map_err(|e| format!("启动安装程序失败: {e}"))?;
    Ok(())
}

#[cfg(target_os = "macos")]
fn relaunch() {
    let _ = Command::new("open")
        .args(["-n", "/Applications/研控台.app"])
        .spawn();
}

fn run_update(app: &AppHandle, url: &str) -> Result<(), String> {
    let dir = update_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("创建更新目录失败: {e}"))?;
    let file_name = url.rsplit('/').next().unwrap_or("update");
    let dest = dir.join(file_name);
    let _ = fs::remove_file(&dest);
    download(url, &dest, app)?;
    #[cfg(target_os = "macos")]
    install_macos(&dest, app)?;
    #[cfg(target_os = "windows")]
    install_windows(&dest, app)?;
    Ok(())
}

#[tauri::command]
pub fn app_install_update(app: AppHandle, download_url: String) -> Result<(), String> {
    validate_download_url(&download_url)?;
    std::thread::spawn(move || {
        match run_update(&app, &download_url) {
            Ok(()) => {
                #[cfg(target_os = "macos")]
                {
                    emit(&app, "done", Some(100), "安装完成，正在重启研控台…");
                    std::thread::sleep(Duration::from_millis(600));
                    relaunch();
                    app.exit(0);
                }
                #[cfg(target_os = "windows")]
                {
                    emit(&app, "done", Some(100), "安装程序已启动，请按提示完成后重新打开");
                }
            }
            Err(e) => emit(&app, "error", None, &e),
        }
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_github_release_asset_url() {
        assert!(validate_download_url(
            "https://github.com/zardlove1991/zard-plugin-marketplace/releases/download/yankongtai-v0.1.2/研控台_0.1.2_aarch64.dmg"
        )
        .is_ok());
        assert!(validate_download_url("https://evil.example.com/a.dmg").is_err());
        #[cfg(target_os = "macos")]
        assert!(validate_download_url(
            "https://github.com/zardlove1991/zard-plugin-marketplace/releases/download/yankongtai-v0.1.2/a.exe"
        )
        .is_err());
    }
}
