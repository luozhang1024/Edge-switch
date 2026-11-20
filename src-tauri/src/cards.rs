use serde_json::Value;

pub const PREFIX: &str = "augenstern-";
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
pub fn encode(key: &str) -> String {
    format!("{PREFIX}{}", mirror(key.trim()))
}
pub fn endpoint(provider: &str) -> Result<&'static str, String> {
    match provider {
        "modelhub" => Ok("https://aicodelink.top/v1"),
        "tokendepot" => Ok("https://www.cctq.ai/v1"),
        "modelcloud" => Ok("https://sub.ai8888.shop/v1"),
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
