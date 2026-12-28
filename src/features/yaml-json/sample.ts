/**
 * @file Explicit user-triggered samples for T-26 YAML/JSON Converter.
 * Never loaded automatically on page mount.
 *
 * T-26 YAML/JSON 互转示例数据（仅在用户主动点击「加载示例」时填充）。
 */

export const YAML_STANDARD_SAMPLE = `service:
  name: web-toolbox
  version: 2.0
  enabled: true
  port: 8080
  tags:
    - local
    - privacy
    - yaml-1.2
  limits:
    maxInputMb: 5
    retries: 3
    emptyMap: {}
    emptyList: []`;

export const YAML_COMPLEX_SAMPLE = `# YAML 1.2 Core Schema & comments demo
# Note: "yes"/"no"/"on"/"off" stay strings in YAML 1.2
defaults: &base
  region: "cn-shanghai"
  countryCode: NO
  featureFlag: yes

application:
  <<: *base
  id: 9007199254740993 # 64-bit integer preserved losslessly
  releaseDate: 2026-12-28
  description: |
    Pure in-browser YAML/JSON converter.
    Supports CJK (中文) and Emoji 🚀.
  endpoints:
    - { path: "/health", timeout: 500 }
    - { path: "/metrics", timeout: 1000 }`;

export const JSON_STANDARD_SAMPLE = `{
  "service": {
    "name": "web-toolbox",
    "version": "2.0",
    "enabled": true,
    "countryCode": "NO",
    "zipCode": "01234",
    "bigId": 9007199254740993,
    "tags": ["local", "privacy", "yaml-1.2"],
    "emptyMap": {},
    "emptyList": []
  }
}`;
