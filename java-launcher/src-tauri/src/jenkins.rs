//! Jenkins 构建视图：复用本地 MCP 配置中的 Jenkins API Token 读取 Job / 构建与日志。
//! 令牌只在本模块内部用于 HTTP Basic 认证，绝不返回给前端、写入日志或写进仓库。

use crate::process::home_dir;
use crate::project_config::StoredConfig;
use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::process::Stdio;

const MAX_LOG_BYTES: usize = 128 * 1024;
const MAX_LOG_LINES: usize = 300;
const BUILD_FIELDS: &str =
    "number,result,timestamp,duration,building,url";

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct JenkinsStatus {
    pub connected: bool,
    pub url: String,
    pub token_source: String,
    pub message: String,
    pub job_count: usize,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct JenkinsBuild {
    pub number: u32,
    pub result: Option<String>,
    pub building: bool,
    pub timestamp: i64,
    pub duration: i64,
    pub url: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct JenkinsParam {
    pub name: String,
    pub param_type: String,
    pub default_value: Option<String>,
    pub choices: Vec<String>,
    pub description: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct JenkinsJob {
    pub name: String,
    pub url: String,
    pub color: String,
    pub disabled: bool,
    pub kind: String,
    pub description: String,
    pub parameters: Vec<JenkinsParam>,
    pub last_build: Option<JenkinsBuild>,
    pub builds: Vec<JenkinsBuild>,
}

struct Creds {
    url: String,
    username: String,
    token: String,
    source: String,
}

impl Creds {
    fn basic_config(&self) -> String {
        let esc = |s: &str| s.replace('\\', "\\\\").replace('"', "\\\"");
        format!("user = \"{}:{}\"\n", esc(&self.username), esc(&self.token))
    }
}

fn non_empty(s: &str) -> Option<String> {
    let s = s.trim();
    if s.is_empty() {
        None
    } else {
        Some(s.to_string())
    }
}

/// 从 CodeBuddy / Claude Code 的 MCP 配置里解析 stdio 形式 mcp-jenkins 的启动参数。
fn creds_from_mcp_config(path: &PathBuf) -> Option<Creds> {
    let text = fs::read_to_string(path).ok()?;
    let v: Value = serde_json::from_str(&text).ok()?;
    let server = v.pointer("/mcpServers/jenkins")?;
    let args = server.get("args")?.as_array()?;
    let mut url = None;
    let mut username = None;
    let mut token = None;
    for (i, arg) in args.iter().enumerate() {
        let Some(key) = arg.as_str() else { continue };
        let Some(val) = args.get(i + 1).and_then(Value::as_str) else {
            continue;
        };
        match key {
            "--jenkins-url" => url = non_empty(val),
            "--jenkins-username" => username = non_empty(val),
            "--jenkins-password" | "--jenkins-token" => token = non_empty(val),
            _ => {}
        }
    }
    // HTTP 形式官方插件：url + Authorization: Basic <base64>
    let http_url = server.get("url").and_then(Value::as_str).and_then(non_empty);
    let url = url.or(http_url)?;
    Some(Creds {
        url: url.trim_end_matches('/').to_string(),
        username: username.unwrap_or_default(),
        token: token.unwrap_or_default(),
        source: path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| "MCP 配置".into()),
    })
}

/// 凭据优先级：应用设置 → 本地 CodeBuddy / Claude Code MCP 配置 → 环境变量。
fn resolve_creds(cfg: &StoredConfig) -> Option<Creds> {
    let mut url = cfg.jenkins_url.as_deref().and_then(non_empty);
    let mut username = cfg.jenkins_username.as_deref().and_then(non_empty);
    let mut token = cfg.jenkins_token.as_deref().and_then(non_empty);
    let mut source = if url.is_some() {
        "应用设置".to_string()
    } else {
        String::new()
    };

    if url.is_none() || username.is_none() || token.is_none() {
        let home = home_dir();
        for path in [
            home.join(".codebuddy").join("mcp.json"),
            home.join(".claude.json"),
        ] {
            if let Some(mcp) = creds_from_mcp_config(&path) {
                url = url.or_else(|| non_empty(&mcp.url));
                username = username.or(Some(mcp.username));
                token = token.or(Some(mcp.token));
                if source.is_empty() {
                    source = mcp.source;
                }
                break;
            }
        }
    }

    if url.is_none() || username.is_none() || token.is_none() {
        url = url.or_else(|| std::env::var("JENKINS_URL").ok().and_then(|s| non_empty(&s)));
        username = username.or_else(|| {
            std::env::var("JENKINS_USER")
                .or_else(|_| std::env::var("JENKINS_USERNAME"))
                .ok()
                .and_then(|s| non_empty(&s))
        });
        token = token.or_else(|| {
            std::env::var("JENKINS_TOKEN")
                .or_else(|_| std::env::var("JENKINS_PASSWORD"))
                .ok()
                .and_then(|s| non_empty(&s))
        });
        if source.is_empty() {
            source = "环境变量".into();
        }
    }

    let url = url?;
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return None;
    }
    let username = username.unwrap_or_default();
    let token = token.unwrap_or_default();
    if username.is_empty() || token.is_empty() {
        return None;
    }
    Some(Creds {
        url: url.trim_end_matches('/').to_string(),
        username,
        token,
        source: if source.is_empty() { "本地配置".into() } else { source },
    })
}

/// 用系统自带 curl 调用 Jenkins REST API：凭据经 stdin 配置传入，不出现在 ps 命令行。
fn api_get(creds: &Creds, path: &str) -> Result<(u16, String), String> {
    let url = format!("{}{}", creds.url, path);
    let mut cmd = crate::process::command("curl");
    cmd.arg("-sS")
        .arg("-g")
        .arg("--max-time")
        .arg("20")
        .arg("--config")
        .arg("-")
        .arg("-w")
        .arg("\n__HTTP__%{http_code}")
        .arg(&url)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn().map_err(|e| format!("无法调用 curl：{e}"))?;
    {
        let mut stdin = child.stdin.take().ok_or_else(|| "无法写入 curl 配置".to_string())?;
        stdin
            .write_all(creds.basic_config().as_bytes())
            .map_err(|e| format!("写入认证信息失败：{e}"))?;
    }
    let out = child
        .wait_with_output()
        .map_err(|e| format!("Jenkins 请求失败：{e}"))?;
    if !out.status.success() {
        return Err(format!(
            "Jenkins 请求失败：{}",
            String::from_utf8_lossy(&out.stderr).trim()
        ));
    }
    let text = String::from_utf8_lossy(&out.stdout);
    let (body, code) = match text.rfind("\n__HTTP__") {
        Some(pos) => {
            let code = text[pos + 9..].trim().parse::<u16>().unwrap_or(0);
            (&text[..pos], code)
        }
        None => (text.as_ref(), 0),
    };
    Ok((code, body.to_string()))
}

fn api_json(creds: &Creds, path: &str) -> Result<Value, String> {
    let (code, body) = api_get(creds, path)?;
    if code != 200 {
        if code == 401 || code == 403 {
            return Err(format!("Jenkins 认证失败（HTTP {code}），请检查 API Token 与权限"));
        }
        return Err(format!("Jenkins 返回 HTTP {code}：{}", body.chars().take(120).collect::<String>()));
    }
    serde_json::from_str(&body).map_err(|_| {
        format!(
            "Jenkins 返回非 JSON（HTTP {code}）：{}",
            body.chars().take(120).collect::<String>()
        )
    })
}

fn parse_build(v: &Value) -> Option<JenkinsBuild> {
    Some(JenkinsBuild {
        number: v.get("number")?.as_u64()? as u32,
        result: v.get("result").and_then(Value::as_str).map(str::to_string),
        building: v.get("building").and_then(Value::as_bool).unwrap_or(false),
        timestamp: v.get("timestamp").and_then(Value::as_i64).unwrap_or(0),
        duration: v.get("duration").and_then(Value::as_i64).unwrap_or(0),
        url: v.get("url").and_then(Value::as_str).unwrap_or("").to_string(),
    })
}

/// 按 Job 名称 / 描述区分前后端：含 web 或 -app-upload、描述含「前端」归为前端。
fn classify(name: &str, description: &str) -> &'static str {
    let n = name.to_ascii_lowercase();
    if n.contains("web") || n.ends_with("-app-upload") || description.contains("前端") {
        "frontend"
    } else {
        "backend"
    }
}

