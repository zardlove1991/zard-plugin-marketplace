//! 扫描本机 Java 项目（Maven / Gradle）并推断启动模块与端口。

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

const SKIP_DIRS: &[&str] = &[
    "node_modules",
    "target",
    "build",
    ".git",
    "Library",
    "Applications",
    ".cindy-worktrees",
    ".playwright-mcp",
    ".code-review-graph",
    ".gstack",
    ".mimosa",
    ".workbuddy",
    ".zcode",
    ".zread",
    ".zwork",
    ".v2c",
    "__pycache__",
    "venv",
    ".venv",
];

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredProject {
    pub path: String,
    pub name: String,
    pub build: String,
    pub cwd: String,
    pub command: String,
    pub bin: String,
    pub args: Vec<String>,
    pub port: Option<u16>,
    pub env_modes: Vec<String>,
    pub default_mode: Option<String>,
}

fn is_build_root(dir: &Path) -> Option<&'static str> {
    if dir.join("pom.xml").is_file() {
        return Some("maven");
    }
    if dir.join("build.gradle").is_file() || dir.join("build.gradle.kts").is_file() {
        return Some("gradle");
    }
    let pkg = dir.join("package.json");
    if pkg.is_file() {
        if let Ok(text) = fs::read_to_string(&pkg) {
            let lower = text.to_lowercase();
            let has_vue = lower.contains("\"vue\"")
                || lower.contains("\"nuxt\"")
                || lower.contains("\"@vitejs/plugin-vue\"");
            let has_dev = lower.contains("\"dev\"");
            if has_vue && has_dev {
                return Some("vue");
            }
        }
    }
    None
}

fn detect_vue_port(root: &Path) -> Option<u16> {
    // 1. .env* 里的 VITE_PORT
    if let Ok(entries) = fs::read_dir(root) {
        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if !path.is_file() || !name.starts_with(".env") {
                continue;
            }
            if let Ok(text) = fs::read_to_string(&path) {
                for line in text.lines() {
                    if let Some(rest) = line.trim().strip_prefix("VITE_PORT=") {
                        if let Some(port) = parse_port(rest.trim_start_matches(['\'', '"'])) {
                            return Some(port);
                        }
                    }
                }
            }
        }
    }
    // 2. vite.config.* / nuxt.config.* 中的 port: NNNN
    for name in ["vite.config.ts", "vite.config.js", "vite.config.mts", "nuxt.config.ts"] {
        let path = root.join(name);
        if let Ok(text) = fs::read_to_string(&path) {
            let mut rest = text.as_str();
            while let Some(idx) = rest.find("port:") {
                rest = &rest[idx + 5..];
                let candidate: String = rest
                    .trim_start()
                    .chars()
                    .take_while(|c| c.is_ascii_digit())
                    .collect();
                if let Ok(port) = candidate.parse::<u16>() {
                    if port > 0 {
                        return Some(port);
                    }
                }
            }
        }
    }
    None
}

fn has_main_sources(dir: &Path) -> bool {
    dir.join("src/main").is_dir()
}

fn walk(dir: &Path, depth: u32, max_depth: u32, out: &mut Vec<PathBuf>) {
    if depth > max_depth {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        if name.starts_with('.') || SKIP_DIRS.contains(&name.as_ref()) {
            continue;
        }
        let path = entry.path();
        if path.is_dir() {
            if is_build_root(&path).is_some() {
                out.push(path.clone());
            }
            // 找到构建根后不再往下递归，避免把子模块当成独立项目
            if is_build_root(&path).is_none() {
                walk(&path, depth + 1, max_depth, out);
            }
        }
    }
}

fn pick_module_cwd(root: &Path, build: &str) -> Option<PathBuf> {
    if has_main_sources(root) {
        return Some(root.to_path_buf());
    }
    let mut candidates: Vec<PathBuf> = Vec::new();
    let Ok(entries) = fs::read_dir(root) else {
        return None;
    };
    // Maven 多模块常见形态：模块子目录里还有 pom.xml 或 src/main
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let name = entry.file_name();
        let name = name.to_string_lossy().to_string();
        if name.starts_with('.') || SKIP_DIRS.contains(&name.as_str()) {
            continue;
        }
        if has_main_sources(&path) && (is_build_root(&path).is_some() || build == "maven") {
            candidates.push(path);
        }
    }
    // 优先 server / app / boot / web 这类入口模块
    candidates.sort_by(|a, b| {
        let score = |p: &Path| -> u8 {
            let n = p.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
            if n.contains("server") || n.contains("boot") {
                0
            } else if n.contains("app") || n.contains("web") || n.contains("api") {
                1
            } else {
                2
            }
        };
        score(a).cmp(&score(b)).then_with(|| a.cmp(b))
    });
    candidates.into_iter().next()
}

