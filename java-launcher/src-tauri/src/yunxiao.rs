//! 云效「我的任务」：复用本地云效 MCP 的访问令牌直连云效 OpenAPI，无需网页登录。

use crate::process::home_dir;
use crate::project_config::StoredConfig;
use serde::Serialize;
use serde_json::{json, Value};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Mutex;
use std::time::{Duration, Instant};

const API_BASE: &str = "https://openapi-rdc.aliyuncs.com";
const DEFAULT_ORG_ID: &str = "6326dd9f419338aaa2b12bc7";
const DEFAULT_SPACE_ID: &str = "e8d011193c724f237b0d1ef154";

/// 本组织常见未终结状态：待确认 / 待处理 / 重新打开 / 已确认 / 分析中 / 分析完成 /
/// 设计中 / 设计完成 / 开发中 / 开发完成 / 处理中 / 待测试 / 测试中 / 待验收
const ACTIVE_STATUSES: &str = "28,100005,30,32,154395,165115,156603,307012,142838,100011,100010,1757acca546775d33587ee0e24,100012,4bd9adb7984ecf063aaa9234e8";

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct YunxiaoField {
    pub name: String,
    pub value: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct YunxiaoTask {
    pub id: String,
    pub serial_number: String,
    pub subject: String,
    pub description: String,
    pub category: String,
    pub workitem_type: String,
    pub status_id: String,
    pub status_name: String,
    pub priority: String,
    pub product_line: String,
    pub sprint: String,
    pub actual_hours: String,
    pub assignee: String,
    pub creator: String,
    pub gmt_create: i64,
    pub gmt_modified: i64,
    pub parent_id: String,
    pub custom_fields: Vec<YunxiaoField>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct YunxiaoTaskDetail {
    pub id: String,
    pub serial_number: String,
    pub description: String,
    pub format_type: String,
    pub parent_id: String,
    pub parent_serial: String,
    pub estimate_hours: String,
    pub actual_hours: String,
    pub verifier: String,
    pub participants: Vec<String>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct YunxiaoEffort {
    pub id: String,
    pub workitem_id: String,
    pub hours: f64,
    pub date: String,
    pub description: String,
    pub creator: String,
    pub gmt_create: i64,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct YunxiaoChangeRequest {
    pub id: String,
    pub title: String,
    pub state: String,
    pub author: String,
    pub repository_id: String,
    pub created_at: i64,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct YunxiaoStatus {
    pub connected: bool,
    pub token_source: String,
    pub org_id: String,
    pub space_id: String,
    pub user_id: String,
    pub user_name: String,
    pub message: String,
}

fn effective_org_id(cfg: &StoredConfig) -> String {
    let org = cfg.yunxiao_org_id.trim();
    if org.is_empty() {
        DEFAULT_ORG_ID.into()
    } else {
        org.into()
    }
}

fn effective_space_id(cfg: &StoredConfig) -> String {
    let space = cfg.yunxiao_space_id.trim();
    if space.is_empty() {
        DEFAULT_SPACE_ID.into()
    } else {
        space.into()
    }
}

fn non_empty(s: &str) -> Option<String> {
    let s = s.trim();
    if s.is_empty() { None } else { Some(s.to_string()) }
}

fn token_from_json_mcp(path: &Path, label: &str) -> Option<(String, String)> {
    let text = fs::read_to_string(path).ok()?;
    let v: Value = serde_json::from_str(&text).ok()?;
    let t = v
        .pointer("/mcpServers/yunxiao/env/YUNXIAO_ACCESS_TOKEN")
        .and_then(Value::as_str)
        .and_then(non_empty)?;
    Some((t, label.into()))
}

fn token_from_codex_config(path: &Path) -> Option<(String, String)> {
    let text = fs::read_to_string(path).ok()?;
    let mut in_section = false;
    for line in text.lines() {
        let l = line.trim();
        if l.starts_with('[') {
            in_section = l == "[mcp_servers.yunxiao.env]";
            continue;
        }
        if in_section {
            if let Some((k, v)) = l.split_once('=') {
                if k.trim() == "YUNXIAO_ACCESS_TOKEN" {
                    if let Some(t) = non_empty(v.trim().trim_matches('"').trim_matches('\'')) {
                        return Some((t, "Codex MCP 配置".into()));
                    }
                }
            }
        }
    }
    None
}

/// cc-switch v3 把 MCP 配置存在 SQLite 的 mcp_servers 表里，server_config 是 JSON。
fn token_from_cc_switch_db(db_path: &Path) -> Option<(String, String)> {
    if !db_path.exists() {
        return None;
    }
    let out = crate::process::command("sqlite3")
        .arg("-readonly")
        .arg(db_path)
        .arg("SELECT server_config FROM mcp_servers WHERE name = 'yunxiao' LIMIT 1")
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let cfg: Value = serde_json::from_slice(&out.stdout).ok()?;
    let t = cfg
        .pointer("/env/YUNXIAO_ACCESS_TOKEN")
        .and_then(Value::as_str)
        .and_then(non_empty)?;
    Some((t, "cc-switch MCP 配置".into()))
}

/// 多来源查找，命中即用：研控台设置 → 各客户端本地 MCP 配置 → cc-switch → 环境变量。
fn resolve_token(cfg: &StoredConfig) -> Result<(String, String), String> {
    if let Some(t) = cfg.yunxiao_token.as_deref().and_then(non_empty) {
        return Ok((t, "研控台设置".into()));
    }
    let home = home_dir();
    let candidates: [(PathBuf, &str); 4] = [
        (home.join(".codebuddy/mcp.json"), "CodeBuddy MCP 配置"),
        (home.join(".claude.json"), "Claude Code MCP 配置"),
        (home.join(".workbuddy/mcp.json"), "WorkBuddy MCP 配置"),
        (home.join(".cursor/mcp.json"), "Cursor MCP 配置"),
    ];
    for (path, label) in candidates {
        if let Some(found) = token_from_json_mcp(&path, label) {
            return Ok(found);
        }
    }
    if let Some(found) = token_from_cc_switch_db(&home.join(".cc-switch/cc-switch.db")) {
        return Ok(found);
    }
    if let Some(found) = token_from_codex_config(&home.join(".codex/config.toml")) {
        return Ok(found);
    }
    if let Ok(t) = std::env::var("YUNXIAO_ACCESS_TOKEN") {
        if let Some(t) = non_empty(&t) {
            return Ok((t, "环境变量".into()));
        }
    }
    Err("未找到云效访问令牌：可在「设置 → 云效」填写，或在 CodeBuddy / Claude Code / WorkBuddy / Codex / cc-switch 中配置云效 MCP".into())
}

/// 用系统自带 curl 调用云效 OpenAPI，避免引入额外 TLS 依赖；请求体走 stdin，不经 shell。
fn api_request(token: &str, method: &str, path: &str, body: Option<Value>) -> Result<Value, String> {
    let url = format!("{API_BASE}{path}");
    let body_str = body.map(|b| b.to_string());
    let mut cmd = crate::process::command("curl");
    cmd.arg("-sS")
        .arg("--max-time")
        .arg("25")
        .arg("-X")
        .arg(method)
        .arg("-H")
        .arg("Accept: application/json")
        .arg("-H")
        .arg("Content-Type: application/json")
        .arg("-H")
        .arg(format!("x-yunxiao-token: {token}"));
    if body_str.is_some() {
        cmd.arg("--data-binary").arg("@-");
    }
    cmd.arg(&url)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn().map_err(|e| format!("无法调用 curl：{e}"))?;
    if let Some(text) = body_str {
        let mut stdin = child.stdin.take().ok_or_else(|| "无法写入请求体".to_string())?;
        stdin
            .write_all(text.as_bytes())
            .map_err(|e| format!("写入请求体失败：{e}"))?;
    }
    let out = child
        .wait_with_output()
        .map_err(|e| format!("云效请求失败：{e}"))?;
    if !out.status.success() {
        return Err(format!(
            "云效请求失败：{}",
            String::from_utf8_lossy(&out.stderr).trim()
        ));
    }
    let text = String::from_utf8_lossy(&out.stdout);
    let value: Value = serde_json::from_str(&text).map_err(|_| {
        format!(
            "云效返回非 JSON：{}",
            text.chars().take(200).collect::<String>()
        )
    })?;
    if value.get("success").and_then(Value::as_bool) == Some(false) {
        let msg = value
            .get("errorMessage")
            .or_else(|| value.get("errorMsg"))
            .and_then(Value::as_str)
            .unwrap_or("未知错误");
        return Err(format!("云效接口错误：{msg}"));
    }
    Ok(value)
}

/// 缓存当前用户 5 分钟：一次页面加载会并发 4 个云效命令，避免重复请求 /platform/user。
static CURRENT_USER_CACHE: Mutex<Option<(String, String, String, Instant)>> = Mutex::new(None);

fn current_user(token: &str) -> Result<(String, String), String> {
    let mut cache = CURRENT_USER_CACHE.lock().unwrap();
    if let Some((cached_token, id, name, at)) = cache.as_ref() {
        if cached_token == token && at.elapsed() < Duration::from_secs(300) {
            return Ok((id.clone(), name.clone()));
        }
    }
    let v = api_request(token, "GET", "/oapi/v1/platform/user", None)?;
    let id = v
        .get("id")
        .and_then(Value::as_str)
        .ok_or_else(|| "云效未返回当前用户 ID".to_string())?;
    let name = v
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    *cache = Some((token.to_string(), id.to_string(), name.clone(), Instant::now()));
    Ok((id.to_string(), name))
}

fn workitems_path(org_id: &str, suffix: &str) -> String {
    format!("/oapi/v1/projex/organizations/{org_id}/workitems{suffix}")
}

fn str_field(v: &Value, key: &str) -> String {
    v.get(key).and_then(Value::as_str).unwrap_or("").to_string()
}

fn custom_field(item: &Value, name: &str) -> String {
    item.get("customFieldValues")
        .and_then(Value::as_array)
        .and_then(|fields| {
            fields
                .iter()
                .find(|f| f.get("fieldName").and_then(Value::as_str) == Some(name))
        })
        .and_then(|f| f.get("values"))
        .and_then(Value::as_array)
        .and_then(|vals| vals.first())
        .and_then(|v| v.get("displayValue").or_else(|| v.get("identifier")))
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string()
}

fn parse_task(item: &Value) -> YunxiaoTask {
    let status = item.get("status").unwrap_or(&Value::Null);
    let workitem_type = item.get("workitemType").unwrap_or(&Value::Null);
    let sprint = item.get("sprint").unwrap_or(&Value::Null);
    let assigned = item.get("assignedTo").unwrap_or(&Value::Null);
    let creator = item.get("creator").unwrap_or(&Value::Null);
    let custom_fields = item
        .get("customFieldValues")
        .and_then(Value::as_array)
        .map(|fields| {
            fields
                .iter()
                .filter_map(|f| {
                    let name = f.get("fieldName")?.as_str()?.to_string();
                    let value = f
                        .get("values")?
                        .as_array()?
                        .first()?
                        .get("displayValue")?
                        .as_str()?
                        .to_string();
                    if value.is_empty() {
                        None
                    } else {
                        Some(YunxiaoField { name, value })
                    }
                })
                .collect()
        })
        .unwrap_or_default();

    YunxiaoTask {
        id: str_field(item, "id"),
        serial_number: str_field(item, "serialNumber"),
        subject: str_field(item, "subject"),
        description: str_field(item, "description"),
        category: str_field(item, "categoryId"),
        workitem_type: str_field(workitem_type, "name"),
        status_id: str_field(status, "id"),
        status_name: str_field(status, "name"),
        priority: custom_field(item, "优先级"),
        product_line: custom_field(item, "产品线"),
        sprint: str_field(sprint, "name"),
        actual_hours: custom_field(item, "实际工时汇总"),
        assignee: str_field(assigned, "name"),
        creator: str_field(creator, "name"),
        gmt_create: item.get("gmtCreate").and_then(Value::as_i64).unwrap_or(0),
        gmt_modified: item.get("gmtModified").and_then(Value::as_i64).unwrap_or(0),
        parent_id: str_field(item, "parentId"),
        custom_fields,
    }
}

fn conditions_json(user_id: &str, scope: &str, statuses: Option<&str>) -> String {
    let field = if scope == "created" { "creator" } else { "assignedTo" };
    let mut filters = vec![json!({
        "className": "user",
        "fieldIdentifier": field,
        "format": "list",
        "operator": "CONTAINS",
        "toValue": null,
        "value": [user_id]
    })];
    if let Some(s) = statuses {
        let values: Vec<&str> = s.split(',').map(str::trim).filter(|v| !v.is_empty()).collect();
        if !values.is_empty() {
            filters.push(json!({
                "className": "status",
                "fieldIdentifier": "status",
                "format": "list",
                "operator": "CONTAINS",
                "toValue": null,
                "value": values
            }));
        }
    }
    json!({ "conditionGroups": [filters] }).to_string()
}

#[tauri::command]
pub fn yunxiao_status(state: tauri::State<'_, crate::AppState>) -> Result<YunxiaoStatus, String> {
    let cfg = state.config.lock().unwrap().clone();
    let org_id = effective_org_id(&cfg);
    let space_id = effective_space_id(&cfg);
    match resolve_token(&cfg) {
        Err(e) => Ok(YunxiaoStatus {
            connected: false,
            token_source: String::new(),
            org_id,
            space_id,
            user_id: String::new(),
            user_name: String::new(),
            message: e,
        }),
        Ok((token, source)) => match current_user(&token) {
            Ok((user_id, user_name)) => Ok(YunxiaoStatus {
                connected: true,
                token_source: source,
                org_id,
                space_id,
                user_id,
                user_name,
                message: "已连接云效".into(),
            }),
            Err(e) => Ok(YunxiaoStatus {
                connected: false,
                token_source: source,
                org_id,
                space_id,
                user_id: String::new(),
                user_name: String::new(),
                message: e,
            }),
        },
    }
}

fn search_tasks(
    token: &str,
    org_id: &str,
    space_id: &str,
    user_id: &str,
    scope: &str,
    include_done: bool,
) -> Result<Vec<YunxiaoTask>, String> {
    let payload = json!({
        "category": "Req,Task,Bug",
        "spaceId": space_id,
        "spaceType": "Project",
        "conditions": conditions_json(user_id, scope, if include_done { None } else { Some(ACTIVE_STATUSES) }),
        "orderBy": "gmtModified",
        "sort": "desc",
        "page": 1,
        "perPage": 100
    });
    let resp = api_request(token, "POST", &workitems_path(org_id, ":search"), Some(payload))?;
    let items = resp
        .as_array()
        .or_else(|| resp.get("items").and_then(Value::as_array))
        .ok_or_else(|| "云效返回的工作项格式异常".to_string())?;
    Ok(items.iter().map(parse_task).collect())
}

#[tauri::command]
pub fn yunxiao_list_tasks(
    include_done: bool,
    scope: String,
    state: tauri::State<'_, crate::AppState>,
) -> Result<Vec<YunxiaoTask>, String> {
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    let space_id = effective_space_id(&cfg);
    let (user_id, _) = current_user(&token)?;
    let scopes: &[&str] = match scope.as_str() {
        "created" => &["created"],
        "related" => &["assigned", "created"],
        _ => &["assigned"],
    };
    let mut all: Vec<YunxiaoTask> = Vec::new();
    for s in scopes {
        all.extend(search_tasks(&token, &org_id, &space_id, &user_id, s, include_done)?);
    }
    if scopes.len() > 1 {
        let mut seen = std::collections::HashSet::new();
        all.retain(|t| seen.insert(t.id.clone()));
        all.sort_by(|a, b| b.gmt_modified.cmp(&a.gmt_modified));
    }
    Ok(all)
}

/// 富文本工作项的 description 是含 htmlValue 的 JSON 字符串，取出 HTML 供前端排版。
fn description_text(item: &Value, format_type: &str) -> String {
    let raw = str_field(item, "description");
    if format_type == "RICHTEXT" {
        serde_json::from_str::<Value>(&raw)
            .map(|v| str_field(&v, "htmlValue"))
            .unwrap_or(raw)
    } else {
        raw
    }
}

/// 把工作项描述里的云效图片链接解析为可直接展示的临时下载地址。
#[tauri::command]
pub fn yunxiao_workitem_file_url(
    id: String,
    file_identifier: String,
    state: tauri::State<'_, crate::AppState>,
) -> Result<String, String> {
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    let file_id = file_identifier.trim();
    if file_id.is_empty()
        || !file_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err("无效的文件标识".into());
    }
    let v = api_request(
        &token,
        "GET",
        &workitems_path(&org_id, &format!("/{id}/files/{file_id}")),
        None,
    )?;
    let url = str_field(&v, "url");
    if url.is_empty() {
        return Err("云效未返回文件下载地址".into());
    }
    Ok(url)
}

#[tauri::command]
pub fn yunxiao_get_task_detail(
    id: String,
    state: tauri::State<'_, crate::AppState>,
) -> Result<YunxiaoTaskDetail, String> {
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    let item = api_request(&token, "GET", &workitems_path(&org_id, &format!("/{id}")), None)?;
    let parent_id = str_field(&item, "parentId");
    let parent_serial = if parent_id.is_empty() || parent_id == "EMPTY_VALUE" {
        String::new()
    } else {
        api_request(&token, "GET", &workitems_path(&org_id, &format!("/{parent_id}")), None)
            .ok()
            .map(|p| str_field(&p, "serialNumber"))
            .unwrap_or_default()
    };
    let participants = item
        .get("participants")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|p| p.get("name").and_then(Value::as_str).map(String::from))
                .collect()
        })
        .unwrap_or_default();
    let verifier = item
        .get("verifier")
        .and_then(Value::as_str)
        .map(String::from)
        .unwrap_or_else(|| str_field(item.get("verifier").unwrap_or(&Value::Null), "name"));

    let format_type = str_field(&item, "formatType");
    let description = description_text(&item, &format_type);

    Ok(YunxiaoTaskDetail {
        id: str_field(&item, "id"),
        serial_number: str_field(&item, "serialNumber"),
        description,
        format_type,
        parent_id: if parent_id == "EMPTY_VALUE" { String::new() } else { parent_id },
        parent_serial,
        estimate_hours: custom_field(&item, "预计工时汇总"),
        actual_hours: custom_field(&item, "实际工时汇总"),
        verifier,
        participants,
    })
}

fn parse_effort(item: &Value) -> YunxiaoEffort {
    let day = item
        .get("gmtStart")
        .and_then(Value::as_i64)
        .map(|ms| {
            let secs = ms / 1000;
            let days = secs.div_euclid(86400);
            // 1970-01-01 起的天数转 YYYY-MM-DD（UTC，云效日期按天存储）
            let z = days + 719468;
            let era = z.div_euclid(146097);
            let doe = (z - era * 146097) as u64;
            let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
            let y = (yoe as i64) + era * 400;
            let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
            let mp = (5 * doy + 2) / 153;
            let d = doy - (153 * mp + 2) / 5 + 1;
            let m = if mp < 10 { mp + 3 } else { mp - 9 };
            let y = if m <= 2 { y + 1 } else { y };
            format!("{y:04}-{:02}-{:02}", m, d)
        })
        .unwrap_or_default();
    YunxiaoEffort {
        id: str_field(item, "id"),
        workitem_id: str_field(item, "workitemId"),
        hours: item.get("actualTime").and_then(Value::as_f64).unwrap_or(0.0),
        date: day,
        description: str_field(item, "description"),
        creator: str_field(item.get("creator").unwrap_or(&Value::Null), "name"),
        gmt_create: item.get("gmtCreate").and_then(Value::as_i64).unwrap_or(0),
    }
}

#[tauri::command]
pub fn yunxiao_list_effort_records(
    id: String,
    state: tauri::State<'_, crate::AppState>,
) -> Result<Vec<YunxiaoEffort>, String> {
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    let resp = api_request(
        &token,
        "GET",
        &workitems_path(&org_id, &format!("/{id}/effortRecords")),
        None,
    )?;
    let items = resp.as_array().cloned().unwrap_or_default();
    Ok(items.iter().map(parse_effort).collect())
}

#[tauri::command]
pub fn yunxiao_list_my_efforts(
    start_date: String,
    end_date: String,
    state: tauri::State<'_, crate::AppState>,
) -> Result<Vec<YunxiaoEffort>, String> {
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    let path = format!(
        "/oapi/v1/projex/organizations/{org_id}/effortRecords?startDate={start_date}&endDate={end_date}"
    );
    let resp = api_request(&token, "GET", &path, None)?;
    let items = resp.as_array().cloned().unwrap_or_default();
    Ok(items.iter().map(parse_effort).collect())
}

#[tauri::command]
pub fn yunxiao_list_my_change_requests(
    state: tauri::State<'_, crate::AppState>,
) -> Result<Vec<YunxiaoChangeRequest>, String> {
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    let (user_id, _) = current_user(&token)?;
    let path = format!(
        "/oapi/v1/codeup/organizations/{org_id}/changeRequests?reviewerIds={user_id}&state=opened&perPage=50"
    );
    let resp = api_request(&token, "GET", &path, None)?;
    let items = resp.as_array().cloned().unwrap_or_default();
    Ok(items
        .iter()
        .map(|i| YunxiaoChangeRequest {
            id: str_field(i, "id"),
            title: str_field(i, "title"),
            state: str_field(i, "state"),
            author: str_field(i.get("author").unwrap_or(&Value::Null), "name"),
            repository_id: str_field(i, "repositoryId"),
            created_at: i.get("createdAt").and_then(Value::as_i64).unwrap_or(0),
        })
        .collect())
}

#[tauri::command]
pub fn yunxiao_update_status(
    id: String,
    status_id: String,
    state: tauri::State<'_, crate::AppState>,
) -> Result<(), String> {
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    api_request(
        &token,
        "PUT",
        &workitems_path(&org_id, &format!("/{id}")),
        Some(json!({ "status": status_id })),
    )?;
    Ok(())
}

#[tauri::command]
pub fn yunxiao_add_effort(
    id: String,
    hours: f64,
    date: String,
    description: Option<String>,
    state: tauri::State<'_, crate::AppState>,
) -> Result<(), String> {
    if !hours.is_finite() || hours <= 0.0 {
        return Err("工时必须大于 0".into());
    }
    let day = date.trim();
    if day.len() != 10 {
        return Err("日期格式应为 YYYY-MM-DD".into());
    }
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    api_request(
        &token,
        "POST",
        &workitems_path(&org_id, &format!("/{id}/effortRecords")),
        Some(json!({
            "actualTime": hours,
            "gmtStart": day,
            "gmtEnd": day,
            "description": description.unwrap_or_default()
        })),
    )?;
    Ok(())
}

#[tauri::command]
pub fn yunxiao_add_comment(
    id: String,
    content: String,
    state: tauri::State<'_, crate::AppState>,
) -> Result<(), String> {
    let content = content.trim();
    if content.is_empty() {
        return Err("评论内容不能为空".into());
    }
    let cfg = state.config.lock().unwrap().clone();
    let (token, _) = resolve_token(&cfg)?;
    let org_id = effective_org_id(&cfg);
    api_request(
        &token,
        "POST",
        &workitems_path(&org_id, &format!("/{id}/comments")),
        Some(json!({ "content": content, "formatType": "MARKDOWN" })),
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn conditions_serialize_to_json_string() {
        let raw = conditions_json("u1", "assigned", Some(ACTIVE_STATUSES));
        let parsed: Value = serde_json::from_str(&raw).unwrap();
        let filters = &parsed["conditionGroups"][0];
        assert_eq!(filters[0]["fieldIdentifier"], "assignedTo");
        let created = conditions_json("u1", "created", None);
        assert!(created.contains("\"creator\""));
        assert_eq!(filters[0]["format"], "list");
        assert_eq!(filters[1]["fieldIdentifier"], "status");
        assert_eq!(filters[1]["value"].as_array().unwrap().len(), 14);
    }

    #[test]
    fn reads_token_from_json_mcp_config() {
        let dir = std::env::temp_dir().join(format!("qitingtai-yx-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("mcp.json");
        fs::write(
            &path,
            r#"{"mcpServers":{"yunxiao":{"env":{"YUNXIAO_ACCESS_TOKEN":"pt-test-123"}}}}"#,
        )
        .unwrap();
        let (token, source) = token_from_json_mcp(&path, "CodeBuddy MCP 配置").unwrap();
        assert_eq!(token, "pt-test-123");
        assert_eq!(source, "CodeBuddy MCP 配置");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn reads_token_from_codex_toml() {
        let dir = std::env::temp_dir().join(format!("qitingtai-yx-toml-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("config.toml");
        fs::write(
            &path,
            "[mcp_servers.other.env]\nFOO = \"x\"\n\n[mcp_servers.yunxiao.env]\nYUNXIAO_ACCESS_TOKEN = \"pt-codex\"\n",
        )
        .unwrap();
        let (token, source) = token_from_codex_config(&path).unwrap();
        assert_eq!(token, "pt-codex");
        assert_eq!(source, "Codex MCP 配置");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn rich_text_description_extracts_html_value() {
        let item = json!({
            "description": r#"{"htmlValue":"<p>目标</p>","jsonMLValue":[]}"#,
            "formatType": "RICHTEXT"
        });
        assert_eq!(description_text(&item, "RICHTEXT"), "<p>目标</p>");
        assert_eq!(description_text(&item, "MARKDOWN"), item["description"]);
    }

    #[test]
    fn parse_task_extracts_custom_fields() {
        let item = json!({
            "id": "abc",
            "serialNumber": "TLNL-12930",
            "subject": "测试标题",
            "categoryId": "Bug",
            "status": { "id": "4bd9adb7984ecf063aaa9234e8", "name": "待验收" },
            "workitemType": { "name": "缺陷" },
            "sprint": { "name": "迭代-261231" },
            "assignedTo": { "name": "宋宇" },
            "customFieldValues": [
                { "fieldName": "优先级", "values": [{ "displayValue": "低" }] },
                { "fieldName": "产品线", "values": [{ "displayValue": "铁物" }] }
            ]
        });
        let task = parse_task(&item);
        assert_eq!(task.serial_number, "TLNL-12930");
        assert_eq!(task.status_name, "待验收");
        assert_eq!(task.priority, "低");
        assert_eq!(task.product_line, "铁物");
        assert_eq!(task.sprint, "迭代-261231");
    }
}
