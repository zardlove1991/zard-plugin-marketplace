//! 识别 Java 项目要求的 JDK 版本，并匹配本机已安装的 JDK。
//! 来源优先级：启动配置 > 根 pom / 模块 pom 的属性 > Gradle toolchain / sourceCompatibility。

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::process::base_path;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
pub struct JavaVersion {
    pub major: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub update: Option<u32>,
}

fn parse_java_version(raw: &str) -> Option<JavaVersion> {
    let s = raw.trim().trim_matches('"');
    // "1.8.0_452" / "1.8" -> major 8 + update
    if let Some(rest) = s.strip_prefix("1.") {
        let mut it = rest.splitn(2, '_');
        let minor = it.next()?.split('.').next()?.parse::<u32>().ok()?;
        let update = it.next().and_then(|u| u.parse::<u32>().ok());
        return Some(JavaVersion { major: minor, update });
    }
    // "17" / "17.0.15" / "17.0.15+6"
    let head = s.split(['+', '-']).next()?.trim();
    let major = head.split('.').next()?.parse::<u32>().ok()?;
    if major == 0 {
        return None;
    }
    let update = head.split('.').nth(2).and_then(|p| p.parse::<u32>().ok());
    Some(JavaVersion { major, update })
}

/// 解析 pom 文本中的 ${属性} 引用并取属性表里的实际值。
fn resolve_pom_property(text: &str, tag: &str) -> Option<JavaVersion> {
    let idx = text.find(&format!("<{tag}>"))?;
    let start = idx + tag.len() + 2;
    let end = text[start..].find("</")? + start;
    let inner = text[start..end].trim();
    if let Some(prop) = inner.strip_prefix("${").and_then(|s| s.strip_suffix('}')) {
        let pidx = text.find(&format!("<{prop}>"))?;
        let pstart = pidx + prop.len() + 2;
        let pend = text[pstart..].find("</")? + pstart;
        return parse_java_version(text[pstart..pend].trim());
    }
    parse_java_version(inner)
}

/// pom 检测。文本查找即可：编译版本属性出现的位置固定，不需要完整 XML 解析。
fn pom_java_version(text: &str) -> Option<JavaVersion> {
    for tag in [
        "maven.compiler.release",
        "maven.compiler.source",
        "java.version",
        "maven.compiler.target",
    ] {
        if let Some(v) = resolve_pom_property(text, tag) {
            return Some(v);
        }
    }
    // release/source 插件配置形态：<release>17</release>
    for tag in ["release", "source"] {
        let mut search = 0;
        while let Some(rel) = text[search..].find(&format!("<{tag}>")) {
            let start = search + rel + tag.len() + 2;
            let end = text[start..].find("</").map(|e| e + start)?;
            if let Some(v) = parse_java_version(&text[start..end]) {
                return Some(v);
            }
            search = start;
        }
    }
    None
}

fn gradle_java_version(text: &str) -> Option<JavaVersion> {
    // toolchain { languageVersion = JavaLanguageVersion.of(17) }
    if let Some(idx) = text.find("JavaLanguageVersion.of") {
        let rest = &text[idx..];
        let digits: String = rest
            .chars()
            .skip_while(|c| *c != '(')
            .skip(1)
            .take_while(|c| c.is_ascii_digit())
            .collect();
        if let Some(v) = parse_java_version(&digits) {
            return Some(v);
        }
    }
    // sourceCompatibility = "17" / '17' / JavaVersion.VERSION_17
    if let Some(idx) = text.find("sourceCompatibility") {
        let rest = &text[idx..idx + 80.min(text.len() - idx)];
        let num: String = rest
            .trim_start_matches(|c: char| c.is_ascii_alphabetic() || c == '"' || c == '\'' || c == '=' || c == ' ' || c == '_' || c == '.')
            .chars()
            .take_while(|c| c.is_ascii_digit())
            .collect();
        if let Some(v) = parse_java_version(&num) {
            return Some(v);
        }
    }
    None
}