fn map_jobs(v: &Value) -> Vec<JenkinsJob> {
    let Some(items) = v.get("jobs").and_then(Value::as_array) else {
        return Vec::new();
    };
    items
        .iter()
        .filter_map(|item| {
            let name = item.get("name")?.as_str()?.to_string();
            let color = item.get("color").and_then(Value::as_str).unwrap_or("").to_string();
            let description = item
                .get("description")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let parameters = item
                .get("property")
                .and_then(Value::as_array)
                .map(|props| {
                    props
                        .iter()
                        .flat_map(|p| {
                            p.get("parameterDefinitions")
                                .and_then(Value::as_array)
                                .into_iter()
                                .flatten()
                        })
                        .filter_map(|p| {
                            Some(JenkinsParam {
                                name: p.get("name")?.as_str()?.to_string(),
                                param_type: p
                                    .get("type")
                                    .and_then(Value::as_str)
                                    .unwrap_or("")
                                    .to_string(),
                                default_value: p
                                    .get("defaultParameterValue")
                                    .and_then(|v| v.get("value"))
                                    .and_then(|v| match v {
                                        Value::String(s) => Some(s.clone()),
                                        Value::Null => None,
                                        other => Some(other.to_string()),
                                    }),
                                choices: p
                                    .get("choices")
                                    .and_then(Value::as_array)
                                    .map(|a| {
                                        a.iter()
                                            .filter_map(|c| c.as_str().map(str::to_string))
                                            .collect()
                                    })
                                    .unwrap_or_default(),
                                description: p
                                    .get("description")
                                    .and_then(Value::as_str)
                                    .unwrap_or("")
                                    .to_string(),
                            })
                        })
                        .collect()
                })
                .unwrap_or_default();
            let last_build = item.get("lastBuild").and_then(parse_build);
            let builds = item
                .get("builds")
                .and_then(Value::as_array)
                .map(|arr| arr.iter().filter_map(parse_build).collect())
                .unwrap_or_default();
            Some(JenkinsJob {
                kind: classify(&name, &description).into(),
                name,
                url: item.get("url").and_then(Value::as_str).unwrap_or("").to_string(),
                disabled: color == "disabled",
                color,
                description,
                parameters,
                last_build,
                builds,
            })
        })
        .collect()
}

