// FlClash 共用覆写：按用途选出口；不去广告；国内/明确例外直连，其余默认代理。
// 用法：把本文件内容作为订阅的“脚本覆写”。普通文件不是机场订阅，也不能作为YAML导入。
// 公开脚本不含节点密码；机场订阅和新加坡固定落地（Webshare）凭据仅在构建时从 GitHub Secrets 注入。
//
// 日常使用：
// 1. “🌎 个人规则”管理自己收录的网站；默认跟随“🚀 手动切换”，限流时在后者换节点。
// 2. “🌐 默认代理”管理其余海外流量和国际版OneDrive/SharePoint；不提供DIRECT兜底。
// 3. 不再生成美国/香港/日本等地区节点组；国家只用于后台筛选固定用途的候选节点。
// 4. AI 分组连续排列：🔒 Claude → 🔒 ChatGPT → ♊ Gemini → 🤖 AI 固定 → 🐳 DeepSeek。
//    Claude 只允许新加坡固定出口和 REJECT；ChatGPT/Gemini/AI 固定/谷歌固定/社区（X 与常用论坛）
//    默认仍是新加坡固定出口，可选“🚀 手动切换”并跟随它，不平铺机场节点，不挂自动组。
//    DeepSeek 仍用原来的香港 IEPL 候选。重命名后旧组的本机选择不会迁移，请核对一次。
// 5. “☁️ 云盘服务”仍是PikPak/CloudDrive，不是OneDrive；115保留直连。
// 6. Tailnet：已移除旧 Mihomo 的 type: tailscale 节点与“🛰️ Tailnet”分组；
//    安卓 FlClash 0.9.6+ 用「工具 → Tailscale」原生自动路由（优先于订阅规则），装官方 Tailscale 的电脑/路由器直接走 DIRECT。
// 7. 已移除 AI 专用入口（原 127.0.0.1:17907 / 17904）：AI 域名改由规则分流
//    （🔒 Claude、🔒 ChatGPT、🇭🇰 香港规则等），客户端不设代理即由 TUN 或上级路由接管。
//    17901/17902 的 WorkBuddy 槽位保留；17903 为英国出口，17904-17906 为优选日本 IEPL 出口。
//
// 个人直连/全球直连不再占选择组，已确认的直连规则直接指向DIRECT；基础MRS仍自动更新。
// 保留现有DNS、TUN、听书、坚果云和下载例外，不修改设备已有端口、IPv6或TUN开关。
// 本脚本不是系统级断路保护：FlClash构建失败或退出后的防直连，仍须由独立防火墙/路由器保证。

// 一、Tailscale和内网。Tailnet必须先于一般private规则。
// 前置与最终出口均显式固定；不按地区排序或测速自动换节点。
const HX_FRONT_NODE = "新加坡-SG-1-流量倍率:1.0";
const IKUUU_FRONT_NODE = "🇭🇰 香港S10 | IEPL";
const IPROYAL_FRONT_NODE = HX_FRONT_NODE;
// CC 构建只接受独立锁定的前置，缺失时不得借用另两家同名节点。
const CC_FRONT_NODE = typeof CC_FRONT_INJECT === "string" ? CC_FRONT_INJECT : null;
const ALLOWED_FRONT_NODES = CC_FRONT_NODE ? [CC_FRONT_NODE] : [HX_FRONT_NODE, IKUUU_FRONT_NODE];
const IPROYAL_PROXY_NAME = "Webshare 新加坡固定";
const AI_FIXED_GROUP = "🔒 Claude";
const CHATGPT_GROUP = "🔒 ChatGPT";
const GEMINI_GROUP = "♊ Gemini";
const AI_OTHER_GROUP = "🤖 AI 固定";
const GOOGLE_SG_GROUP = "🇸🇬 谷歌固定";
const X_GROUP = "💬 社区";
const US_FIXED_NODE = "美国-US-2-流量倍率:1.0";
const TAILSCALE_RULES = [
  "PROCESS-NAME,tailscaled.exe,DIRECT",
  "PROCESS-NAME,tailscale.exe,DIRECT",
  "PROCESS-NAME,tailscale-ipn.exe,DIRECT",
  "PROCESS-NAME,io.tailscale.ipn.macsys.network-extension,DIRECT",
  "PROCESS-NAME,io.tailscale.ipn.macos.network-extension,DIRECT",
  "PROCESS-NAME,tailscaled,DIRECT",
  "PROCESS-NAME,tailscale,DIRECT",
  "DOMAIN-SUFFIX,tailscale.com,DIRECT",
  "DOMAIN-SUFFIX,tailscale.io,DIRECT",
  "DOMAIN-SUFFIX,ts.net,DIRECT",
  "IP-CIDR,100.64.0.0/10,DIRECT,no-resolve",
  "IP-CIDR6,fd7a:115c:a1e0::/48,DIRECT,no-resolve"
];
const LOCAL_RULES = [
  "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",
  "IP-CIDR,224.0.0.0/4,DIRECT,no-resolve",
  "IP-CIDR,255.255.255.255/32,DIRECT,no-resolve"
];
const TUN_TAILSCALE_SETTINGS = {"route-exclude-address":["192.168.0.0/16"],"exclude-interface":["Tailscale"]};

