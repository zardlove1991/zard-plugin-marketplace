//! 扫描本机 Java / 前端项目，推断每个可启动模块的启动命令、端口与配置。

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
    "Downloads",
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
    /// 模块目录（唯一标识；仓库有多个模块时各不相同）
    pub path: String,
    /// 仓库根目录（pom / package.json 所在），同仓库的所有模块相同
    pub project_root: String,
    /// 仓库下可启动模块总数；>1 时模块名带仓库前缀展示
    pub repo_module_count: usize,
    pub name: String,
    /// 内部启动管线类别：maven / gradle / vue（所有前端项目共用）
    pub build: String,
    /// 具体前端框架：vue / nuxt / react / next / uni-app / node；Java 模块为 maven / gradle
    pub framework: String,
    pub cwd: String,
    pub command: String,
    pub bin: String,
    pub args: Vec<String>,
    pub port: Option<u16>,
    /// 仓库根下按字母序的可启动模块路径
    pub modules: Vec<String>,
    /// 该模块是否带 spring-boot 插件（Maven）或 bootRun 任务（Gradle）
    pub boot_module: bool,
    /// Spring profile 列表（来自 application-{profile}.yml）
    pub profiles: Vec<String>,
    /// application.yaml 里 spring.profiles.active 的默认值
    pub default_profile: Option<String>,
    pub env_modes: Vec<String>,
    pub default_mode: Option<String>,
}

fn pom_text(dir: &Path) -> Option<String> {
    fs::read_to_string(dir.join("pom.xml")).ok()
}

fn gradle_file(dir: &Path) -> Option<PathBuf> {
    for name in ["build.gradle", "build.gradle.kts"] {
        let p = dir.join(name);
        if p.is_file() {
            return Some(p);
        }
    }
    None
}

fn has_spring_boot_plugin(pom: &str) -> bool {
    pom.contains("spring-boot-maven-plugin")
}

fn has_boot_run_task(dir: &Path) -> bool {
    gradle_file(dir)
        .and_then(|p| fs::read_to_string(p).ok())
        .map(|t| t.contains("org.springframework.boot") || t.contains("bootRun"))
        .unwrap_or(false)
}

/// HarmonyOS / OpenHarmony 工程使用 hvigor / ohpm，不是 Java/Gradle 项目。
fn is_harmonyos_dir(dir: &Path) -> bool {
    [
        "build-profile.json5",
        "oh-package.json5",
        "hvigorfile.ts",
        "hvigorfile.js",
    ]
    .iter()
    .any(|name| dir.join(name).is_file())
}

/// Gradle 脚本是否声明了 Java / Kotlin JVM / Spring Boot 插件。
/// 仅凭存在 build.gradle 不能判定为 Java 项目：HarmonyOS 等示例仓库也带 Gradle 脚本。
fn has_java_gradle_plugin(text: &str) -> bool {
    const TOKENS: &[&str] = &[
        "org.springframework.boot",
        "bootRun",
        "id 'java'",
        "id \"java\"",
        "id(\"java\")",
        "id 'java-library'",
        "id \"java-library\"",
        "id(\"java-library\")",
        "apply plugin: 'java'",
        "apply plugin: \"java\"",
        "apply plugin: 'java-library'",
        "apply plugin: \"java-library\"",
        "org.jetbrains.kotlin.jvm",
        "kotlin(\"jvm\")",
    ];
    TOKENS.iter().any(|token| text.contains(token))
}

fn is_java_gradle_root(dir: &Path) -> bool {
    if gradle_file(dir)
        .and_then(|p| fs::read_to_string(p).ok())
        .is_some_and(|t| has_java_gradle_plugin(&t))
    {
        return true;
    }
    // 多模块根可能把插件声明放在子模块里，检查一层子目录
    if dir.join("settings.gradle").is_file() || dir.join("settings.gradle.kts").is_file() {
        if let Ok(entries) = fs::read_dir(dir) {
            for entry in entries.flatten() {
                let child = entry.path();
                if !child.is_dir() || is_harmonyos_dir(&child) {
                    continue;
                }
                if gradle_file(&child)
                    .and_then(|p| fs::read_to_string(p).ok())
                    .is_some_and(|t| has_java_gradle_plugin(&t))
                {
                    return true;
                }
            }
        }
    }
    false
}

