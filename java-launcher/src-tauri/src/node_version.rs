//! 识别前端项目声明的 Node 版本，并匹配本机已安装版本（nvm / fnm / volta / 系统 node）。

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::process::{base_path, home_dir, resolve_bin, PATH_SEP};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Version {
    pub major: u32,
    pub minor: u32,
    pub patch: u32,
}

fn parse_u32(s: &str) -> Option<u32> {
    (!s.is_empty() && s.bytes().all(|b| b.is_ascii_digit()))
        .then(|| s.parse().ok())
        .flatten()
}

impl Version {
    fn parse(s: &str) -> Option<Self> {
        let s = s.trim().trim_start_matches(|c| c == 'v' || c == 'V');
        let mut parts = s.split('.');
        let major = parse_u32(parts.next()?)?;
        let minor = match parts.next() {
            Some(x) => parse_u32(x)?,
            None => 0,
        };
        let patch = match parts.next() {
            Some(x) => parse_u32(x)?,
            None => 0,
        };
        if parts.next().is_some() {
            return None;
        }
        Some(Self { major, minor, patch })
    }

    pub fn to_string(&self) -> String {
        format!("v{}.{}.{}", self.major, self.minor, self.patch)
    }
}

#[derive(Clone, Copy, Debug)]
struct PartialVersion {
    major: u32,
    minor: Option<u32>,
    patch: Option<u32>,
}

fn parse_partial(s: &str) -> Option<PartialVersion> {
    let s = s.trim().trim_start_matches(|c| c == 'v' || c == 'V');
    let mut parts = s.split('.');
    let major = parse_u32(parts.next()?)?;
    let minor = parts.next().and_then(parse_partial_component);
    let patch = if minor.is_some() {
        parts.next().and_then(parse_partial_component)
    } else {
        None
    };
    if parts.next().is_some() {
        return None;
    }
    Some(PartialVersion { major, minor, patch })
}

fn parse_partial_component(s: &str) -> Option<u32> {
    if s == "x" || s == "X" || s == "*" {
        None
    } else {
        parse_u32(s)
    }
}

impl PartialVersion {
    fn full(self) -> Version {
        Version {
            major: self.major,
            minor: self.minor.unwrap_or(0),
            patch: self.patch.unwrap_or(0),
        }
    }
}

#[derive(Clone, Debug)]
enum Constraint {
    Prefix(PartialVersion),
    Exact(Version),
    Tilde(PartialVersion),
    Caret(PartialVersion),
    Gte(Version),
    Gt(Version),
    Lte(Version),
    Lt(Version),
}

impl Constraint {
    fn matches(&self, v: Version) -> bool {
        match self {
            Constraint::Prefix(p) => {
                v.major == p.major
                    && p.minor.is_none_or(|m| v.minor == m)
                    && p.patch.is_none_or(|p| v.patch == p)
            }
            Constraint::Exact(x) => v == *x,
            Constraint::Tilde(p) => {
                v.major == p.major
                    && p.minor.is_none_or(|m| v.minor == m)
                    && v >= p.full()
            }
            Constraint::Caret(p) => {
                v >= p.full()
                    && (p.major > 0 || (v.major == 0 && v.minor == p.minor.unwrap_or(0)))
                    && v.major < p.major + 1
            }
            Constraint::Gte(x) => v >= *x,
            Constraint::Gt(x) => v > *x,
            Constraint::Lte(x) => v <= *x,
            Constraint::Lt(x) => v < *x,
        }
    }
}

fn parse_constraint(token: &str) -> Option<Constraint> {
    let t = token.trim();
    let (op, rest) = if let Some(r) = t.strip_prefix(">=") {
        (">=", r)
    } else if let Some(r) = t.strip_prefix("<=") {
        ("<=", r)
    } else if let Some(r) = t.strip_prefix('>') {
        (">", r)
    } else if let Some(r) = t.strip_prefix('<') {
        ("<", r)
    } else if let Some(r) = t.strip_prefix('^') {
        ("^", r)
    } else if let Some(r) = t.strip_prefix('~') {
        ("~", r)
    } else if let Some(r) = t.strip_prefix('=') {
        ("=", r)
    } else {
        ("", t)
    };
    let pv = parse_partial(rest)?;
    Some(match op {
        ">=" => Constraint::Gte(pv.full()),
        ">" => Constraint::Gt(pv.full()),
        "<=" => Constraint::Lte(pv.full()),
        "<" => Constraint::Lt(pv.full()),
        "^" => Constraint::Caret(pv),
        "~" => Constraint::Tilde(pv),
        "=" if pv.patch.is_some() => Constraint::Exact(pv.full()),
        _ => Constraint::Prefix(pv),
    })
}

/// 按 `||` 拆成多组，每组内多个比较符为 AND。
fn parse_constraints(spec: &str) -> Vec<Vec<Constraint>> {
    spec.split("||")
        .filter_map(|alt| {
            let list: Vec<Constraint> = alt
                .split_whitespace()
                .filter_map(parse_constraint)
                .collect();
            (!list.is_empty()).then_some(list)
        })
        .collect()
}