// 二、AI指定出口。后缀会覆盖子域名，不重复抄每个API和下载子域。
const ANTHROPIC_RULES = [
  "DOMAIN-SUFFIX,anthropic.com,🔒 Claude",
  "DOMAIN-SUFFIX,claude.ai,🔒 Claude",
  "DOMAIN-SUFFIX,claude.com,🔒 Claude",
  "DOMAIN-SUFFIX,clau.de,🔒 Claude",
  "DOMAIN-SUFFIX,claude.app,🔒 Claude",
  "DOMAIN-SUFFIX,claudeusercontent.com,🔒 Claude",
  "DOMAIN-SUFFIX,claudemcpclient.com,🔒 Claude",
  "DOMAIN-SUFFIX,claudemcpcontent.com,🔒 Claude",
  "DOMAIN,servd-anthropic-website.b-cdn.net,🔒 Claude",
  "DOMAIN,anthropic.com.cdn.cloudflare.net,🔒 Claude",
  "DOMAIN,cdn.usefathom.com,🔒 Claude",
  "DOMAIN,anthropic-com.ghost.io,🔒 Claude",
  // 共享验证（Cloudflare Turnstile / hCaptcha）、遥测、客服与鉴权域名统一收口至固定新加坡出口，
  // 并将强 Turnstile 校验站与测 IP 站（ippure/ping0）同组对齐，避免主站与验证 IP 分裂及机场 SNI 审计拦截。
  // 固定落地不支持 UDP，避免验证请求经 QUIC 落入默认代理。
  "AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN,challenges.cloudflare.com)),REJECT",
  "DOMAIN,challenges.cloudflare.com,🔒 Claude",
  "DOMAIN-SUFFIX,hcaptcha.com,🔒 Claude",
  "DOMAIN-SUFFIX,ippure.com,🔒 Claude",
  "DOMAIN-SUFFIX,ping0.cc,🔒 Claude",
  "DOMAIN-SUFFIX,statsigapi.net,🔒 Claude",
  "DOMAIN-SUFFIX,statsig.com,🔒 Claude",
  "DOMAIN-SUFFIX,statsig.org,🔒 Claude",
  "DOMAIN-SUFFIX,featuregates.org,🔒 Claude",
  "DOMAIN-SUFFIX,featureassets.org,🔒 Claude",
  "DOMAIN-SUFFIX,prodregistryv2.org,🔒 Claude",
  "DOMAIN,browser-intake-us5-datadoghq.com,🔒 Claude",
  "DOMAIN-SUFFIX,browser-intake-datadoghq.com,🔒 Claude",
  "DOMAIN-SUFFIX,datadoghq.com,🔒 Claude",
  "DOMAIN-SUFFIX,sentry.io,🔒 Claude",
  "DOMAIN-SUFFIX,segment.io,🔒 Claude",
  "DOMAIN-SUFFIX,segment.com,🔒 Claude",
  "DOMAIN-SUFFIX,intercom.io,🔒 Claude",
  "DOMAIN-SUFFIX,intercomcdn.com,🔒 Claude",
  "DOMAIN-SUFFIX,workos.com,🔒 Claude",
  "DOMAIN-SUFFIX,workoscdn.com,🔒 Claude",
  "DOMAIN,workos.imgix.net,🔒 Claude",
  "DOMAIN-SUFFIX,auth0.com,🔒 Claude",
  "DOMAIN-SUFFIX,ct.sendgrid.net,🔒 Claude",
  "IP-CIDR,160.79.104.0/21,🔒 Claude,no-resolve",
  "IP-CIDR6,2607:6bc0::/32,🔒 Claude,no-resolve",
  "DOMAIN-KEYWORD,anthropic,🔒 Claude",
  "DOMAIN-KEYWORD,claude,🔒 Claude"
];
// DeepSeek 官方 Search/Fetch 接口按调用方入口地区分配抓取节点：大陆入口用境内爬虫
// （维基百科、BBC 等抓不到），海外入口用香港爬虫。只需要“海外入口”，不必须新加坡出口。
// 2026-11-11 实测：同一域名走香港 IEPL 稳定在 0.19s，而经 IPRoyal 新加坡落地是 0.58s
// 基线且约三成请求重传到 1.2–1.6s（TLS 握手尖峰，TCP 层正常）。故独立走香港 IEPL，
// 不占用 IPRoyal 的前置节点，也不与 Cline（香港S09）抢。
const DEEPSEEK_GROUP = "🐳 DeepSeek";
const DEEPSEEK_RULES = [
  "DOMAIN-SUFFIX,deepseek.com,🐳 DeepSeek"
];
const OPENAI_RULES = [
  // 这两个域名的 QUIC(UDP) 走不通链式第二跳，会从第一跳香港出口出去，被 Cloudflare
  // 以 403 拒绝（回复渲染小窗 runner.html 加载失败 → 整页显示“无法加载此回复”）。
  // 拒绝 UDP 后浏览器回退 TCP，使用 ChatGPT 组当前选定的出口。
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,platform.openai.com)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,chatgpt.com)),REJECT",
  "DOMAIN-SUFFIX,chatgpt.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,chatgpt.site,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openai.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openai.org,🔒 ChatGPT",
  "DOMAIN-SUFFIX,chat.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,sora.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,oaistatic.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,oaiusercontent.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,oaistatsig.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openaimerge.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,crixet.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openaiassets.blob.core.windows.net,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openai.com.cdn.cloudflare.net,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openaicom.imgix.net,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openaiapi-site.azureedge.net,🔒 ChatGPT",
  "DOMAIN-SUFFIX,production-openaicom-storage.azureedge.net,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openaicomproductionae4b.blob.core.windows.net,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openaicom-api-bdcpf8c6d2e9atf6.z01.azurefd.net,🔒 ChatGPT",
  "DOMAIN-SUFFIX,webpubsub.azure.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,client-api.arkoselabs.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,openai-api.arkoselabs.com,🔒 ChatGPT",
  "DOMAIN-SUFFIX,chatgpt.livekit.cloud,🔒 ChatGPT",
  "DOMAIN-SUFFIX,host.livekit.cloud,🔒 ChatGPT",
  "DOMAIN-SUFFIX,turn.livekit.cloud,🔒 ChatGPT",
  "DOMAIN-KEYWORD,openai,🔒 ChatGPT",
  "DOMAIN-KEYWORD,chatgpt,🔒 ChatGPT",
];
const US_RULES = [
  "DOMAIN-SUFFIX,reddit.com,💲 美国规则",
  "DOMAIN-SUFFIX,redd.it,💲 美国规则",
  "DOMAIN-SUFFIX,redditstatic.com,💲 美国规则",
  "DOMAIN-SUFFIX,redditmedia.com,💲 美国规则",
  "DOMAIN-SUFFIX,redditspace.com,💲 美国规则",
  "DOMAIN,reddit.map.fastly.net,💲 美国规则",
  "DOMAIN-SUFFIX,x.ai,💲 美国规则",
  "DOMAIN-SUFFIX,grok.com,💲 美国规则"
];
// 社区：X/Twitter 与常用论坛（linux.do / NodeSeek / V2EX）默认同走固定新加坡落地，
// 主站与静态资源、图床同出口；论坛默认出口与 challenges.cloudflare.com 一致，Turnstile 不分裂。
const X_RULES = [
  "AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,linux.do)),REJECT",
  "DOMAIN-SUFFIX,linux.do,💬 社区",
  "AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,ldstatic.com)),REJECT",
  "DOMAIN-SUFFIX,ldstatic.com,💬 社区",
  "DOMAIN-SUFFIX,nodeseek.com,💬 社区",
  "DOMAIN-SUFFIX,nodeseek.org,💬 社区",
  "DOMAIN-SUFFIX,v2ex.com,💬 社区",
  "DOMAIN-SUFFIX,v2ex.co,💬 社区",
  "DOMAIN-SUFFIX,v2core.com,💬 社区",
  "DOMAIN-SUFFIX,x.com,💬 社区",
  "DOMAIN-SUFFIX,twitter.com,💬 社区",
  "DOMAIN-SUFFIX,t.co,💬 社区",
  "DOMAIN-SUFFIX,twttr.com,💬 社区",
  "DOMAIN-SUFFIX,twttr.net,💬 社区",
  "DOMAIN-SUFFIX,twitter.jp,💬 社区",
  "DOMAIN-SUFFIX,twimg.com,💬 社区",
  "DOMAIN-SUFFIX,twimg.edgesuite.net,💬 社区",
  "DOMAIN-SUFFIX,twtrcdn.com,💬 社区",
  "DOMAIN-SUFFIX,periscope.tv,💬 社区",
  "DOMAIN-SUFFIX,pscp.tv,💬 社区",
  "DOMAIN-SUFFIX,ads-twitter.com,💬 社区",
  "DOMAIN-SUFFIX,twitterflightschool.com,💬 社区",
  "DOMAIN-SUFFIX,twittercommunity.com,💬 社区"
];
// 其他需固定新加坡落地的海外 AI 平台（主站与 API 统一收口同出口；禁 UDP 防 QUIC 漏第一跳香港）。
// Muse 登录会跨 Meta 账户中心、Instagram 验证页和静态资源域名。
const META_DOMAINS = [
  "muse.ai", "meta.com", "meta.ai", "facebook.com", "facebook.net",
  "fbcdn.net", "instagram.com", "cdninstagram.com"
];
const AI_OTHER_RULES = [
  ...META_DOMAINS.flatMap(domain => [
    `AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,${domain})),REJECT`,
    `AND,((NETWORK,TCP),(DOMAIN-SUFFIX,${domain})),${AI_OTHER_GROUP}`
  ]),
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,fireworks.ai)),REJECT",
  "DOMAIN-SUFFIX,fireworks.ai,🤖 AI 固定"
];
const AI_RULES = [...DEEPSEEK_RULES, ...ANTHROPIC_RULES, ...OPENAI_RULES, ...AI_OTHER_RULES, ...US_RULES, ...X_RULES];

// 三、系统服务与OneDrive。用途例外先于宽泛的微软/Apple/CDN规则。
const APPLE_DIRECT_RULES = [
  "DOMAIN,apple.comscoreresearch.com,DIRECT",
  "DOMAIN-SUFFIX,aaplimg.com,DIRECT",
  "DOMAIN-SUFFIX,akadns.net,DIRECT",
  "DOMAIN-SUFFIX,apple-cloudkit.com,DIRECT",
  "DOMAIN-SUFFIX,apple-mapkit.com,DIRECT",
  "DOMAIN-SUFFIX,apple.co,DIRECT",
  "DOMAIN-SUFFIX,apple.com,DIRECT",
  "DOMAIN-SUFFIX,apple.com.cn,DIRECT",
  "DOMAIN-SUFFIX,apple.news,DIRECT",
  "DOMAIN-SUFFIX,appstore.com,DIRECT",
  "DOMAIN-SUFFIX,cdn-apple.com,DIRECT",
  "DOMAIN-SUFFIX,icloud-content.com,DIRECT",
  "DOMAIN-SUFFIX,icloud.com,DIRECT",
  "DOMAIN-SUFFIX,icloud.com.cn,DIRECT",
  "DOMAIN-SUFFIX,itunes.com,DIRECT",
  "DOMAIN-SUFFIX,me.com,DIRECT",
  "DOMAIN-SUFFIX,mzstatic.com,DIRECT",
  "DOMAIN-SUFFIX,apple-dns.net,DIRECT",
  "IP-CIDR,17.0.0.0/8,DIRECT,no-resolve",
  "IP-CIDR,63.92.224.0/19,DIRECT,no-resolve",
  "IP-CIDR,65.199.22.0/23,DIRECT,no-resolve",
  "IP-CIDR,139.178.128.0/18,DIRECT,no-resolve",
  "IP-CIDR,144.178.0.0/19,DIRECT,no-resolve",
  "IP-CIDR,144.178.36.0/22,DIRECT,no-resolve",
  "IP-CIDR,144.178.48.0/20,DIRECT,no-resolve",
  "IP-CIDR,192.35.50.0/24,DIRECT,no-resolve",
  "IP-CIDR,198.183.17.0/24,DIRECT,no-resolve",
  "IP-CIDR,205.180.175.0/24,DIRECT,no-resolve"
];
// 国际个人版/全球企业版不再强制直连；世纪互联的中国域名先匹配，避免被进程规则吞掉。
// 不用无边界的DOMAIN-KEYWORD,onedrive/1drv，防止误收无关网站。
const ONEDRIVE_RULES = [
  "DOMAIN-SUFFIX,sharepoint.cn,DIRECT",
  "DOMAIN-SUFFIX,sharepointonline.cn,DIRECT",
  "PROCESS-NAME,OneDrive,🌐 默认代理",
  "PROCESS-NAME,OneDriveUpdater,🌐 默认代理",
  "PROCESS-NAME,OneDrive.exe,🌐 默认代理",
  "PROCESS-NAME,OneDriveStandaloneUpdater.exe,🌐 默认代理",
  "DOMAIN-SUFFIX,1drv.com,🌐 默认代理",
  "DOMAIN-SUFFIX,1drv.ms,🌐 默认代理",
  "DOMAIN-SUFFIX,onedrive.com,🌐 默认代理",
  "DOMAIN-SUFFIX,onedrive.live.com,🌐 默认代理",
  "DOMAIN-SUFFIX,skydrive.live.com,🌐 默认代理",
  "DOMAIN-SUFFIX,livefilestore.com,🌐 默认代理",
  "DOMAIN-SUFFIX,oneclient.sfx.ms,🌐 默认代理",
  "DOMAIN-SUFFIX,photos.live.com,🌐 默认代理",
  "DOMAIN-SUFFIX,sharepoint.com,🌐 默认代理",
  "DOMAIN-SUFFIX,sharepointonline.com,🌐 默认代理",
  "DOMAIN-SUFFIX,skydrive.wns.windows.com,🌐 默认代理",
  "DOMAIN-SUFFIX,spoprod-a.akamaihd.net,🌐 默认代理",
  "DOMAIN-SUFFIX,storage.live.com,🌐 默认代理",
  "DOMAIN-SUFFIX,storage.msn.com,🌐 默认代理",
  "DOMAIN-SUFFIX,microsoftpersonalcontent.com,🌐 默认代理"
];
// Windows更新、微软登录和Office保持原来的直连意图，不恢复整包微软云平台规则。
const MICROSOFT_DIRECT_RULES = [
  "DOMAIN-SUFFIX,microsoft.com,DIRECT",
  "DOMAIN-SUFFIX,microsoftonline.com,DIRECT",
  "DOMAIN-SUFFIX,microsoftonline-p.com,DIRECT",
  "DOMAIN-SUFFIX,windowsupdate.com,DIRECT",
  "DOMAIN-SUFFIX,windows.com,DIRECT",
  "DOMAIN-SUFFIX,office.com,DIRECT",
  "DOMAIN-SUFFIX,office.net,DIRECT",
  "DOMAIN-SUFFIX,office365.com,DIRECT",
  "DOMAIN-SUFFIX,live.com,DIRECT",
  "DOMAIN-SUFFIX,outlook.com,DIRECT",
  "DOMAIN-SUFFIX,msauth.net,DIRECT",
  "DOMAIN-SUFFIX,msauthimages.net,DIRECT",
  "DOMAIN-SUFFIX,msftauth.net,DIRECT",
  "DOMAIN-SUFFIX,msftauthimages.net,DIRECT",
  "DOMAIN-SUFFIX,msftidentity.com,DIRECT",
  "DOMAIN-SUFFIX,msidentity.com,DIRECT",
  "DOMAIN-SUFFIX,msftconnecttest.com,DIRECT",
  "DOMAIN-SUFFIX,msftncsi.com,DIRECT"
];