fn package_json(root: &Path) -> Option<serde_json::Value> {
    fs::read_to_string(root.join("package.json"))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
}

fn dependency_names(json: &serde_json::Value, section: &str) -> Vec<String> {
    json.get(section)
        .and_then(|v| v.as_object())
        .map(|m| m.keys().cloned().collect())
        .unwrap_or_default()
}

fn all_dependencies(json: &serde_json::Value) -> Vec<String> {
    ["dependencies", "devDependencies", "peerDependencies"]
        .iter()
        .flat_map(|s| dependency_names(json, s))
        .collect()
}

fn scripts(json: &serde_json::Value) -> Option<&serde_json::Map<String, serde_json::Value>> {
    json.get("scripts").and_then(|v| v.as_object())
}

/// 从 package.json 的依赖与脚本推断前端框架；无法识别时返回 None。
fn detect_framework(json: &serde_json::Value) -> Option<&'static str> {
    let deps = all_dependencies(json);
    let has = |name: &str| deps.iter().any(|d| d == name);
    let scripts = scripts(json);
    let has_script = |name: &str| scripts.is_some_and(|s| s.contains_key(name));
    if has("@dcloudio/uni-app") || has("@dcloudio/vite-plugin-uni") {
        Some("uni-app")
    } else if has("nuxt") || has("nuxt3") {
        Some("nuxt")
    } else if has("next") {
        Some("next")
    } else if has("vue") || has("@vitejs/plugin-vue") {
        Some("vue")
    } else if has("react") || has("react-dom") || has("@vitejs/plugin-react") {
        Some("react")
    } else if has_script("dev")
        || has_script("start")
        || has("vite")
        || has("webpack")
        || has("express")
        || has("koa")
        || has("fastify")
        || has("@nestjs/core")
        || has("nodemon")
    {
        Some("node")
    } else {
        None
    }
}

fn is_build_root(dir: &Path) -> Option<&'static str> {
    if is_harmonyos_dir(dir) {
        return None;
    }
    if dir.join("pom.xml").is_file() {
        return Some("maven");
    }
    if is_java_gradle_root(dir) {
        return Some("gradle");
    }
    let pkg = dir.join("package.json");
    if pkg.is_file() {
        if let Some(json) = package_json(dir) {
            let scripts = scripts(&json);
            let runnable = scripts.is_some_and(|s| {
                s.contains_key("dev") || s.contains_key("start") || s.contains_key("dev:h5")
            });
            if detect_framework(&json).is_some() && runnable {
                // 所有前端项目沿用同一套 Node 启动管线，具体框架放在 framework 字段
                return Some("vue");
            }
        }
    }
    None
}

fn detect_frontend_port(root: &Path) -> Option<u16> {
    // 1. .env* 里的 VITE_PORT / PORT / NUXT_PORT / UNI_PORT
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
                    for key in ["VITE_PORT=", "PORT=", "NUXT_PORT=", "UNI_PORT="] {
                        if let Some(rest) = line.trim().strip_prefix(key) {
                            if let Some(port) = parse_port(rest.trim_start_matches(['\'', '"'])) {
                                return Some(port);
                            }
                        }
                    }
                }
            }
        }
    }
    // 2. vite.config.* / nuxt.config.* / uni.config.* 中的 port: NNNN
    for name in [
        "vite.config.ts",
        "vite.config.js",
        "vite.config.mts",
        "nuxt.config.ts",
        "nuxt.config.js",
        "uni.config.ts",
    ] {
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
            if is_harmonyos_dir(&path) {
                continue;
            }
            // 找到构建根后不再往下递归，避免把仓库内部的子模块当成独立项目
            if is_build_root(&path).is_some() {
                out.push(path.clone());
            } else {
                walk(&path, depth + 1, max_depth, out);
            }
        }
    }
}