/// 项目要求的 Java 版本：先看模块 pom，再看根 pom。
pub fn detect_required(project_root: &Path, module_dir: &Path) -> Option<JavaVersion> {
    for dir in [module_dir, project_root] {
        if let Ok(text) = fs::read_to_string(dir.join("pom.xml")) {
            if let Some(v) = pom_java_version(&text) {
                return Some(v);
            }
        }
    }
    for name in ["build.gradle", "build.gradle.kts"] {
        for dir in [module_dir, project_root] {
            if let Ok(text) = fs::read_to_string(dir.join(name)) {
                if let Some(v) = gradle_java_version(&text) {
                    return Some(v);
                }
            }
        }
    }
    None
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledJdk {
    pub version: JavaVersion,
    pub home: String,
    pub vendor: String,
}

fn vendor_from_release(text: &str) -> String {
    for key in ["IMPLEMENTOR", "VENDOR"] {
        if let Some(idx) = text.find(&format!("{key}=")) {
            let rest = &text[idx + key.len() + 1..];
            let val = rest.lines().next().unwrap_or("").trim().trim_matches('"');
            if !val.is_empty() {
                return val.to_string();
            }
        }
    }
    "未知".into()
}

/// 已安装 JDK 列表，按版本从新到旧排序。探测要跑若干 `java -version` 子进程，结果缓存 60 秒。
pub fn installed_jdks() -> Vec<InstalledJdk> {
    use std::sync::{Mutex, OnceLock};
    use std::time::Instant;
    static CACHE: OnceLock<Mutex<Option<(Instant, Vec<InstalledJdk>)>>> = OnceLock::new();
    let cache = CACHE.get_or_init(|| Mutex::new(None));
    if let Ok(guard) = cache.lock() {
        if let Some((at, list)) = guard.as_ref() {
            if at.elapsed() < std::time::Duration::from_secs(60) {
                return list.clone();
            }
        }
    }
    let list = installed_jdks_uncached();
    if let Ok(mut guard) = cache.lock() {
        *guard = Some((Instant::now(), list.clone()));
    }
    list
}

fn installed_jdks_uncached() -> Vec<InstalledJdk> {
    let mut out: Vec<InstalledJdk> = Vec::new();
    let mut seen: Vec<String> = Vec::new();

    let push = |home: PathBuf, version: JavaVersion, vendor: String, out: &mut Vec<InstalledJdk>, seen: &mut Vec<String>| {
        let key = home.to_string_lossy().to_string();
        if seen.contains(&key) {
            return;
        }
        seen.push(key.clone());
        out.push(InstalledJdk {
            version,
            home: key,
            vendor,
        });
    };

    // 1) /Library/Java/JavaVirtualMachines（macOS 官方位置）
    if let Ok(entries) = fs::read_dir("/Library/Java/JavaVirtualMachines") {
        for e in entries.flatten() {
            let home = e.path().join("Contents/Home");
            let release = fs::read_to_string(home.join("release")).unwrap_or_default();
            let version = release
                .lines()
                .find_map(|l| l.trim().strip_prefix("JAVA_VERSION="))
                .and_then(parse_java_version)
                .or_else(|| {
                    e.file_name()
                        .to_string_lossy()
                        .rsplit('.')
                        .next()
                        .and_then(parse_java_version)
                });
            if let Some(v) = version {
                let vendor = vendor_from_release(&release);
                push(home, v, vendor, &mut out, &mut seen);
            }
        }
    }
    // 2) Homebrew 的 openjdk（不在 JVM 目录里，但会在 PATH 中）
    if let Ok(entries) = fs::read_dir("/opt/homebrew/opt") {
        let mut jdks: Vec<PathBuf> = entries
            .flatten()
            .map(|e| e.path())
            .filter(|p| {
                p.file_name()
                    .is_some_and(|n| n.to_string_lossy().starts_with("openjdk"))
            })
            .collect();
        jdks.sort();
        for jdk in jdks {
            let bin = jdk.join("bin");
            if let Some((v, vendor)) = probe_java_bin(&bin) {
                push(bin.parent().unwrap().to_path_buf(), v, vendor, &mut out, &mut seen);
            }
        }
    }
    if let Ok(entries) = fs::read_dir("/usr/local/opt") {
        for e in entries.flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            if name.starts_with("openjdk") {
                if let Some((v, vendor)) = probe_java_bin(&e.path().join("bin")) {
                    push(e.path(), v, vendor, &mut out, &mut seen);
                }
            }
        }
    }
    // 3) sdkman / jenv / asdf
    let home = crate::process::home_dir();
    for pattern in [
        home.join(".sdkman/candidates/java"),
        home.join(".jenv/versions"),
        home.join(".asdf/installs/java"),
    ] {
        if let Ok(entries) = fs::read_dir(&pattern) {
            for e in entries.flatten() {
                let home_dir = e.path().join("Contents/Home");
                let dir = if home_dir.is_dir() { home_dir } else { e.path() };
                if let Some((v, vendor)) = probe_java_bin(&dir.join("bin")) {
                    push(dir, v, vendor, &mut out, &mut seen);
                }
            }
        }
    }
    // 4) Windows：C:\Program Files\Java、Eclipse Adoptium、Microsoft 等
    if cfg!(windows) {
        let candidates = ["C:\\Program Files\\Java", "C:\\Program Files\\Eclipse Adoptium", "C:\\Program Files\\Microsoft"];
        for base in candidates {
            if let Ok(entries) = fs::read_dir(base) {
                for e in entries.flatten() {
                    if let Some((v, vendor)) = probe_java_bin(&e.path().join("bin")) {
                        push(e.path(), v, vendor, &mut out, &mut seen);
                    }
                }
            }
        }
    }
    // 5) PATH 中的 java
    if let Ok(java) = crate::process::resolve_bin("java") {
        if let Some(dir) = java.parent() {
            if let Some((v, vendor)) = probe_java_bin(dir) {
                if let Some(home_dir) = dir.parent() {
                    push(home_dir.to_path_buf(), v, vendor, &mut out, &mut seen);
                }
            }
        }
    }

    out.sort_by(|a, b| b.version.major.cmp(&a.version.major).then(b.version.update.cmp(&a.version.update)));
    out
}