// 四、个人业务例外。保留既有意图，只合并明确重复。
// Google AI 与登录使用 Gemini 组，其余全部谷歌服务（含 Google-CN / FCM / 周边域与纯 IP）
// 统一收口至固定新加坡出口并封堵 UDP/QUIC，杜绝大陆直连与第一跳香港泄漏导致账号送中。
const GOOGLE_RULES = [
  // Google / Gemini / Google-CN 全域禁 UDP(QUIC)：Webshare 新加坡固定为 udp:false + 香港前置，
  // QUIC(UDP) 走不通链式第二跳会漏到第一跳香港出口；先用规则集全域拦截，再用核心后缀兜底首次冷启动。
  "AND,((NETWORK,UDP),(RULE-SET,GoogleGemini)),REJECT",
  "AND,((NETWORK,UDP),(RULE-SET,GoogleDomain)),REJECT",
  "AND,((NETWORK,UDP),(RULE-SET,GoogleCN)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,google.com)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,googleapis.com)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,gstatic.com)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,recaptcha.net)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,googleusercontent.com)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,youtube.com)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,google.cn)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,ai.google.dev)),REJECT",
  "AND,((NETWORK,UDP),(DOMAIN-SUFFIX,antigravity.google)),REJECT",
  // AI 与账号（精确规则 + 上游 GoogleGemini 规则集，自动覆盖 aicode/antigravity-unleash 等全量 AI 域）
  "DOMAIN,daily-cloudcode-pa.sandbox.googleapis.com,♊ Gemini",
  "DOMAIN,daily-cloudcode-pa.googleapis.com,♊ Gemini",
  "DOMAIN,cloudcode-pa.googleapis.com,♊ Gemini",
  "DOMAIN,cloudcode-pa.sandbox.googleapis.com,♊ Gemini",
  "DOMAIN,oauth2.googleapis.com,♊ Gemini",
  "DOMAIN,proactivebackend-pa.googleapis.com,♊ Gemini",
  "DOMAIN,alkalimakersuite-pa.clients6.google.com,♊ Gemini",
  "DOMAIN-SUFFIX,antigravity.google,♊ Gemini",
  "DOMAIN-SUFFIX,aistudio.google.com,♊ Gemini",
  "DOMAIN-SUFFIX,makersuite.google.com,♊ Gemini",
  "DOMAIN-SUFFIX,generativelanguage.googleapis.com,♊ Gemini",
  "DOMAIN-SUFFIX,generativeai.google,♊ Gemini",
  "DOMAIN-SUFFIX,ai.google.dev,♊ Gemini",
  "DOMAIN-SUFFIX,gemini.google.com,♊ Gemini",
  "DOMAIN,accounts.google.com,♊ Gemini",
  "DOMAIN,accounts.googleusercontent.com,♊ Gemini",
  "RULE-SET,GoogleGemini,♊ Gemini",
  // 全量 Google 域名与 Google-CN 统一收口固定新加坡（上游每日同步 + 核心后缀冷启动兜底）
  "RULE-SET,GoogleDomain,🇸🇬 谷歌固定",
  "RULE-SET,GoogleCN,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,google.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,google.cn,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,google.com.hk,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,google.co.jp,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,gstatic.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,gstatic.cn,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,recaptcha.net,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,googleapis.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,googleapis.cn,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,googleusercontent.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,gvt1.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,gvt2.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,pki.goog,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,google.dev,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,withgoogle.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,android.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,chrome.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,crashlytics.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,youtube.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,youtu.be,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,ytimg.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,ggpht.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,googlevideo.com,🇸🇬 谷歌固定",
  "DOMAIN-SUFFIX,youtube-nocookie.com,🇸🇬 谷歌固定"
];