/// 仓库根下的可启动模块：带 src/main 且自身有构建文件，或（Maven 父 pom packaging=pom 时）有 src/main 的子目录。
fn module_dirs(root: &Path, build: &str) -> Vec<PathBuf> {
    let mut out = Vec::new();
    let root_pom = if build == "maven" { pom_text(root) } else { None };
    let root_is_aggregator = root_pom
        .as_deref()
        .is_some_and(|t| t.contains("<packaging>pom</packaging>"));
    if has_main_sources(root) {
        let boot = match build {
            "maven" => root_pom.as_deref().is_some_and(has_spring_boot_plugin),
            "gradle" => has_boot_run_task(root),
            _ => false,
        };
        if !root_is_aggregator || boot {
            out.push(root.to_path_buf());
        }
    }
    let Ok(entries) = fs::read_dir(root) else {
        return out;
    };
    let mut children: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| {
            p.is_dir()
                && !p
                    .file_name()
                    .is_some_and(|n| {
                        let n = n.to_string_lossy();
                        n.starts_with('.') || SKIP_DIRS.contains(&n.as_ref())
                    })
                    && !is_harmonyos_dir(&p)
        })
        .collect();
    children.sort();
    for child in children {
        if !has_main_sources(&child) {
            continue;
        }
        match build {
            "maven" => {
                // 子目录有自己的 pom 才算 Maven 模块
                if pom_text(&child).is_some() {
                    out.push(child);
                }
            }
            "gradle" => {
                if gradle_file(&child).is_some() || has_boot_run_task(&child) {
                    out.push(child);
                }
            }
            _ => {}
        }
    }
    out
}

/// application{.yaml,.yml,.properties}[-profile] 里的 server 端口；优先看选中 profile 的文件。
fn detect_port(cwd: &Path, profile: Option<&str>) -> Option<u16> {
    let dir = cwd.join("src/main/resources");
    let files = list_config_files(&dir);
    let order = |name: &str| -> u8 {
        let stem = name
            .trim_start_matches("application")
            .trim_start_matches('-');
        match profile {
            Some(p) if stem == p => 0,
            _ if stem.contains("test") => 1,
            _ if stem.is_empty() => 2,
            _ => 3,
        }
    };
    let mut sorted = files;
    sorted.sort_by_key(|f| order(&f.file_name().unwrap_or_default().to_string_lossy()));
    for file in sorted {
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
    None
}

fn list_config_files(dir: &Path) -> Vec<PathBuf> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut files: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| {
            p.is_file()
                && (p.extension().is_some_and(|e| e == "yaml" || e == "yml")
                    || p.file_name().is_some_and(|n| n == "application.properties"))
        })
        .filter(|p| {
            let n = p.file_name().unwrap_or_default().to_string_lossy();
            n.starts_with("application")
        })
        .collect();
    files.sort();
    files
}

fn parse_port(rest: &str) -> Option<u16> {
    let rest = rest.trim_start_matches([':', '=', ' ', '\t']);
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse().ok().filter(|p| *p > 0)
}

/// Spring profile 列表：application-{profile}.yml / .yaml / .properties。
fn detect_profiles(cwd: &Path) -> Vec<String> {
    let dir = cwd.join("src/main/resources");
    list_config_files(&dir)
        .iter()
        .filter_map(|p| {
            let name = p.file_name()?.to_string_lossy();
            let name = name.strip_prefix("application")?;
            let name = name.strip_suffix(".yaml").or_else(|| name.strip_suffix(".yml")).or_else(|| name.strip_suffix(".properties"))?;
            name.strip_prefix('-').map(str::to_string)
        })
        .filter(|p| !p.is_empty())
        .collect()
}