fn detect_port(root: &Path, cwd: &Path) -> Option<u16> {
    let res_dirs = [cwd.join("src/main/resources"), root.join("src/main/resources")];
    for dir in res_dirs {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        let mut files: Vec<PathBuf> = entries
            .flatten()
            .map(|e| e.path())
            .filter(|p| {
                p.is_file()
                    && (p.extension().is_some_and(|e| e == "yaml" || e == "yml")
                        || p.file_name().is_some_and(|n| n == "application.properties"))
            })
            .collect();
        // 优先 test profile（tiejiantou-api 默认激活 test）
        files.sort_by(|a, b| {
            let rank = |p: &Path| -> u8 {
                let n = p.file_name().unwrap_or_default().to_string_lossy();
                if n.contains("test") {
                    0
                } else if n == "application.yaml" || n == "application.yml" {
                    1
                } else {
                    2
                }
            };
            rank(a).cmp(&rank(b))
        });
        for file in files {
            let Ok(text) = fs::read_to_string(&file) else {
                continue;
            };
            let mut in_server = false;
            for line in text.lines() {
                let trimmed = line.trim();
                if trimmed.starts_with('#') || trimmed.is_empty() {
                    continue;
                }
                if trimmed == "server:" || trimmed.starts_with("server: ") {
                    in_server = true;
                    if let Some(rest) = trimmed.strip_prefix("server:") {
                        if let Some(port) = parse_port(rest) {
                            return Some(port);
                        }
                    }
                    continue;
                }
                if !line.starts_with(' ') && !line.starts_with('\t') {
                    in_server = false;
                }
                if let Some(rest) = trimmed.strip_prefix("server.port") {
                    if let Some(port) = parse_port(rest) {
                        return Some(port);
                    }
                }
                if in_server {
                    if let Some(rest) = trimmed.strip_prefix("port:") {
                        if let Some(port) = parse_port(rest) {
                            return Some(port);
                        }
                    }
                }
            }
        }
    }
    None
}

fn parse_port(rest: &str) -> Option<u16> {
    let rest = rest.trim_start_matches([':', '=', ' ', '\t']);
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse().ok().filter(|p| *p > 0)
}

/// 扫描项目根目录的 .env.<mode> 文件，返回可选环境名（如 test / prod）。
fn detect_env_modes(root: &Path) -> Vec<String> {
    let Ok(entries) = fs::read_dir(root) else {
        return Vec::new();
    };
    let mut modes: Vec<String> = entries
        .flatten()
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().into_owned();
            let mode = name.strip_prefix(".env.")?;
            // 忽略 .env.test.local 这类局部覆盖文件，只列真正的环境名
            if mode.split('.').count() > 1 || !e.path().is_file() {
                return None;
            }
            Some(mode.to_string())
        })
        .collect();
    modes.sort();
    modes.dedup();
    modes
}

/// 从 package.json 的 dev 脚本里读出默认 --mode（如 vite --mode test）。
fn detect_default_mode(root: &Path) -> Option<String> {
    let text = fs::read_to_string(root.join("package.json")).ok()?;
    let idx = text.find("\"dev\"")?;
    let rest = &text[idx..text.len().min(idx + 300)];
    let mode_idx = rest.find("--mode")?;
    let after = rest[mode_idx + 6..].trim_start();
    let end = after
        .find(|c: char| !(c.is_ascii_alphanumeric() || c == '-' || c == '_'))
        .unwrap_or(after.len());
    let mode = &after[..end];
    (!mode.is_empty()).then(|| mode.to_string())
}

/// 按指定环境构造 Vite 启动命令，绕过 dev 脚本里写死的 --mode。
pub fn vue_mode_command(bin: &str, mode: &str) -> (String, Vec<String>, String) {
    match bin {
        "pnpm" => (
            "pnpm".into(),
            vec!["exec".into(), "vite".into(), "--mode".into(), mode.into()],
            format!("pnpm exec vite --mode {mode}"),
        ),
        "yarn" => (
            "yarn".into(),
            vec!["vite".into(), "--mode".into(), mode.into()],
            format!("yarn vite --mode {mode}"),
        ),
        _ => (
            "npm".into(),
            vec!["exec".into(), "--".into(), "vite".into(), "--mode".into(), mode.into()],
            format!("npm exec -- vite --mode {mode}"),
        ),
    }
}