const MY_CUSTOM_RULES = [
  // 漫画章节和图片直连，覆盖轮换的图片子域名。
  "DOMAIN-SUFFIX,dm5.com,DIRECT",
  "DOMAIN-SUFFIX,cdndm5.com,DIRECT",
  "DOMAIN-SUFFIX,tuku.cc,DIRECT",
  "DOMAIN-SUFFIX,acgn.cc,DIRECT",
  // 目标站点按出口 IP 判定可用地区，固定走台湾出口，不交自动测速。
  "DOMAIN-SUFFIX,bybit.com,🪙 交易所",
  "DOMAIN-SUFFIX,bytick.com,🪙 交易所",
  "DOMAIN-SUFFIX,bybit.app,🪙 交易所",
  "DOMAIN-SUFFIX,bybit-global.com,🪙 交易所",
  "DOMAIN-SUFFIX,bybitglobal.com,🪙 交易所",
  "DOMAIN-SUFFIX,bybit.global,🪙 交易所",
  // 安卓 App 实际用轮换的伪装域名（日志实测）：api3/ws2 + byXXXX.(com|net|biz)
  "DOMAIN-SUFFIX,bybit.biz,🪙 交易所",
  "DOMAIN-SUFFIX,byapps.net,🪙 交易所",
  "DOMAIN-SUFFIX,byabcde.com,🪙 交易所",
  "DOMAIN-SUFFIX,bybdc6.com,🪙 交易所",
  "DOMAIN-SUFFIX,byd3c3.com,🪙 交易所",
  "DOMAIN-REGEX,^(?:api|api2|api3|ws|ws2|ws3)\\.by[a-z0-9]{3,6}\\.(?:com|net|biz)$,🪙 交易所",
  // 安卓上内核能拿到包名，规则随域名更换依然生效；路由器侧拿不到进程信息，规则自然不命中。
  "PROCESS-NAME,com.bybit.app,🪙 交易所",
  // OKX：主域 + 自有别名。okex.com / ouyi.cc 当前无解析记录，未收录。
  "DOMAIN-SUFFIX,okx.com,🪙 交易所",
  "DOMAIN-SUFFIX,okx.cab,🪙 交易所",   // 证书 CN=*.okx.cab，与 okx.com 同 IP，OKX 自有别名
  // 皮卡宝网页端（app.pikabao.com）拒绝大陆/香港/澳门 IP，走手动切换以便选用非港澳节点。
  "DOMAIN-SUFFIX,pikabao.com,🚀 手动切换",
  // 安徽电信校园平台及同域业务直连，不依赖通用国内域名/IP集兜底。
  "DOMAIN-SUFFIX,anhuitelecom.com,DIRECT",
  // 微信、QQ和腾讯服务直连
  "DOMAIN-SUFFIX,weixin.com,DIRECT",
  "DOMAIN-SUFFIX,wechat.com,DIRECT",
  "DOMAIN-SUFFIX,wechatlegal.net,DIRECT",
  "DOMAIN-SUFFIX,wechatos.net,DIRECT",
  "DOMAIN-SUFFIX,wechatpay.com,DIRECT",
  "DOMAIN-SUFFIX,tenpay.com,DIRECT",
  "DOMAIN-SUFFIX,qpic.cn,DIRECT",
  "DOMAIN-SUFFIX,servicewechat.com,DIRECT",
  "DOMAIN-SUFFIX,qq.com,DIRECT",
  "DOMAIN-SUFFIX,qlogo.cn,DIRECT",
  "DOMAIN-SUFFIX,gtimg.cn,DIRECT",
  "DOMAIN-SUFFIX,gtimg.com,DIRECT",
  "DOMAIN-SUFFIX,tencent.com,DIRECT",
  "DOMAIN-SUFFIX,tencent-cloud.net,DIRECT",
  "DOMAIN-KEYWORD,weixin,DIRECT",
  // WorkBuddy/CodeBuddy：国际版新加坡、国内版直连
  "DOMAIN-SUFFIX,workbuddy.ai,🇸🇬 WorkBuddy",
  "DOMAIN-SUFFIX,codebuddy.ai,🇸🇬 WorkBuddy",
  "DOMAIN-SUFFIX,turingfraud.net,🇸🇬 WorkBuddy",
  "DOMAIN-SUFFIX,workbuddy.cn,DIRECT",
  "DOMAIN-SUFFIX,codebuddy.cn,DIRECT",
  "DOMAIN-SUFFIX,tencent-cloud.cn,DIRECT",
  // Cline固定香港
  "DOMAIN-SUFFIX,cline.bot,🇭🇰 香港规则",
  // 大文件走下载分流，HuggingFace网页和登录仍走个人代理
  "DOMAIN-SUFFIX,hf.co,📥 下载手动",
  "DOMAIN-SUFFIX,cdn-lfs.huggingface.co,📥 下载手动",
  "DOMAIN-SUFFIX,cdn-lfs-us-1.huggingface.co,📥 下载手动",
  "DOMAIN-SUFFIX,cdn-lfs-eu-1.huggingface.co,📥 下载手动",
  "DOMAIN-SUFFIX,prompthero.com,📥 下载手动",
  // 个人代理例外和Steam下载例外（原 Google 精确直连已全部撤除，统一由 GOOGLE_RULES 收口至固定新加坡防送中）
  "DOMAIN,apps.cmacked.com,🌎 个人规则",
  "DOMAIN-SUFFIX,xa.steampowered.com,DIRECT",
  "DOMAIN-SUFFIX,steampowered.com,🌎 个人规则",
  "DOMAIN-SUFFIX,steamcommunity.com,🌎 个人规则",
  "DOMAIN-SUFFIX,parallels.com,🌎 个人规则",
  // 云盘：登录与数据分别处理，115上传直连
  "DOMAIN,user.mypikpak.com,🌎 个人规则",
  "DOMAIN,access.mypikpak.com,🌎 个人规则",
  "DOMAIN,hub.dcdn.mypikpak.com,🌎 个人规则",
  "DOMAIN-SUFFIX,115.com,DIRECT",
  "PROCESS-NAME,CloudDrive,☁️ 云盘服务",
  "PROCESS-PATH,/Applications/CloudDrive.app/Contents/MacOS/CloudDrive,☁️ 云盘服务",
  "DOMAIN-SUFFIX,pikpak.ai,☁️ 云盘服务",
  "DOMAIN-SUFFIX,mypikpak.com,☁️ 云盘服务",
  "DOMAIN-SUFFIX,mypikpak.net,☁️ 云盘服务",
  "DOMAIN-SUFFIX,pikpak.com,☁️ 云盘服务",
  "DOMAIN-SUFFIX,pikpak.me,☁️ 云盘服务",
  "DOMAIN-SUFFIX,pikpakcdn.com,☁️ 云盘服务",
  // 个人代理网站
  // 海外服务的中文域名不能按 .cn 直连；官网、面板及 API 使用同一普通代理组。
  "DOMAIN-SUFFIX,iproyal.cn,🌎 个人规则",
  "DOMAIN-SUFFIX,iproyal.com,🌎 个人规则",
  "DOMAIN-SUFFIX,setapp.com,🌎 个人规则",
  "DOMAIN-SUFFIX,brew.sh,🌎 个人规则",
  "DOMAIN-SUFFIX,cip.cc,🌎 个人规则",
  "DOMAIN-SUFFIX,eastmanreference.com,🌎 个人规则",
  "DOMAIN-SUFFIX,docs.rs,🌎 个人规则",
  "DOMAIN-SUFFIX,quicklookplugins.com,🌎 个人规则",
  "DOMAIN-SUFFIX,download.kde.org,🌎 个人规则",
  "DOMAIN-SUFFIX,downloadmaster.com,🌎 个人规则",
  "DOMAIN-SUFFIX,gamefaqs.gamespot.com,🌎 个人规则",
  "DOMAIN-SUFFIX,blog.spoongraphics.co.uk,🌎 个人规则",
  "DOMAIN-SUFFIX,affinity.help,🌎 个人规则",
  "DOMAIN-SUFFIX,kmalexander.com,🌎 个人规则",
  "DOMAIN-SUFFIX,huggingface.co,🌎 个人规则",
  "DOMAIN-SUFFIX,continue.dev,🌎 个人规则",
  "DOMAIN-SUFFIX,witchernetflix.com,🌎 个人规则",
  "DOMAIN-SUFFIX,loc.gov,🌎 个人规则",
  "DOMAIN-SUFFIX,imagesonline.bl.uk,🌎 个人规则",
  "DOMAIN-SUFFIX,digitalatlas.asdc.sinica.edu.tw,🌎 个人规则",
  "DOMAIN-SUFFIX,davidrumsey.com,🌎 个人规则",
  "DOMAIN-SUFFIX,z-library.sk,🌎 个人规则",
  "DOMAIN-SUFFIX,play.hbomax.com,🌎 个人规则",
  "DOMAIN-SUFFIX,raindrop.io,🌎 个人规则",
  // Webshare 服务端规则集直接拒绝 *.stripe.com 与 api.link.com（SOCKS5 0x02）；
  // Stripe 及 Stripe Link（link.com）四条域名同组走普通代理，避免付款页打不开或跨 IP 风控。
  "DOMAIN-SUFFIX,stripe.com,🌎 个人规则",
  "DOMAIN-SUFFIX,stripe.network,🌎 个人规则",
  "DOMAIN-SUFFIX,stripecdn.com,🌎 个人规则",
  "DOMAIN-SUFFIX,link.com,🌎 个人规则",
  "DOMAIN-SUFFIX,nyaa.si,🌎 个人规则",
  "DOMAIN-SUFFIX,seedhub.cc,🌎 个人规则",
  "DOMAIN-SUFFIX,chaospace.xyz,🌎 个人规则",
  // JHenTai 配套服务：EhArBot 存档机器人、Archive at Home 离线下载接口。
  // 两者都不是 E-Hentai 官方站，出口不敏感，跟随「🌎 个人规则」；不指向香港固定以免挤占 E 站线路。
  "DOMAIN,ehbot-api.ntr.you,🌎 个人规则",
  "DOMAIN-SUFFIX,archive-at-home.org,🌎 个人规则",
  // 既有固定香港网站
  "DOMAIN-SUFFIX,e-hentai.org,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,exhentai.org,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,ehgt.org,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,ehwiki.org,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,hentaiverse.org,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,hath.network,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,ehtracker.org,🇭🇰 香港固定",
  "IP-CIDR,178.175.128.0/21,🇭🇰 香港固定,no-resolve",
  // JHenTai 等客户端打开「域名前置」时会绕过 DNS，直接连下面这些 E-Hentai 备用 IP，
  // 此时域名规则不生效，只能按 IP 兜底到同一出口。IP 取自 JHenTai 内置 host2IPs 列表，
  // 对应 e-hentai.org / forums.e-hentai.org（Cloudflare）、api.e-hentai.org、upld.e-hentai.org。
  "IP-CIDR,172.66.132.196/32,🇭🇰 香港固定,no-resolve",
  "IP-CIDR,172.66.140.62/32,🇭🇰 香港固定,no-resolve",
  "IP-CIDR,37.48.92.161/32,🇭🇰 香港固定,no-resolve",
  "IP-CIDR,37.48.81.204/32,🇭🇰 香港固定,no-resolve",
  "IP-CIDR,212.7.202.51/32,🇭🇰 香港固定,no-resolve",
  "IP-CIDR,212.7.200.104/32,🇭🇰 香港固定,no-resolve",
  "IP-CIDR,5.79.104.110/32,🇭🇰 香港固定,no-resolve",
  "IP-CIDR,95.211.208.236/32,🇭🇰 香港固定,no-resolve",
  "IP-CIDR,89.149.221.236/32,🇭🇰 香港固定,no-resolve",
  "DOMAIN-SUFFIX,hanime1.me,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,hanimeone.me,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,hembed.com,🇭🇰 香港固定",
  // Google AI/账号与全量谷歌服务分别分组，精确 AI 规则先于宽泛域名与规则集。
  ...GOOGLE_RULES,
  // Telegram 下载与大文件 CDN，走便宜低倍率节点；精确规则先于后续宽泛个人规则
  "DOMAIN-SUFFIX,telegram-cdn.org,📥 下载手动",
  "DOMAIN-SUFFIX,cdn.telegram.org,📥 下载手动",
  "DOMAIN-SUFFIX,telegramdownload.com,📥 下载手动",
  "DOMAIN-SUFFIX,desktop.telegram.org,📥 下载手动",
  "DOMAIN-SUFFIX,updates.tdesktop.com,📥 下载手动",
  // Telegram 核心信令与日常聊天，保留裸IP访问规则
  "DOMAIN-SUFFIX,t.me,🌎 个人规则",
  "DOMAIN-SUFFIX,tdesktop.com,🌎 个人规则",
  "DOMAIN-SUFFIX,telegra.ph,🌎 个人规则",
  "DOMAIN-SUFFIX,telegram.me,🌎 个人规则",
  "DOMAIN-SUFFIX,telegram.org,🌎 个人规则",
  "DOMAIN-SUFFIX,telesco.pe,🌎 个人规则",
  "IP-CIDR,91.108.4.0/22,🌎 个人规则,no-resolve",
  "IP-CIDR,91.108.8.0/22,🌎 个人规则,no-resolve",
  "IP-CIDR,91.108.12.0/22,🌎 个人规则,no-resolve",
  "IP-CIDR,91.108.16.0/22,🌎 个人规则,no-resolve",
  "IP-CIDR,91.108.20.0/22,🌎 个人规则,no-resolve",
  "IP-CIDR,91.108.56.0/22,🌎 个人规则,no-resolve",
  "IP-CIDR,149.154.160.0/20,🌎 个人规则,no-resolve",
  "IP-CIDR,185.76.151.0/24,🌎 个人规则,no-resolve",
  // 常用网站与开发服务
  "DOMAIN-SUFFIX,dopus.com,🌎 个人规则",
  "DOMAIN-SUFFIX,gpsoft.com.au,🌎 个人规则",
  "DOMAIN-SUFFIX,runninghub.ai,🌎 个人规则",
  // GitHub Release / 大文件资产走低倍率下载分流；网页、API 与 raw 仍走香港固定。
  "DOMAIN,release-assets.githubusercontent.com,📥 下载手动",
  "DOMAIN,objects.githubusercontent.com,📥 下载手动",
  "DOMAIN,codeload.github.com,📥 下载手动",
  "DOMAIN-SUFFIX,github.com,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,github.io,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,githubusercontent.com,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,githubassets.com,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,ghcr.io,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,githubstatus.com,🇭🇰 香港固定",
  "DOMAIN-SUFFIX,githubapp.com,🇭🇰 香港固定",
  // 国内包镜像显式直连；兜底直连官方源的请求改走低倍率下载分流，避免直连丢包卡顿。
  "DOMAIN-SUFFIX,npmmirror.com,DIRECT",
  "DOMAIN-SUFFIX,tuna.tsinghua.edu.cn,DIRECT",
  "DOMAIN-SUFFIX,registry.npmjs.org,📥 下载手动",
  "DOMAIN-SUFFIX,pypi.org,📥 下载手动",
  "DOMAIN-SUFFIX,pythonhosted.org,📥 下载手动",
  "DOMAIN-SUFFIX,astral.sh,📥 下载手动",
  "DOMAIN,qiuqiutoken.com,🌎 个人规则",
  "DOMAIN,go.apimart.ai,🌎 个人规则",
  "DOMAIN-SUFFIX,shopee.tw,🌎 个人规则",
  "DOMAIN-SUFFIX,imgur.com,🌎 个人规则",
  "DOMAIN-SUFFIX,wikimedia.org,🌎 个人规则",
  "DOMAIN-SUFFIX,zh.wikipedia.org,🌎 个人规则",
  "DOMAIN-SUFFIX,zh.minecraft.wiki,🌎 个人规则",
  "DOMAIN-SUFFIX,fandom.com,🌎 个人规则",
  "DOMAIN-SUFFIX,pixiv.net,🌎 个人规则",
  // 起点听书直连
  "DOMAIN-SUFFIX,qidian.com,DIRECT",
  "DOMAIN-SUFFIX,qidian.cn,DIRECT",
  "DOMAIN-SUFFIX,qdcdn.com,DIRECT",
  "DOMAIN-SUFFIX,qidianvod.com,DIRECT",
  "DOMAIN-SUFFIX,yuewen.com,DIRECT",
  "DOMAIN-SUFFIX,ywcache.com,DIRECT",
  "DOMAIN-SUFFIX,qqgbook.com,DIRECT",
  "DOMAIN-SUFFIX,lrts.me,DIRECT",
  "DOMAIN-SUFFIX,lanrenaudio.com,DIRECT",
  "DOMAIN-SUFFIX,lanrentingshu.com,DIRECT",
  "DOMAIN-SUFFIX,tingbook.com,DIRECT",
  "DOMAIN-SUFFIX,tingchina.com,DIRECT",
  "DOMAIN-SUFFIX,tingtingfm.com,DIRECT",
  "DOMAIN-SUFFIX,hongxiu.com,DIRECT",
  "DOMAIN-SUFFIX,readnovel.com,DIRECT",
  "DOMAIN-SUFFIX,xs8.cn,DIRECT",
  "DOMAIN-SUFFIX,xxsy.net,DIRECT",
  // 番茄听书、字节音频与语音合成直连
  "DOMAIN-SUFFIX,fanqienovel.com,DIRECT",
  "DOMAIN-SUFFIX,fqnovel.com,DIRECT",
  "DOMAIN-SUFFIX,fqnovelpic.com,DIRECT",
  "DOMAIN-SUFFIX,fqnovelvod.com,DIRECT",
  "DOMAIN-SUFFIX,changdumall.com,DIRECT",
  "DOMAIN-SUFFIX,changduread.com,DIRECT",
  "DOMAIN-SUFFIX,changdunovel.com,DIRECT",
  "DOMAIN-SUFFIX,novelcontent.cn,DIRECT",
  "DOMAIN-SUFFIX,novelcontent.net,DIRECT",
  "DOMAIN-SUFFIX,fanqieopen.com,DIRECT",
  "DOMAIN-SUFFIX,fanqiesp.com,DIRECT",
  "DOMAIN-SUFFIX,volcengine.com,DIRECT",
  "DOMAIN-SUFFIX,volces.com,DIRECT",
  "DOMAIN-SUFFIX,volccdn.com,DIRECT",
  "DOMAIN-SUFFIX,volcvod.com,DIRECT",
  "DOMAIN-SUFFIX,byteeffectsvc.com,DIRECT",
  "DOMAIN-SUFFIX,ibytedtos.com,DIRECT",
  "DOMAIN-SUFFIX,bytetos.com,DIRECT",
  "DOMAIN-SUFFIX,toscdn.com,DIRECT",
  "DOMAIN-SUFFIX,bytedance.com,DIRECT",
  "DOMAIN-SUFFIX,snssdk.com,DIRECT",
  "DOMAIN-SUFFIX,zijieapi.com,DIRECT",
  "DOMAIN-SUFFIX,zjcdn.com,DIRECT",
  "DOMAIN-SUFFIX,pstatp.com,DIRECT",
  "DOMAIN-SUFFIX,byteimg.com,DIRECT",
  // 个人直连与Steam资源
  "DOMAIN-SUFFIX,notion.so,DIRECT",
  "DOMAIN-SUFFIX,baidu.com,DIRECT",
  "DOMAIN-SUFFIX,fastly.jsdelivr.net,DIRECT",
  "DOMAIN-SUFFIX,pickpackapp.com,DIRECT",
  "DOMAIN-KEYWORD,dl-a10b-,DIRECT",
  "DOMAIN-SUFFIX,steamgames.com,DIRECT",
  "DOMAIN-SUFFIX,steamusercontent.com,DIRECT",
  "DOMAIN-SUFFIX,steamcontent.com,DIRECT",
  "DOMAIN-SUFFIX,steamstatic.com,DIRECT",
  "DOMAIN-SUFFIX,akamaihd.net,DIRECT",
  "DOMAIN-SUFFIX,steam-chat.com,DIRECT",
  "DOMAIN-SUFFIX,steamserver.net,DIRECT",
  "DOMAIN-SUFFIX,steampipe.steamcontent.tnkjmec.com,DIRECT",
  "DOMAIN-SUFFIX,st.dl.eccdnx.com,DIRECT",
  "DOMAIN-SUFFIX,st.dl.bscstorage.net,DIRECT",
  "DOMAIN-SUFFIX,st.dl.pinyuncloud.com,DIRECT",
  "DOMAIN-SUFFIX,dl.steam.clngaa.com,DIRECT",
  "DOMAIN-SUFFIX,cdn.mileweb.cs.steampowered.com.8686c.com,DIRECT",
  "DOMAIN-SUFFIX,cdn-ws.content.steamchina.com,DIRECT",
  "DOMAIN-SUFFIX,cdn-qc.content.steamchina.com,DIRECT",
  "DOMAIN-SUFFIX,cdn-ali.content.steamchina.com,DIRECT",
  "DOMAIN-SUFFIX,xz.pphimalayanrt.com,DIRECT",
  "DOMAIN-SUFFIX,lv.queniujq.cn,DIRECT",
  "DOMAIN-SUFFIX,edge.steam-dns.top.comcast.net,DIRECT",
  "DOMAIN-SUFFIX,steampipe-partner.secure2.footprint.net,DIRECT",
  "DOMAIN-SUFFIX,steam.eca.qtlglb.com,DIRECT",
  "DOMAIN-SUFFIX,steam.naeu.qtlglb.com,DIRECT",
  "DOMAIN-SUFFIX,steam.ru.qtlglb.com,DIRECT",
  "DOMAIN-SUFFIX,steam.apac.qtlglb.com,DIRECT",
  "DOMAIN-SUFFIX,steampipe-kr.akamaized.net,DIRECT",
  "DOMAIN-SUFFIX,steampipe-partner.akamaized.net,DIRECT",
  "DOMAIN-SUFFIX,steampipe.akamaized.net,DIRECT",
  "DOMAIN-SUFFIX,f3b7q2p3.ssl.hwcdn.net,DIRECT",
  "DOMAIN-SUFFIX,a4e8s8k3.map2.ssl.hwcdn.net,DIRECT",
  "DOMAIN-SUFFIX,steam.cdn.on.net,DIRECT",
  "DOMAIN-SUFFIX,steam.cdn.orcon.net.nz,DIRECT",
  "DOMAIN-SUFFIX,steam.cdn.slingshot.co.nz,DIRECT",
  "DOMAIN-SUFFIX,steam.cdn.webra.ru,DIRECT",
  "DOMAIN-SUFFIX,gofile.io,DIRECT",
  "DOMAIN-SUFFIX,aqwx.bosafe.com,DIRECT",
  "DOMAIN-SUFFIX,sso.openxlab.org.cn,DIRECT",
  "DOMAIN-SUFFIX,topazlabs.com,DIRECT",
  "DOMAIN-SUFFIX,ikhub.net,DIRECT",
  // 你已指定直连的中转站
  "DOMAIN,api.qiuqiutoken.net,DIRECT",
  "DOMAIN,api2.qiuqiutoken.net,DIRECT",
  "DOMAIN,api.qiuqiutoken.jiawuyu.com,DIRECT",
  "DOMAIN,api2.qiuqiutoken.jiawuyu.com,DIRECT",
  "DOMAIN,api.kozeai.com,DIRECT",
  "DOMAIN-SUFFIX,91topgo.com,DIRECT",
  // 宝可梦机场（web4.52pokemon.cc / web3.52pokemon66.cc）：前端页面走代理正常，
  // 但业务接口 api123.136470.xyz 经机场节点会 TLS 握手被丢（状态0，登录/套餐/流量全空），
  // 实测直连与香港S10可通，按用户要求走直连。
  "DOMAIN-SUFFIX,52pokemon.cc,DIRECT",
  "DOMAIN-SUFFIX,52pokemon66.cc,DIRECT",
  "DOMAIN-SUFFIX,136470.xyz,DIRECT",
  // 坚果云客户端直连
  "PROCESS-NAME,NutstoreClient.exe,DIRECT",
  "PROCESS-NAME,Nutstore.exe,DIRECT",
  "PROCESS-NAME,Nutstore,DIRECT",
];