/// application.yaml 里 spring.profiles.active 的值。
fn detect_default_profile(cwd: &Path) -> Option<String> {
    let dir = cwd.join("src/main/resources");
    let text = fs::read_to_string(dir.join("application.yaml"))
        .or_else(|_| fs::read_to_string(dir.join("application.yml")))
        .or_else(|_| fs::read_to_string(dir.join("application.properties")))
        .ok()?;
    // yaml: "active: test"；properties: "spring.profiles.active=test"
    if let Some(idx) = text.find("active") {
        let rest = text[idx..].split('\n').next().unwrap_or("");
        if let Some((_, v)) = rest.split_once(':') {
            let v = v.split('#').next().unwrap_or("").trim();
            if !v.is_empty() {
                return Some(v.to_string());
            }
        }
    }
    text.lines().find_map(|l| {
        l.trim()
            .strip_prefix("spring.profiles.active")
            .and_then(|r| r.strip_prefix('='))
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
    })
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

/// 从 package.json 的 dev / start 脚本里读出默认 --mode（如 vite --mode test）。
fn detect_default_mode(root: &Path) -> Option<String> {
    let json = package_json(root)?;
    let script = scripts(&json)?;
    let command = ["dev", "dev:h5", "start", "serve"]
        .iter()
        .find_map(|k| script.get(*k)?.as_str())?;
    let idx = command.find("--mode")?;
    let after = command[idx + 6..].trim_start();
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

/// 按项目实际工具链构造 --mode 命令：Vite 项目直调 vite，其余项目把参数透传给启动脚本。
pub fn frontend_mode_command(root: &Path, bin: &str, mode: &str) -> (String, Vec<String>, String) {
    let json = package_json(root);
    let framework = json.as_ref().and_then(detect_framework);
    let has_vite = json
        .as_ref()
        .is_some_and(|j| all_dependencies(j).iter().any(|d| d == "vite"));
    // uni-app / nuxt 的 dev 脚本走自己的 CLI，即使依赖里有 vite 也不能直接调 vite
    if has_vite && !matches!(framework, Some("uni-app") | Some("nuxt")) {
        return vue_mode_command(bin, mode);
    }
    let script = json
        .as_ref()
        .and_then(|j| {
            let s = scripts(j)?;
            ["dev", "dev:h5", "start", "serve"]
                .into_iter()
                .find(|k| s.contains_key(*k))
        })
        .unwrap_or("dev");
    match bin {
        "pnpm" => (
            "pnpm".into(),
            vec![script.into(), "--mode".into(), mode.into()],
            format!("pnpm {script} --mode {mode}"),
        ),
        "yarn" => (
            "yarn".into(),
            vec![script.into(), "--mode".into(), mode.into()],
            format!("yarn {script} --mode {mode}"),
        ),
        _ => (
            "npm".into(),
            vec!["run".into(), script.into(), "--".into(), "--mode".into(), mode.into()],
            format!("npm run {script} -- --mode {mode}"),
        ),
    }
}

/// Java 模块的启动三件套（bin / args / 展示命令）。
fn java_launch(build: &str, root: &Path, profile: Option<&str>, jvm_args: Option<&str>, prog_args: Option<&str>) -> (String, Vec<String>, String) {
    let wrapper_name = if cfg!(windows) { "gradlew.bat" } else { "gradlew" };
    let (bin, mut args) = match build {
        "maven" => ("mvn".to_string(), vec!["spring-boot:run".to_string()]),
        _ => {
            if root.join(wrapper_name).is_file() {
                (wrapper_name.to_string(), vec!["bootRun".to_string()])
            } else {
                ("gradle".to_string(), vec!["bootRun".to_string()])
            }
        }
    };
    let extra = |flag: &str, val: &str| {
        if build == "maven" {
            format!("-D{flag}={val}")
        } else {
            format!("-P{flag}={val}")
        }
    };
    if let Some(p) = profile {
        args.push(extra("spring.profiles.active", p));
    }
    // Gradle 的 bootRun 参数通过 --args 传；Maven 用 -Dspring-boot.run.arguments
    if let Some(pa) = prog_args {
        if !pa.trim().is_empty() {
            match build {
                "maven" => args.push(format!("-Dspring-boot.run.arguments={pa}")),
                _ => args.push(format!("--args='{pa}'")),
            }
        }
    }
    if let Some(jvm) = jvm_args {
        if !jvm.trim().is_empty() && build == "maven" {
            args.push(format!("-Dspring-boot.run.jvmArguments={jvm}"));
        }
    }
    let display = format!("{} {}", bin, args.join(" "));
    (bin, args, display)
}

/// 构造一个模块的完整描述。`count` 为仓库内可启动模块总数，用于命名与展示。
fn module_project(
    root: &Path,
    cwd: &Path,
    build: &str,
    count: usize,
    jvm_args: Option<&str>,
    prog_args: Option<&str>,
    profile: Option<&str>,
) -> DiscoveredProject {
    let root_str = root.to_string_lossy().into_owned();
    let cwd_str = cwd.to_string_lossy().into_owned();
    let repo_name = root
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| root_str.clone());
    let module_name = cwd
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| cwd_str.clone());
    let name = if count > 1 {
        format!("{repo_name}/{module_name}")
    } else {
        repo_name
    };
    let boot_module = match build {
        "maven" => pom_text(cwd).or_else(|| pom_text(root)).as_deref().is_some_and(has_spring_boot_plugin),
        "gradle" => has_boot_run_task(cwd),
        _ => false,
    };
    let profiles = detect_profiles(cwd);
    let default_profile = detect_default_profile(cwd);
    let effective_profile = profile.map(str::to_string).or_else(|| default_profile.clone());
    let (bin, args, command) = java_launch(build, root, effective_profile.as_deref(), jvm_args, prog_args);
    DiscoveredProject {
        path: cwd_str.clone(),
        project_root: root_str.clone(),
        repo_module_count: count,
        name,
        build: build.to_string(),
        framework: build.to_string(),
        cwd: cwd_str,
        command,
        bin,
        args,
        port: detect_port(cwd, effective_profile.as_deref()),
        modules: module_dirs(root, build)
            .into_iter()
            .map(|m| m.to_string_lossy().into_owned())
            .collect(),
        boot_module,
        profiles,
        default_profile,
        env_modes: Vec::new(),
        default_mode: None,
    }
}