#[derive(Clone, Debug)]
pub struct VersionSpec {
    pub raw: String,
    pub source: String,
}

fn first_line(path: &Path) -> Option<String> {
    let text = fs::read_to_string(path).ok()?;
    text.lines()
        .map(str::trim)
        .find(|l| !l.is_empty() && !l.starts_with('#'))
        .map(|s| s.split_whitespace().next().unwrap_or(s).to_string())
}

/// 按优先级识别项目声明的 Node 版本：.nvmrc > .node-version > .tool-versions > volta > engines。
pub fn detect_required(root: &Path) -> Option<VersionSpec> {
    for (file, source) in [(".nvmrc", ".nvmrc"), (".node-version", ".node-version")] {
        if let Some(raw) = first_line(&root.join(file)) {
            return Some(VersionSpec {
                raw,
                source: source.into(),
            });
        }
    }
    if let Some(text) = fs::read_to_string(root.join(".tool-versions")).ok() {
        for line in text.lines() {
            let mut parts = line.split_whitespace();
            if parts.next() == Some("node") {
                if let Some(raw) = parts.next() {
                    return Some(VersionSpec {
                        raw: raw.to_string(),
                        source: ".tool-versions".into(),
                    });
                }
            }
        }
    }
    let pkg: serde_json::Value =
        serde_json::from_str(&fs::read_to_string(root.join("package.json")).ok()?).ok()?;
    for (keys, source) in [
        (["volta", "node"], "volta.node"),
        (["engines", "node"], "engines.node"),
    ] {
        if let Some(raw) = pkg.get(keys[0]).and_then(|v| v.get(keys[1])).and_then(|v| v.as_str()) {
            return Some(VersionSpec {
                raw: raw.trim().to_string(),
                source: source.into(),
            });
        }
    }
    None
}

/// 解析 nvm 的版本别名（如 lts/hydrogen、lts/*、default）；无别名文件时用内置 LTS 代号表兜底。
fn resolve_alias(spec: &str) -> String {
    let alias_root = home_dir().join(".nvm/alias");
    let mut current = spec.trim().to_string();
    for _ in 0..5 {
        if !current.starts_with("lts/") && !matches!(current.as_str(), "default" | "stable" | "node") {
            break;
        }
        let file = alias_root.join(&current);
        let Ok(next) = fs::read_to_string(file) else {
            break;
        };
        let next = next.trim().to_string();
        if next.is_empty() || next == current {
            break;
        }
        current = next;
    }
    let lts_major = [
        ("argon", "4"), ("boron", "6"), ("carbon", "8"), ("dubnium", "10"),
        ("erbium", "12"), ("fermium", "14"), ("gallium", "16"), ("hydrogen", "18"),
        ("iron", "20"), ("jod", "22"), ("krypton", "24"),
    ];
    if current.starts_with("lts/") {
        let name = current.trim_start_matches("lts/");
        if let Some((_, major)) = lts_major.iter().find(|(n, _)| *n == name) {
            return (*major).to_string();
        }
    }
    current
}

fn collect_version_dirs(root: &Path, bin_of: impl Fn(&Path) -> PathBuf) -> Vec<(Version, PathBuf)> {
    let Ok(entries) = fs::read_dir(root) else {
        return Vec::new();
    };
    entries
        .flatten()
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().into_owned();
            let name = name
                .strip_suffix("-x64")
                .or_else(|| name.strip_suffix("-arm64"))
                .unwrap_or(&name);
            let ver = Version::parse(name)?;
            let bin = bin_of(&e.path());
            if bin.join("node").is_file() || bin.join("node.exe").is_file() {
                Some((ver, bin))
            } else {
                None
            }
        })
        .collect()
}