// 坚果云脚本下载与国内代码托管直接访问，更新不依赖代理先连通。
const UPDATE_DIRECT_RULES = [
  "DOMAIN,dav.jianguoyun.com,DIRECT",
  "DOMAIN-SUFFIX,gitee.com,DIRECT",
  "DOMAIN-SUFFIX,giteeusercontent.com,DIRECT"
];
// 安卓FCM推送独立保留（域名和IP两部分），禁 UDP 防止漏第一跳香港，且默认走固定新加坡不再直连。
const PUSH_RULES = [
  "AND,((NETWORK,UDP),(RULE-SET,GoogleFCMDomain)),REJECT",
  "RULE-SET,GoogleFCMDomain,📢 谷歌FCM",
  "RULE-SET,GoogleFCMIP,📢 谷歌FCM,no-resolve"
];
const BASE_RULES = [
  "RULE-SET,PrivateDomain,DIRECT",
  "RULE-SET,PrivateIP,DIRECT,no-resolve",
  // 纯 IP 访问 Google 时兜底收口固定新加坡（与 ChinaIP 实测 0 交集），避免漏进默认代理（香港）。
  "RULE-SET,GoogleIP,🇸🇬 谷歌固定,no-resolve",
  "RULE-SET,ChinaDomain,DIRECT",
  // 未列入国内域名集的 CDN 也解析实际 IP 后判断归属，不能用 no-resolve 跳过国内兜底。
  "RULE-SET,ChinaIP,DIRECT",
  // 封堵境外公共 STUN UDP（如 stun.cloudflare.com 等），防止 WebRTC 借默认代理 UDP 出口分裂；
  // 置于 Private / ChinaDomain / ChinaIP 之后且不按裸端口封 3478，确保 Tailscale 与国内音视频打洞零误伤。
  "AND,((NETWORK,UDP),(DOMAIN-KEYWORD,stun)),REJECT",
  "MATCH,🌐 默认代理"
];