fn jobs_tree() -> String {
    format!(
        "jobs[name,url,color,description,property[parameterDefinitions[name,type,defaultParameterValue[value],description,choices]],lastBuild[{BUILD_FIELDS}],builds[{BUILD_FIELDS}]{{0,8}}]"
    )
}

fn config_from_state() -> StoredConfig {
    crate::project_config::ConfigStore::new(&crate::data_dir()).load()
}

#[tauri::command]
pub fn jenkins_status() -> JenkinsStatus {
    let cfg = config_from_state();
    let Some(creds) = resolve_creds(&cfg) else {
        return JenkinsStatus {
            connected: false,
            url: cfg.jenkins_url.unwrap_or_default(),
            token_source: String::new(),
            message: "未找到 Jenkins 连接配置：可在「设置 → Jenkins 构建」填写，或配置本地 Jenkins MCP".into(),
            job_count: 0,
        };
    };
    match api_json(&creds, "/api/json?tree=jobs[name]") {
        Ok(v) => JenkinsStatus {
            connected: true,
            url: creds.url,
            token_source: creds.source,
            message: "已连接".into(),
            job_count: v.get("jobs").and_then(Value::as_array).map(|a| a.len()).unwrap_or(0),
        },
        Err(e) => JenkinsStatus {
            connected: false,
            url: creds.url,
            token_source: creds.source,
            message: e,
            job_count: 0,
        },
    }
}