fn probe_java_bin(bin_dir: &Path) -> Option<(JavaVersion, String)> {
    let java = bin_dir.join(if cfg!(windows) { "java.exe" } else { "java" });
    if !java.is_file() {
        return None;
    }
    let out = Command::new(&java)
        .arg("-version")
        .env("PATH", base_path().as_str())
        .output()
        .ok()?;
    // -version 输出在 stderr
    let text = String::from_utf8_lossy(if out.stderr.is_empty() { &out.stdout } else { &out.stderr }).into_owned();
    let version = text
        .lines()
        .find_map(|l| l.split_once(' ').and_then(|(_, r)| parse_java_version(r)))
        .or_else(|| parse_java_version(&text))?;
    let vendor = text
        .lines()
        .find(|l| l.contains("Vendor") || l.contains("Temurin") || l.contains("Homebrew") || l.contains("Adoptium"))
        .map(|l| l.trim().trim_matches('"').to_string())
        .unwrap_or_else(|| "未知".into());
    Some((version, vendor))
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JavaRuntime {
    /// 项目要求的版本（检测出来的或用户在启动配置里指定的）
    pub required: Option<JavaVersion>,
    /// 实际将使用的 JDK home
    pub home: Option<String>,
    pub version: Option<JavaVersion>,
    pub vendor: Option<String>,
    pub issue: Option<String>,
    pub jdks: Vec<InstalledJdk>,
}

/// 选择 JDK：优先 major 完全一致；其次更高 major 中最低的那个（17 以下项目跑 8 没问题？不行——用高版本编译低版本需要 --release，直接选 major 相同或更高的最低版本，交由 mvn 处理兼容性）。
fn pick_jdk<'a>(required: &JavaVersion, jdks: &'a [InstalledJdk]) -> Option<&'a InstalledJdk> {
    // 完全匹配 major（含 1.8 形态的 update 就不比了，major 8 对 8）
    if let Some(hit) = jdks.iter().find(|j| j.version.major == required.major) {
        return Some(hit);
    }
    // 次选：高于要求 major 的最低版本（如要求 8 只有 17，mvn 用 17 编译 1.8 通常会因 API 报错，但仍给出最接近的选择并提示）
    jdks.iter().filter(|j| j.version.major > required.major).min_by_key(|j| j.version.major)
}

pub fn resolve(project_root: &Path, module_dir: &Path, preferred_major: Option<u32>) -> JavaRuntime {
    let jdks = installed_jdks();
    let detected = detect_required(project_root, module_dir);
    let required = match preferred_major {
        Some(major) => Some(JavaVersion { major, update: None }),
        None => detected,
    };
    let empty = JavaRuntime {
        required: required.clone(),
        home: None,
        version: None,
        vendor: None,
        issue: None,
        jdks,
    };
    let Some(required) = required else {
        // 没有声明版本：用 PATH 里的 java 或最新 JDK
        if let Some(first) = empty.jdks.first() {
            return JavaRuntime {
                home: Some(first.home.clone()),
                version: Some(first.version),
                vendor: Some(first.vendor.clone()),
                ..empty
            };
        }
        return JavaRuntime {
            issue: Some("本机未找到任何 JDK，请先安装（brew install --cask temurin@8 或从 Adoptium 下载）".into()),
            ..empty
        };
    };
    match pick_jdk(&required, &empty.jdks) {
        Some(jdk) => {
            let issue = if jdk.version.major != required.major {
                Some(format!(
                    "项目要求 Java {}，本机未安装该版本，将使用 Java {}（{}），编译可能失败",
                    required.major, jdk.version.major, jdk.vendor
                ))
            } else {
                None
            };
            JavaRuntime {
                home: Some(jdk.home.clone()),
                version: Some(jdk.version),
                vendor: Some(jdk.vendor.clone()),
                issue,
                ..empty
            }
        }
        None => JavaRuntime {
            issue: Some(format!(
                "项目要求 Java {}，本机未找到匹配 JDK，请先安装（如 brew install --cask temurin@{}）",
                required.major, required.major
            )),
            ..empty
        },
    }
}

