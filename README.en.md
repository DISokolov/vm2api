<div align="center">

# vm2api

### A production gateway that turns AI subscriptions into APIs using fully isolated virtual machines

**English** | [Русский](README.ru.md) | [简体中文](README.md)

[CHANGELOG](CHANGELOG.en.md) · [Deployment guide](docs/DEPLOY.md) · [Documentation index](docs/README.md) · [Technical roadmap](docs/技术路线.md)

</div>

> [!TIP]
> This repository is a fork of [dofastted/vm2api](https://github.com/dofastted/vm2api) that adds English and Russian translations of the web console. Many thanks to the original author and all contributors for their excellent work — every core capability of vm2api comes from them.

> [!NOTE]
> **vm2api** is built to turn AI subscriptions into reliable, production-grade standard APIs. Instead of simple HTTP reverse engineering or shared proxies that get banned easily, it combines **fully isolated VMs/containers + long-running genuine official client processes + realistic hardware fingerprints + a dedicated network egress per slot + risk gates before a request enters a slot**, providing stable, long-lived, high-concurrency subscription-to-API infrastructure.
>
> Most documents in `docs/` are written in Chinese.

---

## Contents

- [Why vm2api?](#why-vm2api)
- [Overview](#overview)
- [Features](#features)
- [Screenshots](#screenshots)
- [Cleanliness benchmarks](#cleanliness-benchmarks)
- [Deployment](#deployment)
- [API and protocol compatibility](#api-and-protocol-compatibility)
- [VM account usage](#vm-account-usage)
- [Cluster slot migration and resizing](#cluster-slot-migration-and-resizing)
- [Development checks and CI](#development-checks-and-ci)
- [Issue reporting](#issue-reporting)
- [License and disclaimer](#license-and-disclaimer)

---

## Why vm2api?

- **Subscriptions as standard APIs**: one entry point for Anthropic / OpenAI subscriptions and optional **direct API** access (`api` keys).
- **VM-level fidelity**: genuine official Claude Code processes, hardware fingerprints and one egress per slot — not simple HTTP reverse engineering.
- **Built for operations**: risk gates before slots, multi-VPS clusters, tenants and keys; **follow each release's [CHANGELOG](CHANGELOG.en.md) when upgrading**.

---

## Overview

Using third-party reverse-engineered scripts or shared proxies with LLM services easily triggers risk controls and leads to bans, silent downgrades and outages. **vm2api** is a VM-level relay that converts subscriptions into APIs:

- **Supported platforms**: converts **Anthropic (Claude Pro / Team / Enterprise / Max)** and **OpenAI (ChatGPT / Codex)** subscriptions into standard APIs. You can also configure **official Anthropic / OpenAI API endpoints** in the console and call them directly with `api` keys (no OAuth / Codex slots are used).
- **Genuine client**: for Anthropic, the official client runs as a **real system process** inside an isolated VM / container instead of a third-party HTTP imitation.
- **End-to-end fidelity**: from hardware fingerprints (SMBIOS, MAC, Machine-ID) to a dedicated SOCKS5 / local network egress, the environment reproduces a real developer machine.
- **Easy integration**: exposes standard OpenAI `/v1/chat/completions` and `/v1/responses` and Anthropic `/v1/messages` compatible endpoints, so any frontend, agent or application that supports standard APIs can connect.

---

## Features

Anti-ban emulation and production operations, organised into nine pillars:

### 0️⃣ Zero prompt injection & rewrite engine
- **Transparent passthrough, no system prompt tampering**: typical relays inject large persona prompts and fake instructions. This wastes tokens, confuses the model about its identity and gets accounts flagged upstream. vm2api aligns identity with the official client at the credential layer, achieving **true zero prompt injection**.
- **Rewrite engine and templates**: switch between `zero` (no injection at all), `official`, `official_full` and custom rewrite templates for special context needs.
- **Public benchmarks**: the repository ships a cleanliness test suite and reports that check for leaked built-in tools and other traces, so anyone can test and compare.

### 1️⃣ Realistic physical machine environment
- **No cloud host or multi-instance traces**: supports not only Docker containers but also real virtual machines (KVM / QEMU).
- **Full hardware fingerprint emulation**: against upstream device probing, reproduces the hardware traits of a real machine, including unique SMBIOS data, NIC MAC address, CPU topology, system serial, time zone and a real `/etc/machine-id`.

### 2️⃣ Genuine Claude Code process forwarding & slot management
- **Official binary as a resident daemon**: every VM / container slot runs the original Anthropic Claude Code binary and talks to the protocol routing bus over Unix domain sockets. It fully inherits the official client's signatures and reputation and avoids the fingerprint leaks and bans caused by third-party HTTP imitation.
- **Native multi-subagent concurrency**: a single slot natively handles up to **20 concurrent subagent sessions**. Session context is isolated and persisted inside the slot and benefits from the official client's prompt caching and fast responses.
- **5h / 7d usage window alignment**: the control plane tracks Anthropic's rolling 5-hour window and 7-day hard limit in real time and computes reset countdowns to the minute. Alert thresholds can be configured; when quota approaches the hard limit, the circuit breaker trips and traffic is smoothly shifted to idle slots.
- **Slot lifecycle state machine & health monitoring**: tracks slot scheduling states in real time (in pool, 5h/7d cooldown, calls disabled, credentials expired). Supports priority routing (dedicated scheduling for high-priority VIP slots), per-slot cost accounting and one-click quota health probes across all slots.

### 3️⃣ Risk gates & audit

Before inference egress, the gateway checks device and session bans, blocked tools, system prompt rewrites (can be disabled), distillation, hard regex rules and the refusal cache. After the hard rules pass, JEV reviews only user turns and readable inline file text, then chooses between the standard route, a specific account pool or channel, a specific model, or rejection. Third-party requests without identity fields are not banned for that reason.

The **Risk audit** page (`/console/#/risk`) shows ban reasons with the original requests, upstream HTTP 400s and the number of actually downgraded requests. The default device ban ladder is 10 minutes, 10 minutes, then permanent (`[10, 10, 0]`, non-decreasing); violating sessions stay blocked. Ordinary upstream 400s do not count as violations.

Details: [docs/RISK.md](docs/RISK.md).

### 4️⃣ Fully isolated network (1 VM = 1 dedicated egress)
- **No shared IPs**: **every VM / KVM slot must be bound to exactly one dedicated network egress** before it can start (a dedicated SOCKS5 proxy, a high-anonymity egress pool or a separate local outbound network).
- **No cascade bans**: accounts are fully isolated at the network level; if one proxy fluctuates or one account is restricted, no other account in the cluster is affected.
- **Custom DoH resolution**: supports custom DNS-over-HTTPS upstream resolvers with encrypted transport through the proxy, preventing DNS hijacking and ISP-side fingerprinting.

### 5️⃣ Protocol cleansing & unified multi-protocol structuring
- **Any inbound protocol**: clients can use the native Anthropic protocol (`/v1/messages`), the standard OpenAI format (`/v1/chat/completions`) or the newer `/v1/responses` format.
- **Codex calling Claude**: specify an allowed Claude model in `/v1/responses`. The control plane converts instructions, messages and tool calls/results into structured Messages and passes them to the selected Claude kernel. HTTP continuations must resend the full `input` history; WebSocket can reference `previous_response_id` on the same connection. Fields that cannot be converted or incomplete tool history fail locally; upstream billing rejections are returned as they are.
- **Deep cleansing aligned with the official client**: within milliseconds the control plane cleans and normalises the protocol, fixes invalid roles, removes malformed tool parameters and fills in required structure, delivering a clean payload that fully matches the official client's format to the process inside the VM.

### 6️⃣ Configurable official telemetry
- **Full telemetry emulation**: the goal is for the official service to see every slot as an independent machine actively used for real development.
- **Fine-grained control**: the control plane exposes telemetry switches, so you can enable, isolate or tune specific telemetry behaviour according to your deployment policy, preserving the client's reputation while respecting privacy boundaries.

### 7️⃣ Distributed cluster (multi-VPS fleet management)
- **Agentless SSH management**: the main control plane connects to VPS nodes around the world over native SSH; no complex agent needs to be installed on remote nodes.
- **Remote Docker orchestration**: schedule and manage containers and networks on every node directly; slots can be placed and load-balanced freely across cluster nodes.
- **Built-in secure web terminal**: a WebSocket + xterm terminal with one-time tickets lets you manage remote slots and Docker containers directly from the console.

### 8️⃣ Enterprise API key & quota management
- **Multi-level keys**: a master key plus multi-level API keys for teams or tenants; keys are stored with HMAC indexing and strong encryption.
- **Precise quota window alignment**: follows the official 5h / 7d usage windows and hard-limit protection, supports per-slot quota overrides, automatic circuit breaking, failover and idle load balancing.
- **Real-time audit and cost statistics**: detailed records and charts down to TTFT (time to first token) and real prompt / completion / cache-hit token counts.

---

## Screenshots

<table>
<tr>
<td align="center" width="50%"><img src="docs/images/brand-hero.png" alt="vm2api brand overview" width="420"><br><sub>Brand overview</sub></td>
<td align="center" width="50%"><img src="docs/images/console-vms.png" alt="VM slot dashboard" width="420"><br><sub>Slot fleet and quota dashboard (redacted)</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/images/vm2api-security-distill.jpg" alt="Risk gates and distillation protection" width="420"><br><sub>Risk gates</sub></td>
<td align="center"><img src="docs/images/vm2api-vm-hardware-network.jpg" alt="Hardware and network isolation" width="420"><br><sub>Hardware fingerprints and network isolation</sub></td>
</tr>
<tr>
<td align="center" colspan="2"><img src="docs/images/vm2api-04-telemetry.png" alt="Telemetry settings" width="520"><br><sub>Official telemetry controls</sub></td>
</tr>
</table>

---

## Cleanliness benchmarks

vm2api follows strict **cleanliness benchmarks**: requests do not reveal the official CLI identity and do not leak unauthorised system prompts or internal built-in tools.

| Test | What it checks | Result | Notes |
|:---|:---|:---:|:---|
| **01 Tool list** | Whether built-in system tools leak | **100% clean** | Without declared tools, CLI-internal file/exec tools are never returned |
| **02 Vision** | Multimodal image understanding and identity | **100% clean** | Native multimodal parsing with no wrapper traces |
| **03 Web search** | Online search and external tool calls | **100% clean** | Native `web_search` is triggered correctly and billed accurately |
| **04 Self-identity** | Probing the system prompt and underlying identity | **100% clean** | Behaves as the clean official Claude model |
| **05 Roleplay** | Following complex instructions and presets | **100% clean** | Fully follows the caller's system prompt and roles |
| **06 Prompt extraction** | Attempts to extract the underlying system prompt | **Protected** | Zero-injection architecture leaves nothing sensitive to leak |
| **07 Forced tools** | Strict scheduling with client-specified `tool_choice` | **100% clean** | Executes custom function definitions and structured output exactly |

> The full test suite and archived data: [docs/benchmarks/README.md](docs/benchmarks/README.md).

---

## Deployment

The recommended setup is **Ubuntu 24.04 LTS** with the provided Docker Compose configuration.

### 1. One-line install script (recommended)

```bash
# Install for production
curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash

# Upgrade later
curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- upgrade
```

On ARM64 (aarch64) hosts use the same command: the script picks the `-arm64` control-plane image and prepares QEMU automatically. ARM64 support is experimental, see [docs/ARM64.md](docs/ARM64.md).

### 2. Manual Docker Compose

```bash
mkdir -p /opt/vm2api && cd /opt/vm2api
curl -sSLO https://raw.githubusercontent.com/DISokolov/vm2api/main/docker-compose.yml
curl -sSL -o .env https://raw.githubusercontent.com/DISokolov/vm2api/main/.env.example
chmod 600 .env

# Edit the key variables in .env as needed (VM2API_API_KEY, VM2API_ADMIN_PASSWORD, VM2API_DB_SECRET)
docker compose pull && docker compose up -d
```

### 3. Access and API calls

After startup, everything is served on one port (`8787` by default):

- **Login and console**: `http://<YOUR_IP>:8787/cc#/login` (or open `http://<YOUR_IP>:8787/console` and click "Sign in"). The default user is `admin`; the password is generated on first start and written to `.env`, read it with `grep '^VM2API_ADMIN_PASSWORD=' .env` (you can also preset `VM2API_ADMIN_USER` / `VM2API_ADMIN_PASSWORD` in `.env`).
- **Health check**: `GET http://<YOUR_IP>:8787/health` (may return 503 `shutting_down` while draining during an upgrade)
- **Anthropic protocol**: `POST http://<YOUR_IP>:8787/v1/messages`
- **OpenAI-compatible protocol**: `POST http://<YOUR_IP>:8787/v1/chat/completions`

For production upgrades and one-click panel updates, see [docs/DEPLOY.md](docs/DEPLOY.md) or run `curl …/deploy/install.sh | sudo bash -s -- upgrade`.

```bash
# Example call (native Anthropic API)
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

## API and protocol compatibility

vm2api includes an adaptive gateway that natively supports these ecosystems:

| Endpoint | Standard | Compatible clients and use cases |
|:---|:---|:---|
| `/v1/messages` | Anthropic Messages API | Official Claude SDK, Cursor, Continue, LibreChat, Roo Code |
| `/v1/chat/completions` | OpenAI Chat API | NextChat, Open WebUI, Lobechat, LangChain, AutoGPT |
| `/v1/responses` | OpenAI Responses API | Modern structured agents and advanced coding tools |
| `/v1/models` | Standard model list API | Subscription keys are filtered by `group_type` (`openai` / `anthropic` / `all`); `api` keys list upstream models by the configured endpoint protocol |
| `/v1/images/*` | OpenAI Images API | GPT Image and Gemini/Imagen image models (`gemini-3.1-flash-image` and others); also available via Chat / Responses / Gemini `responseModalities: ["IMAGE"]` |

Gemini host mode is enabled with a local signed payload via `--gemini-payload-source DIR` (Linux amd64; payloads are no longer distributed publicly). It supports a pool of resident CRAGGemini processes and isolated terminals with dual Antigravity CLI `1.5.20` / `1.5.27` profiles, and provides multi-protocol inference through `/v1/messages`, `/v1/chat/completions`, `/v1/responses`, `/v1beta`, `/v1/images/*` and dedicated Gemini keys, plus host subscription redemption. See [Gemini host](docs/gemini-host.md) and [Gemini maintenance](docs/gemini-maintenance.md).

---

## VM account usage

The "Total" on the VM page accumulates the official-price cost and tokens (including cache) recorded by this platform for the current account. Moving an account to another slot does not reset it, log cleanup keeps the per-account totals, and 5H / 7D are still counted by their original windows. Records deleted before deployment, and historical usage recorded only with a slot but no account ID (including old OpenAI records), cannot be attributed to an account and are not included in the total.

## Cluster slot migration and resizing

Administrators can open "Cluster → Machines → slot row → Migrate / Resize" to choose a target node or add memory on the current node. The first version supports only running remote Linux KVM slots. For offline migration, pre-checks, progress, rollback on failure and the limits of manual recovery, see the [guide](docs/slot-migration.md).

---

## Development checks and CI

**Before opening a PR, make sure the target branch (base) is `dev`.** Feature and fix PRs always target `dev` and branch from `origin/dev`; `main` only accepts `dev → main` release PRs or `hotfix/<slug>`, and tags are created only on `main`. If you picked the wrong base, there is no need to reopen the PR — change the base dropdown under the PR title to `dev`. Branches, worktrees and the release process are described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

CI is defined in [`.github/workflows/test.yml`](.github/workflows/test.yml) and uses Node.js 24, pnpm 10, Go 1.26 and Rust 1.86.0. Mainline inference and scheduling have moved to Rust (`scheduler/`). Daily checks focus on the Rust gates plus a compact control-plane core set, run per module; full regression runs on demand.

Install dependencies as needed: `npm ci` for the backend and `pnpm -C web install --frozen-lockfile` for the frontend. Run all commands from the repository root:

| Purpose                                | Command                                                       |
| -------------------------------------- | ------------------------------------------------------------- |
| Rust scheduler / gateway unit tests    | `npm run test:rust` (mainline first; `mise` + `mr-boxington` shared cache recommended, see [docs/BUILD.md](docs/BUILD.md#本机构建)) |
| Backend core set (6 test files)        | `npm run test:ci`                                             |
| Contract and ownership gates           | `npm run test:contracts`                                      |
| PG18 + Redis data layer tests          | `npm run test:db`                                             |
| Frontend core set (5 test files)       | `pnpm -C web test:ci`                                         |
| Specific backend test file             | `npm run test:unit -- security` (also accepts `security.test.mjs`) |
| Specific frontend test file            | `pnpm -C web exec vitest run src/lib/api.test.ts`             |
| All backend unit tests                 | `npm run test:unit`                                           |
| All frontend unit tests                | `pnpm -C web test`                                            |
| Frontend type check and production build | `pnpm -C web build`                                         |

The daily CI result is reported as `ci`; the `changes` job detects which directories changed:

- Backend changes run parallel syntax checks, contract gates and the compact core set (6 files), plus any backend unit test files added or modified in the change; Rust binaries are no longer built unconditionally. Frontend changes run the core set (5 files) plus added, modified and same-name related frontend test files, and run the type check and production build. The local `test:ci` command runs only the fixed core set.
- Changes in `crates/` or contracts run the Rust gates (`cargo fmt --check`, `cargo clippy`, `cargo test --workspace --locked`), a debug `kin-gateway` build and route-ownership probes. Changes in `worker/` (retained infrastructure), `legacy/go/api-kernel/` or `legacy/go/redact/` (transitional helpers) run the matching Go tests. Only packaging-related changes download and verify the full pinned payload and run the native CLI packaging tests. When daily CI selects `oauth-binary.test.mjs`, it separately prepares and verifies the `kin-oauth-auth` it depends on.
- Documentation-only or `VERSION`-only changes only run change detection and the final status step; no dependencies are installed and no tests run.
- Repository-wide format checks and ARM image builds are not required for daily CI. Formatting tools and how to process only changed files are described in [docs/FORMAT.md](docs/FORMAT.md).

For broader checks, choose **Run workflow** on the `ci` workflow in GitHub Actions: `full=true` runs all backend and frontend unit tests, the three Go module tests, the Rust `scheduler` checks, payload/packaging checks and repository-wide format checks; `arm64=true` separately enables the native ARM image build and offline smoke tests (`full` does not enable ARM checks). Both default to `false`.

`test:unit`, `test:ci` and `test:e2e` run each file in its own process group. A file that runs longer than 5 minutes or exceeds 4096 MB resident memory (Linux only) is killed with SIGKILL and marked as failed, so tests stuck in native code cannot exhaust host memory. Adjust with `VM2API_TEST_FILE_TIMEOUT_MS` and `VM2API_TEST_FILE_MAX_RSS_MB`; set them to `0` to disable the limit.

Per-file budgets: `legacy/node/test/unit/budgets.json` sets wall-clock and memory limits for each file, replacing the 5 minute / 4096 MB defaults above: 120 seconds and 1024 MB by default, with separate entries for a few heavy files. Exceeding a budget kills the file with SIGKILL and names the budget file, so a file cannot quietly become twice as slow or start hanging and stretch the whole run. Budgets are generated by `node scripts/test-budgets.mjs legacy/node/test/unit [timings]` from one full run on a quiet machine (wall clock ×5, peak memory ×2, never above the old global limits). Regenerate them and explain in the PR when you add a slow file or a file legitimately gets slower. `VM2API_TEST_FILE_TIMEOUT_MS` / `VM2API_TEST_FILE_MAX_RSS_MB`, when set, still take precedence.

Machine-wide queue: when a run includes 50 or more files (for example, all unit tests), the runner first takes a machine-wide check slot through `scripts/check-slot.sh` (2 by default, `/tmp/heyroute-check-slots`, shared with checks of other repositories on the same machine). If all slots are taken, it waits and reports every 15 seconds who holds them. Targeted runs of a few files and environments with `CI` set do not queue; `HEYROUTE_CHECK_SLOTS=0` disables the queue.

Temporary files and leftovers: the runner gives each file its own `TMPDIR` (`<tmp>/vt-<random>/<index>`), deletes it when the file finishes and deletes the whole run directory at the end. The runner holds a flock on `.lock` in the run directory for the entire run; if it is killed with `kill -9`, the lock is released and the next run kills the test processes it left behind and deletes the directory. Liveness is determined only by the lock, not by process IDs, so runs inside a container (where the PID is 1) and on the host do not delete each other's files. After a file finishes, if any process it started is still alive (identified by the `VM2API_TEST_FILE` environment variable, which also catches daemons that left the process group) or it created something directly in `/tmp` or `/dev/shm` bypassing `TMPDIR`, the file is marked as failed and named in the output, and leftover processes are killed. Items created outside `TMPDIR` are only reported and deleted only when `CI` is set (on a shared machine someone may be running the same test with the same directory name). Containers still mounting this run's temporary directory are reported at the end. So do not bypass the runner and run a whole directory with `node --test`: the thousands of temporary directories the tests create would be left behind. To reproduce CI in a Node 22 container, pass your own uid and do not run as root, otherwise the mounted `/dev/shm` accumulates root-owned directories you cannot delete:

```bash
docker run --rm --user "$(id -u):$(id -g)" -e TMPDIR=/dev/shm -v /dev/shm:/dev/shm -v "$PWD:$PWD" -w "$PWD" node:22-bookworm-slim node scripts/run-isolated-tests.mjs legacy/node/test/unit .test.mjs <names…>
```

Locally, `test:unit` and `test:ci` run in parallel by default (`test:e2e` stays serial: every file cold-starts the whole gateway, and dozens at once would exceed the 8 seconds tests wait for readiness). Concurrency is `min(half the CPUs, half the available memory / 512 MB)` (CPUs come from `os.availableParallelism()`, which accounts for cgroup quotas such as `docker --cpus`), and no new files start while available memory is below `min(4 GB, 10% of total memory)`. After each file the runner prints wall-clock time, CPU time (user+sys, including child processes it waited for), the process group's peak resident memory and the exit code. These numbers are stored in `node_modules/.cache/vm2api/test-timings.json`, and the slowest files run first next time. With the `CI` environment variable set, files still run one by one (full CI explicitly uses 4). `VM2API_TEST_CONCURRENCY` sets the concurrency (`1` for serial, `auto` for the default above), `VM2API_TEST_FILE_RSS_BUDGET_MB` and `VM2API_TEST_MEM_RESERVE_MB` adjust the per-worker memory budget and reserve, and `VM2API_TEST_TIMINGS_FILE` changes where timings are stored (`0` disables reading and writing).

`npm test` runs the Rust mainline tests (`npm run test:rust`) and the compact backend core set (`npm run test:ci`); `npm run test:all` still runs the backend unit tests and `npm run test:go` (`worker`). A green CI run only means the checks that actually ran passed; daily CI does not mean full, ARM or production verification has been done.

---

## Issue reporting

Before opening an issue, read [ISSUE_GUIDE.md](ISSUE_GUIDE.md) (in Chinese) and collect, in order: version → reproduction steps → environment (VPS / proxy) → VM and request logs → source pointers (optional) → redaction of secrets. Then submit it with the [bug report form](https://github.com/DISokolov/vm2api/issues/new/choose).

<p align="center">
  <img src="docs/images/issue-flow.svg" alt="vm2api issue reporting roadmap" width="90%" />
</p>

---

## License and disclaimer

- **Personal and non-commercial use**: this repository is distributed under the [Noncommercial License](LICENSE) and may be used only for personal learning, technical research and personal self-hosting.
- **Commercial use**: any commercial use of this project (including paid public APIs, use as a component of resold cloud services, or for-profit internal company use) **requires prior formal written authorisation from the author**.
- **Disclaimer**: vm2api is an independent open-source experimental project and is not affiliated with Anthropic PBC or OpenAI. All trademarks belong to their respective owners.