pub fn project_from_path(path: &str) -> Option<DiscoveredProject> {
    let root = PathBuf::from(path);
    if !root.is_dir() {
        return None;
    }
    let build = is_build_root(&root)?;
    let name = root
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string());
    if build == "vue" {
        let (bin, args, command) = if root.join("pnpm-lock.yaml").is_file() {
            ("pnpm".to_string(), vec!["dev".to_string()], "pnpm dev".to_string())
        } else if root.join("yarn.lock").is_file() {
            ("yarn".to_string(), vec!["dev".to_string()], "yarn dev".to_string())
        } else {
            ("npm".to_string(), vec!["run".to_string(), "dev".to_string()], "npm run dev".to_string())
        };
        return Some(DiscoveredProject {
            path: root.to_string_lossy().into_owned(),
            name,
            build: build.to_string(),
            cwd: root.to_string_lossy().into_owned(),
            command,
            bin,
            args,
            port: detect_vue_port(&root),
            env_modes: detect_env_modes(&root),
            default_mode: detect_default_mode(&root),
        });
    }
    let cwd = pick_module_cwd(&root, build)?;
    let port = detect_port(&root, &cwd);
    let (bin, args, command) = match build {
        "maven" => (
            "mvn".to_string(),
            vec!["spring-boot:run".to_string()],
            "mvn spring-boot:run".to_string(),
        ),
        _ => {
            let wrapper_name = if cfg!(windows) { "gradlew.bat" } else { "gradlew" };
            let wrapper = root.join(wrapper_name);
            if wrapper.is_file() {
                (
                    wrapper_name.to_string(),
                    vec!["bootRun".to_string()],
                    format!("{wrapper_name} bootRun"),
                )
            } else {
                (
                    "gradle".to_string(),
                    vec!["bootRun".to_string()],
                    "gradle bootRun".to_string(),
                )
            }
        }
    };
    Some(DiscoveredProject {
        path: root.to_string_lossy().into_owned(),
        name,
        build: build.to_string(),
        cwd: cwd.to_string_lossy().into_owned(),
        command,
        bin,
        args,
        port,
        env_modes: Vec::new(),
        default_mode: None,
    })
}

/// 扫描配置的根目录 + 手动添加的项目路径，按路径去重。
pub fn discover(roots: &[String], extra: &[String]) -> Vec<DiscoveredProject> {
    let mut paths: Vec<PathBuf> = Vec::new();
    for root in roots {
        let base = PathBuf::from(root);
        if base.is_dir() {
            walk(&base, 0, 3, &mut paths);
        }
    }
    for p in extra {
        paths.push(PathBuf::from(p));
    }
    let mut unique: Vec<String> = paths
        .into_iter()
        .map(|p| p.to_string_lossy().into_owned())
        .collect();
    unique.sort();
    unique.dedup();

    unique
        .iter()
        .filter_map(|p| project_from_path(p))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_port_handles_yaml_and_properties() {
        assert_eq!(parse_port(": 51000"), Some(51000));
        assert_eq!(parse_port("=8080 # comment"), Some(8080));
        assert_eq!(parse_port("abc"), None);
    }

    #[test]
    fn detects_maven_multimodule_and_port() {
        let base = std::env::temp_dir().join("java-launcher-test-project");
        let _ = fs::remove_dir_all(&base);
        let module = base.join("demo-server");
        let resources = module.join("src/main/resources");
        fs::create_dir_all(&resources).unwrap();
        fs::write(base.join("pom.xml"), "<project/>").unwrap();
        fs::write(module.join("pom.xml"), "<project/>").unwrap();
        fs::write(
            resources.join("application-test.yaml"),
            "server:\n  port: 51000\n  redis:\n    port: 30790\n",
        )
        .unwrap();

        let p = project_from_path(base.to_str().unwrap()).expect("应识别为 Maven 项目");
        assert_eq!(p.build, "maven");
        assert_eq!(p.port, Some(51000));
        assert_eq!(p.command, "mvn spring-boot:run");
        assert!(p.cwd.ends_with("demo-server"));

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn real_project_smoke() {
        let path = "/Users/songyu/tiejiantou/tiejiantou-api";
        if !Path::new(path).is_dir() {
            return;
        }
        let p = project_from_path(path).expect("应识别 tiejiantou-api");
        println!("cwd={} port={:?} command={}", p.cwd, p.port, p.command);
        assert_eq!(p.port, Some(51000));
        assert!(p.cwd.ends_with("wlclouds-server"));
    }

    #[test]
    fn real_vue_project_smoke() {
        let path = "/Users/songyu/tiejiantou/tiejiantou-web";
        if !Path::new(path).is_dir() {
            return;
        }
        let p = project_from_path(path).expect("应识别 tiejiantou-web");
        println!("vue: cwd={} port={:?} command={}", p.cwd, p.port, p.command);
        assert_eq!(p.build, "vue");
        assert_eq!(p.command, "pnpm dev");
        assert_eq!(p.port, Some(80));
        assert!(p.env_modes.contains(&"test".to_string()));
        assert!(p.env_modes.contains(&"prod".to_string()));
        assert_eq!(p.default_mode.as_deref(), Some("test"));
        let (bin, args, command) = vue_mode_command(&p.bin, "prod");
        assert_eq!(bin, "pnpm");
        assert_eq!(args, vec!["exec", "vite", "--mode", "prod"]);
        assert_eq!(command, "pnpm exec vite --mode prod");
    }
}