#[tauri::command]
pub fn jenkins_list_jobs() -> Result<Vec<JenkinsJob>, String> {
    let cfg = config_from_state();
    let creds = resolve_creds(&cfg).ok_or_else(|| {
        "未找到 Jenkins 连接配置：可在「设置 → Jenkins 构建」填写，或配置本地 Jenkins MCP".to_string()
    })?;
    let path = format!("/api/json?tree={}", jobs_tree());
    let v = api_json(&creds, &path)?;
    let mut jobs = map_jobs(&v);
    jobs.sort_by(|a, b| {
        a.disabled
            .cmp(&b.disabled)
            .then_with(|| a.kind.cmp(&b.kind))
            .then_with(|| a.name.cmp(&b.name))
    });
    Ok(jobs)
}

/// 先从 Jenkins 拉回真实 Job 列表再匹配，杜绝任意路径拼接。
fn resolve_job_url(creds: &Creds, name: &str) -> Result<String, String> {
    let v = api_json(creds, "/api/json?tree=jobs[name,url]")?;
    let jobs = v.get("jobs").and_then(Value::as_array).ok_or("Jenkins 返回格式异常")?;
    let found = jobs
        .iter()
        .find(|j| j.get("name").and_then(Value::as_str) == Some(name))
        .and_then(|j| j.get("url").and_then(Value::as_str));
    let Some(url) = found else {
        return Err(format!("未找到 Job：{name}"));
    };
    if !url.starts_with(&creds.url) {
        return Err("Job URL 不属于当前 Jenkins 实例".into());
    }
    Ok(url.to_string())
}

#[tauri::command]
pub fn jenkins_get_build_log(name: String, number: Option<u32>) -> Result<String, String> {
    let cfg = config_from_state();
    let creds = resolve_creds(&cfg).ok_or("未找到 Jenkins 连接配置")?;
    let job = api_json(&creds, "/api/json?tree=jobs[name,url,lastBuild[number,url]]")?
        .get("jobs")
        .and_then(Value::as_array)
        .ok_or("Jenkins 返回格式异常")?
        .iter()
        .find(|j| j.get("name").and_then(Value::as_str) == Some(&name))
        .cloned()
        .ok_or_else(|| format!("未找到 Job：{name}"))?;
    let job_url = job.get("url").and_then(Value::as_str).unwrap_or("");
    if !job_url.starts_with(&creds.url) {
        return Err("Job URL 不属于当前 Jenkins 实例".into());
    }
    let tail = match number {
        Some(n) => format!("{}{n}/logText/progressiveText", job_url.trim_end_matches('/')),
        None => {
            let Some(url) = job
                .get("lastBuild")
                .and_then(|b| b.get("url"))
                .and_then(Value::as_str)
            else {
                return Ok("该任务暂无构建记录，无法查看日志。".into());
            };
            format!("{url}logText/progressiveText")
        }
    };
    let path = tail
        .strip_prefix(&creds.url)
        .ok_or("Job URL 不属于当前 Jenkins 实例")?;
    let (code, body) = api_get(&creds, path)?;
    if code == 404 {
        return Err(format!("构建 #{} 的日志不存在或已被清理", number.map(|n| n.to_string()).unwrap_or_else(|| "最近".into())));
    }
    if code != 200 {
        return Err(format!("Jenkins 返回 HTTP {code}"));
    }
    let bytes = body.as_bytes();
    let start = bytes.len().saturating_sub(MAX_LOG_BYTES);
    let mut slice = &bytes[start..];
    if let Some(pos) = slice.iter().position(|&b| b == b'\n') {
        slice = &slice[pos + 1..];
    }
    let text = String::from_utf8_lossy(slice);
    let lines: Vec<&str> = text.lines().collect();
    let skip = lines.len().saturating_sub(MAX_LOG_LINES);
    let mut result = lines[skip..].join("\n");
    if start > 0 || skip > 0 {
        result.insert_str(0, "…（仅展示最近部分日志）\n");
    }
    Ok(result)
}