/// 启动用的 JAVA_HOME + PATH，未匹配时报错。
pub fn effective_home(project_root: &Path, module_dir: &Path, preferred_major: Option<u32>) -> Result<Option<PathBuf>, String> {
    let rt = resolve(project_root, module_dir, preferred_major);
    match (&rt.issue, &rt.home) {
        (Some(msg), _) if rt.version.is_none() => Err(msg.clone()),
        (_, home) => Ok(home.as_ref().map(|h| PathBuf::from(h))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_java_version_strings() {
        assert_eq!(parse_java_version("1.8"), Some(JavaVersion { major: 8, update: None }));
        assert_eq!(parse_java_version("1.8.0_452"), Some(JavaVersion { major: 8, update: Some(452) }));
        assert_eq!(parse_java_version("17"), Some(JavaVersion { major: 17, update: None }));
        assert_eq!(parse_java_version("\"17.0.15\""), Some(JavaVersion { major: 17, update: Some(15) }));
        assert_eq!(parse_java_version("21.0.2+13"), Some(JavaVersion { major: 21, update: Some(2) }));
        assert_eq!(parse_java_version("11"), Some(JavaVersion { major: 11, update: None }));
        assert_eq!(parse_java_version("abc"), None);
    }

    #[test]
    fn reads_pom_properties_with_interpolation() {
        let pom = r#"
        <properties>
          <java.version>1.8</java.version>
          <maven.compiler.source>${java.version}</maven.compiler.source>
        </properties>"#;
        assert_eq!(pom_java_version(pom), Some(JavaVersion { major: 8, update: None }));

        let pom17 = "<properties><java.version>17</java.version></properties>";
        assert_eq!(pom_java_version(pom17), Some(JavaVersion { major: 17, update: None }));

        let gradle = "java { toolchain { languageVersion = JavaLanguageVersion.of(17) } }";
        assert_eq!(gradle_java_version(gradle), Some(JavaVersion { major: 17, update: None }));
    }

    #[test]
    fn picks_closest_jdk() {
        let jdks = |majors: &[u32]| {
            majors
                .iter()
                .map(|&m| InstalledJdk {
                    version: JavaVersion { major: m, update: None },
                    home: format!("/jdk/{m}"),
                    vendor: "test".into(),
                })
                .collect::<Vec<_>>()
        };
        let list = jdks(&[17, 8]);
        let req8 = JavaVersion { major: 8, update: None };
        assert_eq!(pick_jdk(&req8, &list).map(|j| j.version.major), Some(8));
        let req11 = JavaVersion { major: 11, update: None };
        assert_eq!(pick_jdk(&req11, &list).map(|j| j.version.major), Some(17), "只有 17 时选 17 并给出提示");
        let empty: Vec<InstalledJdk> = Vec::new();
        assert!(pick_jdk(&req8, &empty).is_none());
    }

    /// 真实项目：tiejiantou-api 声明 1.8，本机装有 Temurin 8 和 Homebrew 17。
    #[test]
    fn real_project_matches_templar8() {
        let root = Path::new("/Users/songyu/tiejiantou/tiejiantou-api");
        let module = root.join("wlclouds-server");
        if !module.is_dir() {
            return;
        }
        assert_eq!(detect_required(root, &module), Some(JavaVersion { major: 8, update: None }));
        let rt = resolve(root, &module, None);
        let home = rt.home.as_deref().unwrap_or_default();
        assert!(home.contains("temurin-8"), "应选中 Temurin 8：{home}");
        assert!(rt.issue.is_none(), "major 匹配时不应有提示：{:?}", rt.issue);
    }
}
