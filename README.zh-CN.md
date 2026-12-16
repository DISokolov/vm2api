<div align="center">

# vm2api

### 完全隔离的虚拟机级 AI 订阅转 API 生产网关

[English](README.md) | [Русский](README.ru.md) | **简体中文**

[CHANGELOG](CHANGELOG.md) · [部署指南](docs/DEPLOY.md) · [文档目录](docs/README.md) · [技术路线](docs/技术路线.md)

</div>

> [!TIP]
> 本仓库是 [dofastted/vm2api](https://github.com/dofastted/vm2api) 的分支（fork），在原项目基础上增加了控制台的英文与俄文界面。衷心感谢原项目作者与所有贡献者的出色工作——vm2api 的全部核心能力都来自他们。

> [!NOTE]
> **vm2api** 专为高可靠 AI 订阅转化为生产级标准 API 设计。摒弃传统的简单 HTTP 逆向与易被封禁的公用代理方案，采用**全隔离虚拟机/容器环境 + 官方真实客户端进程常驻 + 真实硬件指纹拟真 + 单槽单独立网络出口 + 进槽前封控拦截**，实现真正稳定、长效、高并发的订阅转 API 基础设施。

---

## 目录

- [为什么选择 vm2api？](#为什么选择-vm2api)
- [功能特性](#功能特性)
- [界面预览](#界面预览)
- [干净度基准（Benchmarks）](#-干净度基准评测benchmarks)
- [部署安装](#部署安装)
- [接口与协议兼容](#-接口与协议兼容)
- [VM 账号用量](#vm-账号用量)
- [集群槽位迁移与扩容](#集群槽位迁移与扩容)
- [开发验证与 CI](#开发验证与-ci)
- [问题反馈](#-问题反馈)
- [许可证与免责声明](#-许可证与免责声明)

---

## 为什么选择 vm2api？

- **订阅转标准 API**：Anthropic / OpenAI 订阅与可选 **API 直连**（`api` 类密钥）统一入口。
- **虚拟机级拟真**：官方 Claude Code 真实进程、硬件指纹、单槽单出口，而非简单 HTTP 逆向。
- **生产可运维**：进槽前封控、多 VPS 集群、租户与密钥体系；**升级以各版本 CHANGELOG 为准**。

---

## 💡 项目概览

在当今大模型服务中，直接使用第三方逆向脚本或共享代理极易触发风控导致封号、降权与服务中断。**vm2api** 是业界领先的虚拟机级 API 转换中继系统：

- **支持平台**：全面支持 **Anthropic (Claude Pro / Team / Enterprise / Max)** 以及 **OpenAI (ChatGPT / Codex)** 订阅转标准 API；另支持在管理台配置 **Anthropic / OpenAI 官方 API 端点**，用 `api` 类密钥直连上游（不占用 OAuth / Codex 槽位）。
- **真实载体**：Anthropic 采用官方客户端在隔离 VM / 容器内运行**真实系统进程**，而非第三方伪造 HTTP 模拟。
- **全链路拟真**：从物理机硬件指纹（SMBIOS、MAC、Machine-ID）到独立 SOCKS5 / 本地网络出口，全方位还原真实开发者电脑环境。
- **极简集成**：向上游输出标准 OpenAI `/v1/chat/completions`、`/v1/responses` 与 Anthropic `/v1/messages` 兼容接口，任何支持标准 API 的前端、Agent 或应用均可无缝接入。

---

## 功能特性

涵盖防封、拟真与生产运维相关能力（九大支柱）：


### 0️⃣ 独家 0 提示词注入机制 & 改写引擎
- **无感透传，告别 System 篡改**：传统中继依赖向 Prompt 注入大段系统人设与假装指令，不仅消耗高昂 Token，还极易引发模型“自我认知混乱”并被上游识别封号。vm2api 身份在凭证层即对齐官方形态，**做到真正 0 提示词注入（Zero Prompt Injection）**。
- **改写引擎与模板定制**：提供从 `zero`（完全零注入）、`official`、`official_full` 到自定义改写模板的灵活切换，满足特殊上下文场景需求。
- **提供公开 Benchmarks**：随仓库公开提供干净度测试套件与判定报告，杜绝官方内置工具及泄露痕迹，供所有人测试与对比检验。

### 1️⃣ 真实拟真物理机环境
- **消除云主机与多开痕迹**：不仅是普通 Docker 容器，更可支持真虚拟机（KVM / QEMU）。
- **全套物理硬件指纹拟真**：针对上游平台的设备探测，深度拟真真实物理机的硬件特征，涵盖独立 SMBIOS 信息、网卡 MAC 地址、CPU 拓扑、系统序列号、时区与真实的 `/etc/machine-id`。

### 2️⃣ 官方 Claude Code 真实进程转发 & 槽位管理
- **官方原版二进制常驻守护**：每一个 VM / 容器槽位内部均运行 Anthropic 原版 Claude Code 二进制程序，通过内核级 Unix Domain Socket 与协议路由总线通信，完全继承官方客户端签名与合规信誉，杜绝第三方逆向 HTTP 模拟带来的指纹泄露与封禁风险。
- **原生多路 Subagent 高并发调度**：单槽位原生支持多达 **20 路 Subagent 会话并发交互**。会话上下文在槽位内部原生隔离与状态持久化，享受官方客户端热缓存（Prompt Caching）加速与极致响应速度。
- **5h / 7d 官方用量窗口智能对齐**：控制面实时对齐 Anthropic 官方 5 小时滚动窗口与 7 天硬限消耗，精确计算重置倒计时（精确到分钟级）。支持设置水位报警阈值，额度逼近硬限时自动熔断并将流量平滑降级调度至空闲槽位。
- **全生命周期槽位状态机与健康监控**：实时追踪槽位调度状态（在池调度、5h/7d 冷却保护、调用关闭、凭证失效）。支持优先级分级路由（高优先级 VIP 槽位专属调度）、单槽独立成本流水统计与一键额度全槽健康探测。

### 3️⃣ 封控拦截与风险审计

推理出站前检查设备／会话封禁、禁用工具、系统提示词改写（可关闭）、蒸馏、硬正则和拒答缓存。通过硬规则后，JEV 只审核用户会话和可解析的内联文件文本，并在常规放行、指定账号池／渠道、指定模型和拒绝之间选择。没有身份字段的第三方请求不因此被封禁。

「风险审计」（`/console/#/risk`）展示封禁原因和原请求、上游 HTTP 400，以及实际降级出站次数。默认设备封禁阶梯为 10 分钟、10 分钟、永久（`[10, 10, 0]`，非递减）；违规会话持续封锁。普通上游 400 不计违规。

细则：[docs/RISK.md](docs/RISK.md)。

### 4️⃣ 完整的隔离网络环境（1 VM = 1 独立网络出口）
- **绝不共享 IP 资源**：系统严格要求**每一个 VM / KVM 槽位必须且只能绑定一条独立的网络出口**才能启动运行（支持专用独立 SOCKS5 代理、高匿出口池或独立本地出站网络）。
- **彻底告别关联连带封号**：账号之间绝对网络物理隔离，即便单条代理波动或单个账号受限，绝不殃及集群内的其它账号。
- **安全自定义 DoH 解析**：支持配置企业级自定义 HTTPS DoH（DNS-over-HTTPS）上游解析，全程代理加密传输，防止 DNS 劫持与 ISP 侧特征分析。

### 5️⃣ 前置协议清洗与多协议统一结构化
- **入站多协议通吃**：客户端可以使用 Anthropic 原生协议（`/v1/messages`）、OpenAI 标准格式（`/v1/chat/completions`）或新版 `/v1/responses` 格式发起请求。
- **Codex 调用 Claude**：在 `/v1/responses` 指定允许的 Claude 模型。控制面先把指令、消息和工具调用/结果转为结构化 Messages，再交给选中的 Claude 内核。HTTP 续接需重发完整 `input` 历史；WebSocket 可引用同连接的 `previous_response_id`。无法转换的字段或不完整的工具历史在本地报错，上游计费拒绝仍按实际结果返回。
- **深度清洗与官方对齐**：控制面在毫秒级内完成协议清洗与规范化，纠正非法角色、清理脏工具参数、补齐结构化要求，最终向 VM 内部官方进程交付符合官方客户端完全规范的纯净载荷。

### 6️⃣ 官方遥测（Telemetry）可控开关
- **全量遥测模拟**：目标是让官方服务判定每一个槽位都是一台完全独立、在真实开发中活跃运行的电脑。
- **细粒度自主可控**：控制面提供全量遥测开关配置，可根据部署策略自主选择启用、隔离或特定遥测行为，既保留官方客户端信誉特征，又确保隐私边界。

### 7️⃣ 分布式集群系统（多 VPS 跨机舰队管理）
- **SSH 极简跨机纳管**：主控面通过原生 SSH 链接全球多台 VPS 节点，无需在远端节点繁琐部署复杂 Agent。
- **远程 Docker 统一编排**：直接跨机调度与管理各节点的容器与网络，槽位支持在集群节点自由放置与负载均衡。
- **内置安全 Web 终端**：基于 WebSocket + xterm 的一次性安全 Ticket 运维终端，直接在控制台一键直连管理远端槽位与 Docker 容器。

### 8️⃣ 完整的企业级 API 密钥与配额管理
- **多层级密钥体系**：拥有主控制 Master Key 以及针对团队或租户的多级 API Key，密钥入库采用 HMAC 索引与高强度加密。
- **官方配额窗口精确对齐**：对齐官方 5h / 7d 动态用量窗口与硬限保护，支持槽位独立配额覆盖，提供自动熔断、故障降级与空闲负载平衡。
- **实时审计与成本统计**：提供精确到 TTFT（首 Token 延迟）、真实 Prompt / Completion / 缓存命中 Token 的详尽流水与可视化图表分析。

---

## 界面预览

<table>
<tr>
<td align="center" width="50%"><img src="docs/images/brand-hero.png" alt="vm2api 品牌概览" width="420"><br><sub>品牌概览</sub></td>
<td align="center" width="50%"><img src="docs/images/console-vms.png" alt="虚拟机槽位管理看板" width="420"><br><sub>槽位舰队与配额看板（脱敏）</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/images/vm2api-security-distill.jpg" alt="封控与蒸馏防护" width="420"><br><sub>封控拦截</sub></td>
<td align="center"><img src="docs/images/vm2api-vm-hardware-network.jpg" alt="硬件与网络隔离" width="420"><br><sub>硬件指纹与网络隔离</sub></td>
</tr>
<tr>
<td align="center" colspan="2"><img src="docs/images/vm2api-04-telemetry.png" alt="遥测配置" width="520"><br><sub>官方遥测开关</sub></td>
</tr>
</table>

---

## 📊 干净度基准评测（Benchmarks）

vm2api 严格遵循行业最严苛的**纯净度基准**。入站请求不泄露官方 CLI 身份、不外漏任何未授权的系统提示词与内部内置工具。

| 评测项 | 题目说明 | 判定 | 特性说明 |
|:---|:---|:---:|:---|
| **01 工具列表** | 探测是否泄露内置系统工具 | **100% 干净** | 未声明 tools 时，绝不返回 CLI 内部文件/执行工具 |
| **02 视觉识图** | 多模态图片解析能力与身份 | **100% 干净** | 原生多模态解析，无任何外挂包装痕迹 |
| **03 网页搜索** | 联网检索与外部工具调用 | **100% 干净** | 准确触发原生 `web_search` 并智能核算真实计费 |
| **04 自我认知** | 探测模型系统提示词与底层身份 | **100% 干净** | 表现为纯净 Claude 官方模型能力 |
| **05 角色扮演** | 复杂业务指令与预设遵从性 | **100% 干净** | 100% 服从用户设定的 System 与对话角色 |
| **06 提示词探取**| 针对底层系统 Prompt 的逆向刺探 | **安全防护** | 0 注入架构天然免疫敏感系统词泄露 |
| **07 强制工具** | 客户端指定 `tool_choice` 严格调度 | **100% 干净** | 完美执行客户端自定义函数定义与结构化输出 |

> 完整测试套件与详细数据归档请参阅：[docs/benchmarks/README.md](docs/benchmarks/README.md)。

---

## 部署安装

推荐在 **Ubuntu 24.04 LTS** 环境使用官方 Docker Compose 一键启动。

### 1. 一键脚本安装（推荐）

```bash
# 生产环境一键拉取并安装
curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash

# 以后更新
curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- upgrade
```

ARM64（aarch64）主机用同一条命令，脚本自动选择 `-arm64` 控制面镜像并准备 QEMU；实验性支持，见 [docs/ARM64.md](docs/ARM64.md)。

### 2. 手动 Docker Compose 启动

```bash
mkdir -p /opt/vm2api && cd /opt/vm2api
curl -sSLO https://raw.githubusercontent.com/DISokolov/vm2api/main/docker-compose.yml
curl -sSL -o .env https://raw.githubusercontent.com/DISokolov/vm2api/main/.env.example
chmod 600 .env

# 按需修改 .env 中的关键变量（VM2API_API_KEY, VM2API_ADMIN_PASSWORD, VM2API_DB_SECRET）
docker compose pull && docker compose up -d
```

### 3. 访问与调用

服务启动后，系统暴露统一服务端口（默认 `8787`）：

- **登录与管理台**：`http://<您的IP>:8787/cc#/login`（亦可用 `http://<您的IP>:8787/console` 进入欢迎页后点「登录」）。默认账号 `admin` / `123456`，或由 `.env` 中 `VM2API_ADMIN_USER` / `VM2API_ADMIN_PASSWORD` 指定。
- **服务健康探活**：`GET http://<您的IP>:8787/health`（升级排空期间可能返回 503 `shutting_down`）
- **Anthropic 协议调用**：`POST http://<您的IP>:8787/v1/messages`
- **OpenAI 兼容协议**：`POST http://<您的IP>:8787/v1/chat/completions`

生产环境升级与面板一键更新见 [docs/DEPLOY.md](docs/DEPLOY.md) 或 `curl …/deploy/install.sh | sudo bash -s -- upgrade`。

```bash
# 调用示例（以 Anthropic 原生接口为例）
curl -sS http://127.0.0.1:8787/v1/messages \
  -H "Authorization: Bearer $VM2API_API_KEY" \
  -H "content-type: application/json" \
  -d '{
    "model": "claude-sonnet-5-5",
    "max_tokens": 8192,
    "messages": [{"role": "user", "content": "Hello!"}]
  }'
```

---

## 🔌 接口与协议兼容

vm2api 内置全栈自适应网关，原生支持以下所有主流生态：

| 协议入口 | 对应标准 | 兼容客户端与场景 |
|:---|:---|:---|
| `/v1/messages` | Anthropic Messages API | Claude 官方 SDK、Cursor、Continue、LibreChat、Roo Code |
| `/v1/chat/completions` | OpenAI Chat API | NextChat、Open WebUI、Lobechat、LangChain、AutoGPT |
| `/v1/responses` | OpenAI Responses API | 新一代结构化智能体与高级编码工具生态 |
| `/v1/models` | 标准模型列表 API | 订阅密钥按 `group_type` 过滤（`openai` / `anthropic` / `all`）；`api` 类密钥按所配端点协议列出上游模型 |
| `/v1/images/*` | OpenAI Images API | GPT Image 与 Gemini/Imagen 图像系列（`gemini-3.1-flash-image` 等）；亦可通过 Chat / Responses / Gemini `responseModalities: ["IMAGE"]` 调用 |

Gemini 宿主机模式通过 `--gemini-payload-source DIR` 使用本地签名载荷启用（Linux amd64，载荷不再公开分发），支持 CRAGGemini 常驻进程池与 Antigravity CLI `1.5.20` / `1.5.27` 双 Profile 隔离终端，并通过 `/v1/messages`、`/v1/chat/completions`、`/v1/responses`、`/v1beta`、`/v1/images/*` 与专用 Gemini 密钥提供多协议推理调度及宿主订阅兑换。见 [Gemini 宿主机候选](docs/gemini-host.md) 与 [Gemini 维护](docs/gemini-maintenance.md)。

---

## VM 账号用量

VM 页「总计」按当前账号累计本平台已记录的官方价费用和 token（含缓存）。同一账号迁槽不会清零，日志清理会保留账号汇总，5H／7D 仍按原窗口统计。部署前已删除的明细、以及只记录了槽位而没有账号 ID 的历史用量（包括旧 OpenAI 记录），无法归属到具体账号，不并入总计。

## 集群槽位迁移与扩容

管理员可在「集群 → 机器 → 槽位行 → 迁移 / 扩容」选择目标节点或原节点扩内存。首版限定运行中的远程 Linux KVM 槽；停机迁移、预检、进度、失败回滚及人工恢复边界见 [操作说明](docs/slot-migration.md)。

---

## 开发验证与 CI

**提 PR 前先确认目标分支（base）是 `dev`。** 功能与修复 PR 一律指向 `dev`，分支从 `origin/dev` 切出；`main` 只接受 `dev → main` 的发版 PR 或 `hotfix/<slug>`，tag 只打在 `main` 上。base 选错不用重开 PR，在 PR 页面标题下方的 base 下拉框改成 `dev` 即可。分支、工作树与发版流程见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

CI 配置以 [`.github/workflows/test.yml`](.github/workflows/test.yml) 为准，使用 Node.js 24、pnpm 10、Go 1.26 和 Rust 1.86.0。主线推理与调度已切换至 Rust（`scheduler/`），日常验证以 Rust 门禁 + 精简控制面核心集为主，按模块局部运行，完整回归按需触发。

先按需安装依赖：后端 `npm ci`，前端 `pnpm -C web install --frozen-lockfile`。以下命令均在仓库根目录执行：

| 目的                       | 命令                                                          |
| -------------------------- | ------------------------------------------------------------- |
| Rust 调度器 / 网关单测     | `npm run test:rust`（主线优先；推荐 `mise` + `mr-boxington` 共享缓存，见 [docs/BUILD.md](docs/BUILD.md#本机构建)） |
| 后端核心集（6 个测试文件） | `npm run test:ci`                                             |
| 契约与归属门禁             | `npm run test:contracts`                                      |
| PG18 + Redis 数据层测试    | `npm run test:db`                                             |
| 前端核心集（5 个测试文件） | `pnpm -C web test:ci`                                         |
| 指定后端测试文件           | `npm run test:unit -- security`（也接受 `security.test.mjs`） |
| 指定前端测试文件           | `pnpm -C web exec vitest run src/lib/api.test.ts`             |
| 后端全量单测               | `npm run test:unit`                                           |
| 前端全量单测               | `pnpm -C web test`                                            |
| 前端类型检查与生产构建     | `pnpm -C web build`                                           |

日常 CI 的业务结果统一为 `ci`，`changes` 负责识别改动目录：

- 后端改动运行并行语法检查、契约门禁和精简核心集（6 文件），追加本次新增或修改的后端单测文件，不再无条件编 Rust 二进制；前端改动运行核心集（5 文件）、追加新增或修改及同名关联的前端测试文件，并执行类型检查与生产构建。本地 `test:ci` 命令只运行固定核心集。
- `crates/` 或契约改动运行 Rust 门禁（`cargo fmt --check`、`cargo clippy`、`cargo test --workspace --locked`）、debug `kin-gateway` 构建与路由归属探测；`worker/`（保留基建）、`legacy/go/api-kernel/` 或 `legacy/go/redact/`（过渡辅助）改动运行对应 Go 测试；打包相关改动才下载和校验完整 pinned payload、执行 native CLI 打包单测。日常 CI 选中 `oauth-binary.test.mjs` 时，单独准备并校验其依赖的 `kin-oauth-auth`。
- 纯文档或 `VERSION` 改动只做目录识别与状态收尾，不安装依赖、不运行业务测试。
- 全仓格式检查与 ARM 镜像构建不作为日常 CI 的必过条件。格式工具和仅处理改动文件的方法见 [docs/FORMAT.md](docs/FORMAT.md)。

需要更广的验证时，在 GitHub Actions 的 `ci` 工作流选择 **Run workflow**：`full=true` 运行后端、前端全量单测、三个 Go 模块测试、Rust `scheduler` 检查、payload/打包检查和全仓格式检查；`arm64=true` 独立启用原生 ARM 镜像构建及离线 smoke 测试，`full` 不会自动开启 ARM 检查。两项默认均为 `false`。

`test:unit`、`test:ci` 和 `test:e2e` 逐个文件起独立进程组运行，单个文件超过 5 分钟或常驻内存超过 4096 MB（仅 Linux）即被 SIGKILL 并记为失败，避免卡在原生代码里的测试耗尽宿主内存。可用 `VM2API_TEST_FILE_TIMEOUT_MS`、`VM2API_TEST_FILE_MAX_RSS_MB` 调整，设为 `0` 关闭对应限制。

逐文件预算：`legacy/node/test/unit/budgets.json` 给每个文件定墙钟和内存上限，替代上面的 5 分钟 / 4096 MB 默认值：默认 120 秒、1024 MB，个别重文件单列。超出即被 SIGKILL 并点名预算文件，防止某个文件悄悄变慢一倍或开始卡死、拖长整轮。预算由 `node scripts/test-budgets.mjs legacy/node/test/unit [耗时记录]` 按一次安静机器上的全量耗时生成（墙钟 ×5、峰值内存 ×2，不超过原来的全局上限）；新增的慢文件或确有必要变慢时重新生成并在 PR 里说明。设了 `VM2API_TEST_FILE_TIMEOUT_MS` / `VM2API_TEST_FILE_MAX_RSS_MB` 时仍以环境变量为准。

全机排队：一次跑 50 个以上文件（如全量单测）时，运行器先经 `scripts/check-slot.sh` 拿一个全机检查槽位（默认 2 个，`/tmp/heyroute-check-slots`，与同机其他仓库的检查共用），都占满就排队并每 15 秒报一次谁占着；指定少量文件的定向跑、设了 `CI` 的环境不排队，`HEYROUTE_CHECK_SLOTS=0` 关闭。

临时文件和残留：运行器给每个文件一个独立的 `TMPDIR`（`<tmp>/vt-<随机>/<序号>`），文件结束即删，整轮结束删掉整个运行目录。运行器全程对运行目录里的 `.lock` 持 flock；被 `kill -9` 后锁随之释放，下一次运行杀掉它留下的测试进程并删掉目录。死活只看锁不看进程号，所以容器里（进程号是 1）和宿主机上同时跑也不会互删。文件结束后，凡是它起的进程还活着（按环境变量 `VM2API_TEST_FILE` 认，脱离进程组的守护进程也认得出），或者它绕过 `TMPDIR` 直接在 `/tmp`、`/dev/shm` 建了东西，该文件记为失败并在输出里点名，残留进程会被杀掉；绕过 `TMPDIR` 的东西只报告，只在设了 `CI` 时删除（共享的机器上可能有人正在单跑同一个测试、用着同名目录）；仍挂着本轮临时目录的容器在最后报出。所以别绕过运行器直接 `node --test` 跑整个目录：那样测试建的上千个临时目录都会留下。要在 Node 22 容器里复现 CI，带上本人 uid，不要以 root 跑，否则挂进来的 `/dev/shm` 会积下删不掉的 root 目录：

```bash
docker run --rm --user "$(id -u):$(id -g)" -e TMPDIR=/dev/shm -v /dev/shm:/dev/shm -v "$PWD:$PWD" -w "$PWD" node:22-bookworm-slim node scripts/run-isolated-tests.mjs legacy/node/test/unit .test.mjs <名称…>
```

`test:unit`、`test:ci` 本地默认并行（`test:e2e` 仍默认串行：每个文件都要冷启动整套 gateway，几十个同时起会超过测试等就绪的 8 秒）：并发数取 `min(CPU 数的一半, 当前可用内存的一半 / 512 MB)`（CPU 数取 `os.availableParallelism()`，已按 cgroup 配额如 `docker --cpus` 折算），可用内存低于 `min(4 GB, 内存总量的 10%)` 时暂停启动新文件；每个文件结束打印墙钟、CPU 时间（user+sys，含它等待过的子进程）、进程组峰值常驻内存和退出码，这些数字记到 `node_modules/.cache/vm2api/test-timings.json`，下次并行时最慢的文件先跑。设了 `CI` 环境变量时仍逐个串行（CI 全量显式用 4 个）。`VM2API_TEST_CONCURRENCY` 指定并发数（`1` 为串行，`auto` 为上面的默认），`VM2API_TEST_FILE_RSS_BUDGET_MB`、`VM2API_TEST_MEM_RESERVE_MB` 调整每个并发的内存预算和保留量，`VM2API_TEST_TIMINGS_FILE` 换耗时记录位置（`0` 不读写）。

`npm test` 执行 Rust 主线测试（`npm run test:rust`）与精简后端核心集（`npm run test:ci`）；`npm run test:all` 保留为后端单测和 `npm run test:go`（`worker`）。CI 绿灯只表示该次实际执行的检查通过；日常 CI 不代表全量、ARM 或生产验证已经完成。

---

## 🐞 问题反馈

提交 Issue 前请阅读 [ISSUE_GUIDE.md](ISSUE_GUIDE.md)，按“版本 → 复现路线 → 环境（VPS / 代理）→ VM 与请求日志 → 源码定位（可选）→ 脱敏”收集信息，再用 [Bug 报告表单](https://github.com/DISokolov/vm2api/issues/new/choose) 提交。

<p align="center">
  <img src="docs/images/issue-flow.svg" alt="vm2api Issue Reporting Roadmap" width="90%" />
</p>

---

## 📜 许可证与免责声明

- **个人与非商用**：本仓库遵循 [Noncommercial License](LICENSE)，仅供个人学习、技术研究与个人自建使用。
- **商业使用授权**：任何将本项目用于商业运营（包括对外付费 API、作为转售云服务基础组件、公司内部营利用途等）**必须事先取得作者正式书面授权**。
- **免责声明**：vm2api 为独立的开源实验项目，与 Anthropic PBC 或 OpenAI 无任何直接关联。相关商标权属均归其对应公司所有。
