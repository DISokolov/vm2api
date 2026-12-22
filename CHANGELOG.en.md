# Changelog
Entries before 2.0.215 are available in the Chinese [CHANGELOG.md](CHANGELOG.md).

## 2.0.244 — 2026-12-22

## Summary

Fixed an issue that prevented clients from uploading images to Claude Opus 5.6 / Sonnet 5.6 because `/v1/models` omitted multimodal capabilities such as `image_input`.

## Bug fixes

- **Image and multimodal capabilities in Claude `/v1/models`**: Rust (`build_parity_entry`, `default_claude_seed_models`) and Node (`buildAnthropicParityModelEntry`) now include the official `image_input`, `pdf_input`, `structured_outputs` and `context_management` fields for Anthropic models. Explicit policy overrides are preserved, and other providers’ models are unaffected. `models_from_policy_setting` returns the full capability structure for every Claude model in `model-policy`, so clients no longer assume Opus 5.6 / Sonnet 5.6 lack image support. This patch has not been tested in production and was merged directly without remote CI as instructed. (#4863)

## Upgrade notes

- No database migrations. Regular and hot updates are supported. Existing databases require no manual changes to `model_policy`. The changes take effect immediately after upgrade on `/v1/models` and `/v1/models/:id`.

## 2.0.243 — 2026-12-22

## Summary

Claude Opus 5.6 and Sonnet 5.6 are supported by default, a client terms-of-service signal no longer causes spurious Google account initialization failures, and administrators can monitor or reject sessions of unknown origin on Claude subscription accounts.

## Highlights

- **Opus 5.6 and Sonnet 5.6**: both models now appear by default in the model catalog, account pool selector and price list. Usage is billed at official standard rates. If you already enabled them manually, your settings are preserved without duplicate entries. The `opus` and `sonnet` aliases are unchanged. Not yet tested against a live upstream. (#4843)
- **Claude Code 2.1.354**: CRAG 6.0.42 matches the request format, version and prompts of the official Claude Code 2.1.354 release and adds Opus 5.6 and Sonnet 5.6 to the kernel. (#4844)
- **Codex video**: added endpoints for video upload, confirmation and understanding. Clients upload directly to the upstream; the gateway stores no video. File ownership records now live in Redis for 24 hours, survive restarts and are shared across instances. Requires Codex kernel 0.5.25. Video and voice calls have not yet been tested with real accounts. (#4849)
- **Reject external sessions**: under Settings → Account pool → Auxiliary settings, administrators can set “Reject external sessions” for Claude subscription accounts to Off, Monitor or Enforce. Group pools can override this setting. The default is Off. Monitor mode flags requests in the logs without blocking them. (#4801)
- **Imports and specs**: when importing a Claude package that creates a new computer, you can emulate macOS, Linux or Windows. The macOS spec page also accepts custom fingerprint JSON and rejects invalid values. (#4835, #4840)
- **VM page**: restored the previous design of the list, details page and dialogs while keeping subsequent fixes and features. The dashboard has separate Anthropic, OpenAI and Google sections. Click “Details” to see only that platform’s slots. You can resize, hide and reorder columns and select rows across pages for bulk actions. (#4850)
- **VMs and browser desktop**: returning from VM details preserves filters, page number and scroll position. The slot creation notification links directly to the new slot. The browser desktop automatically retries if the first connection drops and offers a “Reconnect” button after disconnection. (#4821, #4822, #4823, #4824)
- **Gemini OAuth concurrency**: the panel once again lets you set per-account concurrency for Gemini OAuth and Antigravity accounts and shows the actual capacity. (#4839)

## Bug fixes

- **Google account initialization**: accounts authorized in AGY CLI after switching networks or VPNs no longer fail initialization solely because of the preliminary `GOOGLE_TOS_NOT_SUPPORTED_BY_CLIENT` signal. Eligibility requests use the same identity as agy on the host, and errors related to client terms of service are reported accurately. (#4827, #4838)
- **Google 403 ban detection**: when a Google 403 includes both a client terms-of-service signal and an explicit ban code, it is treated as a ban rather than an unsupported client with a few seconds of cooldown. This change covers only legacy Node and Python, not Rust yet. (#4841)
- **Codex image generation**: `gpt-image-2.6-sunburst`, `gpt-image-2.5-flare` and `gpt-image-2.5-sunburst` no longer trigger a false `502 model_mismatch` when the upstream reports `gpt-image-2-codex` as the backend model. Tested only with a local mock upstream. The cause of `502` (`eof_without_image`) during streaming image generation remains unknown; this release only adds diagnostics for it. (#4836)
- **False 400s from risk checks**: checks now run after account selection, cover only Anthropic accounts by default and skip out-of-scope accounts. Short text, continuation prompts and client templates no longer trigger blocks. Ordinary upstream 400 responses pass through unchanged. (#4846)
- **Working directory and memory paths**: reverted a rule that could redirect another project’s memory to the current project. The gateway now recognizes `cwd:` in client environment information and ignores examples in code blocks. Preserving client paths verbatim requires a newer CRAG than the bundled 6.0.42, so #4806 is only partially resolved. (#4837, #4845)
- **Codex request compatibility**: editing `spawn_agent` role descriptions in long sessions no longer causes `400 conflicting schema`. A missing response header no longer causes healthy `gpt-6.2-sol` slots to be marked as degraded. (#4789, #4792)
- **Panel and kernels**: the overview updates immediately after slot creation or egress binding. Installing a cached kernel on multiple slots no longer succeeds only on the first slot and fails with `kernel_pull_busy` on the rest. (#4826, #4834)

## Internal improvements

- **Inbound request isolation**: the server assigns each incoming request an ID and checks that authorization, outbound requests and database records agree. Requests with identical client IDs can no longer use each other’s leases. **If you look up request logs by custom request ID, switch to the `x-kin-ingress-id` response header.** (#4808, #4814)
- **Scheduling and rate limiting**: when two gateways share execution slots, the scheduler wakes compatible candidates and releases slots in batches. This significantly reduced p95 queue time under heavy load. The author’s tests showed a slight regression under normal load. Long-running streams in a live cloud environment remain untested. Execution slot sharing is off by default. Redis RPM window checks and counting are now combined, and timing metrics break down the steps from ingress to database reservation. (#4779, #4830, #4819)

## Upgrade notes

- New database migration `060_claude_session_trust.sql` creates a Claude session trust table and adds a column with a `CHECK` constraint to the account pool table. Zero-downtime blue-green upgrades are not possible. Run `deploy/bluegreen/bg-deploy.sh --restart` and plan for a brief outage.
- Scripts and clients that look up request logs by custom request ID should switch to the `x-kin-ingress-id` response header.
- Listing only `claude-opus-5` or `claude-sonnet-5` in a slot’s allowed models no longer grants access to 5.6. Add `claude-opus-5-6` or `claude-sonnet-5-6` explicitly where needed.
- If you manually enabled Opus 5.6 or Sonnet 5.6 before upgrading, saved parameters override the new defaults. Check the output limit (officially 128000), 1M context and thinking mode in model settings.
- Only Google Cloud currently offers Fast mode for Opus 5.6. The built-in price list has no Fast rate, so usage through such channels is billed at the standard rate.
- Codex file references are stricter. If a `file_id` was not uploaded through this gateway or its registration expired, the gateway returns `404 file_unavailable` instead of forwarding it to a Codex account. Upload the file again. Direct API channels still forward unregistered `file_id` values unchanged. (#4849)
- Dedicated kernels and remote slots no longer accept `/v1/files` uploads. The gateway switches to a shared-kernel slot in the account pool if available; otherwise it returns `501`. (#4849)
- If Redis is configured but unreachable, OpenAI requests referencing a `file_id` return `503 file_registry_unavailable`, including on Direct API channels. (#4849)
- Risk checks, including device and session bans, now apply only to requests for accounts in scope. To keep checking OpenAI or Google accounts, enable the corresponding switches or select the accounts in risk settings.
- For existing Claude slots, update CRAG in the panel to `6.0.42` (`payload-2026.12.22-crag-6.0.42`, unchanged keys) to apply the Claude Code `2.1.354` compatibility changes.
- The Codex kernel moves from `0.5.20` to `0.5.25`. The old kernel lacks per-account handoff, so let Codex requests drain before restarting. This upgrade procedure has not been tested. Video endpoints return `501` until the kernel is updated. (#4852)
- This release pairs CRAG `6.0.42`, Claude Code `2.1.354`, CRAGGemini `0.6.55`, Codex kernel `0.5.25` and official AGY `1.6.0`. Rust handles the panel and inference requests for all platforms by default.

## 2.0.242 — 2026-12-22

## Diagnostic logging

- **Codex image generation**: if an image-only key returns `502 invalid_image_response`, search the gateway logs by `request_id` for `rejected upstream image JSON` or `rejected upstream image SSE` warnings. The `reason` field explains the rejection. For `model_mismatch`, compare the requested `model` with the returned `upstream_model`. For streaming failures, also check the upstream `error_code` and `error_type`. Upstream labels are sanitized and shown as `-` when missing. (#4831)
- This release only adds diagnostics. Response validation and billing rules are unchanged. Retest after upgrading to determine the exact cause of the 502.

## Upgrade notes

- No new database migrations from v2.0.241. Blue-green deployments do not require `--restart`. Upgrading directly from v2.0.238 still requires `--restart` for migration 059.

## 2.0.241 — 2026-12-21

## Bug fixes

- **Codex child thread queues**: when multiple native child threads start together, the main thread and each child now queue independently, reducing `429 session_queue_timeout` errors caused by waiting on one another. Once the gateway identifies a child’s root session, it counts the child under that session without using another daily new-session allowance. (#4716, #4783)
- **JEV moderation key recovery**: after a `429` or `529` from the moderation service, the key automatically becomes available after a 30-second cooldown. Consecutive errors extend the cooldown to 1 minute, then 2 minutes and up to 5 minutes. Clicking “Resume calls” in the admin panel immediately re-enables the key in the service performing moderation. `401` authentication failures still require manual intervention. (#4791, #4797)

## Upgrade notes

- No new database migrations from v2.0.240. Blue-green deployments do not require `--restart`. Upgrading directly from v2.0.238 still requires `--restart` for migration 059.

## 2.0.240 — 2026-12-21

## Highlights

- **VM list**: switch between providers to see group summaries or use “All” to sort and perform bulk actions across providers. The unified list adapts to screen width and replaces the rack and heatmap views. (#4785)
- **Tab settings**: Anthropic, OpenAI and Google tabs show the relevant plans, quotas and usage. Each remembers column widths, column order and ID display preferences separately. Expand multiple slot previews at once to compare account status. (#4804)

## Bug fixes

- **Large uncached requests**: if a large request misses the cache and triggers quota protection on every available slot, the gateway returns `429 quota_guard_request_too_large` without `Retry-After`. Shorten the context or split the request so clients don’t repeatedly retry it as a transient failure. The gateway still returns `503` when all concurrency slots are occupied. (#4798)
- **Gemini host upgrades**: if the host maintenance component is outdated or reports no version, the panel prompts you to sync before replacing the payload so inference can start after upgrade. One-click upgrades of image-based installations also update `deploy/install.sh` on the host. Offline installers check that AGY meets payload requirements. (#4796)
- **KVM license sync**: if the host license is valid but a VM has not received it, the subscription page lists affected slots and each slot’s license page shows sync status. The system retries slots in turn and rechecks them after a control plane restart or takeover. (#4799)
- **Google quota**: once a quota snapshot expires, the VM preview hides stale per-model balances until a new snapshot arrives. (#4807)
- **Codex image generation**: for calls to `gpt-image-2` or `gpt-image-2.6-flare` with an image-only key, the gateway now recognizes the backend model returned by Codex. Successful generation no longer results in `502 invalid_image_response`. (#4813)

## Upgrade notes

- No new database migrations from v2.0.239. Follow the regular blue-green procedure without `--restart` or a manual `wrap-cli/sync`. Upgrading directly from v2.0.238 still requires `--restart` for migration 059.
- If you see `gemini_host_bundle_outdated`, copy the host sync command from Settings → Gemini maintenance, run it on the host and retry.
- This release retains CRAG `6.0.41` and Claude Code `2.1.348` and pairs CRAGGemini `0.6.53` with official AGY `1.6.0`. Rust handles the panel and inference requests for all platforms by default.

## 2.0.239 — 2026-12-21

## Summary

New image-only keys issued by administrators can use all available Codex and Gemini image generation resources by default, without creating or binding a physical account pool.

## Highlights

- **Image-only keys**: added “All available resources” mode (`pool_binding_mode=all_resources`). For each request, the gateway selects eligible accounts based on the model and tenant permissions, including accounts in built-in virtual pools and host Gemini environments without VMs. (#4784)
- **Specific account pools**: choose “Specific account pool” to restrict resources. Existing pool-bound keys (`strict_pool`) keep their assigned pools. Routing for standard keys is unchanged. (#4784)
- **Gemini environments**: before disabling an environment in the VM list, the panel shows the target and impact and asks for confirmation. (#4787)

## Bug fixes

- **Long Claude conversations**: during context compaction, CRAG 6.0.41 lets branches sharing a cache reuse the parent session’s system prompt and 1-hour cache lifetime, reducing repeated processing of the same context. (dofastted/crag#134, #4800)
- **Codex usage**: VM statistics and the overview now show only the weekly quota for accounts with no other quota, avoiding a misleading empty 5-hour window. (#4786)
- **Client blocking**: the gateway consistently returns `client_blocked` for blocked clients so callers can identify them. Also fixed the PostgreSQL 18 end-to-end test baseline. (#4777)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.239`, all-Rust panel by default, Rust data plane for Anthropic, Codex, Gemini and Direct API |
| CRAG | `6.0.41` (`payload-2026.12.21-crag-6.0.41`), unchanged signing and payload keys |
| CRAGGemini | Verified latest R2 version `0.6.53`; regular upgrades retain the payload installed on the host |
| Claude Code | `2.1.348` |
| AGY | Official, unmodified `1.6.0` |

## Upgrade notes

- **Plan for brief downtime when upgrading from v2.0.238.** The control plane must run this release’s only new PostgreSQL migration, `059_image_key_all_resources.sql`, at startup. It rebuilds image key constraints. For blue-green deployments, run `deploy/bluegreen/bg-deploy.sh --restart`.
- If image-only keys are already enabled, keep `KIN_IMAGE_KEY_FLEET_VERSION=1` in `.env`. Issue “All available resources” keys only after all gateways and schedulers are upgraded and migration 059 succeeds.
- For existing Claude slots, update CRAG to `6.0.41` in the panel to apply the compaction cache fix. Pair CRAGGemini `0.6.53` with AGY `1.6.0` on the host.

## 2.0.238 — 2026-12-21

## Summary

Scheduled OpenAI/Codex degradation checks skip healthy accounts and automatically lift restrictions when a probe confirms recovery, without changing scheduling weights.

## Highlights

- **Scheduled checks**: only running accounts that are degraded, limited or not yet probed are retested. Manual checks can still cover all running accounts. (#4761)
- **Scheduling tiers**: a successful probe no longer raises the tier to 10, and automatic proxy changes no longer reset it to `auto`. (#4761)
- **Check details**: Plugins (`/plugins`) shows the next check time and account count. Slots (`/vm`) shows why an account is limited. Logs (`/logs`) shows current degradation signals and links to the affected slot. (#4761)
- **Session management**: administrators can limit new sessions in a rolling 60-minute window and view active main sessions, idle reserved seats and subagents separately. (#4754, #4769)
- **Slot management**: Claude and GPT dialogs for accounts, quotas, statistics and maintenance now have more consistent layouts. Reusing a deleted slot’s ID shows the new account’s email and name correctly. (#4738, #4749)

## Bug fixes

- **Cross-gateway quotas**: streaming requests reserve a call in advance so multiple gateways cannot spend the last call twice. Reservations also work for legacy keys with an empty status. (#4772, #4774)
- **Account recovery**: the panel no longer shows Claude accounts as limited after usage drops, and a 401 during a usage lookup no longer disables a working account. (#4765, #4756)
- **Codex quotas**: refreshing one window no longer lifts restrictions on the other prematurely. Delayed writes of stale state no longer affect newly authorized accounts. (#4760, #4762)
- **Long conversations**: resumed Codex conversations recognize MCP tools updated multiple times. Cleaning up old conversations no longer deletes new records by mistake. (#4746, #4750)
- **Resuming Claude conversations**: tool results can wait for the previous turn to release its seat. Subagents share the main session’s seat, reducing queue timeouts and duplicate reservations under concurrency. (#4697, #4684, #4769)
- **Request limits**: running kernels immediately pick up changes to the Codex request body limit. Gemini rejects or truncates oversized input according to admin settings. (#4748, #4768)
- **Claude requests**: the gateway sets cache lifetimes supported by the current kernel. Local parameter errors no longer trigger session bans. (#4755)
- **Refusal cache**: snippets now come only from user messages, reducing false blocks on other requests sharing the same system prompt. (#4759)
- **Panel upgrades**: fixed incorrect architecture selection on ARM64 hosts and premature version updates after failed image pulls. (#4747, #4752)
- **Gateway scheduling**: gateways coordinate execution slot use, determine remote slot availability from live connections and log why request reads, authentication or concurrency seat acquisition failed. (#4772, #4753, #4770)
- **Storage**: SQLite tools are for offline migration and validation only. The Rust gateway handles regular requests using PostgreSQL and Redis. (#4764)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.238` (all-Rust panel and Rust request handling on all platforms by default) |
| CRAG | `6.0.40` (`payload-2026.12.20-crag-6.0.40`) |
| CRAGGemini | Compatible with 0.6.52 (verified latest on R2); regular upgrades retain the installed host payload |
| Claude Code | `2.1.348` (upstream `2.1.353` available; CRAG sync pending) |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Plan for brief downtime when upgrading from v2.0.237**. At startup, the control plane automatically runs 10 PostgreSQL migrations, 049–058.
- 049 removes system prompt snippets from the existing refusal cache, 050–054 and 056 preserve seat migration history, and 055 guards against out-of-order Codex state writes.
- 057 reserves calls for cross-gateway requests. 058 records which account retains the proxy after a slot is retired.
- 049 and 051–054 prevent zero-downtime blue-green switching. For blue-green deployments, run `deploy/bluegreen/bg-deploy.sh --restart`.
- Regular upgrades retain the installed CRAGGemini payload. Pair 0.6.52 with unmodified AGY 1.6.0.

## 2.0.237 — 2026-12-21

### Summary

CRAG 6.0.40 fixes zero injection and the minimal official prompt. The panel now tracks requests in real time and issues image-only keys, and Codex weekly quota figures are more accurate.

### Highlights

- **Live logs**: new requests appear automatically in the list, and you can keep tracking long-running generation requests. (#4669, #4671, #4691)
- **Image-only keys**: administrators can restrict models and account pools, bill by actual usage, successful requests or images delivered, and reconcile bills. (#4702, #4710, #4715)
- **Slot management**: the list shows key status information for Claude, GPT and Gemini. Controls for testing, diagnostics and authorization are more consistent. (#4694, #4719, #4721, #4737)
- **ARM64 support**: local Linux ARM64 Docker slots with the matching signed package can run CRAG natively, reducing cross-architecture emulation overhead. (#4696)

### Bug fixes

- **Claude prompts**: zero injection preserves incoming system prompts verbatim. The minimal official preset uses the short prompt again. Slot policy changes take effect immediately. (#4744)
- **Codex quotas**: pro / prolite accounts with only a weekly quota show just the supplied 7D window, without an empty 5H column. Refreshing accounts with both windows preserves exhausted windows. (#4742, #4745)
- **Switching Codex accounts and resuming conversations**: limits and cooldowns no longer carry over from the previous account. Resuming a conversation checks the original session’s account and workspace. (#4698, #4725, #4729, #4731, #4736, #4741)
- **Gemini authorization**: standard accounts can be reauthorized directly. Workspace and Business Team account status is now detected correctly even when quota data is unavailable. (#4733, #4739)
- **OpenAI billing**: corrected Fast mode pricing and usage attribution. Admin price overrides survive restarts. (#4704)

### Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.237` (all-Rust panel and Rust request handling on all platforms by default) |
| CRAG | `6.0.40` (`payload-2026.12.20-crag-6.0.40`) |
| CRAGGemini | `0.6.49` (`payload-2026.12.19-gemini-0.6.49`) |
| Claude Code | `2.1.348` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

### Upgrade notes

- **Plan for brief downtime.** Upgrading from v2.0.236 automatically runs 6 database migrations (043–048) compatible with existing data. Migrations 044 and 046 prevent zero-downtime blue-green switching. For blue-green deployments, run `deploy/bluegreen/bg-deploy.sh --restart`.
- **Update existing CRAG slots.** After upgrading the control plane, select “Upgrade to pinned version 6.0.40” for CRAG on the panel’s kernel management page and confirm. Existing keys are reused.

## 2.0.236 — 2026-12-20

- **Hotfix for Gemini project assignment after authorization** (#4723): completed Google Cloud project activation and assignment polling after AGY 1.6.0 unified sign-in and reauthorization. Google Pro and other accounts no longer get stuck without a project ID (`gemini_onboarding_project_missing`) after successful authorization.
- **Upgrade notes**: this hotfix for `v2.0.235` adds no database migrations and supports smooth upgrades and zero-downtime blue-green switching. Payloads are identical to `v2.0.235` (CRAG `6.0.39` with embedded Claude Code `2.1.348` + CRAGGemini `0.6.49` + unmodified AGY `1.6.0`). For accounts stuck without a project, repeat authorization in step 2 after upgrading.

## 2.0.235 — 2026-12-20

- **P0 panel backend read performance improvements** (#4673): consolidated panel session authentication into a single join query, eliminated nested connection pool checkouts and moved key list refreshes to a nonblocking background task, significantly reducing panel startup and list load times.
- **Panel loading and skeleton screens** (#4672): added shared skeleton screens, route prefetching and on-demand chart loading to the cluster, risk control, statistics and key pages. Previous data remains visible during filter changes and background refreshes to prevent blank flashes. Query caches are fully cleared and isolated on sign-in, sign-out and account switches.
- **Per-model backoff and safe slot switching for Codex audio 400s** (#4687): when unsupported audio input causes a 400, backoff applies only to the affected slot and model. The gateway can safely retry on another slot before committing, respecting pinned slots, resumed sessions and kernel no-retry flags.
- **Image-only API key isolation and database migration 042** (#4693): added incremental migration `042_api_keys_image_policy.sql`. The gateway blocks conflicting credentials before routing, limits which models image-only keys can see and isolates policies before scheduling and billing, laying the groundwork for further image-only features.
- **Upgrade notes**: incremental database migration `042_api_keys_image_policy.sql` adds `key_mode` (default `'standard'`) and nullable `image_billing` to `api_keys`. It supports existing data, smooth upgrades and zero-downtime blue-green switching. Payloads remain CRAG `6.0.39` (embedded Claude Code `2.1.348`) and CRAGGemini `0.6.49` (official, unmodified AGY `1.6.0`).

## 2.0.234 — 2026-12-19

- **Claude Code 2.1.348 across the stack and in one-click installs** (#4682): aligned the protocol baseline, gateway and control plane defaults, one-click installer and container startup scripts with `2.1.348`. Upgrades automatically refresh the protocol spec without rolling it back, so older baselines cannot hide new capabilities.
- **Restored missing Gemini 403 verification and appeal links** (#4648): when Google requires verification or bans an account and links are stripped from the error body, the system automatically recovers them from host logs, proxy probes and the local channel and displays them in the panel and error responses.
- **Fixed client history overwrites caused by message ID reuse across turns** (#4683): every response and every tool call without an ID now gets a unique identifier across Responses, Chat, Anthropic, Gemini and WebSocket, preventing saved history entries from overwriting one another.
- **Fixed missing in-flight requests in log searches by historical session ID within a tenant** (#4686): lists, summaries and exports now join historical and live session mappings with strict tenant isolation. The Rust panel reads in-flight state directly from the gateway, so session ID searches include long-running requests still in progress.
- **Fixed misleading 503 account pool exhaustion errors from cross-platform API key misrouting** (#4685): the scheduler validates the key’s platform group and strict account pool scope before scheduling, preventing OpenAI and other models from reaching incompatible virtual account pools.
- **Fixed Codex quota merge ties and account ownership edge cases** (#4680): corrected edge cases in cumulative streaming writes, slot promotion, refresh failures, plugin account ownership and panel sorting for more accurate quota displays and scheduling decisions.
- **Fixed blocked panel diagnostics in Claude Code-only mode and clarified the SHM limit in settings** (#4647, #4638): panel diagnostics now accept all equivalent header aliases. When the shared request body limit exceeds 64 MiB, settings explicitly warn that the Claude CRAG channel remains capped at 64 MiB.
- **Upgrade notes**: no new database migrations. Smooth upgrades and zero-downtime blue-green switching are supported. Payloads remain CRAG `6.0.39` (embedded Claude Code `2.1.348`) and CRAGGemini `0.6.49` (official, unmodified AGY `1.6.0`). Restarting or upgrading automatically refreshes the protocol spec to `2.1.348`.

## 2.0.233 — 2026-12-19

- **CRAG upgraded to 6.0.39 (bundles Claude Code 2.1.348 with pure in-memory SHM) and protocol baseline synced** (#4676): the default payload is pinned to `payload-2026.12.19-crag-6.0.39` (zero key rotation, with a built-in spec-fix gate), and the `advisor_redacted_result` capability is synced to `config/claude-code-spec.json`.
- **Hardened protection against double injection of Claude Code system prompts across all versions and families** (#4677): fixed bypass via the `# Memory` code fence, missed 4-gram detection of rewrites with 90% word overlap, and leaks of VSCode / 1.x / 2.1.x / Cowork / Desktop (`local-agent`) framework prompts. `# Environment` is now surgically stripped from `messages[1]` while `# Language` / `# MCP Server Instructions` / `# Advisor Tool` / Skills are kept intact, and the wrong default effort for `opus-4-5` is removed.
- **Fixed 400 errors from sanitizing the native Claude Code protocol** (#4670): fixed upstream 400 errors caused by empty system turns, dotted Claude model aliases and `between_tools` thinking sanitization.
- **VM page: completed Rust business flow, OpenAI/Google session usage and automatic weights** (#4655): added the control plane's Rust VM business endpoints, session usage statistics and automatic weight calculation, with frontend and backend aligned.
- **Fixed the full API key environment/account binding flow and optimized frontend list chunking** (#4674, #4664): fixed selecting environments and accounts and resolving models and routes when creating or editing an API key, and further trimmed frontend module dependencies and chunks of the Gemini and VM lists.
- **Upgrade notes**: no new database migrations; smooth upgrade and blue-green switch without downtime are supported. The default CRAG payload is upgraded to `payload-2026.12.19-crag-6.0.39` (embedded Claude Code `2.1.348`, pure SHM); after upgrading the control plane, CRAG slot kernels can be rolled out with `restart_crag` without a cold restart.

## 2.0.232 — 2026-12-19

- **Risk control no longer blocks multi-step tool loops as duplicate requests** (#4659): duplicate-request detection now fingerprints the full normalized conversation state (including tool calls/results, `previous_response_id` and attachments), so normal multi-step agent tool loops and multi-turn conversations are no longer blocked by mistake. Real high-frequency request flooding and retry loops are still blocked, and the master key and allowlisted keys are exempt.
- **Aligned with CRAGGemini 0.6.49 and stock AGY 1.6.0; one-line install/upgrade now upgrades AGY automatically** (#4646): the official unpatched `agy 1.6.0` is now pinned, with `1.5.x` kept as a fallback. One-line install, one-line upgrade and the host maintenance scripts read the CRAGGemini payload manifest automatically, and when the host's `agy` is older than the payload requires, it is verified and upgraded atomically.
- **CRAG upgraded to 6.0.36, gateway Claude Code protocol limit raised to 2.1.348** (#4653, #4658): CRAG 6.0.36 adds an in-memory SHM channel and `count_tokens` alignment (zero key rotation; the embedded Claude Code is still `2.1.337`). The gateway now accepts and supports Claude Code protocol features up to `2.1.348`.
- **Faster VM and Google lists with large data sets, frontend and backend** (#4650, #4662): new concurrent indexes for billing and penalties, rewritten billing bucket queries, and no more frequent full-page re-renders and redundant polling in the frontend with more than 50 slots.
- **Google system prompt can be masked per tier, with billed usage reduced accordingly** (#4654): the `zero` and `official_full` tiers can each be configured to mask the body of the system prompt injected by the gateway, and the matching tokens are deducted from responses, billing and usage logs (off by default; the switch takes effect without restart).
- **Codex quota readings are merged per account, window and field** (#4660, #4661): added concurrent-write protection, merging under lock and error redaction, fixing quota cross-writes and stale values overwriting new ones after restarts and with multi-path probing.
- **Codex quota: same-millisecond ordering, isolation on account switch and persisted future credits high-water mark** (#4663): restart and batch-write paths keep committed passive readings from the same millisecond per field, writes on account switch are checked against the account and clear old limit metadata, and the future credits high-water mark is persisted and restored.
- **Consistent interactions across the web panel and lighter loading** (#4640, #4641, #4642, #4644, #4656, #4657): slots, settings, logs, overview and shared components get consistent button hierarchy, confirmation for dangerous actions and keyboard accessibility; model vendor icons load on demand, and bundle splitting is optimized to reduce fragmented requests.
- **Upgrade notes**: this release adds 1 database migration that builds indexes concurrently (`041_billing_split_and_penalty_indexes_notx.sql`); it runs smoothly at startup without table-lock risk. The default CRAG payload is upgraded to `payload-2026.12.19-crag-6.0.36`. CRAGGemini is aligned with `payload-2026.12.19-gemini-0.6.49` and stock `agy 1.6.0`; when you upgrade the Gemini payload, the new scripts can upgrade `agy` automatically.

## 2.0.231 — 2026-12-19

- **CRAG upgraded to 6.0.35** (#4643): manifest capabilities are aligned with the client working directory and `# Memory` path mapping is completed; together with the previous gateway fix, cross-OS Claude Code memory directories now fully match the client. Claude Code is still pinned to `2.1.337`, keys were not rotated.
- **Three-level risk control loop with automatic backfill of dynamic rules** (#4625): improved pre-dispatch hard rules, semantic review and the ban ladder. Upstream policy blocks can be distilled into dynamic rules through fast and slow channels and hot-backfilled automatically; the risk control console now has three views.
- **New plugin system and automatic OpenAI degradation detection** (#4627): the control plane supports plugin management and scheduled checks. A built-in OpenAI degradation probe plugin (off by default) can, after repeated degradation, switch to a healthy proxy, reset the scheduling level and refresh quota; the VM list and detail page show a degradation badge.
- **Faster first load with fewer requests on the overview, settings and VM pages** (#4604, #4611, #4612): the settings page first-load JS is about 44% smaller; the overview page no longer shows repeated 403 pop-ups for the super admin or polls at high frequency; the VM detail page drops 4 redundant first-load requests for hidden tabs and no longer flickers when switching the time window.
- **Consistent panel actions and accessibility** (#4614, #4616): models, keys, API channels, users, system settings, risk control audit, kernels, account lifecycle and the login page get consistent button hierarchy, confirmation for dangerous actions and keyboard/screen-reader accessibility.
- **Restarted slots no longer get stuck as "unschedulable"** (#4629): a running slot becomes schedulable again after a restart instead of keeping a permanent stop mark; slots whose scheduling was turned off manually before the restart stay off.
- **More reliable Codex quota ordering, credits sync and concurrent refresh** (#4635, #4639, #4649): readings are compared by actual sample time, so restart recovery and concurrent refresh no longer overwrite new quota or credits with old samples, and newly configured slots reach the scheduler promptly.
- **Rust data plane strictly enforces the GPT image model disable policy** (#4632): after a GPT image model is disabled in the panel, it is not only hidden from the list, but all image generation/edit endpoints and snapshot aliases block it too, so it can no longer be called around the policy.
- **Upgrade notes**: this release includes 2 incremental database migrations (plugin table and dynamic risk control rules table) that run automatically on upgrade, with smooth compatible upgrade. CRAG is updated to `payload-2026.12.19-crag-6.0.35` (CRAG slot kernels are rolled out as needed). CRAGGemini stays on `0.6.48` (AGY `1.5.x`).

## 2.0.230 — 2026-12-19

- **KVM slots can create a real macOS computer** (#4630): after the kin-computer upgrade, a KVM + macOS slot gets a full Mac identity (model, serial number, firmware, and the output of commands such as `sw_vers`, `sysctl` and `ioreg`) and no longer silently falls back to Linux. Docker macOS slots can also choose Apple silicon or Intel, and support custom computer specs and the real-machine database. The identity of existing Linux and Windows slots is unchanged.
- **Scheduling strategies actually take effect** (#4626): the balance, fill and cache-first strategies are no longer pre-empted by "most remaining quota", so new sessions no longer pile onto the same account. Gemini and newly created named pools default to "follow global", so changing the global strategy applies to them too.
- **New Gemini Helium model** (#4628): Gemini accounts can use `gemini-helium` (alias `gemini-4-helium`), with five thinking-effort levels and built-in pricing. Existing deployments get the model added automatically without overwriting custom changes.
- **Cold-started Claude slots no longer stay stuck at "quota exhausted"** (#4623): when the upstream rejects on 5H without giving a reset time, the slot returns to scheduling automatically once the wait is over, with no manual refresh needed.
- **CRAG slot working and memory directories match the client** (#4622): the gateway picks up new capabilities reported by the CRAG health check in time and no longer drops the caller's working directory after reading a stale list; cross-OS Claude Code slots map in-slot paths back to client paths instead of leaking in-slot paths to the client.
- **Codex slot diagnostics can no longer be fooled by another kernel** (#4624): even without a shared socket, it verifies that the kernel really belongs to this slot; diagnostics and inference use the same rules to find the kernel address, so a misconfigured slot is no longer treated as healthy.
- **Stricter validation of custom computer specs** (#4617): when a template does not specify a minimum macOS version, the model's real lower bound is checked; field names go through the same sensitive-data screening as values; cancelling or failing slot creation midway rolls back cleanly; a corrupted spec database can no longer be read or cleared.
- **Unified actions on the account pool, proxy, cluster, billing, statistics and specs pages** (#4615, #4618): consistent button hierarchy, dangerous actions require a second confirmation, everything works with keyboard and screen readers, and content being edited is not wiped by a refresh.
- **Upgrade notes**: the slot payload changes to `payload-2026.12.19-kin-computer-3`; only kin-computer was replaced, and the image refreshes `bin/kin-computer` automatically on start. Existing slots keep their identity; to turn an existing KVM macOS slot into a real Mac, rebuild its computer. CRAG stays on `6.0.34` and CRAGGemini on `0.6.48`. No database migrations and no breaking changes.

## 2.0.229 — 2026-12-19

- **Gemini accounts flagged for Google verification now show the verification link** (#4594): when Google returns 403 `VALIDATION_REQUIRED`, the verification or appeal link comes all the way through to the panel and the error response, so you no longer see only a generic error or a stale "available" status.
- **Bare refresh tokens from AGY unified login import correctly** (#4600, Fixes #4392): a refresh token with no account-type fields is no longer misidentified as a GCP account and rejected by AGY with "not logged in". The panel no longer insists the cause is always `invalid_grant`.
- **wrap Claude slots update 5H/7D quota automatically** (#4602, Fixes #4590): quota headers reported inside the stream are now read in, so the panel no longer shows "pending refresh" after a reset with the default config. Kernels already deployed need no upgrade.
- **Codex slot in-flight counts and status are accurate** (#4585, #4586, #4601): the account card's live in-flight count no longer reads 0. After re-importing credentials, refreshing, or a successful request, the old `oauth_revoked` red box clears. In shared mode, falling back to a healthy standalone kernel is no longer misreported as `codex_kernel_down`.
- **Stopped Codex slots no longer join scheduling** (#4466): this avoids repeated `account_unknown` failures and pointless failover. Wait times in the logs are split into queueing and scheduling, with no double counting.
- **Panel device-ban list and "safely passed" counts are accurate** (#4580): permanent bans no longer drop out of the list after 60 minutes. JEV pass decisions are recorded, so "safely passed" no longer stays at 0. Requests that were downgraded and let through are no longer counted as blocked.
- **Clearer 400 messages** (#4596, #4587): when the upstream returns 400 and the session is not blocked, the message no longer says "the session has been blocked", including with commercial notices enabled. Oversized request bodies return 413 `invalid_request_error`, and a client disconnecting mid-request returns 400 instead of being misreported as 413.
- **More reliable Responses WebSocket conversations** (#4587): frames over 16 MiB no longer silently drop the connection. Previous history is not concatenated twice. After a reconnect you can continue with `previous_response_id` and the first turn's context is not lost.
- **Codex short overloads retry on the same slot** (#4587): when the upstream returns `server_is_overloaded`, the gateway switches to a backup slot if one exists. On a single-slot or small pool it retries the same slot up to 2 times, and no longer triggers a 30-second ban. TTFT in scheduling stats counts only the first byte of the current hop.
- **Gateway memory no longer keeps growing** (#4584): `previous_response_id` long-conversation caches and pending observability buffers now have total and per-entry size caps. Frequent Codex quota write-backs no longer cause a topology refresh storm, and in the container the glibc allocator returns free memory regularly. In load tests, peak memory dropped from near OOM to about 300 MiB.
- **Custom computer specs and the shared computer database are more robust** (#4591, #4606, #4603): imports validate field completeness and reject keys, MACs and UUIDs. If slot creation or reset fails partway it rolls back cleanly, and a slot whose container is already destroyed is marked stopped and unschedulable instead of staying `running`. Pinned copies follow the slot through the trash and restore.
- **Codex quota readings are not overwritten by stale values** (#4598): a probe reading no longer overwrites a newer passive one, windows are classified correctly, readings recover after restart or promotion, and kernel error messages are redacted.
- **Panel experience and safety** (#4605, #4607, #4609, #4610, #4608): dangerous actions now all require a second confirmation and can't be submitted twice. Drafts are no longer lost and number inputs can be cleared and retyped. The subscription page no longer goes blank. The logs page loads its first screen faster. Static pages use 304 negotiation and serve precompressed files. Buttons and focus states have more consistent accessibility.
- **Other fixes** (#4595, #4597): CJK text and emoji in `/v1/completions` streaming output are no longer garbled. During tier bulk-apply, slots that fail to write are counted as skipped and no longer overwrite their linked accounts.
- **Gateway and test code split up** (#4583, #4588, #4589, #4581): oversized files were split into smaller modules by responsibility; behaviour is unchanged.
- **Upgrade notes**: CRAG stays on `payload-2026.12.18-crag-6.0.34` and CRAGGemini stays on `0.6.48`. No new database migrations and no breaking changes. Standard seamless upgrade.

## 2.0.228 — 2026-12-18

- **CRAG upgraded to 6.0.34** (#4571): the resident Claude Code and telemetry in macOS slots now present as macOS with no Linux traces, and locales missing from the image are no longer exported. Claude Code stays on 2.1.337; keys were not rotated.
- **Requests cancelled midway are billed for the usage already received** (#4558, #4559): when CRAG or CRAGGemini requests are cancelled before the first chunk or midway through a non-streaming response, or a Codex request is interrupted, the real usage already received from the upstream is recorded as usual instead of 0; on a Codex interruption the gateway first tells the upstream to stop, then sends the client a final frame with usage.
- **Slots can be built from shared custom computer specs** (#4563): all signed-in members can maintain one shared set of custom specs and the real-machine database on the "Specs" page; when creating a slot you can choose built-in profiles only, the shared database only, or shared database first; imports block suspected keys.
- **Claude borrows a backup slot faster during long turns in the same session** (#4568): while the primary slot is running a long turn, short requests in the same session wait at most 3 seconds before borrowing an idle backup slot, instead of the full 15 seconds every time.
- **Codex slot quota readings reach the scheduler in real time** (#4578): Codex quota obtained by manual refresh, probes and background monitoring is now pushed straight to the scheduler and restored from records after a restart, so it no longer stays at 0/0.
- **Device and installation IDs filled in for Codex requests** (#4572): scheduling and usage logs show the caller's device and installation IDs, and every attempt can be matched to the upstream request ID; direct requests apply the identity registered for the slot before sending, instead of an ID generated on the fly from the slot name.
- **The Fable weekly quota switch can actually be turned on** (#4536): `fable_7d_gate`, added in 2.0.226, was not passed to the scheduler, so enabling it had no effect; this is now fixed.
- **More timely Codex quota readings** (#4544): WebSocket turns read the real quota reported in the stream for each turn instead of repeatedly writing the stale value from the handshake.
- **A Codex stream dropping midway no longer puts the node into 5xx cooldown** (#4555): a stream drop or timeout after output has started lets the next request retry immediately instead of waiting 30 seconds.
- **Non-existent Codex models are no longer tried on every account** (#4543): when two different accounts in a row say "this model is not supported", the original 400 is returned to the client directly; the full prompt is no longer sent to every node, and healthy nodes are no longer cooled down along the way.
- **More stable handling of restricted Gemini credentials** (#4553): an ordinary 403 only triggers a temporary cooldown increasing from 2 to 10 minutes, with automatic recovery on expiry; explicit authorization or license invalidation still requires replacing credentials or manual recovery. Host admission is no longer blocked by the global lock of cleanup and usage probes, and Gemini quota groups without a retry time also back off in steps.
- **More accurate scheduling** (#4532, #4542, #4533): a brief ban caused by a single 5xx no longer unbinds all sessions on that node when switching accounts; successful requests with no measured time to first token no longer pass off the whole request duration as time to first token; daily quotas and active hours in non-UTC time zones are computed in the correct time zone, and the missing-time-zone alert no longer fires every 2 seconds.
- **No more `setlocale` warnings in slots** (#4561): only the `crag-debian13` image keeps `en_US.UTF-8`, all other images use `C.UTF-8`, and bash no longer spams "cannot change locale".
- **Gateway and scheduler code split up** (#4534, #4539, #4540, #4545, #4546, #4547, #4549, #4551, #4552, #4556, #4557, #4562, #4564, #4565, #4566, #4567, #4569, #4574, #4577): several oversized source files were split into smaller modules by responsibility; behaviour is unchanged.
- **Upgrade notes**: the CRAG payload is upgraded to `payload-2026.12.18-crag-6.0.34`; sync the host payload through the usual process, crag-auth needs no update. CRAGGemini stays on `0.6.48`. No new database migrations and no breaking changes.

## 2.0.227 — 2026-12-18

- **New Claude slots emulate a macOS computer by default** (#4528): the panel's "Emulated computer OS" setting gets a default value (macOS / Linux / Windows / auto-balance), which can also be set per slot at creation; macOS slots come with matching system directories, user directories and a model profile. Only new slots are affected; existing slots are unchanged.
- **Claude Code slot environment looks more like a real computer** (#4500, together with CRAG 6.0.33): slots no longer write Claude Code environment variables that would expose the gateway; `# Environment` is generated from the slot's own time zone, language and working directory and no longer conflicts with the caller's system information; time zone and language are consistent everywhere in Docker and KVM slots, remote and legacy KVM slots get a full hardware profile, and slots in the same cluster no longer all share the same CPU model.
- **More accurate billing, historical amounts no longer lost** (#4497): built-in Gemini 4 series prices are aligned with the Node side and tiered pricing is no longer misapplied; when the client disconnects midway or the upstream stream is truncated, billing uses the real usage already received; logs that fail to be written to the database are requeued; panel historical statistics and accumulated account spend are no longer truncated or masked by low-value records; editing or rotating an API key does not overwrite usage being accumulated.
- **Codex remote compaction no longer interrupts the current turn** (#4521, #4527): the gateway keeps the compaction summary returned by the upstream instead of returning an empty result; new history sent by the client on the same connection after compaction is chained correctly, without resubmitting the compaction instruction and summary.
- **Codex can continue on the original connection after an interjection** (#4525): after interrupting a request in progress, the client receives the final frame immediately instead of waiting over 30 seconds.
- **Codex responses and usage logs include the actual service tier** (#4523): the final frame and logs show the tier actually echoed by the upstream; the requested tier and billing logic are unchanged. The OpenAI `fast` tier on the logs page also shows the Fast badge (#4530).
- **Progressively longer cooldown for Codex accounts that persistently don't support a model** (#4531): when the same account repeatedly reports "this model is not supported", the cooldown grows 15 s, 30 s, 1 min, 2 min, 5 min instead of retrying every 15 seconds; a single success resets it.
- **`install.sh upgrade` no longer exits midway in Node panel mode** (#4535, Fixes #4513): the upgrade waits until the panel is actually ready before refreshing slots, so the following steps such as the Gemini host and the default CRAG version complete normally.
- **Gateway code split up** (#4518, #4519): two oversized source files were split into smaller modules by responsibility; behaviour is unchanged and maintenance is easier.
- **Upgrade notes**: CRAG stays on `payload-2026.12.18-crag-6.0.33`; payload pins are the same as in `2.0.226`. CRAGGemini `0.6.48` (fixes state not being reset after an ACP session loses its binding) has been published to R2 and hosts update automatically the next time they pull the latest version. No new database migrations and no breaking changes.

## 2.0.226 — 2026-12-18

- **CRAG upgraded to 6.0.33** (#4510): brings CRAG-side Claude Code environment isolation hardening (disabled environment variables and credentials left on the host no longer leak into slots, `# Memory` is no longer deleted by mistake, KVM probing no longer exposes cloud-provider or container traces), adds a "no cache" request contract, locally synthesized 429s state their source and include the cooldown duration, and the request body limit matches the shared-memory channel. Claude Code stays on 2.1.337; keys were not rotated.
- **Claude account quota updates in real time without clicking "Query now"** (#4508, Fixes #4016): the 5-hour, 7-day and Fable weekly quotas returned with every response from the Rust data plane are synced to scheduling, written to the database and pushed to the panel, and restored from the database after a restart or blue-green switch instead of resetting to zero.
- **Third-party requests without cache markers no longer get a forced 1-hour cache** (#4507, Fixes #4129): with CRAG 6.0.33, upstream requests no longer get cache breakpoints the caller did not ask for; behaviour of older CRAG slots is unchanged.
- **Native Claude Code responses echo the caller's own identity fields** (#4514): session, device and account fields returned by CRAG and cli-node slots are restored per request, so the in-slot identity is not exposed to the caller.
- **Jev risk review supports TypeSafe 262K long context** (#4467): "Risk review → Decision model" gets a long-context option, off by default, with a choice of `jev-1.16.0` / `jev-latest`; when the input is definitively judged too long, the request ends right away with `policy_review_incomplete`, without letting it through, retrying or penalizing the device.
- **Normal Claude Code requests are no longer wrongly blocked by risk control with 403** (#4505): even with review mode off, risk control distinguishes system prompts such as CLAUDE.md and Git status from real user requests, system prompts with ids from newer Claude Code are recognized correctly, and the panel's settings for disabling and overriding the factory distillation rules now take effect.
- **The panel shows the verification link when a Google account needs verification** (#4509): the real verification link returned by Google is no longer discarded as unsafe, and is taken from the agy logs when needed.
- **A total concurrency limit can be set for shared Codex accounts** (#4506): when several Codex slots use the same ChatGPT account, `codex.quota.account_max_concurrency` limits that account's total concurrency to avoid upstream rate limits from the combined load. Off by default.
- **Dispatch can be paused for the Fable weekly quota alone** (#4492): the new `fable_7d_gate` switch stops dispatching only Fable requests when the Fable-specific weekly window is used up; other models and the shared 5-hour / 7-day quotas are scheduled as usual. Off by default.
- **Scoped 429s such as Fable no longer drag down the whole node** (#4488): when the Fable weekly window or a Gemini quota group returns 429, only the affected model is cooled down, and other models such as Opus on the same slot are no longer downgraded along with it.
- **A single-node pool is no longer drained indefinitely by 429/529** (#4501): when only one usable node is left in the pool, after 3 consecutive soft downgrades it gets one short cooldown of at most 15 seconds; requests queue during the recovery wait and do not fail with `pool_exhausted`.
- **Short bans no longer break sticky sessions** (#4495): a 30-second temporary ban caused by a single 5xx no longer releases all session bindings on that node, so the prompt cache is preserved; successful requests now report time to first token, so sticky escape from slow nodes triggers properly.
- **Codex switches accounts automatically when an account doesn't support a model** (#4504): after a seat is revoked or downgraded to the free plan, the upstream 400 "this model is not supported with a ChatGPT account" is retried on another node, and only that model on this account is cooled down, instead of requests going to the same account over and over.
- **Codex resumes dispatch right after a quota recheck passes** (#4503): when a cooldown recheck confirms the quota has been reset, the new quota reading is synced to the scheduler, so even slots with no traffic can take requests again immediately instead of being stuck on the old 100% reading.
- **Codex context compaction no longer blocks the main conversation** (#4494): background compaction requests no longer queue in the same session, so the main request no longer waits for compaction to finish (previously measured at over 30 extra seconds) before the first token.
- **Auto Mode safety classification requests no longer queue ahead of user requests** (#4484): the per-turn safety classification requests of Claude Code Auto Mode are handled as side requests and no longer take a place in the same session's queue.
- **The panel's "Stream tool arguments" switch takes effect for Claude** (#4499): the Rust gateway's CRAG / SHM path now reads the panel config, so when enabled, tool calls with large arguments are streamed as they are generated.
- **Custom Gemini group pools can use standalone Google AI Plan accounts** (#4491): keys whose default pool is a custom Gemini group no longer keep failing with `pool_exhausted`.
- **crag-debian13 Docker slots can find Claude Code** (#4502): when the pure Rust control plane creates such slots, it syncs the shared store and mounts it read-only, so running `claude` in the panel terminal no longer reports "native Claude Code is not installed"; if the shared store is not mounted into the control plane container, it fails with an explicit error instead of silently mounting an empty directory.
- **The panel's Jev usage page no longer goes blank** (#4487): the API again returns the summary of configured keys, so the page opens normally.
- **Local 200s such as cache probes are no longer marked as failures** (#4493): log details and the "Failures only" filter no longer report locally short-circuited responses such as health cache and warm-up interception as in-stream failures; this also applies to historical logs.
- **More readable scheduling diagnostics** (#4498): when a node is waiting for a cooldown or a quota window, the diagnostics state what it is waiting for instead of showing a 5xx ban lasting dozens of hours.
- **Upgrade notes**: for slots without a machine fingerprint, the internal device ID is now generated per slot instead of per account after the upgrade, so it may change (#4514). The CRAG payload is upgraded to `payload-2026.12.18-crag-6.0.33`; sync the host payload through the usual process, crag-auth needs no update. CRAGGemini `0.6.47` has been published to R2 and hosts update automatically the next time they pull the latest version; host scripts are unchanged. No new database migrations and no breaking changes.

## 2.0.225 — 2026-12-17

- **Gemini host admission timeouts now switch accounts instead of returning 503 directly** (#4486, follow-up to #4425): since `2.0.219`, the gateway confirms admission with the host before every Gemini request. Previously, apart from an explicit host rejection, a 5-second timeout, maintenance drain, busy host or connection failure were also recorded as `gemini_environment_conflict`, and the request returned `503 Gemini turn unavailable` directly without switching accounts. Now only an explicit host rejection is recorded as a conflict. Maintenance drain enters the existing maintenance wait-and-replay window, a busy host keeps `gemini_operation_busy`, and a timeout or no response from the host is recorded with the new code `gemini_admission_unavailable` and switches to another account without a health penalty for the original one. The admission budget is still 5 seconds, with no new retries.
- **Upgrade notes (must read)**: gateway `≥ 2.0.219` requires the host's `gemini-host.py` to provide the `/infer-admit` endpoint. If the host is still on an old version, the gateway uses the `/get` + `/license-release-candidate` compatibility path: it waits for the host's global lock twice, and also runs a synchronous check when the license cache has expired, which easily exceeds 5 seconds. This release only makes such timeouts switch accounts; it does not shorten the time taken. Sync the host's `scripts/gemini-host.py` to the same version along with the gateway; if the host has local patches, merge them before replacing the file. No new database migrations; payload pins are the same as in `2.0.224`.

## 2.0.224 — 2026-12-17

- **Automatic factory password recovery only changes the admin account and does not overwrite a newly set password** (#4476, follow-up to #4459): the startup step that replaces the old factory password with the new value from `.env` now checks `role = 'admin'` and the previously read hash in the same SQL statement. When `VM2API_ADMIN_USER` points to a regular account with the same name, its password is no longer changed; if someone sets a custom password between the read and the write, it is not overwritten either.
- **Recovery steps corrected**: for manual Docker Compose deployments, after editing `.env` you must recreate the container with `docker compose up -d vm2api`; `docker compose restart` does not re-read `env_file`. `docs/DEPLOY.md` has been updated accordingly.
- **Docker slots with a custom user name start correctly** (#4480, Refs #4477): the Rust control plane writes `runtime-etc/{passwd,group}` before startup. Previously these two files were never written, Docker created the mount sources as directories, runc refused to mount them, and the slot stayed in `runtime_start_failed`. Leftover directories are replaced with regular files.
- **Upstream overload and account 429 are shown separately** (#4478): cooldowns caused by 529 / no capacity 503 are shown as "Upstream overloaded" instead of "429 rate limited"; the slot card's main badge is fixed too and is no longer misclassified as "Quota limit". Scheduling and sticky migration behaviour is unchanged.
- **Panel JSON import keeps the AGY unified login flag** (#4475, Refs #4392): the import pipeline passes the explicit `unified` boolean to the host, so consumer accounts no longer turn into `gcp` after being refreshed by the cloud client.
- **"Queued N" is counted per node** (#4479): the queue count for each VM in the panel is now the number of requests stuck to that machine and waiting for it to release a session slot, instead of projecting the whole pool's queue count onto every member (ten idle machines all showing "Queued 10"). When an older scheduler does not provide this field, it still falls back to the pool-level value.
- **Upgrade notes**: no new database migrations; payload pins are the same as in `2.0.223`.

## 2.0.223 — 2026-12-17

- **The public default admin password `123456` is no longer used** (#4459, Refs #4436): on a fresh install, when the one-click script and the container entrypoint find the password empty, they generate a random password and write it to `.env` with mode 0600, without printing it to the terminal or logs. Existing accounts using `123456`, whether in the database or in `.env`, are refused at login with the same response as an ordinary wrong password.
- **AGY unified login account module completed** (#4470, Refs #4392): the account module now also recognizes `antigravity-oauth-token-unified`, so profiles that have only the new file name can renew, check quota and fetch models normally. Renewal results are written back to the file that was read, so no extra copy with an expired token is created.
- **Responses video callbacks are no longer lost** (#4472, Fixes #4471): `video_metadata_call`, `video_read_call` and their results returned by the upstream are kept in streaming, aggregated and WebSocket output, so the client gets `call_id`. Unfinished calls are not treated as replayable history; when switching accounts, this video state is cleared together with other credential-related history.
- **Upgrade notes (must read)**:
  - **One-click upgrade** (`install.sh upgrade`): if `.env` still has `VM2API_ADMIN_PASSWORD=123456`, it is automatically replaced with a random password and synced to the admin account when the panel starts. After the upgrade, retrieve the new password with `grep '^VM2API_ADMIN_PASSWORD=' .env`.
  - **Manual Docker Compose**: before upgrading, change `VM2API_ADMIN_PASSWORD` in the host's `.env` to your own password (for example, generated with `openssl rand -hex 16`), then restart; on startup, an admin account still using the old password is synced to the new value automatically. If the password in `.env` is empty, the container refuses to start and says so.
  - Deployments that already use a custom password are not affected. No new database migrations; payload pins are the same as in `2.0.222`.

## 2.0.222 — 2026-12-17

- **The scheduler reliably stops dispatching when the official quota query shows it is full** (#4464, follow-up to #4446): readings from the official `/usage` query are no longer recorded as passive traffic samples. Previously this 100% reading was written back to `unified.headers` and looked newer than the query itself, so it overrode every later query and the account stayed paused until the window reset naturally. Before pushing, the gateway now checks that the target slot is in the scheduling snapshot; slots without a bound `account_uuid` are pushed by their own ID. The active collection path pushes as well.
- **Upstream overload returned in a stream is handled as overload** (#4465): an overload reported in the stream before the first data frame (such as Codex's `server_is_overloaded`) is classified as `Overloaded529`, like an HTTP 5xx overload, instead of being treated as an ordinary 5xx with a 30-second temporary account ban and the node cooldown ladder. Classification of 4xx and full kernel queues is unchanged.
- **Image generation, search, files and realtime calls on the shared Codex kernel are addressed by slot** (#4460): these endpoints now use the slot's `vm_id` to locate the account in the shared kernel, matching registration, and no longer return 404 or 502 because the ChatGPT account UUID was used.
- **"Query now" no longer reports success when no window update was confirmed** (#4463): when the backend has not confirmed any quota window, the page shows "Query finished, no quota window update confirmed" instead of "Official quota updated".
- **CI stability** (#4461): widened the time window in the agent session idle-timeout test to fix occasional failures under high load. Test-only change; production code is unchanged.
- **Upgrade notes**: no new database migrations; payload pins are the same as in `2.0.221`.

## 2.0.221 — 2026-12-17

- **CRAG first-output timeouts no longer turn into 502 and cool down the slot** (#4454, Refs #4349): the native Anthropic SSE `timeout_error` is now decoded as a retryable 504 on all Anthropic SSE channels (including direct API). For CRAG's exact `request timed out: first_output`, the scheduler now treats it as a first-byte timeout, so it no longer counts toward the slot health penalty and does not trigger the `server_5xx` cooldown that led to account pool exhaustion. The error text the client receives is unchanged, and so are the timeout budget and retry policy.
- **No more stray line of text after a tool call** (#4453, Refs #4434): with path or placeholder restoration enabled, characters buffered at the end of the text are emitted before switching to the next content block (tool call, thinking, citation, etc.), instead of being delayed to the end of the response and placed after `tool_use`. Fixed for both streaming and non-streaming responses.
- **AGY unified login can be submitted normally and the account type is preserved** (#4455, Refs #4392): terminal login also recognizes `antigravity-oauth-token-unified`, so it can be submitted normally after authorization, and credentials are no longer lost together with the temporary directory. When refreshing the token, it is written back to the original file name and the recorded `auth_method` is kept, so consumer accounts no longer turn into `gcp` after being refreshed by the cloud client, and AGY no longer says it is not logged in.
- **Deleted saved API channels no longer reappear after a refresh** (#4456): deleting a saved channel requires a second confirmation and is submitted immediately after confirming; unsaved drafts are only removed locally.
- **Upgrade notes**: no new database migrations; payload pins are the same as in `2.0.220`.

## 2.0.220 — 2026-12-17

- **Quota is queried automatically after GPT login and file import** (#4447): after a successful OAuth token exchange or account file import, the quota is queried once right away and the list, details and dashboard update together; a valid 0% also counts as probed. If the query times out or returns nothing, the login stays successful and you are asked to retry later; GPT cards that have not been probed have their own "Refresh quota" button.
- **Proxy probes without an egress IP no longer report success** (#4448): when a probe returns only connectivity and latency, "Egress unknown" is no longer shown in the success style; historical readings for the same proxy are clearly labelled "Last recorded", with a pointer to proxy management to test geolocation.
- **Importing a slot bundle no longer writes an empty proxy name as `"null"`** (#4445): unnamed proxies stay unnamed after import, and reused existing proxies keep their original name.
- **The scheduler stops dispatching when the official quota query shows it is full** (#4446): the wrap kernel path does not pass back rate-limit response headers, so even when the panel's official query already showed the 5h/7d quota exhausted, the scheduler kept sending new requests to that account. Now, once the official query result is stored, it is pushed to the scheduler for the slots bound to the account, and an account with a full quota is paused until the reset time; once a later query is back to normal or the window resets, dispatch resumes immediately, with newer real traffic readings taking precedence.
- **Upgrade notes**: no new database migrations; payload pins are the same as in `2.0.219`.

## 2.0.219 — 2026-12-17

- **Fixed Auto mode falling back to the client's built-in safety check** (#4437, Fixes #4423): when path virtualization, Git SHA mapping or redaction restoration took the response out of native passthrough, the flat-IR re-encoding pipeline dropped `safeguard_results`. Now they are passed through losslessly in both streaming `message_delta` and non-streaming responses, `tool_use_ids` and `status.tool_uses` are restored to client IDs, and CRAG requests with `stop_sequences` / `max_tokens` keep them too. Auto mode no longer sends an extra review request after every `tool_use`.
- **CRAG prompt time zone and language come from the current VM config; payload upgraded to `6.0.32`** (#4429, #4432, #4439): the working directory is taken only from the caller, and missing system environment fields are filled in by the slot; regular requests and `count_tokens` prefer the time zone and language configured for the VM. Default pin is `payload-2026.12.17-crag-6.0.32`.
- **Faster panel and aligned usage windows** (#4435 and others): the health bucket query now uses two-stage aggregation and parses minute buckets as UTC; live credential probe concurrency is raised from 10 to 32, and `/vms` and `billingStats` are back under 1 second. 5H and 7D usage and reset windows in the Rust panel and WebUI are merged by credential and sampling time, so all views show the same readings.
- **Fixed egress wrongly considered fully bound during slot creation** (#4442): when choosing an egress for a new slot, the egress pool's global `bind_limit` is now read instead of a fixed limit of 5, so egresses bound to 6 or more slots no longer return `409 proxy_unavailable`.
- **Scheduling and capacity** (#4380, #4440, #4415, #4416, #4430): full-load reasons are reported per item; new sessions are limited when kernel process slots are full; cgroup v1 stats are read, so the capacity regulator no longer silently skips; local capacity 503s from the wrap kernel are classified as KernelBusy; `expected_slots` now reads the real routing file.
- **Cache, protocol and risk control** (#4424, #4426, #4438): verified reads of 1h cache prefixes follow the cache's own lifetime, so pauses longer than 5 minutes are no longer mistaken for cold requests that trigger an account switch; multi-line JSON frames from kin-codex-kernel without the `data:` prefix are tolerated, so model errors no longer become 502; similar refusals on the Node fallback path are only blocked and counted, and no longer accumulate device violations.
- **Gemini login and panel upgrade** (#4425, #4441, #4422): the four-step AGY login admission is tightened, disconnects and failures can be retried, and Onboarding confirmation is bound to the current run; after a one-click upgrade, a failure to confirm the CRAG telemetry policy only produces a warning instead of a false update failure.
- **Upgrade notes**: no new database migrations. The CRAG payload is aligned to `6.0.32` with the upgrade; other payload pins are the same as in `2.0.218`.

## 2.0.218 — 2026-12-17

- **Fixed Codex shared kernel 409 identity mismatch** (hotfix): since `2.0.216`, for Codex slots without `fingerprint_machine_id`, the gateway derived `installation_id` from the slot ID, which did not match the `device_id` registered in the shared kernel, so requests were rejected with `409 request installation_id differs from the registered account`. Now the slot's registered `device_id` takes precedence and the gateway-derived value no longer overrides it.
- **Upgrade notes**: only `kin-gateway` is replaced; no database migrations; payload pins are the same as in `2.0.217`.

## 2.0.217 — 2026-12-17

- **Responses Lite aligned with Codex CLI `0.177.4`** (#4409): native instruction order, tool deltas and warm-up requests are preserved, avoiding mismatches between request headers and body. The Codex shared kernel is upgraded to `0.5.20` along with the repository pin.
- **Fixed Responses continuation turns and WebSocket cancellation** (#4414): when referencing a completed response, history messages and tool config are kept, avoiding reuse of the previous turn's top-level instructions. Upstream replay stops after the client disconnects, and identity and session isolation during slot switching is strengthened.
- **Fixed Gemini and token counting edge cases** (#4414): quota exhaustion is distinguished from context overflow, structured information in tool errors is kept, and local estimation does not count media and internal metadata as visible output.
- **Fixed caller environment passthrough for regular CRAG requests** (#4421): environment fields provided by the caller, such as working directory, platform and shell, are kept and missing fields are left empty, so native CC does not pick up the VM environment and memory paths. The CRAG payload is upgraded to `6.0.30`, pinned as `payload-2026.12.17-crag-6.0.30`.
- **Upgrade notes**: no new database migrations; the pure Rust control plane and the all-platform Rust data plane are still the default. Other payloads follow the repository pins.

## 2.0.216 — 2026-12-17

This release comprehensively upgrades **Codex native capabilities and closes the pure Rust control plane lifecycle loop**, fixes **failover session stability and Anthropic outbound handle sanitization**, adds **the pure Rust Gemini login terminal and the closed-loop three-stage Onboarding gate**, and upgrades CRAG to `6.0.29` by default (zero key rotation):

- **Upgraded Codex native capabilities, the WS lifecycle pool and the `/v1/responses` protocol contract** (#4400, #4401, #4405): upgraded Codex native capabilities, the WebSocket lifecycle connection pool, telemetry and automatic HTTP fallback (#4400); fixed OpenAI/Codex protocol and tool 400s, completed the wiring of `CodexKernelOptions` and `codex.model_mappings` and single-tool downgrade retries (#4401); completed the WS `/v1/responses` protocol contract and `image-model-bridge` remote image materialization (#4405).
- **Pure Rust control plane completes Codex shared kernel single-writer, remote nodes, scheduling and catalog alignment** (#4397, #4399, #4402, #4403, #4406, #4407): added Codex slot identity fallback/export and retries on transient `ETXTBSY` at startup (#4397); consolidated single-writer semantics for shared kernel refresh and bundle import, and fixed identity sync on egress rebinding, geo/IP inheritance on slot creation, `computer_profile` responses and immediate reclaim on kernel switch (#4399); aligned pure Rust credential import and the logic for removing refreshed/revoked credentials from the pool (#4402); added `credits` exemption in the pure Rust scheduler, PG runtime state write-back, `usage_limit` classification and per-slot 401 replay (#4403); completed remote node/Docker Codex slot lifecycle, `revive`/cleanup, kernel shutdown on migration and management API adaptation (#4406); aligned OpenAI `test-models`, `health_probe` patrols, the `daily_session_limit` seam and exposure of `-fast` in the model catalog (#4407).
- **Fixed failover `outbound_epoch` stabilization and Anthropic outbound cross-slot sanitization** (#4398, #4408): extracted the Responses `thread` session stickiness key and sanitized foreign cross-protocol handles such as `thread`/`client_metadata` on the Anthropic outbound side (#4398); fixed at the root the second Session UUID rotation caused by `outbound_epoch` resetting to zero after a 409 drift account switch, isolated `previous_message_id` by `outbound_epoch`, and aligned the top-level field wire order with CC `2.1.337` (#4408).
- **Fixed the pure Rust Gemini `agy` login terminal and the strict closed-loop three-stage Onboarding gate** (#4411): fixed `agy` login terminal interaction in the pure Rust panel, introduced a persistent post-login four-step Onboarding state machine, and the frontend panel supports step-by-step progress, retry controls and gate-state isolation for incomplete steps.
- **CRAG upgraded to `6.0.29` by default** (#4410): default pin `payload-2026.12.17-crag-6.0.29` (aligned with `dofastted/crag#111`, zero key rotation), providing separate config/OAuth isolation for companion PTY telemetry, a DSR escape boundary fix, a 12-second gate on cold-start telemetry receipts, and an automatic rotation guard for dirty memory when idle.
- **Companion versions and upgrade notes**: no new database migrations; direct seamless upgrade is supported; pure Rust control plane and all-platform Rust data plane by default; companion versions: CRAG `6.0.29` (`payload-2026.12.17-crag-6.0.29`, zero key rotation), CRAGGemini `0.6.46` (`payload-2026.12.17-gemini-0.6.46`, zero key rotation), Claude Code `2.1.337`, AGY `1.5.20`–`1.5.31` (default `1.5.27`), Codex shared kernel `0.5.9`. The host CRAG payload is aligned to `6.0.29` automatically with the upgrade.

## 2.0.215 — 2026-12-17

This release focuses on **Codex / OpenAI fixes** and **Gemini concurrency and panel stability fixes**, upgrades CRAG to `6.0.28` by default and ships CRAGGemini `0.6.46`: the pure Rust control plane fully supports the complete Codex/GPT slot lifecycle and adds `client_environment` passthrough for shared and standalone kernels, resolving frequent issues such as false Codex credential diagnostics, SOCKS5 proxy 502s, no account switch on overload before the first streamed token, lost tools in Responses continuation, virtual pool queue timeouts and the missing `gpt-image-2` catalog entry; it also fixes Gemini in-flight concurrency stuck at `1` in the pure Rust panel and scheduling concurrency tolerance, and fully aligns with the Claude Code `2.1.337` protocol.

- **Pure Rust control plane fully supports the Codex/GPT slot lifecycle and kernel environment passthrough** (#4387, #4391): the pure Rust control plane fully supports Codex/GPT slot creation, start/stop, export, deletion and the shared kernel protocol, and adds `client_environment` passthrough for shared and standalone kernels, fully ensuring Codex operations and runtime environment consistency in zero-Node mode.
- **Fixed Codex credential diagnostics, SOCKS5 proxy 502s and no account switch on overload before the first streamed token** (#4384, #4382, #4374): fixed false `no_credential` reports in Codex credential diagnostics and test chat (#4384); `socks5://` proxies are automatically normalized to `socks5h://` to avoid blanket 502s caused by remote DNS failures, while keeping faulty bindings for troubleshooting (#4382); fixed Codex not switching accounts automatically when hitting an overload before the first streamed token (#4374).
- **Fixed lost tools in Responses continuation, virtual Codex pool queue timeouts and the missing `gpt-image-2` catalog entry** (#4383, #4389, #4385): historical tool results and the current turn's `additional_tools` tool definitions are kept in Responses continuation (#4383); virtual Codex pool queue timeouts are aligned with the retry budget, eliminating pointless long waits (#4389); added `gpt-image-2` series image tool models to the catalog, and ensured the old cache is not published early when the catalog sync fails to write to the database (#4385).
- **Fixed Gemini concurrency lock-up in the pure Rust panel and scheduling concurrency tolerance** (#4379, #4372): fixed Gemini in-flight concurrency stuck at `1` in the pure Rust panel and missing live seat stream and quota status (#4379); aligned scheduler Session slot reservation, concurrency tolerance, cooldown and dynamic telemetry metrics (#4372), with the latest CRAGGemini `0.6.46` payload from the download source.
- **CRAG upgraded to `6.0.28` by default and aligned with the Claude Code `2.1.337` protocol** (#4390, #4377, #4378, #4386, #4368): default pin is the latest CRAG `6.0.28` (zero key rotation); the gateway fully aligns with the CC `2.1.337` outbound wire protocol, context compaction, auxiliary sessions, built-in tools and cross-OS working directory passthrough, and cleans up archived legacy protocol conversion code.
- **Filtering of empty Anthropic thinking blocks, local token estimation by default and deployment path fixes** (#4381, #4364, #4373, #4376): empty trailing `thinking` signature blocks after Anthropic body text are filtered out while tool signatures are kept (#4381); `count_tokens` defaults to a purely local estimation algorithm and no longer calls the upstream (#4364); fixed CLI path resolution for Docker containers with a custom user name and `crag-debian13` KVM on cluster nodes (#4373, #4376).
- **Companion versions and upgrade notes**: no new database migrations; direct seamless upgrade is supported; pure Rust control plane and all-platform Rust data plane by default; companion versions: CRAG `6.0.28` (`payload-2026.12.17-crag-6.0.28`, zero key rotation), CRAGGemini `0.6.46` (`payload-2026.12.17-gemini-0.6.46`, zero key rotation), Claude Code `2.1.337`, AGY `1.5.20`–`1.5.31` (default `1.5.27`), Codex shared kernel `0.5.9`. The host CRAG payload is aligned to `6.0.28` automatically with the upgrade; updating the host CRAGGemini `0.6.46` payload as well is recommended for the full Gemini concurrency experience.

