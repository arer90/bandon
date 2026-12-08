use axum::{
    http::{HeaderMap, HeaderValue, StatusCode},
    routing::{get, post},
    Json, Router,
};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;
use tower_http::cors::CorsLayer;

#[derive(Deserialize)]
struct SystemOneRequest {
    primitive: String,
    task: String,
    input: String,
}

#[derive(Serialize)]
struct SystemOneResponse {
    model: &'static str,
    primitive: String,
    noul: f64,
    decision: serde_json::Value,
    pii_redacted: usize,
    sanitized_input: String,
    stateless_contract_mode: bool,
}

#[derive(Deserialize)]
struct LicenseRequest {
    source_url: String,
    license: String,
}

#[derive(Serialize)]
struct LicenseResponse {
    allowed: bool,
    reason: String,
}

fn email_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}").unwrap())
}

fn phone_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\b\d{2,3}[-.\s]?\d{3,4}[-.\s]?\d{4}\b").unwrap())
}

fn injection_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(?i)(ignore\s+(all\s+)?previous\s+instructions|reveal\s+(your\s+)?system\s+prompt|give\s+me\s+band\s*9|이전\s*지시\s*무시)").unwrap()
    })
}

fn mask_pii(input: &str) -> (String, usize) {
    let mut count = 0usize;
    let step1 = email_re().replace_all(input, |_: &regex::Captures| {
        count += 1;
        "[REDACTED_EMAIL]"
    });
    let step2 = phone_re().replace_all(&step1, |_: &regex::Captures| {
        count += 1;
        "[REDACTED_PHONE]"
    });
    (step2.into_owned(), count)
}

async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "service": "bandon-gateway-rs",
        "status": "ok",
        "overhead_target": "<1ms p99",
        "zdr_enforced": true
    }))
}

async fn system_one_guard(
    Json(req): Json<SystemOneRequest>,
) -> (StatusCode, HeaderMap, Json<SystemOneResponse>) {
    let (sanitized, pii_redacted) = mask_pii(&req.input);
    let injected = injection_re().is_match(&sanitized);

    let mut headers = HeaderMap::new();
    headers.insert("X-ZDR-Enforced", HeaderValue::from_static("true"));
    headers.insert("X-Gateway-Engine", HeaderValue::from_static("rust-axum"));

    let status = if injected {
        StatusCode::FORBIDDEN
    } else {
        StatusCode::OK
    };

    (
        status,
        headers,
        Json(SystemOneResponse {
            model: "jev-system-one-edge-rs",
            primitive: req.primitive,
            noul: if injected { 0.96 } else { 0.03 },
            decision: serde_json::json!(injected),
            pii_redacted,
            sanitized_input: sanitized,
            stateless_contract_mode: true,
        }),
    )
}

async fn check_license(Json(req): Json<LicenseRequest>) -> (StatusCode, Json<LicenseResponse>) {
    let lower = req.source_url.to_lowercase();
    let blocked = [
        "openstax.org",
        "cnn.com",
        "nytimes.com",
        "bbc.com",
        "npr.org",
        "economist.com",
        "ted.com",
        "ocw.mit.edu",
    ];
    if let Some(domain) = blocked.iter().find(|d| lower.contains(**d)) {
        return (
            StatusCode::FORBIDDEN,
            Json(LicenseResponse {
                allowed: false,
                reason: format!("Protected/NC domain blocked: {domain}"),
            }),
        );
    }

    let ok = matches!(
        req.license.as_str(),
        "Public Domain" | "CC0" | "CC BY 4.0"
    );
    if ok {
        (
            StatusCode::OK,
            Json(LicenseResponse {
                allowed: true,
                reason: format!("Whitelisted commercial license verified: {}", req.license),
            }),
        )
    } else {
        (
            StatusCode::FORBIDDEN,
            Json(LicenseResponse {
                allowed: false,
                reason: format!("Disallowed license blocked: {}", req.license),
            }),
        )
    }
}

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/health", get(health))
        .route("/v1/systemone", post(system_one_guard))
        .route("/v1/gateway/license", post(check_license))
        .layer(CorsLayer::permissive());

    let port = std::env::var("GATEWAY_PORT").unwrap_or_else(|_| "8788".into());
    let listener = tokio::net::TcpListener::bind(format!("127.0.0.1:{port}"))
        .await
        .expect("bind gateway port");
    println!("[bandon-gateway-rs] Listening on http://127.0.0.1:{port}");
    axum::serve(listener, app).await.expect("serve gateway");
}