/// 手动添加路径时用：仓库只有一个可启动模块时返回它；有多个时返回带 spring-boot 插件的那个；否则第一个。
pub fn project_from_path(path: &str) -> Option<DiscoveredProject> {
    let root = PathBuf::from(path);
    if !root.is_dir() {
        return None;
    }
    let build = is_build_root(&root)?;
    if build == "vue" {
        return frontend_project(&root);
    }
    let modules = module_dirs(&root, build);
    if modules.is_empty() {
        return None;
    }
    let count = modules.len();
    let pick = modules
        .iter()
        .find(|m| match build {
            "maven" => pom_text(m).as_deref().is_some_and(has_spring_boot_plugin),
            "gradle" => has_boot_run_task(m),
            _ => true,
        })
        .unwrap_or(&modules[0]);
    Some(module_project(&root, pick, build, count, None, None, None))
}

fn frontend_project(root: &Path) -> Option<DiscoveredProject> {
    let json = package_json(root)?;
    let framework = detect_framework(&json)?;
    let start_script = ["dev", "dev:h5", "start", "serve"]
        .into_iter()
        .find(|s| scripts(&json).is_some_and(|m| m.contains_key(*s)))?;
    let root_str = root.to_string_lossy().into_owned();
    let name = root
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| root_str.clone());
    let (bin, args, command) = if root.join("pnpm-lock.yaml").is_file() {
        (
            "pnpm".to_string(),
            vec![start_script.to_string()],
            format!("pnpm {start_script}"),
        )
    } else if root.join("yarn.lock").is_file() {
        (
            "yarn".to_string(),
            vec![start_script.to_string()],
            format!("yarn {start_script}"),
        )
    } else {
        (
            "npm".to_string(),
            vec!["run".to_string(), start_script.to_string()],
            format!("npm run {start_script}"),
        )
    };
    Some(DiscoveredProject {
        path: root_str.clone(),
        project_root: root_str.clone(),
        repo_module_count: 1,
        name,
        // 沿用既有前端启动管线，界面通过 framework 显示真实框架
        build: "vue".to_string(),
        framework: framework.to_string(),
        cwd: root_str.clone(),
        command,
        bin,
        args,
        port: detect_frontend_port(root),
        modules: vec![root_str],
        boot_module: false,
        profiles: Vec::new(),
        default_profile: None,
        env_modes: detect_env_modes(root),
        default_mode: detect_default_mode(root),
    })
}