// 五、外部规则保留国内/内网、FCM 及同源 MetaCubeX 全量 Google 规则集；更新时走普通代理，不绑AI或固定香港组。
const RULE_PROVIDERS = {
  "PrivateDomain": {
    "type": "http",
    "behavior": "domain",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/private.mrs",
    "path": "./ruleset/basic-rule-v2/PrivateDomain.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "PrivateIP": {
    "type": "http",
    "behavior": "ipcidr",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/private.mrs",
    "path": "./ruleset/basic-rule-v2/PrivateIP.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "ChinaDomain": {
    "type": "http",
    "behavior": "domain",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/cn.mrs",
    "path": "./ruleset/basic-rule-v2/ChinaDomain.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "ChinaIP": {
    "type": "http",
    "behavior": "ipcidr",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/cn.mrs",
    "path": "./ruleset/basic-rule-v2/ChinaIP.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "GoogleGemini": {
    "type": "http",
    "behavior": "domain",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/google-gemini.mrs",
    "path": "./ruleset/basic-rule-v2/GoogleGemini.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "GoogleDomain": {
    "type": "http",
    "behavior": "domain",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/google.mrs",
    "path": "./ruleset/basic-rule-v2/GoogleDomain.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "GoogleCN": {
    "type": "http",
    "behavior": "domain",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/google-cn.mrs",
    "path": "./ruleset/basic-rule-v2/GoogleCN.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "GoogleIP": {
    "type": "http",
    "behavior": "ipcidr",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/google.mrs",
    "path": "./ruleset/basic-rule-v2/GoogleIP.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "GoogleFCMDomain": {
    "type": "http",
    "behavior": "domain",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/mrs/GoogleFCM_domain.mrs",
    "path": "./ruleset/basic-rule-v2/GoogleFCMDomain.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  },
  "GoogleFCMIP": {
    "type": "http",
    "behavior": "ipcidr",
    "format": "mrs",
    "url": "https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/mrs/GoogleFCM_ip.mrs",
    "path": "./ruleset/basic-rule-v2/GoogleFCMIP.mrs",
    "interval": 86400,
    "proxy": "🌐 默认代理"
  }
};

// 六、DNS保留原来工作的参数，仅去重。不在这里开启系统IPv6或修改系统网络。
const DNS_SETTINGS = {
  "enable": true,
  "listen": "127.0.0.1:1053",
  "ipv6": false,
  "use-hosts": true,
  "use-system-hosts": true,
  "enhanced-mode": "fake-ip",
  "fake-ip-filter-mode": "blacklist",
  "respect-rules": false,
  "fake-ip-range": "198.18.0.1/16",
  "fake-ip-filter": [
    "*.lan",
    "*.local",
    "*.internal",
    "+.qq.com",
    "multimedia.nt.qq.com.cn",
    "+.qlogo.cn",
    "+.gtimg.cn",
    "+.gtimg.com",
    "+.weixin.com",
    "+.wechat.com",
    "+.qpic.cn",
    "+.servicewechat.com",
    "+.tenpay.com",
    "+.wechatpay.com",
    "+.myqcloud.com",
    "*.msftconnecttest.com",
    "*.msftncsi.com",
    "msftconnecttest.com",
    "msftncsi.com",
    "connectivity-check.ubuntu.com",
    "*.stun.*.*",
    "*.stun.*.*.*",
    "time.*.com",
    "ntp.*.com"
  ],
  "default-nameserver": [
    "223.5.5.5",
    "119.29.29.29"
  ],
  // 专供代理节点自身域名解析，与主解析器 fallback 隔离，防止海外入口节点在冷启动时与带代理后缀的 fallback 形成死锁。
  "proxy-server-nameserver": [
    "https://doh.pub/dns-query",
    "https://dns.alidns.com/dns-query"
  ],
  "nameserver": [
    "https://doh.pub/dns-query",
    "https://dns.alidns.com/dns-query"
  ],
  "fallback": [
    "https://1.1.1.1/dns-query#🌐 默认代理",
    "https://8.8.4.4/dns-query#🌐 默认代理"
  ],
  "fallback-filter": {
    "geoip": true,
    "geoip-code": "CN",
    "ipcidr": [
      "240.0.0.0/4"
    ],
    "domain": [
      "+.google.com",
      "+.google.cn",
      "+.googleapis.com",
      "+.googleapis.cn",
      "+.gstatic.com",
      "+.gstatic.cn",
      "+.googleusercontent.com",
      "+.google",
      "+.google.dev",
      "+.gvt1.com",
      "+.gvt2.com",
      "+.pki.goog",
      "+.withgoogle.com",
      "+.android.com",
      "+.chrome.com",
      "+.crashlytics.com",
      "+.doubleclick.net",
      "+.google-analytics.com",
      "+.googletagmanager.com",
      "+.googlesyndication.com",
      "+.recaptcha.net",
      "+.facebook.com",
      "+.youtube.com"
    ]
  },
  "nameserver-policy": {
    // 明确覆盖国内解析，避免 .cn 代理例外仍拿到异常 DNS 答案。
    "+.iproyal.cn": [
      "https://1.1.1.1/dns-query#🌎 个人规则",
      "https://dns.google/dns-query#🌎 个人规则"
    ],
    // DeepSeek 接口在国内 DNS 下解析到 EdgeOne 大陆边缘，会按 IP 走直连、绕开域名规则；
    // 用代理 DoH 解析到海外边缘（CloudFront），才能进 TUN 并命中香港出口。
    "+.deepseek.com": [
      "https://1.1.1.1/dns-query#🐳 DeepSeek",
      "https://dns.google/dns-query#🐳 DeepSeek"
    ],
    // 所有 .cn 结尾或与 ChinaDomain 重叠的 Google 域用精确域名键显式覆盖 rule-set:ChinaDomain 的 +.cn，
    // 防止同级 rule-set 竞争时被国内 DNS 抢先解析成 180.163.x.x 大陆 IP。
    "+.google.cn,+.googleapis.cn,+.gstatic.cn,+.g.cn,+.ggpht.cn,+.doubleclick.cn,+.googleadsserving.cn,+.googlecnapps.cn,+.gstaticcnapps.cn,+.gkecnapps.cn,+.265.com,+.gvt2-cn.com": [
      "https://1.1.1.1/dns-query#🇸🇬 谷歌固定",
      "https://8.8.8.8/dns-query#🇸🇬 谷歌固定"
    ],
    [META_DOMAINS.map(domain => "+." + domain).join(",")]: [
      `https://1.1.1.1/dns-query#${AI_OTHER_GROUP}`,
      `https://8.8.8.8/dns-query#${AI_OTHER_GROUP}`
    ],
    // 登录与 reCAPTCHA 核心域显式直配固定新加坡纯 IP DoH，确保远程规则集冷启动未就绪时也不回退至通用 fallback。
    "+.recaptcha.net,+.google.com,+.gstatic.com,+.googleapis.com,+.googleusercontent.com": [
      "https://1.1.1.1/dns-query#🇸🇬 谷歌固定",
      "https://8.8.8.8/dns-query#🇸🇬 谷歌固定"
    ],
    // 全量 Google / Gemini / Google-CN / FCM 强制经固定新加坡出口走纯 IP DoH 解析，
    // 彻底避免在亚瑟 redir-host 下拿到 180.163.x.x 大陆 IP 绕过代理；用纯 IP DoH 杜绝 dns.google 自递归。
    "rule-set:GoogleGemini,GoogleDomain,GoogleCN,GoogleFCMDomain": [
      "https://1.1.1.1/dns-query#🇸🇬 谷歌固定",
      "https://8.8.8.8/dns-query#🇸🇬 谷歌固定"
    ],
    "+.anhuitelecom.com": [
      "https://dns.alidns.com/dns-query",
      "223.5.5.5"
    ],
    // Apple / iCloud 全量走 DIRECT 直连，显式走国内 DoH，避免香港边缘 IP 触发 geoip:CN fallback 漂移到日本/美国节点再被迫直连。
    "+.icloud.com,+.icloud-content.com,+.icloud.com.cn,+.apple.com.cn,+.apple.com,+.me.com,+.aaplimg.com,+.cdn-apple.com,+.mzstatic.com,+.apple-dns.net,+.apple-cloudkit.com,+.apple-mapkit.com,+.appstore.com,+.itunes.com": [
      "https://doh.pub/dns-query",
      "https://dns.alidns.com/dns-query"
    ],
    // 改用与 rules 同源的 MetaCubeX ChinaDomain/PrivateDomain 规则集，摆脱客户端自带
    // Loyalsoldier/geosite.dat 将 google-cn 混入 geosite:cn 导致的送中污染。
    "rule-set:ChinaDomain,PrivateDomain": [
      "https://doh.pub/dns-query",
      "223.5.5.5"
    ],
    "+.qq.com": [
      "https://doh.pub/dns-query",
      "119.29.29.29"
    ],
    "+.weixin.com": [
      "https://doh.pub/dns-query",
      "119.29.29.29"
    ],
    "+.wechat.com": [
      "https://doh.pub/dns-query",
      "119.29.29.29"
    ],
    "+.qpic.cn": [
      "https://doh.pub/dns-query",
      "119.29.29.29"
    ],
    "+.servicewechat.com": [
      "https://doh.pub/dns-query",
      "119.29.29.29"
    ],
    "+.tenpay.com": [
      "https://doh.pub/dns-query",
      "119.29.29.29"
    ],
    "+.wechatpay.com": [
      "https://doh.pub/dns-query",
      "119.29.29.29"
    ]
  }
};

// 域名嗅探：在 redir-host 或客户端缓存真实 IP 直连时，对纯 IP 的 80/443/8443 连接嗅探
// TLS SNI / HTTP Host 以命中域名规则，避免 OpenClash 重启后纯 IP 漏进 MATCH 默认组。
const SNIFFER_SETTINGS = {
  "enable": true,
  "override-destination": false,
  "force-dns-mapping": true,
  "parse-pure-ip": true,
  "sniff": {
    "HTTP": {
      "ports": [80, "8080-8880"],
      "override-destination": false
    },
    "TLS": {
      "ports": [443, 8443]
    },
    "QUIC": {
      "ports": [443, 8443]
    }
  },
  "skip-domain": [
    "Mijia Cloud",
    "dlg.io.mi.com",
    "+.oray.com",
    "+.sunlogin.net",
    "+.push.apple.com"
  ]
};

// 七、节点与分组。每次main都创建全新数组，多次调用不叠加旧节点。
const US_PATTERN = /美国|美國|🇺🇸|🇺🇲|波特兰|达拉斯|俄勒冈|凤凰城|费利蒙|硅谷|拉斯维加斯|洛杉矶|圣何塞|圣克拉拉|西雅图|芝加哥|纽约|紐約|洛杉磯|矽谷|United States|(?:^|[^a-z])USA?(?:[^a-z]|$)|Los Angeles|San Jose|Santa Clara|Seattle|Chicago|New York|Dallas|Portland|Oregon|Phoenix|Fremont|Silicon Valley|Las Vegas/i;
// 地区只用于筛选用途候选，不再生成同名的地区选择组。
const HK_PATTERN = /香港|🇭🇰|(?:^|[^a-z])HK(?:[^a-z]|$)|Hong Kong/i;
const SG_PATTERN = /新加坡|狮城|獅城|🇸🇬|(?:^|[^a-z])SG(?:[^a-z]|$)|Singapore/i;
const TW_PATTERN = /台湾|台灣|臺灣|🇨🇳|🇹🇼|(?:^|[^a-z])TW(?:[^a-z]|$)|Taiwan|Taipei|台北/i;
const JP_PATTERN = /日本|🇯🇵|(?:^|[^a-z])JP(?:[^a-z]|$)|Japan|Tokyo|Osaka|东京|大阪/i;
const UK_PATTERN = /英国|英國|🇬🇧|(?:^|[^a-z])UK(?:[^a-z]|$)|United Kingdom|London|伦敦/i;
// 候选同时排除两家交易所各自受限的地区：美/加/港/新/日/印/英等都不进候选。
const EXCHANGE_REGION_PATTERN = /韩国|韓國|德国|德國|法国|法國|澳大利亚|澳洲|土耳其|🇰🇷|🇩🇪|🇫🇷|🇦🇺|🇹🇷/i;
// 一枝红梅实测 24h 严重丢包/失效的节点，排除出自动选择、下载与主力候选（仍保留在手动切换末尾应急）。
const POOR_NODE_PATTERN = /香港-HK-[12]|台湾-TW-[12]|日本-OS-3/i;
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function unique(values) { return [...new Set(values)]; }
function nonempty(values) { return values.length ? unique(values) : ["REJECT"]; }
function rateOf(name) {
  const m = name.match(/倍率\s*[:：]?\s*(\d+(?:\.\d+)?)/) || name.match(/(?:^|[^a-z])[x×]\s*(\d+(?:\.\d+)?)/i) || name.match(/(\d+(?:\.\d+)?)\s*[x×倍]/i);
  return m ? parseFloat(m[1]) : NaN;
}
function rankByOrder(values, patterns) {
  const rank = (name) => {
    const idx = patterns.findIndex(re => re.test(name));
    return idx === -1 ? 99 : idx;
  };
  return [...values].sort((a, b) => rank(a) - rank(b));
}
function fixedCandidates(names, pattern) {
  return names.filter(name => pattern.test(name))
    .filter(name => !/下载|下载專用|免费|免費/.test(name) && !(rateOf(name) <= 0.1));
}
function ieplFirst(values) {
  return [...values].sort((a,b) => (/IEPL/i.test(b)?1:0) - (/IEPL/i.test(a)?1:0));
}
function selected(name, proxies) { return {name, type:"select", proxies:nonempty(proxies)}; }
function auto(name, proxies) {
  return {name, type:"url-test", url:"http://www.gstatic.com/generate_204", interval:300, tolerance:50, proxies:nonempty(proxies)};
}

function main(config) {
  config = config || {};
  config.mode = "rule";
  config["log-level"] = "info";
  // 不抢FlClash自己的端口、IPv6、TUN开关设置。
  config.dns = clone(DNS_SETTINGS);
  config.dns["nameserver-policy"]["+.ts.net"] = ["100.100.100.100"];
  config.sniffer = clone(SNIFFER_SETTINGS);

  const sourceProxies = (config.proxies || []).filter(p => p && p.name && p.name !== "tailnet" && p.name !== IPROYAL_PROXY_NAME && p.name !== "IPRoyal 新加坡固定");
  const nodes = sourceProxies.filter(p => !["direct","reject","reject-drop","compatible"].includes(String(p.type || "").toLowerCase()))
    .filter(p => !/剩余|到期|有效期|官网|重置|套餐|流量[:：]|-V6-/i.test(p.name));
  const names = unique(nodes.map(p => p.name));
  // 私有构建注入；直接在客户端运行公开脚本时无凭据，AI 只会 REJECT。
  const supplied = typeof IPROYAL_PROXY_INJECT === "undefined" ? null : IPROYAL_PROXY_INJECT;
  // 上游机场节点自身域名/IP 动态加入 DIRECT（并配国内 DoH 与 fake-ip-filter），
  // 防止局域网内独立代理实例（如 Ubuntu landing-proxy）连接前置节点时被亚瑟透明代理二次转发（双层套娃双倍计费）。
  // 公开源码不硬编码任何节点地址，同时显式排除固定落地代理地址（supplied.server）。
  const isPrivateOrLocalHost = (h) =>
    !h || h === "localhost" || h === "::1" ||
    /^(?:127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(h);
  const suppliedServer = supplied && typeof supplied.server === "string" ? supplied.server.trim().toLowerCase() : "";
  const proxyServerRules = [];
  const proxyServerDomains = [];
  const seenProxyServers = new Set();
  for (const node of nodes) {
    const srv = String(node.server || "").trim().toLowerCase();
    if (!srv || srv === suppliedServer || isPrivateOrLocalHost(srv) || seenProxyServers.has(srv)) continue;
    seenProxyServers.add(srv);
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(srv)) {
      proxyServerRules.push(`IP-CIDR,${srv}/32,DIRECT,no-resolve`);
    } else if (srv.includes(":")) {
      proxyServerRules.push(`IP-CIDR6,${srv}/128,DIRECT,no-resolve`);
    } else if (srv.includes(".") && /^[a-z0-9.-]+$/.test(srv)) {
      proxyServerRules.push(`DOMAIN,${srv},DIRECT`);
      proxyServerDomains.push(srv);
    }
  }
  if (proxyServerDomains.length) {
    config.dns["fake-ip-filter"] = unique([...(config.dns["fake-ip-filter"] || []), ...proxyServerDomains]);
    const policyKey = proxyServerDomains.join(",");
    if (!config.dns["nameserver-policy"][policyKey]) {
      config.dns["nameserver-policy"][policyKey] = [
        "https://doh.pub/dns-query",
        "https://dns.alidns.com/dns-query"
      ];
    }
  }
  const activeFrontNode = ALLOWED_FRONT_NODES.find(name => names.includes(name)) || null;
  let iproyal = null;
  if (supplied) {
    if (!activeFrontNode) throw new Error("Fixed IPRoyal front node is missing");
    if (typeof supplied.server !== "string" || !supplied.server ||
        !Number.isInteger(supplied.port) || supplied.port < 1 || supplied.port > 65535 ||
        typeof supplied.username !== "string" || !supplied.username ||
        typeof supplied.password !== "string" || !supplied.password) {
      throw new Error("Invalid private IPRoyal proxy configuration");
    }
    iproyal = {name:IPROYAL_PROXY_NAME, type:"socks5", server:supplied.server,
      port:supplied.port, username:supplied.username, password:supplied.password,
      udp:false, "dialer-proxy":activeFrontNode};
  }

  // 按实测稳定性排序各地区候选，并隔离当前活跃的 AI 固定前置与劣质节点（HK-1/2、TW-1/2、OS-3）。
  const isFront = (n) => activeFrontNode !== null && n === activeFrontNode;
  const us = rankByOrder(fixedCandidates(names, US_PATTERN).filter(n => !isFront(n)), [/🇺🇲 美国S01 \| IEPL/i, /🇺🇲 美国S02 \| IEPL/i, /美国-US-2/i, /美国-US-1/i, /美国-US-3/i]);
  const sg = rankByOrder(ieplFirst(fixedCandidates(names, SG_PATTERN).filter(n => !isFront(n))), [/🇸🇬 新加坡S01 \| IEPL/i, /🇸🇬 新加坡S03 \| IEPL/i, /新加坡-SG-2/i, /新加坡-SG-1/i]);
  const uk = ieplFirst(fixedCandidates(names, UK_PATTERN).filter(n => !isFront(n)));
  const jp = rankByOrder(
    ieplFirst(fixedCandidates(names, JP_PATTERN)).filter(n => !isFront(n) && !POOR_NODE_PATTERN.test(n)),
    [/🇯🇵 日本S10 \| IEPL/i, /🇯🇵 日本S09 \| IEPL/i, /🇯🇵 日本S08 \| IEPL/i, /🇯🇵 日本S07 \| IEPL/i, /日本-TY-5-HY2/i, /日本-TY-4-HY2/i, /日本-TY-2/i, /日本-OS-2/i, /日本-TY-3/i, /日本-OS-1/i]
  );
  const hkRaw = rankByOrder(
    ieplFirst(fixedCandidates(names, HK_PATTERN).filter(n => !isFront(n))),
    [/🇭🇰 香港S09 \| IEPL/i, /🇭🇰 香港S11 \| IEPL/i, /🇭🇰 香港S03 \| IEPL/i, /🇭🇰 香港S04 \| IEPL/i]
  );
  // 一枝红杏香港直连丢包严重，原香港组（GitHub/E-Hentai/Cline）优先由优选新加坡/日本/香港 IEPL 承接，且排除 AI 固定前置。
  const asiaPreferred = unique([
    ...(activeFrontNode && activeFrontNode !== HX_FRONT_NODE ? hkRaw : []),
    ...sg,
    ...jp,
    ...us.slice(0, 1),
    ...hkRaw
  ]).filter(n => !isFront(n));
  const hkFixed = asiaPreferred;
  const hkCline = asiaPreferred;
  // DeepSeek 使用新加坡/日本优选节点，排除当前 AI 固定前置。
  const hkDeepSeek = unique([
    ...sg,
    ...jp
  ]).filter(n => !isFront(n));
  // 交易所（Bybit/OKX）：24h 实测澳大利亚 AU-2（99.76%/晚高峰 100%）优先，德国 DE-3 备选；剔除劣质台湾节点。
  const exchange = rankByOrder(
    fixedCandidates(names, EXCHANGE_REGION_PATTERN).filter(n => !isFront(n) && !POOR_NODE_PATTERN.test(n)),
    [/🇦🇺 澳大利亚S01/i, /🇩🇪 德国S01/i, /🇹🇷 土耳其S01/i, /澳大利亚-AU-2/i, /澳大利亚-AU-1/i, /德国-DE-3/i, /德国-DE-2/i, /澳大利亚-AU-3/i]
  );
  const downloads = names.filter(name => !isFront(name) && (/下载/.test(name) || rateOf(name) <= 0.1))
    .filter(name => !/免费|免費|到期|剩余|有效期|官网|流量[:：]/.test(name));
  downloads.sort((a,b) => (isNaN(rateOf(a))?1:rateOf(a)) - (isNaN(rateOf(b))?1:rateOf(b)));

  // 下载分流（方案A：仅2组）：按倍率升序扁平放入 fallback（0.01x/0.1x -> 0.5x~0.8x -> 1x 兜底），
  // 排除 >1x 高倍率、劣质节点及当前 Webshare 前置。
  const effectiveRate = (name) => { const r = rateOf(name); return isNaN(r) ? 1 : r; };
  const downloadPool = names.filter(name =>
    !isFront(name) &&
    !POOR_NODE_PATTERN.test(name) &&
    !/免费|免費|到期|剩余|有效期|官网|重置|套餐|流量[:：]/.test(name)
  );
  const ultraCheap = downloadPool.filter(name => effectiveRate(name) < 0.5)
    .sort((a,b) => effectiveRate(a) - effectiveRate(b));
  const cheapDiscount = downloadPool.filter(name => effectiveRate(name) >= 0.5 && effectiveRate(name) < 1)
    .sort((a,b) => effectiveRate(a) - effectiveRate(b));
  const normalFallback = rankByOrder(
    downloadPool.filter(name => effectiveRate(name) === 1),
    [/🇭🇰 香港S09 \| IEPL/i, /🇯🇵 日本S10 \| IEPL/i, /🇭🇰 香港S03 \| IEPL/i, /新加坡-SG-2/i, /美国-US-2/i, /日本-TY-2/i]
  );

  const downloadOrderedNodes = unique([
    ...ultraCheap,
    ...cheapDiscount,
    ...downloads,
    ...normalFallback
  ]);
  const downloadAutoGroup = {
    name: "📥 下载自动",
    type: "fallback",
    url: "https://github.com/robots.txt",
    interval: 300,
    proxies: nonempty(downloadOrderedNodes)
  };

  // 自动选择池：排除当前 Webshare 前置、劣质节点与高倍率（>1.2x）节点。
  const autoPool = names.filter(name =>
    !isFront(name) &&
    !POOR_NODE_PATTERN.test(name) &&
    effectiveRate(name) <= 1.2
  );
  const manualOrdered = rankByOrder(names, [
    /🇭🇰 香港S09 \| IEPL/i, /🇯🇵 日本S10 \| IEPL/i, /🇯🇵 日本S09 \| IEPL/i, /🇸🇬 新加坡S01 \| IEPL/i, /🇺🇲 美国S01 \| IEPL/i, /🇦🇺 澳大利亚S01/i, /新加坡-SG-2/i, /美国-US-2/i, /日本-TY-5-HY2/i, /荷兰-NL-4/i, /美国-US-1/i, /日本-TY-4-HY2/i
  ]);

  // 保留常用的两套控制：个人网站跟手动切换，其他流量由默认代理决定。
  // 新 AI 组首项保留原出口，不引入自动换节点。
  // 地区组沿用各自的候选排序。没有候选时跟随手动组，不再继承旧的拒绝选择。
  const regional = (name, candidates) => selected(name, candidates.length ? candidates : ["🚀 手动切换"]);
  const groups = [
    selected("🌎 个人规则",["🚀 手动切换","♻️ 自动选择",...manualOrdered]),
    selected("🚀 手动切换",manualOrdered),
    selected("🌐 默认代理",["♻️ 自动选择","🚀 手动切换",...manualOrdered]),
    auto("♻️ 自动选择",autoPool.length ? autoPool : manualOrdered),
    // 用户已确认启用此唯一出口；首项不是自动挑选，失败也不切到其他节点。
    selected(AI_FIXED_GROUP,iproyal?[IPROYAL_PROXY_NAME,"REJECT"]:["REJECT"]),
    selected(CHATGPT_GROUP,[...(iproyal?[IPROYAL_PROXY_NAME]:[]),"REJECT","🚀 手动切换"]),
    selected(GEMINI_GROUP,[...(iproyal?[IPROYAL_PROXY_NAME]:[]),"REJECT","🚀 手动切换"]),
    // 其他海外 AI（Fireworks 等）默认固定新加坡落地，也可手动选“🚀 手动切换”联动。
    selected(AI_OTHER_GROUP,[...(iproyal?[IPROYAL_PROXY_NAME]:[]),"REJECT","🚀 手动切换"]),
    // 首项即默认出口，优先 SG-2 其次优选日本，不抢 Webshare 前置。
    selected(DEEPSEEK_GROUP,hkDeepSeek),
    // 搜索、YouTube 默认固定出口，也可手动选“🚀 手动切换”联动。
    selected(GOOGLE_SG_GROUP,[...(iproyal?[IPROYAL_PROXY_NAME]:[]),"REJECT","🚀 手动切换"]),
    // 社区（X/Twitter 与常用论坛）默认固定新加坡落地，也可手动选“🚀 手动切换”联动。
    selected(X_GROUP,[...(iproyal?[IPROYAL_PROXY_NAME]:[]),"REJECT","🚀 手动切换"]),
    regional("💲 美国规则",us),
    regional("🇭🇰 香港固定",hkFixed),
    regional("🇭🇰 香港规则",hkCline),
    regional("🇸🇬 WorkBuddy",sg),
    selected("📥 下载手动",["📥 下载自动","🚀 手动切换","🌎 个人规则",...downloadOrderedNodes]),
    downloadAutoGroup,
    selected("☁️ 云盘服务",["DIRECT","♻️ 自动选择","🚀 手动切换","🌐 默认代理",...manualOrdered]),
    // FCM 默认跟随固定新加坡出口，移除 DIRECT 防止已缓存选择的客户端继续从大陆直连 Google。
    selected("📢 谷歌FCM",[GOOGLE_SG_GROUP,"REJECT","🚀 手动切换"]),
    selected("🪙 交易所",exchange)
  ];
  config["proxy-groups"] = groups;
  config.proxies = iproyal ? sourceProxies.concat([iproyal]) : sourceProxies;
  config["rule-providers"] = clone(RULE_PROVIDERS);

  // 节点不足时第二端口拒绝连接，不假装两个账号有独立出口。
  config.listeners = [
    {name:"wb-slot-1", type:"mixed", port:17901, listen:"127.0.0.1", proxy:sg[0] || "REJECT"},
    {name:"wb-slot-2", type:"mixed", port:17902, listen:"127.0.0.1", proxy:sg[1] || "REJECT"},
    {name:"uk-slot-1", type:"mixed", port:17903, listen:"127.0.0.1", proxy:uk[0] || "REJECT"},
    {name:"jp-slot-1", type:"mixed", port:17904, listen:"127.0.0.1", proxy:jp[0] || "REJECT"},
    {name:"jp-slot-2", type:"mixed", port:17905, listen:"127.0.0.1", proxy:jp[1] || "REJECT"},
    {name:"jp-slot-3", type:"mixed", port:17906, listen:"127.0.0.1", proxy:jp[2] || "REJECT"}
  ];
  config.rules = [...TAILSCALE_RULES, ...LOCAL_RULES, ...proxyServerRules, ...AI_RULES, ...PUSH_RULES, ...ONEDRIVE_RULES, ...APPLE_DIRECT_RULES, ...MICROSOFT_DIRECT_RULES, ...UPDATE_DIRECT_RULES, ...MY_CUSTOM_RULES, ...BASE_RULES];
  if (config.tun) config.tun = Object.assign({},config.tun,TUN_TAILSCALE_SETTINGS);
  return config;
}