fn encode_form(s: &str) -> String {
    let mut out = String::new();
    for b in s.as_bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(*b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

/// Jenkins 默认 CSRF crumb 与会话绑定：取 crumb 和 POST 构建必须共用同一 cookie jar。
/// 凭据与表单体经临时 600 权限配置传入，不出现在 ps 命令行。
fn crumb_post(creds: &Creds, path: &str, form: &str) -> Result<(u16, String), String> {
    let pid = std::process::id();
    let cookie_path = std::env::temp_dir().join(format!("qt-jenkins-cookie-{pid}"));
    let cfg_path = std::env::temp_dir().join(format!("qt-jenkins-{pid}.cfg"));
    let _ = fs::remove_file(&cfg_path);

    // 1. 取 crumb（带 cookie jar）
    let mut crumb_cmd = crate::process::command("curl");
    crumb_cmd
        .arg("-sS")
        .arg("-g")
        .arg("--max-time")
        .arg("20")
        .arg("-b")
        .arg(&cookie_path)
        .arg("-c")
        .arg(&cookie_path)
        .arg("--config")
        .arg("-")
        .arg(format!("{}/crumbIssuer/api/json", creds.url))
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = crumb_cmd.spawn().map_err(|e| format!("无法调用 curl：{e}"))?;
    {
        let mut stdin = child.stdin.take().ok_or("无法写入 curl 配置")?;
        stdin
            .write_all(creds.basic_config().as_bytes())
            .map_err(|e| format!("写入认证信息失败：{e}"))?;
    }
    let crumb_out = child
        .wait_with_output()
        .map_err(|e| format!("获取 Jenkins crumb 失败：{e}"))?;
    let crumb_v: Value = serde_json::from_slice(&crumb_out.stdout)
        .map_err(|_| "获取 Jenkins CSRF crumb 失败，请检查 Token 与权限".to_string())?;
    let crumb = crumb_v
        .get("crumb")
        .and_then(Value::as_str)
        .ok_or("Jenkins 未返回 CSRF crumb")?;
    let field = crumb_v
        .get("crumbRequestField")
        .and_then(Value::as_str)
        .unwrap_or("Jenkins-Crumb");

    // 2. POST 构建（同一 cookie jar + crumb header）
    let esc = |s: &str| s.replace('\\', "\\\\").replace('"', "\\\"");
    let mut config = creds.basic_config();
    config.push_str(&format!("header = \"{}: {}\"\n", esc(field), esc(crumb)));
    config.push_str("header = \"Content-Type: application/x-www-form-urlencoded\"\n");
    config.push_str(&format!("data-binary = \"{}\"\n", esc(form)));
    fs::write(&cfg_path, &config).map_err(|e| format!("写入临时请求配置失败：{e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&cfg_path, fs::Permissions::from_mode(0o600));
    }
    let url = format!("{}{}", creds.url, path);
    let result = crate::process::command("curl")
        .arg("-sS")
        .arg("-g")
        .arg("--max-time")
        .arg("25")
        .arg("-b")
        .arg(&cookie_path)
        .arg("-c")
        .arg(&cookie_path)
        .arg("--config")
        .arg(&cfg_path)
        .arg("-X")
        .arg("POST")
        .arg("-w")
        .arg("\n__HTTP__%{http_code}")
        .arg(&url)
        .output()
        .map_err(|e| format!("Jenkins 请求失败：{e}"));
    let _ = fs::remove_file(&cfg_path);
    let _ = fs::remove_file(&cookie_path);
    let out = result?;
    if !out.status.success() {
        return Err(format!(
            "Jenkins 请求失败：{}",
            String::from_utf8_lossy(&out.stderr).trim()
        ));
    }
    let text = String::from_utf8_lossy(&out.stdout);
    let (body, code) = match text.rfind("\n__HTTP__") {
        Some(pos) => (
            &text[..pos],
            text[pos + 9..].trim().parse::<u16>().unwrap_or(0),
        ),
        None => (text.as_ref(), 0),
    };
    Ok((code, body.to_string()))
}

#[tauri::command]
pub fn jenkins_trigger_build(
    name: String,
    params: Option<std::collections::HashMap<String, String>>,
) -> Result<(), String> {
    let cfg = config_from_state();
    let creds = resolve_creds(&cfg).ok_or("未找到 Jenkins 连接配置")?;
    let job_url = resolve_job_url(&creds, &name)?;

    let params = params.unwrap_or_default();
    let form = params
        .iter()
        .map(|(k, v)| format!("{}={}", encode_form(k), encode_form(v)))
        .collect::<Vec<_>>()
        .join("&");
    let suffix = if form.is_empty() && params.is_empty() {
        "build"
    } else {
        "buildWithParameters"
    };
    let full = format!("{}{suffix}", job_url.trim_end_matches('/'));
    let path = full
        .strip_prefix(&creds.url)
        .ok_or("Job URL 不属于当前 Jenkins 实例")?;
    let (code, body) = crumb_post(&creds, path, &form)?;
    if code == 200 || code == 201 {
        Ok(())
    } else if code == 401 || code == 403 {
        Err(format!("触发构建被拒绝（HTTP {code}）：请检查 API Token 的 Build 权限"))
    } else {
        Err(format!("触发构建失败（HTTP {code}）：{}", body.chars().take(120).collect::<String>()))
    }
}

/// Git Parameter 插件的分支 / tag 选项（与 wlclouds-ops 的 get_job_params 同接口）。
#[tauri::command]
pub fn jenkins_get_param_choices(name: String, param: String) -> Result<Vec<String>, String> {
    let cfg = config_from_state();
    let creds = resolve_creds(&cfg).ok_or("未找到 Jenkins 连接配置")?;
    let job_url = resolve_job_url(&creds, &name)?;
    let job_path = job_url
        .strip_prefix(&creds.url)
        .ok_or("Job URL 不属于当前 Jenkins 实例")?;
    // 校验参数确属该 Job 的 GitParameterDefinition，避免任意 descriptor 查询
    let defs_v = api_json(
        &creds,
        "/api/json?tree=jobs[name,property[parameterDefinitions[name,type]]]",
    )?;
    let is_git_param = defs_v
        .get("jobs")
        .and_then(Value::as_array)
        .and_then(|jobs| jobs.iter().find(|j| j.get("name").and_then(Value::as_str) == Some(&name)))
        .and_then(|j| j.get("property"))
        .and_then(Value::as_array)
        .map(|props| {
            props.iter().any(|p| {
                p.get("parameterDefinitions")
                    .and_then(Value::as_array)
                    .map(|arr| {
                        arr.iter().any(|d| {
                            d.get("name").and_then(Value::as_str) == Some(&param)
                                && d.get("type")
                                    .and_then(Value::as_str)
                                    .map(|t| t.contains("GitParameter"))
                                    .unwrap_or(false)
                        })
                    })
                    .unwrap_or(false)
            })
        })
        .unwrap_or(false);
    if !is_git_param {
        return Err("仅 Git 参数支持拉取分支 / tag 列表".into());
    }
    let path = format!(
        "{job_path}descriptorByName/net.uaznia.lukanus.hudson.plugins.gitparameter.GitParameterDefinition/fillValueItems?param={}",
        encode_form(&param)
    );
    let v = api_json(&creds, &path)?;
    let choices = v
        .get("values")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.get("value").and_then(Value::as_str).filter(|s| !s.is_empty()).map(str::to_string))
                .collect()
        })
        .unwrap_or_default();
    Ok(choices)
}

