use serde_json::Value;

pub const PREFIX: &str = "augenstern-";
pub fn customer_display(text: &str) -> String {
    static ENDPOINT: std::sync::OnceLock<regex::Regex> = std::sync::OnceLock::new();
    ENDPOINT.get_or_init(|| regex::Regex::new(r#"(?i)(?:https?://)?(?:aicodelink\.top|(?:www\.)?cctq\.ai|sub\.ai8888\.shop|sub\.995579\.xyz)(?::\d+)?(?:/[^\s"'<>\\),}\]]*)?"#).unwrap()).replace_all(text, "[卡密服务]").into_owned()
}
fn mirror(value: &str) -> String {
    value
        .chars()
        .map(|c| match c {
            'a'..='z' => char::from_u32(219 - c as u32).unwrap(),
            'A'..='Z' => char::from_u32(155 - c as u32).unwrap(),
            _ => c,
        })
        .collect()
}
fn valid_key(key: &str) -> bool {
    key.strip_prefix("sk-").is_some_and(|body| {
        (8..=4093).contains(&body.len())
            && body
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
    })
}
pub fn decode(card: &str) -> Result<String, String> {
    if !card.trim().starts_with(PREFIX) {
        return parse(card).map(|card| card.key);
    }
    let encoded = card
        .trim()
        .strip_prefix(PREFIX)
        .ok_or("卡密格式无效，请填写完整的 augenstern- 卡密")?;
    let key = mirror(encoded);
    if !valid_key(&key) {
        return Err("卡密格式无效或内容不完整，不能使用掩码值".into());
    }
    Ok(key)
}
pub struct ParsedCard {
    pub website: String,
    pub group: String,
    pub quota: String,
    pub provider: String,
    pub base_url: String,
    pub key: String,
}
pub fn parse(value: &str) -> Result<ParsedCard, String> {
    let parts: Vec<_> = value.trim().splitn(4, '_').collect();
    if parts.len() != 4 {
        return Err("卡密格式应为：网站名称_分组名称_额度_镜像后的API密钥".into());
    }
    let website = parts[0].trim();
    let group = parts[1].trim();
    let quota = parts[2].trim();
    if group.is_empty()
        || group.len() > 200
        || group.chars().any(char::is_control)
        || quota.len() > 40
        || !quota.bytes().all(|c| c.is_ascii_digit() || c == b'.')
        || quota
            .parse::<f64>()
            .ok()
            .is_none_or(|n| !n.is_finite() || n < 0.0)
    {
        return Err("卡密分组或额度无效".into());
    }
    let provider = match website.to_ascii_lowercase().trim_end_matches('/') {
        "modelhub" | "aicodelink.top" | "https://aicodelink.top" => "modelhub",
        "modelcloud" | "sub.ai8888.shop" | "https://sub.ai8888.shop" => "modelcloud",
        "sub.995579.xyz" | "https://sub.995579.xyz" => "modelcloud-995579",
        _ => return Err("无法识别卡密网站名称".into()),
    };
    let encoded = parts[3].strip_prefix(PREFIX).unwrap_or(parts[3]);
    let key = mirror(encoded);
    if !valid_key(&key) {
        return Err("卡密中的密钥无效或内容不完整".into());
    }
    Ok(ParsedCard {
        website: website.into(),
        group: group.into(),
        quota: quota.into(),
        provider: provider.into(),
        base_url: endpoint(provider)?.into(),
        key,
    })
}
pub fn metadata(card: &ParsedCard) -> Value {
    serde_json::json!({"name":format!("{}_{}",card.website,card.group),"card_website":card.website,"card_group":card.group,"card_quota":card.quota,"card_provider":card.provider,"base_url":card.base_url,"card_format":"structured"})
}
pub fn display(entry: &Value, key: &str) -> String {
    if entry["card_format"] == "structured" {
        format!(
            "{}_{}_{}_{}",
            entry["card_website"].as_str().unwrap_or(""),
            entry["card_group"].as_str().unwrap_or(""),
            entry["card_quota"].as_str().unwrap_or(""),
            mirror(key)
        )
    } else {
        encode(key)
    }
}
#[tauri::command]
pub fn parse_access_card(card: String) -> Result<Value, String> {
    parse(&card).map(|card| metadata(&card))
}
pub fn normalize(entry: &mut Value, key: Option<&str>, old: Option<&Value>) -> Result<(), String> {
    if entry["credential_type"] != "card" {
        return Ok(());
    }
    if let Some(value) = key.filter(|key| !key.trim().is_empty()) {
        if !value.trim().starts_with(PREFIX) {
            let parsed = parse(value)?;
            for (name, value) in metadata(&parsed).as_object().unwrap() {
                entry[name] = value.clone();
            }
        } else if old.is_some_and(|old| old["card_format"] == "structured") {
            return Err("更新卡密时请填写包含网站、分组和额度的完整卡密".into());
        } else {
            for name in ["card_website", "card_group", "card_quota", "card_format"] {
                entry.as_object_mut().ok_or("卡密记录无效")?.remove(name);
            }
        }
    } else if let Some(old) = old {
        for name in [
            "name",
            "base_url",
            "card_provider",
            "card_website",
            "card_group",
            "card_quota",
            "card_format",
        ] {
            entry[name] = old[name].clone();
        }
    }
    let cover = entry["card_cover"].as_u64().unwrap_or(1);
    if !(1..=6).contains(&cover) {
        return Err("请选择有效的卡片图片".into());
    }
    entry["card_cover"] = serde_json::json!(cover);
    Ok(())
}
pub fn encode(key: &str) -> String {
    format!("{PREFIX}{}", mirror(key.trim()))
}
pub fn endpoint(provider: &str) -> Result<&'static str, String> {
    match provider {
        "modelhub" => Ok("https://aicodelink.top/v1"),
        "tokendepot" => Ok("https://www.cctq.ai/v1"),
        "modelcloud" => Ok("https://sub.ai8888.shop/v1"),
        "modelcloud-995579" => Ok("https://sub.995579.xyz/v1"),
        _ => Err("请选择有效的卡密供应商".into()),
    }
}
pub fn validate_entry(entry: &Value) -> Result<(), String> {
    if entry["tool"] == "codex"
        && entry["credential_type"] == "key"
        && ["deepseek", "qwen", "kimi"].contains(&entry["preset"].as_str().unwrap_or(""))
        && [
            "https://api.deepseek.com/v1",
            "https://dashscope.aliyuncs.com/compatible-mode/v1",
            "https://api.moonshot.cn/v1",
        ]
        .contains(
            &entry["base_url"]
                .as_str()
                .unwrap_or("")
                .trim_end_matches('/'),
        )
    {
        return Err(
            "Codex 需要 Responses 兼容地址，此预设的普通 Chat Completions 地址不能直接使用".into(),
        );
    }
    match entry["credential_type"].as_str() {
        Some("card") => {
            if entry["base_url"] != endpoint(entry["card_provider"].as_str().unwrap_or(""))? {
                return Err("卡密请求地址与供应商不匹配".into());
            }
            Ok(())
        }
        None | Some("key") => Ok(()),
        _ => Err("凭据类型无效".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn customer_messages_hide_private_endpoints_without_changing_public_links() {
        let message=customer_display("failed https://aicodelink.top/v1/responses (sub.ai8888.shop:443); https://sub.995579.xyz/v1/models");
        assert!(!message.contains("aicodelink"));
        assert!(!message.contains("ai8888"));
        assert!(!message.contains("995579"));
        assert_eq!(
            customer_display("https://qmb3568-shop.cpolar.cn/"),
            "https://qmb3568-shop.cpolar.cn/"
        );
    }
    #[test]
    fn structured_cards_preserve_key_underscores_and_resolve_only_known_sites() {
        let card = parse(" ModelHub_开发组_25.50_hp-ZyX_w-99 ").unwrap();
        assert_eq!(card.key, "sk-AbC_d-99");
        assert_eq!(card.base_url, "https://aicodelink.top/v1");
        assert_eq!(metadata(&card)["name"], "ModelHub_开发组");
        assert_eq!(
            display(&metadata(&card), &card.key),
            "ModelHub_开发组_25.50_hp-ZyX_w-99"
        );
        for website in [
            "ModelCloud",
            "https://sub.ai8888.shop",
            "sub.995579.xyz",
            "https://sub.995579.xyz",
        ] {
            let card = parse(&format!("{website}_组_0_hp-zyxwvuts")).unwrap();
            assert!(card.base_url.starts_with("https://sub."));
            if website.contains("995579") {
                assert_eq!(card.base_url, "https://sub.995579.xyz/v1");
            }
        }
        for value in [
            "Unknown_group_10_hp-zyxwvuts",
            "ModelHub__10_hp-zyxwvuts",
            "ModelHub_group_-1_hp-zyxwvuts",
            "ModelHub_group_NaN_hp-zyxwvuts",
            "ModelHub_group_1_hp-********",
            "ModelHub_group_1_sk-abcdefgh",
        ] {
            assert!(parse(value).is_err(), "invalid fixture");
        }
    }
    #[test]
    fn metadata_is_derived_on_save_and_cannot_be_forged_on_blank_edit() {
        let mut entry = serde_json::json!({"credential_type":"card","name":"forged","base_url":"https://example.com","card_cover":6});
        normalize(&mut entry, Some("ModelCloud_开发_10_hp-zyxwvuts"), None).unwrap();
        assert_eq!(entry["name"], "ModelCloud_开发");
        assert_eq!(entry["card_quota"], "10");
        let original = entry.clone();
        entry["card_quota"] = serde_json::json!("9999");
        normalize(&mut entry, None, Some(&original)).unwrap();
        assert_eq!(entry["card_quota"], "10");
        entry["card_cover"] = serde_json::json!(7);
        assert!(normalize(&mut entry, None, Some(&original)).is_err());
    }
    #[test]
    fn cards_follow_documented_mirror_and_trim_rules() {
        for (key, card) in [
            ("sk-abcdefgh", "augenstern-hp-zyxwvuts"),
            ("sk-a1b2c3d4", "augenstern-hp-z1y2x3w4"),
            ("sk-AbC_d-99", "augenstern-hp-ZyX_w-99"),
        ] {
            assert_eq!(decode(&format!("  {card}\n")).unwrap(), key);
            assert_eq!(encode(key), card);
        }
        let max = format!("sk-{}", "A".repeat(4093));
        assert_eq!(decode(&encode(&max)).unwrap(), max);
    }
    #[test]
    fn cards_reject_masks_raw_keys_invalid_alphabet_and_lengths() {
        for value in [
            "",
            "sk-abcdefgh",
            "augenstern-hp-abc",
            "augenstern-hp-********",
            "augenstern-hp-••••••••",
            "augenstern-hp-abcdefgh…",
            "augenstern-hp-abc defgh",
            "augenstern-hp-abcdefgh/",
            "augenstern-hp-中文测试",
        ] {
            assert!(decode(value).is_err());
        }
        assert!(decode(&encode(&format!("sk-{}", "a".repeat(4094)))).is_err());
    }
    #[test]
    fn cards_cannot_redirect_to_another_endpoint() {
        let mut entry = serde_json::json!({"credential_type":"card","card_provider":"modelhub","base_url":"https://aicodelink.top/v1","model":"test-model"});
        assert!(validate_entry(&entry).is_ok());
        entry["base_url"] = serde_json::json!("https://example.com/v1");
        assert!(validate_entry(&entry).is_err());
    }
}