fn installed_runtimes() -> Vec<(Version, PathBuf)> {
    let home = home_dir();
    #[cfg(not(windows))]
    let mut list = {
        let mut l = collect_version_dirs(&home.join(".nvm/versions/node"), |p| p.join("bin"));
        l.extend(collect_version_dirs(&home.join(".local/share/fnm/node-versions"), |p| {
            p.join("installation/bin")
        }));
        l.extend(collect_version_dirs(&home.join(".volta/tools/image/node"), |p| p.join("bin")));
        l
    };
    #[cfg(windows)]
    let mut list = {
        let appdata = std::env::var("APPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join("AppData/Roaming"));
        let local = std::env::var("LOCALAPPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join("AppData/Local"));
        let mut l = collect_version_dirs(&appdata.join("nvm"), |p| p.to_path_buf());
        l.extend(collect_version_dirs(&appdata.join("fnm/node-versions"), |p| {
            p.join("installation")
        }));
        l.extend(collect_version_dirs(&local.join("Volta/tools/image/node"), |p| {
            p.to_path_buf()
        }));
        l
    };

    // 兜底：系统 PATH 中的 node
    if let Ok(node) = resolve_bin("node") {
        let dir = node.parent().map(Path::to_path_buf);
        if let Some(dir) = dir {
            if !list.iter().any(|(_, d)| d == &dir) {
                if let Ok(out) = Command::new(&node).args(["-v"]).output() {
                    if let Ok(v) = String::from_utf8(out.stdout) {
                        if let Some(ver) = Version::parse(&v) {
                            list.push((ver, dir));
                        }
                    }
                }
            }
        }
    }
    list.sort_by(|a, b| b.0.cmp(&a.0));
    list
}

fn prepend_path(head: &Path, path: &str) -> String {
    let head = head.to_string_lossy();
    format!("{head}{PATH_SEP}{path}")
}

fn install_hint(spec: &str) -> String {
    let token = spec
        .split_whitespace()
        .next()
        .unwrap_or(spec)
        .trim_start_matches(|c: char| !c.is_ascii_digit() && c != 'v' && c != 'V' && c != 'l');
    let token = token.trim_start_matches(|c| c == 'v' || c == 'V');
    let digits: String = token
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == '.')
        .collect();
    if digits.is_empty() {
        "--lts".into()
    } else {
        digits
    }
}

#[derive(Debug)]
pub struct Runtime {
    pub required: Option<String>,
    pub version: Option<Version>,
    pub path: String,
    pub issue: Option<String>,
}

pub fn resolve(root: &Path) -> Runtime {
    let mut path = base_path().clone();
    let Some(spec) = detect_required(root) else {
        return Runtime {
            required: None,
            version: None,
            path,
            issue: None,
        };
    };
    let resolved = resolve_alias(&spec.raw);
    let alternatives = parse_constraints(&resolved);
    let matched = if alternatives.is_empty() {
        None
    } else {
        installed_runtimes()
            .into_iter()
            .find(|(v, _)| alternatives.iter().any(|set| set.iter().all(|c| c.matches(*v))))
    };
    if let Some((version, bin_dir)) = matched {
        path = prepend_path(&bin_dir, &path);
        Runtime {
            required: Some(spec.raw),
            version: Some(version),
            path,
            issue: None,
        }
    } else {
        let issue = format!(
            "项目要求 Node {}（{}），本机未安装匹配版本，请先执行：nvm install {}",
            spec.raw,
            spec.source,
            install_hint(&resolved)
        );
        Runtime {
            required: Some(spec.raw),
            version: None,
            path,
            issue: Some(issue),
        }
    }
}

/// 供安装依赖 / 启动 / 构建使用：若项目要求的 Node 未安装则直接报错，避免版本不符导致的诡异失败。
pub fn effective_path(root: &Path) -> Result<String, String> {
    let rt = resolve(root);
    match rt.issue {
        Some(msg) => Err(msg),
        None => Ok(rt.path),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_version_specs() {
        assert_eq!(Version::parse("v18.20.8"), Some(Version { major: 18, minor: 20, patch: 8 }));
        assert_eq!(Version::parse("v14.21.3-x64"), None);
        assert_eq!(Version::parse("18"), Some(Version { major: 18, minor: 0, patch: 0 }));

        let v18 = Version { major: 18, minor: 20, patch: 8 };
        let v22 = Version { major: 22, minor: 22, patch: 2 };
        assert!(parse_constraints("18").iter().any(|s| s.iter().all(|c| c.matches(v18))));
        assert!(!parse_constraints("18").iter().any(|s| s.iter().all(|c| c.matches(v22))));
        assert!(parse_constraints(">=16.0.0 <20.0.0").iter().any(|s| s.iter().all(|c| c.matches(v18))));
        assert!(parse_constraints(">=20 || 18.x").iter().any(|s| s.iter().all(|c| c.matches(v18))));
        assert!(parse_constraints("^18.0.0").iter().any(|s| s.iter().all(|c| c.matches(v18))));
        assert!(parse_constraints("~18.20.0").iter().any(|s| s.iter().all(|c| c.matches(v18))));
    }

    #[test]
    fn real_vue_project_detects_nvmrc() {
        let root = Path::new("/Users/songyu/tiejiantou/tiejiantou-web");
        if !root.is_dir() {
            return;
        }
        let spec = detect_required(root).expect("应识别 .nvmrc");
        assert_eq!(spec.raw, "18");
        assert_eq!(spec.source, ".nvmrc");
        let rt = resolve(root);
        assert_eq!(rt.version.map(|v| v.major), Some(18), "应匹配本机已安装的 Node 18");

        let path = effective_path(root).expect("已安装 Node 18");
        let pnpm = crate::process::resolve_bin_with_path("pnpm", &path).expect("应找到 pnpm");
        assert!(pnpm.to_string_lossy().contains("v18.20.8"), "pnpm 应来自 Node 18 目录：{}", pnpm.display());
        let out = Command::new("sh")
            .args(["-c", "node -v"])
            .env("PATH", &path)
            .output()
            .expect("执行 node -v");
        assert_eq!(String::from_utf8_lossy(&out.stdout).trim(), "v18.20.8");
    }
}