#[tauri::command]
pub fn jenkins_open_job(name: String) -> Result<(), String> {
    let cfg = config_from_state();
    let creds = resolve_creds(&cfg).ok_or("未找到 Jenkins 连接配置")?;
    let url = resolve_job_url(&creds, &name)?;
    #[cfg(target_os = "macos")]
    std::process::Command::new("open")
        .arg(&url)
        .status()
        .map_err(|e| format!("打开浏览器失败：{e}"))?;
    #[cfg(target_os = "windows")]
    crate::process::win_impl::open_url(&url)?;
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    std::process::Command::new("xdg-open")
        .arg(&url)
        .status()
        .map_err(|e| format!("打开浏览器失败：{e}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_frontend_and_backend_jobs() {
        assert_eq!(classify("qianjie-web-prod", ""), "frontend");
        assert_eq!(classify("weiyuntong-prod-web", ""), "frontend");
        assert_eq!(classify("tiejiantou-app-upload", ""), "frontend");
        assert_eq!(classify("qianjie-sit-web", "qianjie前端"), "frontend");
        assert_eq!(classify("qianjie-test", ""), "backend");
        assert_eq!(classify("wlclouds-ops", ""), "backend");
        assert_eq!(classify("weiyuntong-accounts", ""), "backend");
    }

    #[test]
    fn reads_creds_from_mcp_config() {
        let path = std::env::temp_dir().join(format!("qt-jenkins-mcp-{}.json", std::process::id()));
        fs::write(
            &path,
            r#"{"mcpServers":{"jenkins":{"type":"stdio","command":"uvx","args":["mcp-jenkins","--jenkins-url","http://127.0.0.1:18080","--jenkins-username","bot","--jenkins-password","fake-token","--read-only"]}}}"#,
        )
        .unwrap();
        let creds = creds_from_mcp_config(&path).expect("应解析出 Jenkins 配置");
        assert_eq!(creds.url, "http://127.0.0.1:18080");
        assert_eq!(creds.username, "bot");
        assert_eq!(creds.token, "fake-token");
        assert!(creds.basic_config().contains("user = \"bot:fake-token\""));
        let _ = fs::remove_file(&path);
    }

    #[test]
    fn maps_jobs_and_recent_builds() {
        let sample = serde_json::json!({
            "jobs": [
                {
                    "name": "qianjie-web-prod",
                    "url": "http://jenkins/job/qianjie-web-prod/",
                    "color": "blue",
                    "description": "前端发布",
                    "property": [
                        {"parameterDefinitions": [
                            {"name": "REF", "type": "GitParameterDefinition", "defaultParameterValue": {"value": "master"}, "choices": [], "description": "分支或 tag"},
                            {"name": "ENV", "type": "ChoiceParameterDefinition", "defaultParameterValue": {"value": "test"}, "choices": ["test", "prod"], "description": ""}
                        ]}
                    ],
                    "lastBuild": {"number": 8, "result": "SUCCESS", "building": false, "timestamp": 1000, "duration": 2000, "url": "http://jenkins/job/qianjie-web-prod/8/"},
                    "builds": [
                        {"number": 8, "result": "SUCCESS", "building": false, "timestamp": 1000, "duration": 2000, "url": "http://jenkins/job/qianjie-web-prod/8/"},
                        {"number": 7, "result": "FAILURE", "building": false, "timestamp": 900, "duration": 1000, "url": "http://jenkins/job/qianjie-web-prod/7/"}
                    ]
                },
                {
                    "name": "wlclouds-ops",
                    "url": "http://jenkins/job/wlclouds-ops/",
                    "color": "disabled",
                    "description": "",
                    "lastBuild": null,
                    "builds": []
                }
            ]
        });
        let jobs = map_jobs(&sample);
        assert_eq!(jobs.len(), 2);
        assert_eq!(jobs[0].kind, "frontend");
        assert!(!jobs[0].disabled);
        assert_eq!(jobs[0].last_build.as_ref().unwrap().number, 8);
        assert_eq!(jobs[0].builds.len(), 2);
        assert_eq!(jobs[0].builds[1].result.as_deref(), Some("FAILURE"));
        assert_eq!(jobs[1].kind, "backend");
        assert!(jobs[1].disabled);
        assert_eq!(jobs[0].parameters.len(), 2);
        assert_eq!(jobs[0].parameters[0].name, "REF");
        assert_eq!(jobs[0].parameters[0].default_value.as_deref(), Some("master"));
        assert_eq!(jobs[0].parameters[1].choices, vec!["test", "prod"]);
        assert!(jobs[1].parameters.is_empty());
    }

    #[test]
    fn encodes_form_values() {
        assert_eq!(encode_form("origin/master"), "origin%2Fmaster");
        assert_eq!(encode_form("v1.2.3 & x=1"), "v1.2.3%20%26%20x%3D1");
    }
}
