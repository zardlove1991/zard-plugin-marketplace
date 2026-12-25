//! 每个项目的持久化启动配置与分组，存放在数据目录 config.json。

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct LaunchOverrides {
    /// Java：传给 JVM 的参数（-Xmx512m -Dserver.port=8081 这类）
    pub jvm_args: Option<String>,
    /// Java：main 参数
    pub program_args: Option<String>,
    /// Spring profile（test / prod / local 等）
    pub profile: Option<String>,
    /// 自定义启动命令；设置后完全替代默认命令
    pub custom_command: Option<String>,
    /// 额外环境变量，KEY=VALUE 每行一个的原文
    pub env_vars: Option<String>,
    /// 指定 JDK 大版本号（8 / 11 / 17…）
    pub jdk_major: Option<u32>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectGroup {
    pub name: String,
    /// 组内项目路径，按启动顺序排列
    pub paths: Vec<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct StoredConfig {
    pub scan_roots: Vec<String>,
    pub extra_projects: Vec<String>,
    pub env_modes: HashMap<String, String>,
    pub overrides: HashMap<String, LaunchOverrides>,
    pub groups: Vec<ProjectGroup>,
    /// 退出事件是否发系统通知
    pub notify_on_exit: bool,
    /// 长时间运行的提醒阈值（小时），0 表示不提醒
    pub long_run_hours: u32,
    /// 云效个人访问令牌；留空时自动读取 ~/.codebuddy/mcp.json 中的本地云效 MCP 配置
    pub yunxiao_token: Option<String>,
    /// 云效组织 ID
    pub yunxiao_org_id: String,
    /// 云效项目 ID
    pub yunxiao_space_id: String,
    /// Jenkins 连接覆盖；留空时自动读取本地 Jenkins MCP 配置
    pub jenkins_url: Option<String>,
    pub jenkins_username: Option<String>,
    pub jenkins_token: Option<String>,
    /// 打开项目目录使用的编辑器：default / cursor / vscode / idea / webstorm / sublime，或自定义可执行文件路径
    pub editor: Option<String>,
}

impl Default for StoredConfig {
    fn default() -> Self {
        let home = crate::process::home_dir().to_string_lossy().into_owned();
        Self {
            scan_roots: vec![home],
            extra_projects: Vec::new(),
            env_modes: HashMap::new(),
            overrides: HashMap::new(),
            groups: Vec::new(),
            notify_on_exit: true,
            long_run_hours: 24,
            yunxiao_token: None,
            yunxiao_org_id: String::new(),
            yunxiao_space_id: String::new(),
            jenkins_url: None,
            jenkins_username: None,
            jenkins_token: None,
            editor: None,
        }
    }
}

pub struct ConfigStore {
    path: PathBuf,
}

impl ConfigStore {
    pub fn new(data_dir: &Path) -> Self {
        Self {
            path: data_dir.join("config.json"),
        }
    }

    pub fn load(&self) -> StoredConfig {
        let Ok(text) = fs::read_to_string(&self.path) else {
            return StoredConfig::default();
        };
        serde_json::from_str(&text).unwrap_or_default()
    }

    pub fn save(&self, cfg: &StoredConfig) -> Result<(), String> {
        if let Some(parent) = self.path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("无法创建配置目录: {e}"))?;
        }
        let text = serde_json::to_string_pretty(cfg).map_err(|e| format!("配置序列化失败: {e}"))?;
        fs::write(&self.path, text).map_err(|e| format!("无法保存配置: {e}"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips_config_with_overrides_and_groups() {
        let dir = std::env::temp_dir().join(format!("qitingtai-cfg-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let store = ConfigStore::new(&dir);
        let mut cfg = StoredConfig::default();
        cfg.scan_roots = vec!["/tmp".into()];
        cfg.overrides.insert(
            "/proj/api".into(),
            LaunchOverrides {
                jvm_args: Some("-Xmx1g -Dserver.port=8081".into()),
                program_args: Some("--debug".into()),
                profile: Some("test".into()),
                custom_command: None,
                env_vars: Some("FOO=bar".into()),
                jdk_major: Some(8),
            },
        );
        cfg.groups.push(ProjectGroup {
            name: "联调".into(),
            paths: vec!["/proj/api".into(), "/proj/web".into()],
        });
        cfg.notify_on_exit = false;
        cfg.long_run_hours = 8;
        store.save(&cfg).unwrap();
        let loaded = store.load();
        assert_eq!(loaded.scan_roots, vec!["/tmp"]);
        let ov = loaded.overrides.get("/proj/api").unwrap();
        assert_eq!(ov.jvm_args.as_deref(), Some("-Xmx1g -Dserver.port=8081"));
        assert_eq!(ov.jdk_major, Some(8));
        assert_eq!(loaded.groups.len(), 1);
        assert_eq!(loaded.groups[0].paths, vec!["/proj/api", "/proj/web"]);
        assert!(!loaded.notify_on_exit);
        assert_eq!(loaded.long_run_hours, 8);
        let _ = fs::remove_dir_all(&dir);
    }

    /// 旧版 config.json（只有 scanRoots / extraProjects / envModes）应能无损读取。
    #[test]
    fn loads_legacy_config() {
        let dir = std::env::temp_dir().join(format!("qitingtai-cfg-legacy-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(
            dir.join("config.json"),
            r#"{"scanRoots":["/a"],"extraProjects":["/b"],"envModes":{"/b":"prod"}}"#,
        )
        .unwrap();
        let cfg = ConfigStore::new(&dir).load();
        assert_eq!(cfg.scan_roots, vec!["/a"]);
        assert_eq!(cfg.extra_projects, vec!["/b"]);
        assert_eq!(cfg.env_modes.get("/b").map(String::as_str), Some("prod"));
        assert!(cfg.groups.is_empty());
        assert!(cfg.notify_on_exit, "缺省开启退出通知");
        let _ = fs::remove_dir_all(&dir);
    }
}