/// 扫描配置的根目录 + 手动添加的项目路径：每个仓库展开为全部可启动模块，按模块路径去重排序。
pub fn discover(roots: &[String], extra: &[String]) -> Vec<DiscoveredProject> {
    let mut repos: Vec<PathBuf> = Vec::new();
    for root in roots {
        let base = PathBuf::from(root);
        if !base.is_dir() {
            continue;
        }
        if is_build_root(&base).is_some() {
            // 扫描根本身就是仓库时不再下钻，子目录是它的模块
            repos.push(base);
        } else {
            walk(&base, 0, 3, &mut repos);
        }
    }
    for p in extra {
        let path = PathBuf::from(p);
        if path.is_dir() {
            repos.push(path);
        }
    }
    let mut unique: Vec<String> = repos
        .into_iter()
        .map(|p| p.to_string_lossy().into_owned())
        .collect();
    unique.sort();
    unique.dedup();

    let mut out: Vec<DiscoveredProject> = Vec::new();
    for repo in unique {
        let root = PathBuf::from(&repo);
        let Some(build) = is_build_root(&root) else {
            continue;
        };
        if build == "vue" {
            if let Some(p) = frontend_project(&root) {
                out.push(p);
            }
            continue;
        }
        let modules = module_dirs(&root, build);
        let count = modules.len();
        for m in modules {
            out.push(module_project(&root, &m, build, count, None, None, None));
        }
    }
    out.sort_by(|a, b| a.path.cmp(&b.path));
    out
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
    fn detects_all_modules_profiles_and_port() {
        let base = std::env::temp_dir().join("java-launcher-test-repo");
        let _ = fs::remove_dir_all(&base);
        let mk = |name: &str, boot: bool| {
            let m = base.join(name);
            fs::create_dir_all(m.join("src/main/resources")).unwrap();
            let boot_xml = if boot {
                "<plugin><groupId>org.springframework.boot</groupId><artifactId>spring-boot-maven-plugin</artifactId></plugin>"
            } else {
                ""
            };
            fs::write(m.join("pom.xml"), format!("<project>{boot_xml}</project>")).unwrap();
        };
        mk("server", true);
        mk("module-a", false);
        fs::create_dir_all(base.join("plain-dir/src/main")).unwrap();
        fs::write(base.join("pom.xml"), "<project><packaging>pom</packaging></project>").unwrap();
        fs::write(
            base.join("server/src/main/resources/application-test.yaml"),
            "server:\n  port: 51000\n",
        )
        .unwrap();
        fs::write(
            base.join("server/src/main/resources/application-prod.yaml"),
            "server:\n  port: 51001\n",
        )
        .unwrap();

        let projects = discover(&[base.to_string_lossy().into_owned()], &[]);
        assert_eq!(projects.len(), 2, "server 与 module-a 都应被发现");
        let server = projects.iter().find(|p| p.path.ends_with("server")).unwrap();
        assert!(server.boot_module);
        assert_eq!(server.port, Some(51000), "无 profile 时用 application.yaml/test 优先");
        assert!(server.profiles.contains(&"test".to_string()));
        assert!(server.profiles.contains(&"prod".to_string()));
        let a = projects.iter().find(|p| p.path.ends_with("module-a")).unwrap();
        assert!(!a.boot_module);
        assert!(a.name.ends_with("/module-a"), "多模块时名字带仓库前缀：{}", a.name);
        assert_eq!(a.repo_module_count, 2);
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn profile_changes_port_selection() {
        let base = std::env::temp_dir().join("java-launcher-test-profile");
        let _ = fs::remove_dir_all(&base);
        let res = base.join("src/main/resources");
        fs::create_dir_all(&res).unwrap();
        fs::write(base.join("pom.xml"), "<project/>").unwrap();
        fs::write(res.join("application.yaml"), "server:\n  port: 9000\n").unwrap();
        fs::write(res.join("application-prod.yaml"), "server:\n  port: 9001\n").unwrap();
        let p = module_project(&base, &base, "maven", 1, None, None, Some("prod"));
        assert_eq!(p.port, Some(9001), "选中 prod 时应读 prod 端口");
        assert!(p.command.contains("spring.profiles.active=prod"), "命令应带 profile：{}", p.command);
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn jvm_and_program_args_surface_in_command() {
        let base = std::env::temp_dir().join("java-launcher-test-args");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(base.join("src/main")).unwrap();
        fs::write(base.join("pom.xml"), "<project/>").unwrap();
        let p = module_project(
            &base,
            &base,
            "maven",
            1,
            Some("-Xmx1g -Dserver.port=8081"),
            Some("--debug"),
            None,
        );
        assert!(p.command.contains("-Dspring-boot.run.jvmArguments=-Xmx1g -Dserver.port=8081"), "{}", p.command);
        assert!(p.command.contains("-Dspring-boot.run.arguments=--debug"), "{}", p.command);
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn project_from_path_picks_boot_module() {
        let path = "/Users/songyu/tiejiantou/tiejiantou-api";
        if !Path::new(path).is_dir() {
            return;
        }
        let p = project_from_path(path).expect("应识别 tiejiantou-api");
        assert!(p.path.ends_with("wlclouds-server"), "默认选 boot 模块：{}", p.path);
        assert!(p.boot_module);
    }

    #[test]
    fn real_project_expands_all_modules() {
        let path = "/Users/songyu/tiejiantou/tiejiantou-api";
        if !Path::new(path).is_dir() {
            return;
        }
        let projects = discover(&[path.to_string()], &[]);
        let server = projects
            .iter()
            .find(|p| p.path.ends_with("wlclouds-server"))
            .expect("应包含 wlclouds-server");
        assert_eq!(server.port, Some(51000));
        assert!(server.profiles.contains(&"test".to_string()));
        assert!(server.profiles.contains(&"prod".to_string()));
        assert!(server.default_profile.as_deref().is_some_and(|p| p.contains("test")));
        assert!(server.boot_module);
        assert!(projects.len() >= 6, "6 个带 src/main 的模块都应出现：{}", projects.len());
        for p in &projects {
            assert!(p.name.starts_with("tiejiantou-api/"), "多模块名字应带仓库前缀：{}", p.name);
            assert!(p.command.contains("mvn spring-boot:run"), "{}", p.command);
        }
    }

    #[test]
    fn skips_harmonyos_and_non_java_gradle_samples() {
        let base = std::env::temp_dir().join(format!("yankongtai-harmonyos-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        // HarmonyOS 工程：带 build-profile.json5 + build.gradle
        let ohos = base.join("harmonyos/samples/AIFunctionSet");
        fs::create_dir_all(ohos.join("entry/src/main")).unwrap();
        fs::write(ohos.join("build-profile.json5"), "{}").unwrap();
        fs::write(ohos.join("build.gradle"), "apply plugin: 'com.ohos.agna'").unwrap();
        fs::write(ohos.join("entry/build.gradle"), "apply plugin: 'com.ohos.agna'").unwrap();
        // 只有 Gradle 脚本、没有 Java / Spring Boot 插件的示例
        let fake = base.join("harmonyos/samples/AbilityConnection");
        fs::create_dir_all(fake.join("src/main")).unwrap();
        fs::write(fake.join("build.gradle"), "// sample build script").unwrap();
        // 真正的 Spring Boot Gradle 项目
        let real = base.join("work/demo-api");
        fs::create_dir_all(real.join("src/main")).unwrap();
        fs::write(
            real.join("build.gradle"),
            "plugins { id 'org.springframework.boot' version '3.2.0' }",
        )
        .unwrap();

        let found = discover(&[base.to_string_lossy().into_owned()], &[]);
        assert_eq!(
            found.len(),
            1,
            "只应识别真正的 Java Gradle 项目：{:?}",
            found.iter().map(|p| &p.path).collect::<Vec<_>>()
        );
        assert!(found[0].path.ends_with("demo-api"));
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn detects_react_uniapp_and_node_projects() {
        let base = std::env::temp_dir().join(format!("yankongtai-frontend-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let mk = |name: &str, pkg: &str, env: &str| {
            let dir = base.join(name);
            fs::create_dir_all(&dir).unwrap();
            fs::write(dir.join("package.json"), pkg).unwrap();
            fs::write(dir.join(".env.test"), env).unwrap();
            dir
        };
        mk(
            "react-app",
            r#"{"scripts":{"dev":"vite --port 5173"},"dependencies":{"react":"^19.0.0","react-dom":"^19.0.0"},"devDependencies":{"vite":"^6.0.0"}}"#,
            "PORT=5174\n",
        );
        let uni = mk(
            "uni-app",
            r#"{"scripts":{"dev:h5":"uni -p h5"},"dependencies":{"@dcloudio/uni-app":"^3.0.0"},"devDependencies":{"vite":"^5.0.0"}}"#,
            "UNI_PORT=8080\n",
        );
        let node = mk(
            "node-api",
            r#"{"scripts":{"start":"node index.js"},"dependencies":{"express":"^4.0.0"}}"#,
            "PORT=3001\n",
        );
        let found = discover(&[base.to_string_lossy().into_owned()], &[]);
        assert_eq!(found.len(), 3, "React / uni-app / Node 都应被发现");
        let r = found.iter().find(|p| p.path.ends_with("react-app")).unwrap();
        assert_eq!(r.framework, "react");
        assert_eq!(r.build, "vue", "前端共用同一启动管线");
        assert_eq!(r.command, "npm run dev");
        assert_eq!(r.port, Some(5174));
        let u = found.iter().find(|p| p.path.ends_with("uni-app")).unwrap();
        assert_eq!(u.framework, "uni-app");
        assert_eq!(u.command, "npm run dev:h5");
        assert_eq!(u.port, Some(8080));
        let n = found.iter().find(|p| p.path.ends_with("node-api")).unwrap();
        assert_eq!(n.framework, "node");
        assert_eq!(n.command, "npm run start");
        assert_eq!(n.port, Some(3001));
        let (bin, args, cmd) = frontend_mode_command(&node, "npm", "prod");
        assert_eq!(bin, "npm");
        assert_eq!(args, vec!["run", "start", "--", "--mode", "prod"]);
        assert_eq!(cmd, "npm run start -- --mode prod");
        let (_, _, uni_cmd) = frontend_mode_command(&uni, "npm", "prod");
        assert_eq!(uni_cmd, "npm run dev:h5 -- --mode prod", "uni-app 不能绕过 uni CLI 直调 vite");
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn real_vue_project_smoke() {
        let path = "/Users/songyu/tiejiantou/tiejiantou-web";
        if !Path::new(path).is_dir() {
            return;
        }
        let p = project_from_path(path).expect("应识别 tiejiantou-web");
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
