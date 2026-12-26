# Changelog
Entries before 2.0.215 are available in the Chinese [CHANGELOG.md](CHANGELOG.md).

## 2.0.269 — 2026-12-25

## Summary

Anthropic thinking signatures now have two independent controls: one for inbound requests and one for slot switches. By default, signatures are kept for normal requests and stripped when switching slots. This release also adds a VM list tree view by group pool and a reply translation mode that translates only the final turn.

## Highlights

- **Separate thinking signature controls for Anthropic**: inbound requests keep thinking signatures by default (`preserve_thinking_signatures` is on). A new, separate switch strips them on slot switches by default (`preserve_thinking_signatures_on_switch` is off). After a switch, later turns on the same slot keep only signatures that belong to the new slot. The settings page has separate “Do not strip / Strip” controls. When a signature error triggers an automatic retry, all signatures are still stripped and the request is retried once. (#5218)
- **VM list tree view by group pool**: besides platform and node, administrators can now browse and schedule slots by scheduling group pool. Accounts in several pools appear under each of them, with a pool membership summary next to the details. Thanks to external contributor grain-lu. (#5210)
- **“Final turn only” mode for Claude reply translation**: with the new optional `final_only` switch (off by default), tool-call turns are not translated. The Chinese translation is appended only after streaming completes for a turn that ends normally without tool calls, which avoids repeated translation delays in long tool loops. Thanks to external contributor grain-lu. (#5206)

## Bug fixes

- **Tooltips in request details and full-screen logs are no longer hidden**: tooltips and the decision chain popover in full-screen logs now appear above the details dialog and full-screen view. Thanks to external contributor MonchiLin. (#5212)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.269` (all-Rust panel and Rust request handling on all platforms, no Node or Go egress proxy) |
| Base package | `payload-2026.12.25-kin-proxy-slot-gate-2.0.267` |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (included in the base package) |
| Claude Code | `2.1.354` (latest upstream `2.1.358`) |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading restarts the control plane. There are no database changes, and CRAG, CRAGGemini and the base package are the same as in `v2.0.268`. When upgrading from `v2.0.268`, the Google host needs no action.

- **Default handling of Anthropic thinking signatures has changed**: if `compatibility.preserve_thinking_signatures` was not explicitly disabled in the configuration before the upgrade, normal requests without a slot switch now **keep** thinking signatures by default. Signatures are still **stripped** by default when switching slots. To strip them everywhere as before, turn the option off after upgrading under Settings → Anthropic → Sessions → Thinking signatures.
- **Upgrading from `v2.0.267` or earlier**: read the `v2.0.268` upgrade notes first, including the additional `install.sh prepare-gemini` run on the Google host.

## 2.0.268 — 2026-12-25

## Summary

Risk control produces far fewer false bans: only a real upstream 400 can trigger one, ban logs are now structured, and error messages have fallbacks. The direct gateway on cluster nodes has moved to Rust `kin-proxy slot-gate`. Historical documents were archived, development tools were moved out of the image, and old Node contracts were cleaned up.

## Highlights

- **Cluster node access now uses Rust `kin-proxy slot-gate`**: the direct gateway that the control plane deploys to cluster nodes has moved from Go `kin-slot-gate` to Rust `kin-proxy slot-gate`, and the new base package `payload-2026.12.25-kin-proxy-slot-gate-2.0.267` is pinned. Node access containers are replaced automatically after the upgrade. Certificate fingerprints stay the same, so no re-pairing is needed. Rolling back to `v2.0.267` automatically restores the Go version. (#5200)

## Bug fixes

- **Fewer false blocks and bans in risk control**: only a real upstream HTTP 400 response can now trigger session or device bans and write refusal protection records. HTTP 200 with `stop_reason: "refusal"`, SSE error frames in mid-stream and HTTP 403/422 no longer cause bans of normal sessions and devices. Structured reasons are now recorded for bans and blocks along the whole path. Device ban messages with commercial wording enabled and the fallback for empty error messages were also fixed. (#5215)

## Internal improvements

- **Development tools moved out of the image build**: 75 development, load-testing and CI helper scripts moved from `scripts/` to `tools/` and are excluded through `.dockerignore`, reducing the control plane image by about 0.78 MB. (#5207)
- **Archived documents and contract cleanup**: 199 historical design and migration documents moved to `docs/archive/` (#5205). Unused fields and placeholder scripts from the Node migration were removed from route contracts and permission checks (#5208). All active gates remain.

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.268` (all-Rust panel and Rust request handling on all platforms, no Node or Go egress proxy) |
| Base package | `payload-2026.12.25-kin-proxy-slot-gate-2.0.267` (`kin-egress` is now Rust `kin-proxy` with `slot-gate`) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (included in the base package) |
| Claude Code | `2.1.354` (latest upstream `2.1.358`) |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading restarts the control plane. There are no database changes, and CRAG and CRAGGemini need no action.

- **Existing false bans**: this release only prevents new false bans. It **does not automatically clear** false ban records already stored in the database, such as `refusal_device_blocks` and `policy_device_cooldowns`. To unban affected devices, clean them up after the upgrade using the operations checklist.
- **Cluster nodes**: after the upgrade, node access containers automatically switch from Go `kin-slot-gate` to Rust `kin-proxy slot-gate` without re-pairing. Long-lived connections through node access drop once while the container is recreated. If you roll back to `v2.0.267`, node access automatically returns to the Go version.
- **Machines with a Google host, when upgrading a single container by changing its image**: `bin/kin-egress` in this release’s base package is a new build with `slot-gate` (`7,005,128` bytes, sha256 `8092dbaffc5b245cd2bab185e6d62c0a87521e19689370b36455c340367468ee`). After changing the image and restarting the control plane, run `install.sh prepare-gemini` on the host again, using `deploy/install.sh` from `v2.0.268` (make sure the host `VERSION` is `2.0.268`), to sync the Google host egress program. `install.sh upgrade` does this automatically.

**Not tested in practice**

- Automatic switching of node access was tested for upgrade, downgrade and rollback only on simulated nodes in WSL, not on real physical cluster nodes or an ARM64 control plane.
- The false ban fix was checked with local unit tests and read-only analysis of production logs. Cleanup of existing records and downstream relay responses have not been tested with live traffic.

## 2.0.267 — 2026-12-25

## Summary

All egress proxies now run on Rust, and the old Go code is gone. Slow, large requests no longer cause the standard kernel to restart the shared CLI by mistake. The mobile VM page is now a compact list with an option to return to the desktop version. Panel settings for all three providers are fully aligned with the Rust request flow.

## Highlights

- **Google hosts and ARM64 nodes now use the Rust egress proxy**: all egress goes through Rust `kin-proxy`. The Go egress proxy source and the `KIN_EGRESS_ENGINE` switch were removed. Leaving the setting in an old `.env` does not affect startup. (#5161, #5199)
- **The mobile VM page shows only the list and can switch to the desktop version**: the top of the page shows an overview of status and remaining quota, with a “Needs attention only” filter. Switch to the desktop version and back at any time from the top bar or More → Appearance. (#5196)
- **Daily image limits for Codex by account or slot**: the new global and per-slot `daily_image_limit` is unlimited by default. When the limit is reached, image requests automatically move to other accounts with quota. Normal conversations are unaffected. Thanks to external contributor Chen-AnJu. (#5006)

## Bug fixes

- **Slow, large requests no longer make the standard kernel restart the Claude CLI**: `cli-node` Claude slots now check liveness by write progress. A slot is considered stuck and restarted only after 10 consecutive seconds with no write progress, so a large request no longer takes down others on the same slot. (#5190, Refs #5107)
- **OpenAI and WebSocket settings aligned**: saving OpenAI settings no longer silently clears WebSocket and inbound rate limiting configuration. The WebSocket switch is now read only from OpenAI provider settings and appears only on the OpenAI page. Controls that had no effect were removed. (#5195)
- **Google (Gemini / AI Plan) settings aligned**: fixed code that still read old priority and session stickiness keys. Google AI Plan now strictly follows the proxy pool IPv6 switch, saved session settings are sent to the host automatically, prompt modes are unified, and dead fields were removed. (#5194)
- **Anthropic, backup and control plane settings aligned**: changes to thinking display and the auto-compaction window are synced to the kernel immediately. Request body limit validation now matches the gateway cap. PostgreSQL `.tar.gz` backups are no longer mistaken for SQLite in the frontend. Client restrictions now use a three-state policy, and dead code was removed. (#5193)
- **Gemini tool continuation isolation and final settlement**: tool-call batches changed or split by the client are now isolated to reduce mixing between sessions. Log details for normal 200 responses no longer show an error card by mistake. Thanks to external contributor DNAlec. (#5012)

## Internal improvements

- **New `slot-gate` subcommand in `kin-proxy`**: adds a Rust implementation of the direct gateway for cluster nodes. This release only adds the capability and does not change live behavior yet. (#5198)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.267` (all-Rust panel and Rust request handling on all platforms, no Node or Go egress proxy) |
| Base package | `payload-2026.12.25-kin-kernel-kin-proxy-v1` (includes the new `kin-kernel` and Rust `kin-egress`) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (included in the combined base package) |
| Claude Code | `2.1.354` (latest upstream `2.1.358`) |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading restarts the control plane. There are no database changes, and CRAG and CRAGGemini need no action.

- **Machines with a Google host**: if you upgrade only by changing the image, run `install.sh prepare-gemini` on the host again to move the host egress proxy to Rust and update the scripts. `install.sh upgrade` does this automatically.
- **The standard kernel fix for large requests takes effect only after slot kernels are synced**: restarting only the control plane does not replace processes already running in slots. `install.sh upgrade` and one-click panel upgrades sync them automatically. If you used `--no-sync-wrap`, set `KIN_AUTO_SYNC_WRAP=0` or deployed manually, call `POST /api/panel/wrap-cli/sync` with `{"restart":true}`. Slots that still use the old single-file mount need their containers recreated once. Concurrent requests in one container share a write channel, so other requests wait while a large one is written slowly.
- **The Go egress proxy was removed**: `KIN_EGRESS_ENGINE` in an old `.env` is ignored and does not affect startup. From this release, release assets no longer include `kin-egress-linux-arm64` (31 assets in total).
- **Upgrading from v2.0.264 or earlier**: read the v2.0.265 and v2.0.266 upgrade notes first.

**Not tested in practice**

- The new `kin-kernel` and `kin-egress` have not been run together in production, with real accounts, on 768 MiB low-memory machines or in a full package upgrade.
- `kin-proxy slot-gate` was compared with the Go version only in a simulated environment and has not been enabled on real cluster nodes or an ARM64 control plane.
- The daily Codex image limit and provider settings changes passed automated tests but have not been checked individually under real high-concurrency traffic.

## 2.0.266 — 2026-12-25

## Summary

A single abnormal response no longer marks an OpenAI account as degraded. Execution slot, session seat and other settings changed in the web panel now actually take effect, and the panel shows current execution and queueing.

## Highlights

- **Execution and waiting slots shown in real time**: the panel shows the limit the scheduler is actually applying and the number of queued requests, and warns when the limit is lower than configured. (#5187)
- **Claude reply translation (off by default)**: when enabled, a Chinese translation is added after Claude’s English reply. The original English is unchanged, and the added Chinese is removed automatically on the next turn. (#5016)

## Bug fixes

- **OpenAI accounts wrongly marked as degraded**: one hit used to be enough. Now at least 3 consecutive hits are required, and one normal response resets the count. Normal `gpt-6-astra` responses are no longer treated as a degradation signal. (#5188)
- **Session seat changes had no effect**: these used to require a manual kernel reload. Now the kernel reloads once automatically when idle and is left alone while requests are running. (#5187)
- **Requests hung when execution slots exceeded kernel capacity**: the limit is now capped at the number of requests the kernel can handle at once. Extra requests move to another account or join the queue. (#5187)
- **Concurrency did not change after choosing a usage mode on the welcome page**: the choice now actually updates the concurrency of each plan. (#5187)
- **Other settings and display fixes**: group pools with a single provider now follow that provider’s “Switch accounts when slow” setting. Kernel health checks run at the configured interval. If the panel fails to read data, it keeps the existing content instead of showing an error for the whole page. (#5187)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.266` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading restarts the control plane. There are no database changes, and CRAG and CRAGGemini need no action. When upgrading from v2.0.264 or v2.0.265, the Google host needs no action either.

- **Some Claude slots reload once automatically**: kernels whose number of running slots differs from the settings each reload once when idle.
- **Choosing a usage mode again on the welcome page changes concurrency**: it overwrites Claude and GPT concurrency edited manually in the plan table. Accounts with their own limits are unchanged. Nothing changes if you do not choose a mode again.
- **The minimum degradation signal threshold is 3**: thresholds previously set to 1 or 2 are treated as 3 after the upgrade.
- **Before enabling reply translation**: the reply pauses at the end of each English segment to wait for the translation. With default settings, this takes up to about 16 seconds per segment and 50 seconds per request, and streaming replies hold their execution slot during that time. Reply content is sent to the translation service you configure.
- **Upgrading from v2.0.264 or earlier**: read the v2.0.265 upgrade notes first. Google AI Plan configuration that was already lost must be entered again.

**Not tested in practice**

- Reply translation has not been run end to end with a real account and a real translation service.
- Execution slots and automatic reload have not been tested with a real CRAG kernel or in production, only compared using a simulated kernel.

## 2.0.265 — 2026-12-25

## Summary

Fixed several problems that made requests fail continuously: saving routing settings no longer loses the Google AI Plan login configuration, and some Claude slots are no longer mistaken for Codex. If you use Google AI Plan, read the upgrade notes first.

## Highlights

- **New Docker slots on amd64 pull images automatically**: a missing local image no longer causes an immediate error. If the pull fails, the message gives the image name and the reason. The first creation may take a few minutes to download. (#5182, Refs #5073)

## Bug fixes

- **Saving routing settings lost the Google AI Plan configuration**: saving any routing setting in the panel used to delete its OAuth configuration without warning, and all requests returned 502 once the token expired. The configuration is now preserved. (#5183, Refs #5090)
- **Claude slots mistaken for Codex**: Claude slots with leftover Codex fields kept returning 502. They are now recognized correctly. (#5180)
- **Invalid request content affected Codex accounts**: an unsupported file, for example, could disable an account for about 30 seconds. The error is now returned directly to the user. (#5176)
- **Requests failed after waiting about 30 seconds when the original slot was full**: if the scheduling configuration keeps changing during the wait, the request now goes to a free slot, or queues for up to the “Max wait” if there is none. (#5181, Refs #5170)
- **“Repair automatically on signature errors” did not work**: the official error text was not recognized. Now old thinking content is removed and the request is retried once. The switch is still off by default. (#5167)
- **Inaccurate slot process cleanup**: repeating the initial setup of a Docker slot no longer leaves an extra resident process, and an outdated process ID no longer stops an unrelated process. (#5135, #5168)
- **Migration and rollback of old SQLite installations**: if the target PostgreSQL already contains data, the process stops before the service is shut down. An empty WAL file no longer blocks rollback. Without a terminal, the migration steps are printed instead of exiting midway with an error. (#5177, #5175, #5178, #5169)

## Internal improvements

- Fixed two intermittent test failures. (#5174, #5179)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.265` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **⚠️ Google AI Plan configuration that was already lost is not restored automatically**: after upgrading, open the Google AI Plan page. If the OAuth configuration is empty, enter it again.
- Upgrading restarts the control plane. There are no database changes, and CRAG and CRAGGemini need no action. When upgrading from v2.0.264, the Google host needs no action either.
- **Settings cannot be saved if the routing configuration file is damaged**: it is no longer overwritten as if it were empty. Repair the file first.
- **Machines still on SQLite that upgrade through scheduled tasks or scripts**: add `--keep-sqlite` to stay on SQLite. Otherwise the upgrade stops and prints the migration steps.

**Not tested in practice**

- Preservation of the Google AI Plan configuration has not been tested with a real account or under concurrent load.
- The slot waiting fix has not been tested during live proxy probes or with real Redis concurrency.
- Automatic image pulls have not been tested with large images from GHCR or on ARM64 and KVM hosts.

## 2.0.264 — 2026-12-25

## Summary

On machines with many accounts, the Google host, machine list and billing page are faster. Several false blocks were also fixed: official hooks were rejected when “Claude Code only” was enabled, and background requests sent automatically by clients could get normal users banned.

## Highlights

- **Google host stalls less**: with many accounts, list reads, account refreshes and health checks used to wait for each other. Most of this work no longer uses the same lock. Takes effect only after the Google host is updated. (#5146)
- **Faster machine list and billing page**: with many machines and proxies, all proxies are no longer scanned again for every machine, and billing queries cost less. (#5149)
- **Early warning when connections are running out**: a notification is sent, at most once an hour, when the gateway has more than 60% of its open file limit in use. When one side of a remote slot connection closes and the other is silent for 10 minutes, the connection is reclaimed instead of being held indefinitely. (#5144)

## Bug fixes

- **Official hooks blocked by mistake**: with “Claude Code only” enabled, prompt hooks and `/goal` stop checks from the official client were rejected with 403. They now pass. (#5164)
- **Background requests could get users banned**: upstream refusals of requests Claude Code sends automatically, such as action summaries and “while you were away” recaps, no longer count toward session and device bans. Applies only to verified official clients. (#5074)
- **Endless retries for Google accounts with expired authorization**: accounts that clearly need reauthorization now stop and wait for you instead of retrying every minute. (#5142)
- **Inaccurate Google account status**: banned accounts and accounts awaiting verification used to appear as “Reauthorization required”. They are now shown separately. (#5143)
- **Refusal errors state the reason**: the new `details.blocked_by` field in the response shows whether the block came from the device, the session, similar content or the upstream. (#5145)
- **Old databases missed during upgrades**: installations with a custom SQLite location in `KIN_DB_PATH` that have not been migrated are now stopped before any changes are made, instead of starting with an empty database. (#5162)
- **Blue-green scripts were not updated**: when an image-based blue-green deployment is upgraded with the one-line script, the scripts in `deploy/bluegreen/` are now replaced too. The originals are backed up as `.bak`. (#5171)

## Internal improvements

- Removed unused code. Database-related tests now actually run in CI checks. (#5156, #5154)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.264` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading restarts the control plane. There are no database changes, and CRAG and CRAGGemini need no action.

- **Update the Google host as well**: if you upgrade from the panel or change the image manually, update the host separately. This restarts the Google host and interrupts Google requests in progress. The panel’s upgrade result includes the command.
- **Check first if `.env` still contains `KIN_DB_PATH`**: if the old file it points to still exists and PostgreSQL is not configured, the new version refuses to start. Make sure the data is already in PostgreSQL, then remove `KIN_DB_PATH`.
- **If you modified the blue-green scripts**: after upgrading, merge your changes from the `.bak` files into the new versions. Site-specific settings in the `bluegreen/` directory are not changed.
- **Upgrading from v2.0.261 or earlier**: this also includes the egress proxy replacement from v2.0.262. See the upgrade notes for that version.

**Not tested in practice**

- The Google host changes have not been run on a real host.
- The `KIN_DB_PATH` check and blue-green script update have not been tested by upgrading a real container or a real blue-green deployment.
- The Google host sometimes returns only a generic authorization failure. Such accounts still retry every minute without a reauthorization prompt.

## 2.0.263 — 2026-12-25

## Summary

The overview, statistics, cluster, import, settings and other pages opened from “More” on a phone now have a mobile layout, so tables no longer need sideways scrolling. After a panel upgrade, you are told directly if the Google host has not been updated and given the command.

## Highlights

- **Remaining pages adapted for mobile**: tables became cards, and buttons are larger and easier to tap. Long pages such as overview, statistics, import and Wrap have a row of buttons at the top for jumping to a section. The desktop version looks the same. (#5126)
- **Reminder to update the Google host after an upgrade**: a panel upgrade replaces only the control plane. The upgrade result under Settings → Version now shows whether the Google host is still on an old version and gives a command to copy. It is only a reminder; nothing runs automatically. (#5155)

## Bug fixes

- **Save button hidden on the mobile settings page**: “Discard” and “Save” used to be covered by the bottom navigation and can now be tapped normally. (#5126)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.263` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading restarts the control plane. There are no database or configuration changes, and CRAG and CRAGGemini need no action.

- **Upgrading from v2.0.261 or earlier**: this also includes the egress proxy replacement from v2.0.262. Each proxy still running the old program drops its connections once for about 1–2 seconds. If you change the image manually, one extra step is required; see the v2.0.262 upgrade notes.
- **Machines without a Google host**: the new reminder does not appear.

**Not tested in practice**

- The mobile version was viewed only in Chrome’s mobile mode on a computer with mock data, not on a real phone, in Safari or with a real server.
- The Google host reminder has not been verified by performing a panel upgrade on a real machine, and its actual layout has not been checked.

## 2.0.262 — 2026-12-25

## Summary

Egress proxies still running an old program are now replaced automatically when you upgrade with the one-line script, the panel or blue-green deployment. Account status in OpenAI degradation detection is now an easy-to-read list.

## Highlights

- **Old egress proxies are replaced automatically**: running egress proxies used to keep the old program after an upgrade, including the old Go version, and missed new fixes. Upgrades through the one-line script, the panel or blue-green deployment now replace them one at a time with the current program, checking that each forwards traffic before moving on. Proxies already on the new program are left alone. Changing the image manually requires an extra step; see the upgrade notes. (#5124)
- **Clearer account status in degradation detection**: Plugins → OpenAI degradation detection → Slot probe status now has one row per account with the conclusion, its basis, the probe time and the latest action. No sideways scrolling is needed, and a click opens full details. It also works on phones. (#5157)

## Bug fixes

- **Proxy program lost after failed Google host maintenance**: a maintenance task that failed midway could delete the proxy program in use. The copy from before the task started is now restored. (#5153)

## Internal improvements

- **Removed unused Google host operations**: account login, conversations and inference are unaffected. (#5136)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.262` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading restarts the control plane. There are no database or configuration changes, and CRAG and CRAGGemini need no action.

- **Egress proxies disconnect once**: each proxy still running the old program disconnects once during the upgrade, for about 1–2 seconds in tests, and requests passing through it are interrupted. Proxies are replaced one at a time. Upgrade during a quiet period.
- **Changing the image manually does not replace proxies**: if you change the image tag yourself and recreate the container, call `POST /api/panel/proxies/refresh-helpers` once as an administrator after the upgrade. The endpoint returns 200 even when a replacement fails, so check `data.ok` and `data.items` in the response.
- **With the one-line script or the panel, a failed proxy replacement counts as a failed upgrade**: the process stops at the first proxy that does not work after replacement, leaves the rest unchanged and names it in the report. Check that proxy, then upgrade again. Old proxies that were already failing before the upgrade do not count as failures.
- **Blue-green deployments**: install the new `deploy/bluegreen/bg-deploy.sh` first; only then are proxy replacement results written to the deployment log. A failed replacement does not make the deployment fail, so check the log afterwards.
- **Proxies pinned to Go are not replaced**: machines with `KIN_EGRESS_ENGINE=go` stay as they are and only get a reminder in the report.
- **Rolling back**: proxies that were already replaced keep running the new program and are unaffected.

**Not tested in practice**

- Automatic proxy replacement was tested on a separate test host with a mock upstream, not on production servers or with real proxies.
- Egress proxies on cluster nodes are not covered this time. They are replaced only when the VM is recreated.
- The new degradation detection list was viewed only in a browser with sample data, not with a real server or on a real phone.

## 2.0.261 — 2026-12-25

## Summary

When all accounts are busy or temporarily unavailable, requests now queue first. Only if no place becomes available do they return 429 “Account pool overloaded, try again later”. Internal scheduling errors are no longer passed to callers.

## Highlights

- **Requests queue when no execution slot is free**: in some cases requests used to skip the queue, or wait only until the cooldown ended and then fail. They now always queue for up to the “Max wait” in settings. Custom account pools use “Slot wait when the whole pool is full” from the pool editor. Cases where waiting cannot help, such as disabled accounts or unsupported models, still return immediately. (#5134)
- **One error for a busy account pool**: callers could receive `503 no eligible available node in pool`, 503 `pool_capacity_exhausted`, 529 and other errors with internal details. Now they always get 429 `pool_overloaded` “Account pool overloaded, try again later” with a `Retry-After` of 1–60 seconds. (#5134)

## Bug fixes

- **Busy slots restarted by mistake**: a local slot under high concurrency that briefly failed to answer health checks could be restarted at once, dropping its requests. It is now restarted only after three consecutive timeouts. A process that has actually exited is still handled in the same round. A slot that is truly stuck takes about a minute longer to restart. (#5148)
- **Egress stayed down after the upstream proxy recovered**: proxy processes with a single egress could take up to about 5 minutes to work again after the upstream proxy reconnected, and needed a process restart if they had received a 407. They now recover within a second. Egress processes already running are not replaced automatically by the upgrade; the fix applies after that egress is recreated. (#5125)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.261` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading only requires a control plane restart. There are no database or configuration changes, and slots do not need restarting.

- **Callers see different error codes**: clients that used 503 or 529 to decide when to switch or disable a channel now receive 429. Check your retry rules.
- **Configuration-related rejections also appear as overload**: rejections caused by key scope, manual disabling or model allowlists return the same 429. These do not resolve on their own, so check the original error code in the request log. A model that no node in the pool supports still returns 404.
- **Status codes in request logs**: some records still show the internal 503, which differs from the 429 the caller received.
- **Upgrading from v2.0.259 or earlier**: read the [v2.0.260 upgrade notes](https://github.com/dofastted/vm2api/releases/tag/v2.0.260) first.

**Not tested in practice**

- At release time, this version had not been verified on production servers or with a real upstream.
- Queueing and error responses have only automated tests. WebSocket egress has no dedicated test case.

## 2.0.260 — 2026-12-25

## Summary

You can now set in the panel how many requests each API channel handles at once, instead of a fixed 20. OpenAI accounts that move to a plan with only a weekly quota are no longer blocked by the old 5-hour quota.

## Highlights

- **Configurable concurrency limit for API channels**: each channel used to be fixed at 20 concurrent requests and 20 active sessions. You can now set a “Concurrency limit” (1 to 1024) for each channel on the “API” page. One value controls both requests and sessions, and no restart is needed after saving. Channels you have not changed stay at 20, and extra requests are queued. (#5132)
- **Selectable audio for OpenAI degradation detection**: the plugin has a new “Test audio” tab with minimal, digits or your own upload. Digits remains the default. Custom audio must be 16-bit PCM WAV, 0.5 to 20 seconds long and at most 4 MB, and requires the correct answer. (#5131)
- **Evidence retention time and size in the panel**: Settings → Log retention has a new “Evidence files” group for refusal event retention days, session snapshot retention days and total size. New values apply from the next cleanup, which runs every 10 minutes. (#5115)

## Bug fixes

- **OpenAI accounts still refused requests after a plan change**: if an account used up its 5-hour quota and then moved to a weekly-only plan, the old 100% kept blocking it until the original reset time. Once an official query confirms that only a weekly quota remains, the old value is cleared immediately without a restart. (#5133)
- **One damaged continuation record caused 503**: when continuing a conversation with tool calls, a damaged record used to return 503. It is now isolated and the rest is restored as usual. Each continuation also performs 6 fewer forced disk writes. (CRAG 6.0.46)
- **A disabled authentication method was still labeled “Pay-as-you-go”**: “API Key” for Google VMs is now marked as disabled. Use API channels instead. (#5115)

## Internal improvements

- **Lower database load for many concurrent requests on one key**: quota deductions are committed in batches, and requests with large contexts are parsed and scanned less often. If Redis does not respond in time, the state is verified before deciding, so slots are not taken twice. (#5129)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.260` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.46` (`payload-2026.12.25-crag-6.0.46`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

Upgrading restarts the control plane and automatically runs one database migration (066), which adds a “Concurrency limit” field to API channels and sets existing channels to 20. It only adds a field, does not alter existing data and requires no configuration changes.

- **Update CRAG**: updating to 6.0.46 restarts Claude slots. CRAGGemini needs no action.
- **Upgrading from v2.0.257 or earlier**: read the [v2.0.258 upgrade notes](https://github.com/dofastted/vm2api/releases/tag/v2.0.258) first. After startup, the new version automatically deletes old evidence, which cannot be recovered. Decide how long to keep it before upgrading.
- **If you added your own migrations to the database**: the repository has no migration 065; it was skipped intentionally. Check the migration records in your database before upgrading.
- **Rolling back**: channel concurrency limits return to a fixed 20. The new database field does not affect older versions.

**Not tested in practice**

- None of the changes in this release have been verified on production servers or with a real upstream.
- Channel concurrency limits were tested with a real gateway and mock channels. ARM64 and synchronization across instances were not tested.
- Clearing the old quota after a plan change was tested only with constructed official responses, not by changing the plan of a real account.
- “Minimal” audio is judged by the input token count returned by the upstream. The new code has not been tested with a real account. If the upstream changes how it counts, the result will be “Test not completed”.
- Batched quota commits were tested against real PostgreSQL 18 but not load-tested. No specific performance gain is promised.
- The cost of fewer disk writes in CRAG 6.0.46: the most recent continuation records may be lost if the whole machine loses power or the VM is killed. A crash of the process itself has no such effect.

## 2.0.259 — 2026-12-25

## Summary

Claude accounts are no longer disabled by mistake while refreshing credentials. Group pools can be changed directly on the VM page, and very large requests are less likely to time out on low-end machines. **If you are upgrading from v2.0.257 or earlier, read the v2.0.258 upgrade notes first: that version automatically deletes old evidence, which cannot be recovered.**

## Highlights

- **Change group pools directly on the VM page**: you used to have to look for each pool on the group pool page. Administrators can now open the slot drawer and click “Assign group pools” under “Scheduling and slots” to add or remove the slot. Removal asks for confirmation. (#5106)
- **Translation direction by account or key in the translation plugin**: you can set the direction, or turn translation off, for individual Claude accounts or inbound keys. Later requests in the same conversation reuse translations already sent instead of translating again. Converting Chinese numerals to Arabic numerals is no longer mistaken for an error. (#5104)

## Bug fixes

- **Claude accounts permanently disabled while refreshing credentials**: if a request sent before the refresh returned 401 slightly late, the whole slot used to be disabled permanently and could only be restored manually. This no longer happens. Slots are still disabled if the new credentials are really invalid. (#5064)
- **Accounts selected while editing a group pool were not saved**: the panel reported success, but the accounts were not added. They are now actually saved. (#5100)
- **Very large requests often timed out on low-end machines**: x86 machines with weaker CPUs now read requests of tens of megabytes faster, reducing “native stdin write blocked for 10s” errors. Timeouts are still possible under extreme congestion. ARM64 is unchanged. (#5092)
- **Accounts penalized when a reply was refused midway**: a usage policy refusal in the middle of a reply used to be recorded as an upstream failure and counted against the account. The log now shows that it was a refusal and why, and the account is not penalized. (#5119)
- **Slot diagnostics wrongly reported the egress proxy as not running**: in default installations the egress proxy is a separate container and was reported as a missing process. The actual state is now shown, with only a warning if it cannot be determined. (#5109)
- **Simplification and cleanup**: removed data plane switches that had long been permanently on, and the scheduler’s Unix socket interface. (#5114, #5117)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.259` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.45` (`payload-2026.12.24-crag-6.0.45`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

When upgrading from v2.0.258, there are no database or configuration changes, and CRAG and CRAGGemini need no update. Upgrading restarts the control plane.

- **Upgrading from v2.0.257 or earlier**: read the [v2.0.258 upgrade notes](https://github.com/dofastted/vm2api/releases/tag/v2.0.258) first, especially the part about automatic deletion of old evidence. Decide how long to keep it before upgrading.
- **Claude slots already disabled by mistake**: the upgrade does not restore them. Restore each one manually in the panel.
- **If the translation plugin is already enabled**: translations are reused after the upgrade even without rules. They are stored in plain text in the cache Redis and deleted after 14 days without use.
- **Rolling back with translation rules by account or key**: turn off the translation plugin first. Older versions do not recognize these rules, so content marked “Do not translate” would also be sent to the translation service.
- **If your scripts connect to `data/run/scheduler*.sock`**: this interface was removed; use the gateway’s TCP port instead. Old `scheduler*.sock` and `scheduler*.cap.json` files in the directory are not cleaned up automatically, and the latter contain old tokens. Delete them once you are sure you will not roll back.
- **If you check program files manually**: the CLI in the x86 image is a modified version and grew from about 28 MB to about 38 MB. Running `fetch-payload --check` manually in a deployed directory reports a mismatch, which is expected.

**Not tested in practice**

- None of the changes in this release have been verified on production servers or with a real upstream.
- The credential refresh time reaches the scheduler with a delay. If the 401 arrives earlier, the slot may still be disabled.
- The improvement for very large requests has only been simulated, not run with real requests on low-end machines.
- Two administrators editing the same group pool at the same time may overwrite each other’s changes.
- The translation plugin has not been run in an environment with two separate Redis deployments.
- After removal of the scheduler socket interface, blue-green upgrade and rollback were only checked in code, not actually run.

## 2.0.258 — 2026-12-25

## Summary

Phones now have a dedicated portrait interface. The request body limit set in the web panel now applies to both CRAG and CRAGGemini, up to 128M. **This release starts deleting old evidence files automatically. They cannot be recovered, so read the upgrade notes before upgrading.**

## Highlights

- **Portrait interface for phones**: the panel now has bottom navigation on phones. After login you first see “To-do”, a list of machines that need attention. Five pages were redesigned for phones: To-do, VMs, Logs, Keys and More. The desktop version is unchanged. Overview, statistics, settings, import and other pages are not adapted yet; they open, but some tables are cut off and buttons are small. (#5094)
- **Request body limit follows the web setting**: with a limit above 64M in the web panel, CRAG and CRAGGemini still rejected requests over 64M. The limit now goes up to 128M and applies to new requests as soon as it is saved. Requires CRAG 6.0.45 and CRAGGemini 0.6.62. (#5096, #5116)
- **Automatic evidence cleanup**: retention days did not actually work before, and files kept growing. They are now cleaned up by age and total size. See the upgrade notes for the rules. (#5103)
- **No more repeated notifications**: each state of an account is reported only once and is not resent after flapping, restarts or upgrades. Account pool alerts and recoveries no longer alternate endlessly, and the error rate no longer includes the caller’s own errors. With “Skip the digest when all is well” on (the default), periodic summaries are no longer sent. (#5121)
- **The prompt page keeps only switches that take effect**: removed template text and persistent constraints that could be edited and saved but were never sent upstream. The preview now shows what is actually sent. Saved configuration is not deleted, and outgoing requests are unchanged. (#5095)
- **Google environments no longer support API keys**: they could be created, but their requests could not be sent. New ones can no longer be created, and existing ones are disabled. To use a Gemini API key, use an API channel with the Gemini protocol. (#5091)

## Bug fixes

- **All Google accounts suddenly unavailable**: saving Claude reset state changed the permissions of the data directory, so the Google host could not read authorization files. Permissions are no longer changed. (#5093)
- **Google account list would not open**: one disabled account without a proxy caused an error for the whole list. It now opens normally, and such accounts are marked “Not bound”. (#5101)
- **“Shut down automatically” still shown after a Claude organization recovered**: after renewing and starting the machine again, the old notice remained and scheduled probes skipped the machine. It is now cleared automatically once an official quota query confirms that the same account and organization have recovered. Scheduling you turned off manually is not turned back on. If the account or organization changes during the query, you are asked to query again. Also, if a manual quota query officially confirms that the organization is disabled, scheduling stops just as after a probe, and the countdown starts if automatic shutdown is on. (#5098)
- **Degraded OpenAI accounts treated as normal**: the check used to send only a short silence, which degraded accounts could also pass. It now sends speech reading out digits, and only an account that hears them correctly is considered normal. Audio errors, rate limiting and exhausted quota are no longer recorded as degradation. (#5111)
- **Machines on nodes refreshed credentials through the wrong egress**: machines bound to a node’s local egress now refresh credentials from that node. If the node is disconnected, a clear error is returned instead of connecting directly from the control plane. (#5085)
- **Upgrades of blue-green deployments and installations with custom container names exited with an error**: `install.sh upgrade` could not find the control plane container and now can. You must upgrade with the new `install.sh` for this to work. (#5108)
- **Very old deployments kept using the old Go proxy**: installations from v2.0.64 or earlier that were later upgraded only through the panel now switch to the default Rust proxy. See the upgrade notes for the effects. (#5087)
- **OpenAI accounts with an exhausted 7-day quota were still used by tests**: tests targeting a specific account did not check the 7-day quota, and some of these accounts were shown as normal. Tests are no longer sent to them. The panel shows “7-day quota exhausted” and the recovery time, and the account recovers automatically when it is due. Accounts with usable extra credits work as usual. (#5113)
- **Codex videos uploaded to another account**: the upload did not know which conversation the video belonged to and could go to a different account. It now prefers the account used by the current conversation and switches only if that account is unavailable. Failed video requests are also logged to help find the cause. The local script must be updated; see the upgrade notes. (#5120)
- **Simplification and cleanup**: the host no longer needs Node, the scheduler is no longer packaged separately, and outdated messages, documents and unused code were removed. (#5078, #5079, #5080, #5084, #5086, #5088, #5089, #5099, #5102, #5110, #5112)

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.258` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.45` (`payload-2026.12.24-crag-6.0.45`, x86 package only) |
| CRAGGemini | `0.6.62` (`payload-2026.12.24-gemini-0.6.62`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

There are no database changes when upgrading from v2.0.257. The upgrade restarts the control plane, and updating CRAG restarts Claude VMs, so conversations in progress may be interrupted. Upgrade during a quiet period.

- **Decide first whether to keep old evidence**: the first cleanup starts about 15 seconds after the upgrade and then runs every 10 minutes. Deleted files cannot be recovered, even by rolling back.
  - Default rules: refusal and authentication evidence is kept for 30 days and session snapshots for 7 days (30 days if held). If the total exceeds 10 GB, the oldest files are deleted first regardless of age. Pinned evidence is not deleted.
  - To keep evidence longer, add the following to `config/routing.json` **before upgrading**; it cannot be changed in the panel. Adjust the numbers as needed:

    ```json
    "evidence": {
      "refusal_retain_days": 90,
      "snapshot_retain_days": 30,
      "max_total_mb": 30720
    }
    ```

    Allowed ranges: `refusal_retain_days` 1 to 365, `snapshot_retain_days` 1 to 30, `max_total_mb` 64 to 1048576. If a value is invalid, the entire cleanup is skipped and only a log message is written. If you change this after upgrading, restart the control plane immediately, or saving settings in the panel will overwrite it.
  - If several machines have their own data directories but share one database, do not upgrade yet: cleanup may delete other machines’ evidence records by mistake.
- **Regular deployments**: upgrade with the command below. It also updates CRAG and the Google host components.

  ```bash
  curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- upgrade
  ```

- **If you upgrade from the panel or by blue-green switching and have Google accounts**, also run the command below after upgrading. It restarts the Gemini host. Replace `/opt/vm2api` with your actual deployment directory.

  ```bash
  curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- prepare-gemini --dir /opt/vm2api
  ```

- **To use requests over 64M**: update CRAG to 6.0.45, and update CRAGGemini to 0.6.62 in the panel. Without the update, the 64M limit still applies. The total size of requests CRAG receives at the same time cannot exceed 1/8 of available memory, up to 256M, so a single 128M request needs about 1G of free memory. VMs with little memory will still reject it.
- **Blue-green deployments**: before upgrading, replace the scripts and `compose.bluegreen.yml` in `deploy/bluegreen/` with the ones from this release; `install.sh` does not update them. Otherwise, a later rollback to v2.0.253 in Node mode will fail to start.
- **Installations from v2.0.64 or earlier upgraded only through the panel**: when you restart a VM, change its proxy or change proxy settings after the upgrade, the Go proxy is replaced with the Rust proxy and connections drop once. The Rust proxy has a known issue: it recovers slowly after the upstream proxy disconnects, taking up to about 5 minutes, and needs a process restart if the upstream returned an authentication failure. If your upstream proxy is unstable, add `KIN_EGRESS_ENGINE=go` to `.env` before upgrading to keep the Go proxy, and remove it once the next release fixes the issue.
- **To keep receiving periodic summaries**: turn off “Skip the digest when all is well” under Settings → System → Notifications. It is on by default, and from this release no periodic summaries are sent while it is on. Problems are still reported separately.
- **If you use the Codex video MCP**: the script runs on users’ own computers and is not updated with the server. Each user should download it again and restart Codex. If it is installed elsewhere, change the path after `-o`. Uploads still work without the update, but do not follow the current conversation’s account.

  ```bash
  curl -fLsS https://raw.githubusercontent.com/DISokolov/vm2api/main/scripts/codex-video-mcp.py -o ~/.codex/codex-video-mcp.py
  ```

- **If you use OpenAI degradation detection**: accounts wrongly considered normal are not retested automatically. Check them one by one in the panel. Healthy accounts no longer take part in scheduled or manual batch checks, and the “Manual full test” button is now “Manual batch test”.
- **If Google accounts are already unavailable**: if the data directory permissions were changed to 700, the upgrade does not restore them. Run `chmod 711 <deployment directory>/data` manually.
- **Upgrading from v2.0.255 or earlier**: read the [v2.0.256 upgrade notes](https://github.com/dofastted/vm2api/releases/tag/v2.0.256) first.
- **Rolling back**: set `VM2API_IMAGE_TAG` in `.env` back to `v2.0.257` and recreate the container. The database needs no action. Deleted evidence is not restored, and disabled Google environments with API keys return to scheduling.

**Not tested in practice**

- The mobile interface was tested only in Chrome’s mobile mode with mock data, not on a real phone, in Safari or with a real backend.
- Large requests were tested only with real CRAG and a mock upstream. CRAGGemini has not handled large requests with a real Google account.
- Blue-green upgrade and rollback worked in WSL with the v2.0.256 and v2.0.257 images. ARM64, cluster nodes and switching with long-lived connections were not tested.
- The egress IP of credential refreshes through a node has not been confirmed with a real node and account.
- The audio and prompt of the new OpenAI degradation check were validated with two normal and two degraded accounts, but the new code itself has not run in production.
- Handling of an exhausted OpenAI 7-day quota has only automated tests and has not been checked in a browser or in production.
- Sending videos to the current conversation’s account was tested only with a mock service, not with real Codex through a production gateway.
- Notification deduplication has automated tests based on the order of production notifications. The actual reduction can only be measured after release.
- Detection of recovered Claude organizations was tested only with simulated official responses, not with a real account that was disabled and later restored.

## 2.0.257 — 2026-12-24

## Summary

The local Codex video MCP reports progress throughout large uploads and retries automatically after a disconnect. With many Google accounts, the list refreshes about every 5 seconds. Account status in Telegram notifications now matches the “VMs” page. **If you use the video MCP, you must also update the script on your own computer after upgrading; see the upgrade notes.**

## Highlights

- **Telemetry of KVM VMs on nodes follows the panel setting**: CRAG KVM VMs on cluster nodes without a machine profile never reported telemetry before. The panel switch now decides, and the VM’s own system identity is reported. If the switch is already on, reporting may start right after the upgrade; see the upgrade notes. (#5071)
- **Removed code kept for Node**: deleted the Node reverse proxy, route ownership and related settings from Rust. Live behavior is unchanged. (#5062, #5063, #5069)

## Bug fixes

- **Video uploads were easily interrupted**: uploads now use TCP keepalive and report progress to Codex every 5 seconds. After a disconnect or temporary upstream error, the upload restarts from the beginning, up to 4 times. There is no total time limit while data is moving; the upload is abandoned only after 300 consecutive seconds without progress. Videos still go directly from the user’s computer to the official service, bypassing the gateway. (#5072)
- **List refreshed slowly with many Google accounts**: seat data that changed every second kept postponing the refresh. Both pages now refresh about every 5 seconds, and the Google tab on the “VMs” page no longer waits for other platforms to load. (#5076)
- **Inaccurate account status in Telegram notifications**: (#5065)
  - Bans are no longer reported as “Revoked”. Banned, revoked and needing manual action are shown separately.
  - A ban from several days ago no longer counts as “New problems today” every day.
  - Each VM is counted once in the daily report. If a VM shuts down automatically after its account becomes invalid, no additional offline alert is sent.
  - Disk usage shows the real value instead of always 0%.

## Component versions and default architecture

| Component | Version / status in this release |
|---|---|
| vm2api | `v2.0.257` (all-Rust panel and Rust request handling on all platforms, no Node) |
| CRAG | `6.0.44` (`payload-2026.12.24-crag-6.0.44`, x86 package only) |
| CRAGGemini | `0.6.61` (`payload-2026.12.24-gemini-0.6.61`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

The bundled components are the same as in v2.0.256.

## Upgrade notes

When upgrading from v2.0.256, there are no database or configuration changes, and kernels need no update. The upgrade restarts the control plane and may interrupt conversations in progress. Upgrade during a quiet period.

- **If you have Google accounts**: the host component version must be upgraded too. Otherwise the settings page shows “Host components need an update” and refuses to install or repair CRAGGemini.
  - The command below upgrades vm2api together with the host components:

    ```bash
    curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- upgrade
    ```

  - If you upgrade from the panel or by blue-green switching, also run the command below afterwards. It restarts the Gemini host, so choose a quiet period. Replace `/opt/vm2api` with your actual deployment directory.

    ```bash
    curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- prepare-gemini --dir /opt/vm2api
    ```

- **If you use the Codex video MCP**: the script runs on users’ own computers and is not updated with the server. Each user must complete three steps:
  1. Download the script again, replacing the old file. The command uses the default location from the documentation; change the path if yours differs:

     ```bash
     curl -fLsS https://raw.githubusercontent.com/DISokolov/vm2api/main/scripts/codex-video-mcp.py -o ~/.codex/codex-video-mcp.py
     ```

  2. In `~/.codex/config.toml`, under `[mcp_servers.vm2api_video]`, change `tool_timeout_sec` from `320` to `1800`. Otherwise Codex will still abort large files early.
  3. Restart Codex.
- **If you have CRAG KVM VMs on cluster nodes**: to avoid reporting telemetry, turn it off in the panel before upgrading.
  - Regular 9p VMs: if the running kernel is 6.0.27 or newer, telemetry follows the panel setting as soon as you upgrade. With older kernels, it is enabled only after the VM restarts.
  - VMs with a custom erofs image: telemetry returns to off after every restart.
- **Upgrading from v2.0.255 or earlier**: read the [v2.0.256 upgrade notes](https://github.com/dofastted/vm2api/releases/tag/v2.0.256) first.
- **Rolling back**: set `VM2API_IMAGE_TAG` in `.env` back to `v2.0.256` and recreate the container. The database and Google host components need no action.

**Not tested in practice**

- Upload retries after a disconnect were tested only locally with a mock service. No large files have been uploaded to the official service with real Codex.
- Google list refresh was tested only with mock data (up to 120 accounts), not measured with real accounts.
- Telegram notifications have only automated tests. Daily reports and alerts sent in production have not been checked.
- Telemetry of KVM VMs on nodes was tested offline with the released 6.0.44 kernel, not on a real cluster node.

## 2.0.256 — 2026-12-24

## Summary

Streaming image generation with standard keys now returns images and bills correctly. Temporary Gemini overload or interrupted streams no longer disable the whole account, and self-signed Gemini payloads keep working after an upgrade. **If a machine has Google accounts, read the upgrade notes below before upgrading.**

## Highlights

- **Smoother logs page**: less jitter when scrolling and refreshing, and faster queries. Hovering over the table no longer pauses refresh. Thanks to @DNAlec. (#5008, #5010)
- **Telemetry switches apply immediately**: after you change a switch in the panel, running CRAG VMs follow it without a kernel restart. See the upgrade notes for exceptions. (#5066)
- **No more Node code in the repository**: the old code remains only on the `legacy-node` branch. (#5051)

## Bug fixes

- **Streaming image generation with standard keys logged as failed and not billed**: when the upstream returned a single JSON body, the image was delivered but the backend recorded a 502. The response is now converted to streaming events for the client and billed by usage. (#5057)
- **Temporary Gemini overload disabled the whole account**: when the upstream is overloaded or a reply is interrupted, the gateway now only backs off briefly instead of putting the whole account in cooldown. Thanks to @DNAlec. (#5009)
- **Gemini process errors treated as lost logins**: the two cases are now distinguished. An explicit 401 from the upstream still counts as a lost login. Thanks to @DNAlec. (#5011)
- **Self-signed Gemini payloads broken after an upgrade**: installation, upgrades and `prepare-gemini` now keep the agy shipped with the payload instead of replacing it with another version. (#5058)
- **Interrupted upgrades shown as “up to date”**: deployment files are now restored to the previous version, so you can simply retry. (#5059)
- **New VMs inherited old degradation marks**: deleting a VM now clears its mark, so a new VM with the same ID is unaffected. Thanks to @Chen-AnJu. (#4999)
- **Live refresh stuck on the logs page**: it could stay paused indefinitely, and the new-log notice covered the first row. Both are fixed. Thanks to @DNAlec. (#5008)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.256`, all-Rust panel, Rust data plane for all platforms, no Node |
| CRAG | `6.0.44` (`payload-2026.12.24-crag-6.0.44`), x86 package only |
| CRAGGemini | `0.6.61` (`payload-2026.12.24-gemini-0.6.61`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

No database changes or configuration edits are needed when upgrading from v2.0.255.

- **With Google accounts, upgrade using the new script**: if `install.sh` in the deployment directory is from v2.0.252 or earlier, it can upgrade the control plane but cannot update the Gemini host. Use this command:
  ```bash
  curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- upgrade
  ```
- **If you upgrade from the panel, switch blue-green, or have already upgraded with the old script**: with Google accounts, also run the command below on the server. Otherwise the Gemini host scripts stay on the old version. It restarts the Gemini host, so run it when idle. Replace `/opt/vm2api` with your deployment directory.
  ```bash
  curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- prepare-gemini --dir /opt/vm2api
  ```
- **With self-signed Gemini payloads**: upgrade to this release first, then run `prepare-gemini`, in that order. If an old script has already replaced agy, copy it back from the original payload. See [section 4 of the upgrade guide](https://github.com/DISokolov/vm2api/blob/main/docs/UPGRADE_NO_NODE.md).
- **Check the telemetry switches after upgrading**: VMs whose switch was changed without a later kernel restart will follow the current panel setting.
  - Turning telemetry on takes up to about 14 seconds. The status may show “unconfirmed” in the meantime.
  - KVM VMs without a machine profile on cluster nodes stay off, and the status page explains why. The “waiting for instance confirmation” message shown after saving will never resolve.
  - “Keep upload records for 1/7/30 days” currently has no effect.
- **Updating CRAG restarts Claude VMs**: about 1 minute each, so do it when idle. The update is refused while a conversation is waiting for a tool result; retry once it finishes. VMs already on 6.0.44 need no update.
- **Upgrading from v2.0.253 or earlier**: read the [v2.0.254 upgrade notes](https://github.com/dofastted/vm2api/releases/tag/v2.0.254) first. Deployments that still have old Node settings fail to start until the settings are removed.
- **Rollback**: set `VM2API_IMAGE_TAG` in `.env` back to the previous version and recreate the container. The database needs no changes. With Google accounts, roll back the host scripts too. Do not use an older `prepare-gemini` to roll back self-signed payloads.

**Not yet tested in practice**

- Streaming image generation with standard keys was tested only against a simulated upstream, not a real upstream or a production server.
- The two Gemini fixes have not been tried against real Google errors.
- The logs page changes passed automated tests only and have not been viewed in a browser.
- Restoring files after an interrupted upgrade has not been tried with real Docker.
- Telemetry switches were tested only offline against the released 6.0.44 kernel, not end to end from panel to kernel or on a real KVM VM.

## 2.0.255 — 2026-12-24

## Summary

Fixes streaming image generation with image-only keys: 5 Codex image models used to return 502 for any streaming request and now deliver images one by one in the streaming format. Everything else is identical to v2.0.254.

## Bug fixes

- **Image-only keys returned 502 on streaming**: the upstream answers streaming requests with a single JSON body, which the gateway did not accept, so generated images counted as failures. After the usual validation, each image is now sent to the client as a completion event. Non-streaming requests are unaffected. (#5054)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.255`, all-Rust panel, Rust data plane for all platforms, no Node |
| CRAG | `6.0.44` (`payload-2026.12.24-crag-6.0.44`), x86 package only |
| CRAGGemini | `0.6.60` (`payload-2026.12.23-gemini-0.6.60`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Upgrading from v2.0.254**: no database changes or configuration edits. Host scripts and kernels stay as they are.
- **Upgrading from v2.0.253 or earlier**: read the [v2.0.254 upgrade notes](https://github.com/dofastted/vm2api/releases/tag/v2.0.254) first. Deployments that still have old Node settings fail to start until the settings are removed. After a panel upgrade or a blue-green switch, also run `prepare-gemini`.
- **Rollback**: set `VM2API_IMAGE_TAG` in `.env` back to the previous version and recreate the container. The database needs no changes. If you return to v2.0.253, roll back the host script `gemini-host.py` too.

**Not yet tested in practice**: this fix was tested only against a simulated upstream, not a real upstream or a production server.

## 2.0.254 — 2026-12-24

## Summary

Settings are now separate for each provider, so changing one does not affect the other two. Idle sessions no longer hold execution slots, and existing sessions return to their original account more easily. The control plane image no longer includes Node. **Read the upgrade notes below before upgrading: deployments that still have old Node settings will fail to start.**

## Highlights

- **Settings split by provider**: Anthropic, OpenAI and Google each have their own scheduling, session, redaction, probe and plan capacity settings. Plan capacity can be set to “Standard” or “High concurrency” in one click, and after saving the page shows whether the settings actually took effect. (#5014, #5022, #5031, #5049)
- **Idle sessions no longer hold execution slots**: a slot is released as soon as the request ends, making room for new sessions. Existing sessions returning to their original account may exceed the limit by a few; the number depends on the plan and can be changed in settings. (#5028)
- **New “Tile tree” on the VM page**: expand by machine or provider, with one tile per VM. Press `T` to switch and drag to reorder. The list also shows the kernel actually in use, and IDs can be sorted. (#5050)
- **Control plane image without Node**: only the Rust gateway process remains. Upgrade and maintenance commands no longer depend on Node either. (#5020, #5024, #5033, #5047)
- **CRAG 6.0.44**: Opus 5.6 and Sonnet 5.6 use their own system prompts and tool definitions, which old templates no longer override. (#5048)
- **Redaction for more endpoints**: Agent Sessions and Google Interactions now follow the redaction switch. (#5029)
- **Reason shown when Gemini refuses to draw**: if the model replies with text and no image, that text is returned as is, without a retry and without being recorded as a user violation. **This takes full effect only with the next CRAGGemini kernel**; 0.6.60 does not support it yet. (#5038)

## Bug fixes

- **Gemini host failed to start on Ubuntu 22.04**: the older bwrap shipped with the system does not recognize one startup argument. The host now starts, and “Diagnose host” no longer falsely reports success. (#5039)
- **Changing Google plan capacity interrupted conversations**: capacity is now adjusted in the running process, so active conversations continue. (#5034)
- **Proxies stayed unavailable after an outage**: a proxy disabled by network problems is retried automatically after about 5 minutes and restored if it works. Wrong passwords and certificate errors still need manual action. Thanks to @Niutopia. (#5041)
- **Google accounts on broken proxies were tested repeatedly**: the retest interval is now 10 minutes instead of 60 seconds. After the proxy recovers, the account may take up to 10 minutes to return to use. Thanks to @panjinhe (阿鹤-HeyRoute). (#5040)
- **Subagent progress label requests queued until 429**: they are now scheduled separately and no longer wait for a long turn of the same subagent. Thanks to @dumplin233. (#4873)
- **“Claude Code only” blocked automatic titles**: official Claude Code started through Orca or the Agent SDK now gets its titles. (#5037)
- **OpenAI conversations could continue with the wrong content under redaction**: when the gateway does not have the history, it now returns 400 instead of forwarding the request upstream. (#5027)
- **False 503s from external APIs**: reading the VM and Google account lists right after the panel refreshed them no longer returns 503. (#5025)
- **Machines page and CPU alerts overstated usage**: when the control plane container has a CPU limit, usage is now calculated from the host’s real core count. Displayed usage may drop after upgrading; alert thresholds are unchanged. (#5036)
- **One faulty VM made the whole CRAG update fail**: paused or failed VMs are now skipped with a reason and can be updated after they recover, without affecting other VMs. (#5017)
- **Maintenance commands could not connect when the panel listens on a specific IP**: maintenance commands and the install script now use the actual listening address. (#5042, #5044)
- **No warning for a wrong protocol in custom endpoints**: it used to be treated as Anthropic. The gateway now returns 400 and lists the available protocols. Saved configurations are unaffected. (#5046)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.254`, all-Rust panel, Rust data plane for all platforms, no Node |
| CRAG | `6.0.44` (`payload-2026.12.24-crag-6.0.44`), x86 package only |
| CRAGGemini | `0.6.60` (`payload-2026.12.23-gemini-0.6.60`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

This release has no database changes. See [UPGRADE_NO_NODE.md](https://github.com/DISokolov/vm2api/blob/main/docs/UPGRADE_NO_NODE.md) for the full guide to removing Node.

**Before upgrading**

- **Remove old settings that route through Node**: check `.env` and compose override files against the list in section 1 of the guide. Default installations have none of these settings; only customized ones need changes.
  - **Check first if you use one-click panel upgrades**: the old panel cannot stop this. It replaces the container, the new version fails to start and the panel becomes unreachable. You then have to remove the settings on the server and recreate the container.
  - The new `install.sh` aborts before stopping the service if it finds old settings.
- **If you still use SQLite, upgrade in two steps** and do not run the old script from the deployment directory:
  ```bash
  curl -sSL https://raw.githubusercontent.com/dofastted/vm2api/main/deploy/install.sh | sudo bash -s -- upgrade --migrate-pg --version v2.0.251
  curl -sSL https://raw.githubusercontent.com/DISokolov/vm2api/main/deploy/install.sh | sudo bash -s -- upgrade
  ```
- **If you changed the panel `HOST` to a specific IP** (the default is `0.0.0.0`, usually overridden in `docker-compose.override.yml`):
  - The one-click panel upgrade fails before pulling the image, leaving the running service untouched. Use the second command above instead. For blue-green deployments, follow the blue-green procedure.
  - If you still use SQLite, set `HOST` back to `0.0.0.0` before the two-step upgrade and restore it once both steps are done. The panel listens on all network interfaces in the meantime, so check your firewall first.
- **Blue-green deployments**: replace `bg-deploy.sh` and `compose.bluegreen.yml` in `deploy/bluegreen/` with the ones from this release before upgrading. `install.sh upgrade` stops at the CRAG step, reporting that the control plane container vm2api is not running (“控制面容器 vm2api 未运行”); then run `bg-deploy.sh`. Upgrading from v2.0.251 or earlier requires `--restart` and causes a brief interruption.

**After upgrading**

- **Sync the Google host scripts**: `install.sh upgrade` updates them. After a panel upgrade or a blue-green switch, also run the command below on the server. Without it, the Ubuntu 22.04 fix, capacity changes without interruptions and over-limit access for existing Google sessions do not take effect. It restarts the Gemini host, so run it when idle.
  ```bash
  sudo bash /opt/vm2api/deploy/install.sh prepare-gemini --dir /opt/vm2api
  ```
- **To let existing Claude sessions exceed the limit too**: running CRAG kernels must be restarted once. On x86, `install.sh upgrade` or a panel upgrade does this while updating to CRAG 6.0.44. For blue-green deployments, update CRAG yourself on the Kernels page. On ARM64, or if a VM was busy and not updated, restart the VM. Everything still works if you skip this.
- **If Google uses “Cache first”**: in settings, switch to “Balanced” and save, then switch back to “Cache first” and save. Otherwise the host keeps using the previously saved strategy.
- **If your own scripts change settings**: the old shared fields now return 400. Write settings per provider as described in the [provider configuration guide](https://github.com/DISokolov/vm2api/blob/main/docs/vendor-routing.md). The command from the v2.0.253 notes for the Fable switch no longer works either; use Settings › Anthropic › Scheduling.
- **Clients using OpenAI with redaction**: if continuing a conversation returns 400 `previous_response_not_found` (history older than 30 minutes, or the gateway was restarted), drop the old ID and resend the full conversation.
- **Agent Sessions with redaction**: when the model mentions sensitive content from earlier turns, the client sees placeholders.
- **Default column order on the VM page changed**: 5H and 7D moved forward and the egress proxy moved back. Custom layouts are kept. If you hid the “Model degradation” column, enable it again to see OpenAI degradation alerts. The seven segments of the 7D quota bar mark time, not daily usage.
- **Stopped custom-erofs VMs**: those that need a larger disk are no longer resized during the upgrade; this now happens at the next start.

**Rolling back to v2.0.253**: you can no longer switch back to Node through settings. Set `VM2API_IMAGE_TAG` in `.env` to `v2.0.253` (add `-arm64` on ARM64), recreate the container and roll back the host script `gemini-host.py` too. The database needs no changes. Changes made on the new settings page are not carried back; the old version uses the settings from before the upgrade.

**Known limitations**

- For Claude accounts on the cli-node kernel, existing sessions can hardly ever exceed the limit; this requires CRAG.
- Keys with image generation access only still do not show the original text when Gemini refuses to draw.

**Not yet tested in practice**

- Session stickiness was tested only against a simulated upstream, without real accounts and without reloading the kernel on a real VM.
- Since Node was removed, Gemini maintenance installs, long-running operation on ARM64 and operations involving VMs have not been tested.
- The settings page and tile tree have not been tested with real provider accounts or a production panel, nor viewed in Safari, Firefox or on real phones.
- The Google capacity change and the fix for older bwrap were tested only in simulated environments.

**Upgrading from v2.0.252 or earlier**: also read the upgrade notes of the releases in between. v2.0.253 includes database migration 064 and v2.0.252 includes 063. Back up the database first.

## 2.0.253 — 2026-12-23

## Summary

By default, Fable is now assigned only to Claude accounts that can actually use it. Codex accounts found to be degraded are no longer released by mistake for regular requests. Restarting a VM whose proxy is disabled no longer leaves it stopped. This release changes the database, so back it up before upgrading.

## Highlights

- **Fable assignment by plan**: by default, Fable goes only to Max, Team Premium and API key Claude slots, not to accounts that cannot use it. Other models are unaffected. (#5007)
- **Plan sync after credential refresh**: when an account is upgraded or downgraded, the panel and scheduling follow. If the plan cannot be read, the previous one is kept and credential refresh is unaffected. (#5007)
- **Custom endpoints in the translation plugin**: you can set your own endpoint address, key and model name in OpenAI or Anthropic format. Leave them blank to keep using DeepSeek. (#4979)
- **New VM maintenance commands**: check and repair VM configuration, state and disks from the control plane container. By default they only preview and change nothing. (#4983, #4990, #4994)
- **More stable under high concurrency on one key**: a burst of requests no longer uses up database connections and slows down other keys. (#4997)
- **Gemini host components no longer need Node**: the host does not need Node to install or maintain this release’s Gemini components. (#4978)

## Bug fixes

- **Codex accounts limited for degradation were restored by mistake**: clearing a cooldown used to lift the limit too. The two are now separate, and a limited account accepts only test and image requests. (#5000)
- **VMs stayed down when restarted with a disabled proxy**: the watchdog, manual restart and service recovery now first confirm that the VM can start. If it cannot, it keeps running and the reason is shown. (#4992, #4996)
- **Requests failed during a Gemini host restart**: they now wait up to 55 seconds and continue once the host is back, without holding a concurrency slot. (#4991)
- **Requests wrongly rejected during brief database disconnects**: if the database does not confirm a usage registration, the gateway now checks first. Registered requests continue and are not counted twice. (#5001)
- **Gaps in Google prompt masking**: with “Masked · Not billed” enabled, requests from official clients and Google AI Plan also hide and deduct prompts added by the gateway. (#4993, #4998)
- **Inconsistent account status**: degraded Codex accounts are now listed as “Limited”, and lifting the limit explains the consequences. Google accounts in the account pool show the same status and reason as on the Machines page. (#4995, #5002, #5005)
- **Stopped VMs did not get the new package during a CRAG update**: they used to be skipped, after which the install script reported a failure. The package is now installed and the VMs stay off. (#5015)
- **Page error after clicking “Restore service”**: check results are now displayed correctly. (#4982)
- **List froze while saving proxies**: it now shows the previous content without waiting for the save to finish. (#4997)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.253`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.60` (`payload-2026.12.23-gemini-0.6.60`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Back up the database first**: this release includes database migration 064. It only creates one table, does not change existing ones and runs automatically at startup. Blue-green upgrades are possible.
- **Fable is no longer assigned by default to these Claude accounts**: Pro, Team Standard, Free and Enterprise, as well as OAuth and Setup Token slots without a recorded plan. If you have only such accounts, Fable requests will fail after upgrading.
- **Check the Fable switch on older deployments**: if settings were ever saved in the panel on an older version, the configuration contains `fable_requires_max: false`, which keeps Fable open after the upgrade. Change it to `true` manually. The panel has no such switch; use this command, which takes effect immediately without a restart:
  ```bash
  curl -fsS -X PUT http://127.0.0.1:8787/api/panel/routing \
    -H "Authorization: Bearer $VM2API_API_KEY" -H 'Content-Type: application/json' \
    -d '{"pool":{"fable_requires_max":true}}'
  ```
  Use your own port if you changed it. When Anthropic offers Fable to Pro as a promotion, replace `true` with `false` to allow it temporarily.
- **After re-importing a Team Premium account**: Fable is assigned again only after the plan is next read.
- **Update the Gemini host scripts together**: upgrade `gemini-host.py`, `gemini_agy_patch.py`, `fetch-default-gemini.py` and `gemini-maintenance.py` along with the control plane, then restart the host. If only some are replaced, the host will not start or components will not install.
- **Upgrade CRAGGemini to 0.6.60**: with “Masked · Not billed” enabled, prompts added by the kernel itself are masked and deducted only with 0.6.60. On 0.6.59, only the part added by the gateway is handled; other features are unaffected.
- **When changing the translation plugin endpoint**: if the key is left blank, the existing key is sent to the new endpoint.
- **The upgrade checks VM disks and, if needed, stops VMs to enlarge them**:
  - Whole-machine enlargement of custom-erofs VMs has not been tested in practice. Stop them before upgrading and back up `vms/<VM ID>/kvm/slot-state.ext4`.
  - Stopped VMs are enlarged but not started; start them yourself after the upgrade. Unfinished enlargement resumes at startup and data is kept. If a VM repeatedly fails to start, do not reset it; restore it from the backup.
  - If a VM was running and did not come back after enlargement, rerun this command (for blue-green deployments, replace `vm2api` with the current container name):
    ```bash
    docker exec vm2api /opt/vm2api/image-bin/kin-gateway vm-maintain --apply --components=disk --ids=<VM ID>
    ```
  - Blue-green upgrades do not run the check automatically. Run it from the deployment directory after switching. The command below only previews; add `--apply` to execute. It has not been tested in practice on a blue-green deployment:
    ```bash
    docker exec "$(cat bluegreen/container)" /opt/vm2api/image-bin/kin-gateway vm-maintain --components=config,disk,runtime
    ```
- **Deployments with `KIN_EXECUTION_BOARD=redis`** (off by default): the first start registers a generation ID for the Redis data. If the data is later lost or replaced, the gateway refuses to start with an error containing `execution board generation missing or changed`. Stop accepting new requests and check for old gateways still running and unsettled requests. Do not simply put the old ID back into Redis.
- **Rolling back to v2.0.252**: switch back to the old image. The database does not need to be rolled back; the new table and migration record stay. Roll back the four Gemini host scripts too. CRAGGemini 0.6.60 can stay.
- **Not yet tested in practice**:
  - Fable assignment for Team Premium and API key slots was tested only with simulated data, not by refreshing real account credentials.
  - Gemini host restarts and prompt masking were tested only in simulated environments.
  - Concurrency and database changes were tested in an isolated environment, without real traffic and without rehearsing old and new gateways side by side or a rollback. Load tests did not reach a stable 5,000 requests per minute.
- **Known issue**: during a CRAG update, paused or failed VMs may still not get the new package, and the install script reports a failure. Upgrades from v2.0.252 are unaffected because the CRAG version is the same.
- **A later release will remove Node**: the upgrade script in this release still uses Node. After the removal you will not be able to switch back to Node through configuration. If you have not migrated to PostgreSQL, upgrade to v2.0.251 first and complete the migration.
- **Upgrading from v2.0.251 or earlier**: also read the upgrade notes of the releases in between. v2.0.252 includes database migration 063.

## 2.0.252 — 2026-12-23

## Summary

Request counts and concurrency are tracked more accurately, and charges are settled even if the gateway exits midway. Google accounts are retested according to their quota reset time, with clearer status. The Machines page can create KVM VMs. This release changes the database, so back it up before upgrading.

## Highlights

- **Create KVM VMs on the Machines page**: choose Debian 12 or Ubuntu 24.04, pick a size and paste an SSH public key, and you get a ready login command. Start, stop, resize, view logs and delete on the same page. Tested only with Docker Desktop on WSL, not on Linux hosts connected over SSH. (#4940)
- **Interrupted charges settled automatically**: if charging fails after a request completes, or the gateway exits, recorded usage is charged later. Nothing is charged twice and requests are not resent. (#4956)
- **Content check range changed for long conversations**: only the first 100,000 characters of each request are checked, in this order: system prompt, tool descriptions, then the conversation from oldest to newest. This should reduce false blocks in very long conversations, but the latest messages may go unchecked. (#4956)

## Bug fixes

- **Requests with more than 5 minutes of output released their concurrency slot early**: the slot is now held until the request ends, so key and user limits are more accurate. (#4956)
- **Gemini still queued with a queue size of 0**: requests are now rejected as soon as capacity is full. (#4956)
- **Keys could not be deleted**: deleting a key with unsettled requests in the panel used to return 500 and now works. (#4972)
- **Google accounts were retested too early**: after quota runs out, the system waits for the full reset time given by Google, up to 30 days. A background credential refresh no longer changes the schedule. (#4973, #4976, #4977)
- **Broken proxies shown as “Initializing” forever**: the status is now “Runtime failure · bound proxy unavailable”, with a retry every 60 seconds. The message clears once the proxy recovers. (#4976, #4977)
- **Wrong Google account status in account pools and notifications**: accounts that have not passed testing are no longer shown as available or counted as normal in notifications. (#4969)
- **Missing alerts for new machines in a restart loop**: regular Docker machines that keep restarting after launch now reliably trigger an alert. (#4940)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.252`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.59` (`payload-2026.12.23-gemini-0.6.59`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Back up the database first**: this release includes database migration 063. Run `deploy/bluegreen/bg-deploy.sh --restart` during off-peak hours and plan for a brief outage. If you have several gateways, replace them all together.
- **Update both Gemini host scripts together**: upgrade `scripts/gemini-host.py` and `scripts/gemini_host_native.py` along with the control plane, then restart the host. Otherwise accounts going through the host do not get the full reset time. CRAGGemini needs no update.
- **Some Google accounts appear unavailable right after the upgrade**: account pools show them as available only after a live check passes. Accounts banned by Google are reported as limited in notifications, no longer as normal.
- **During a database outage, standard keys without a request limit also get 503**: every request must now be registered in the database before it is sent.
- **Lowering a key’s request limit may be refused**: a new limit below “used + in progress” cannot be saved.
- **Keys with a request limit**: holds left behind when an old version was force-stopped are not cleaned up automatically and keep using the allowance. Check them manually.
- **Requirements for creating KVM VMs**:
  - The host must be amd64 and containers must be able to open `/dev/kvm`. If not, the page explains why.
  - The first VM requires downloading a system image, which takes a few minutes.
  - Disks can only be enlarged.
  - Shut down from the page. Running `poweroff` inside the VM makes it start again automatically.
- **Rolling back to v2.0.251 or earlier**: the database does not need to be rolled back, but stop accepting new requests and wait until the query below returns 0 before switching. Otherwise those requests are never charged and keep using the allowance. Check other unfinished holds manually, and roll back both host scripts too.
  ```sql
  SELECT count(*) FROM request_quota_holds WHERE terminal_delta IS NOT NULL;
  ```
- **Not yet tested in practice**: the Google account fixes passed automated tests only, without real accounts or proxies. Charging and concurrency changes were tested in an isolated environment without real traffic, and rollback has not been rehearsed.
- **Known issues, not fixed in this release**:
  - The page may show an error after you click “Restore service (shut down → start)” in the panel. The recovery itself has completed; refresh the page.
  - In deployments with the control plane switched back to Node (`KIN_CONTROL_PLANE=node`), Google accounts are not tested automatically and receive no requests. Use the default Rust control plane.
  - If Redis is disconnected for more than about 15 seconds, concurrency slots are still released only after they expire in about 5 minutes.
- **A later release will remove Node**: after that you will not be able to switch back to Node through configuration. If you have not migrated to PostgreSQL, upgrade to v2.0.251 first and complete the migration.
- **Upgrading from v2.0.250 or earlier**: also read the upgrade notes of the releases in between.

## 2.0.251 — 2026-12-23

## Summary

Fixes a batch of problems with automatic testing and retesting of Google accounts, so they recover on their own more easily after errors. CRAGGemini moves to 0.6.59, and the “Zero injection” request format now matches the official custom agent.

## Highlights

- **“Zero injection” matches the official custom agent**: requests have the same structure as custom agents in the official Antigravity CLI, and XML tags in your prompt are kept as is instead of being renamed. Note that the official Antigravity identity statement is now included, and third-party brand names are still replaced. Requires CRAGGemini 0.6.59. It has been running on one production server (customized build): all 29 real requests in the 15 minutes after switching succeeded. The content actually sent to Google was not checked. (#4963)
- **Google accounts initialize automatically after import**: after importing a full account package you no longer need to start initialization manually, and it resumes if interrupted. (#4954)
- **Unified colors on the Machines page**: indigo is now the only scheme. (#4948)

## Bug fixes

- **One unavailable model disabled the whole Google account**: if automatic testing hits a model the account does not have, it now tries the next one. (#4965)
- **Google accounts were retested constantly after quota ran out**: they are no longer retested every 10 seconds. If another quota group still has allowance, it is tested first and the account is released if it passes. (#4957, #4960, #4965)
- **Inaccurate Google account status**: exhausted quota is shown as “Limited” and a lost login as “Sign in again”, instead of “Initializing” for both. (#4960, #4961)
- **Google accounts wrongly marked as needing a new login**: retesting now continues when credentials fail temporarily. (#4949)
- **Bulk disabling missed some Google accounts**: all of them are now disabled. (#4949)
- **Wrong Google account status after a blue-green switch**: the new version relies on database records and retests accounts whose testing was unfinished. (#4962, #4965)
- **Duplicate cost when several Codex slots share an organization**: each slot shows its own cost, and totals no longer add it up repeatedly. (#4862)
- **The Machines page deleted newly created machines**: machines in an unclear state after launch are now kept with a warning. If the configuration cannot be read, the page no longer shows “No limit” and resizing is disabled. (#4946)
- **Keys kept getting 429 after a Redis disconnect**: releasing concurrency slots is now retried automatically, without the 5-minute wait. (#4955)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.251`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.59` (`payload-2026.12.23-gemini-0.6.59`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Upgrading from v2.0.250**: no database changes. Run `deploy/bluegreen/bg-deploy.sh --restart` during off-peak hours and plan for a brief outage.
- **Update both Gemini host scripts together**: upgrade `scripts/gemini-host.py` and `scripts/gemini_host_inference.py` along with the control plane, then restart the host. Roll them back together too.
- **CRAGGemini 0.6.59**: hosts with a manually specified payload must be switched manually. “Zero injection” works fully only after both vm2api and CRAGGemini are upgraded.
- **Blue-green upgrades**: unfinished Google account tests are handed over only if both sides run v2.0.251 or later, so the first switch to this release does not hand them over. We have not tested a live switch with both processes online. After switching, check whether any Google accounts stay in “Initializing” for a long time.
- **Tested in practice**: this release has been running on two production servers. Two points were confirmed on real accounts: accounts with exhausted quota are no longer retested every 10 seconds, and some accounts previously shown as “Initializing” now show “Limited” or “Sign in again”. The other Google account fixes passed automated tests only.
- **Known issues, not fixed in this release**:
  - After quota runs out, a Google account is normally retested at the reset time given by Google, with two exceptions: it is tested again right after a background credential refresh, and a 429 returned through the host scripts waits at most 1 hour.
  - In deployments with the control plane switched back to Node (`KIN_CONTROL_PLANE=node`), Google accounts are not tested automatically and receive no requests. Use the default Rust control plane.
  - If Redis is disconnected for more than about 15 seconds, concurrency slots are still released only after they expire in about 5 minutes.
- **Upgrading from v2.0.249 or earlier**: also read the v2.0.250 upgrade notes. Back up the three places with Google account data first and update that release’s host scripts.

## 2.0.250 — 2026-12-23

## Summary

Whether a Google account can be used now depends only on actual test results. Codex can analyze local videos directly, the panel has a new Machines page, and Codex slots recover automatically after a restart.

## Highlights

- **Unified Google account status**: only accounts that pass testing receive requests. After an error, a retest is scheduled automatically based on the cause. Quota, verification links and the latest test result are shown in the panel. Not yet tested on a production server, and some issues remain; see the upgrade notes. (#4930, #4933, #4942)
- **Codex analysis of local videos**: with the included helper installed, drag an MP4 or WebM into Codex to view frames and hear audio by time range. Follow-up questions need no re-upload. Supports macOS and Linux; see `docs/API.md` for installation. (#4928, #4932)
- **New Machines page**: administrators can choose an image and size to create regular Docker machines, then start, stop, resize, view logs and delete them. Tested only with local Docker, not on Linux nodes connected over SSH. KVM VMs are not supported yet. (#4939)
- **More complete integration API**: added account pool and node endpoints. VMs, Gemini accounts and keys support more fields, and list reads are cached. (#4903)
- **More extension points for plugins**: plugins can add panel roles and page endpoints, restrict which nodes a key can use and write their own data along with key changes. Intended for plugin developers and not yet tested in practice. (#4908)

## Bug fixes

- **Codex slots kept returning 502 after a restart**: after a restart, upgrade or blue-green switch, per-slot Codex kernels that were running are restored automatically; manually stopped ones stay stopped. Covered only by unit tests and simulated kernels, without a blue-green switch in real containers. (#4925, #4936)
- **Healthy Codex kernels reported as shared kernels**: the diagnostics page no longer reports this by mistake. (#4925)
- **All Gemini accounts briefly unavailable**: the account list is now returned even when the host is slow. If the list is stale or empty, it is retried after at most 5 seconds. Verified only in a test environment. (#4916, #4917)
- **Test results of the old account reused after an account change**: after a slot’s Google account, proxy or egress changes, it must pass testing again before receiving requests. Not yet tested with real accounts. (#4941)
- **System prompt of the official Antigravity CLI leaked into requests**: before a request goes to CRAG Gemini, the client’s own leading system prompt is removed. The official client is recognized in all four protocols. (#4937)
- **Kernel unreachable after restarting a local KVM slot**: the communication port is no longer omitted from the kernel configuration after changing the persona, stopping and starting, or reloading. Not yet verified on real KVM. (#4911, #4935)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.250`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.58` (`payload-2026.12.23-gemini-0.6.58`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Prepare a rollback point first**: most changes in this release have not been tested in a real environment. Run `deploy/bluegreen/bg-deploy.sh --restart` during off-peak hours and plan for a brief outage.
- **Back up Google account data before upgrading**: database migration 062 clears old penalty and ban records. Back up the Gemini account (`gemini_env`) rows in `scheduler_node_penalties` and `scheduler_credential_health_states`, and `gemini_slot_prefs` in settings.
- **Update all three Gemini host scripts together**: upgrade `scripts/gemini-host.py`, `scripts/gemini_host_account.py` and `scripts/gemini_host_native.py` along with the control plane, then restart the host.
- **Google accounts need some time after the upgrade**: each account receives requests only after its first successful test. The system scans every 10 seconds and tests at most 4 at once. For urgent accounts, start a test in the panel.
- **Rollback**: stop writes from the new version, roll back the control plane and the three host scripts, restore the three data sets above from backup, check the migration records and restart.
- **Per-slot Codex kernels**: affects only deployments with `KIN_CODEX_KERNEL_MODE` set to `per-slot`. They recover automatically after the upgrade and no longer need individual manual restarts. If the log stays at `per-slot codex kernel recovery deferred`, confirm that the old container has exited and run `docker kill -s HUP <current container>`.
- **CRAGGemini 0.6.58**: compared with 0.6.57 it only adds one diagnostic record: when Google returns 400, the request structure is logged without the content. Hosts with a manually specified payload must be switched manually.
- **Known issues, not fixed in this release**:
  - When a Google account’s credentials fail temporarily, it may be wrongly marked as needing a new login and is then no longer retested automatically.
  - When disabling Google accounts in bulk in the panel, some may stay enabled. Refresh and check afterwards, and disable any that remain.
  - A few Google accounts may stay in initialization forever or be retested too often.
  - In deployments with the control plane switched back to Node (`KIN_CONTROL_PLANE=node`), Google accounts are not tested automatically and receive no requests. Use the default Rust control plane.
  - The Machines page occasionally cannot read a machine’s configuration, shows “No limit” and prefills 1 core and 1 GB when resizing. If you know a limit was set, do not resize yet; refresh until the original values appear.
  - When creating a machine on the Machines page, if querying Docker fails within 2 seconds of launch or the program restarts once on its own, creation is treated as failed and the machine is deleted. Create it again.
  - If the connection drops right after Redis reserves a concurrency slot, the slot lingers for about 5 minutes. Keys or users with a low concurrency limit may get 429 during that time; it clears on expiry.
- **Upgrading from v2.0.248 or earlier**: also read the v2.0.249 upgrade notes, which include extra steps for KVM slots created earlier.

## 2.0.249 — 2026-12-23

## Summary

Fixes Claude sessions that kept failing after a single error and special spaces that made requests return 502. Google account errors and expiry times are more accurate, and incoming requests access Redis less often.

## Highlights

- **Stricter recovery in OpenAI degradation checks**: an account recovers automatically only if it passes the audio check and answers a question correctly in the same round. You can also define your own question or add one to regular probes (off by default). Tested only with simulated requests. (#4897)
- **Fewer Redis calls for incoming requests**: requests per minute, key concurrency and user concurrency are combined into one check, with the database still making the final quota decision. If Redis times out, local counters are used and no 503 is returned. Long load tests with two gateways, full HTTP tests and a live blue-green switch were not performed. (#4851)
- **Less repeated parsing of request content**: the parsed result and the risk check input are reused within the same request. The two-gateway performance comparison is unfinished, so there are no figures yet. (#4921)

## Bug fixes

- **Claude sessions kept failing after one error**: after an occasional upstream 400 about a missing inline-tools marker, all requests on the same account kept failing and the session could be blocked for 10 minutes. You can now simply retry and continue. Tested only against a simulated upstream; the source of the first 400 is still unknown. (#4910)
- **Special spaces made requests return 502**: when a Claude conversation contained full-width or other special spaces and the gateway had to rewrite paths in it, the gateway could crash, including on retry. This now works and the spaces are kept as is. (#4922)
- **Inaccurate Google account errors**: an ordinary 403 is no longer reported as a regional restriction, and a temporary refresh failure no longer as a need to sign in again. After renewal the panel shows the new expiry time. Not yet tested with real accounts. (#4923)
- **Scheduling list lost during brief database read failures**: the last usable list is now kept. When several requests read the Gemini account list at once, it is read only once. (#4896)
- **Kernel restart loop in KVM slots with a custom username**: this affected Claude slots using local KVM with `wrap`, and manual fixes were overwritten on restart. The actual path inside the slot is now used. Startup has not yet been verified on real KVM. (#4924)
- **Translation plugin missed internal reminders**: incomplete internal reminders in a few forms could be sent for translation and are now blocked. Newly saved settings are also no longer overwritten by old values. (#4905)
- **ARM64 image pushes often failed**: a failed push is now retried automatically with the same verified image. (#4915)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.249`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.57` (`payload-2026.12.23-gemini-0.6.57`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Plan for a brief outage**: this release has no database migrations, but a blue-green switch has not been tested in practice. For both upgrade and rollback, run `deploy/bluegreen/bg-deploy.sh --restart` during off-peak hours.
- **Restart slots manually with per-slot Codex kernels**: affects only deployments with `KIN_CODEX_KERNEL_MODE` set to `per-slot`; the default shared mode is unaffected. After a restart these kernels do not recover automatically and requests return 502, so restart each slot in the panel. Earlier versions have the same problem, and the fix is not in this release. (#4891)
- **Sync the Gemini host scripts**: on machines with a Gemini host, update `scripts/gemini-host.py`, `scripts/gemini_host_account.py` and `scripts/gemini_host_native.py` together, then restart the host. Roll them back together too.
- **CRAGGemini 0.6.57**: requires vm2api v2.0.248 or later for the unified login fix to take effect. Hosts with a manually specified payload must be switched manually.
- **KVM slots created earlier may need one more step**: if the guest disk was first started with a kin-kvm image from before #4500 and the slot record contains `kvm_custom_user: true`, upgrading vm2api alone is not enough. Update the guest scripts and rebuild the runner as described in `docs/crag-kvm.md`, or recreate the slot.
- **New optional environment variable**: `KIN_GEMINI_HOST_LIST_TIMEOUT_MS` is the timeout for reading the Gemini account list. The default is 10000 ms (previously fixed at 2 seconds) and the range is 500 to 15000. It usually needs no change.
- **Known issues, not fixed in this release**:
  - If the connection drops right after Redis reserves a concurrency slot, the slot lingers for about 5 minutes. Keys or users with a low concurrency limit may get 429 during that time; it clears on expiry.
  - If the Gemini host stays slow for a long time, all Gemini accounts may become briefly unavailable. They return automatically once the host recovers.
- **Upgrading from v2.0.247 or earlier**: read the v2.0.248 upgrade notes first. They cover the `.env` check and extra steps for older versions.

## 2.0.248 — 2026-12-23

## Summary

Model probes, usage probes and automatic renewal for Google unified login accounts now use the same credentials. Also fixed: conflicts when the control plane is split between Node and Rust, and long Codex conversations interrupted by a blue-green switch.

## Bug fixes

- **Wrong credentials read when probing models of Google unified login accounts**: model probes, usage probes and renewal could each read a different credentials file. They now all choose it by the official AGY rules. Model probes have not yet been tested with real accounts. (#4909)
- **Renewal overwrote newer Google credentials**: when the host and the kernel renew at the same time, an old result no longer replaces the new credentials. (#4909)
- **Misleading Google account initialization results**: if Google explicitly refuses, initialization stops at once and shows the reason. Without a real project, it is no longer treated as successful. (#4909)
- **Node and Rust conflicted in a mixed control plane**: both used to run cluster background tasks, so cluster connections were rebuilt every minute and quota probe results could be overwritten with old values. The whole control plane now belongs to one side. Default all-Rust deployments are unaffected. (#4894)
- **Blue-green switches interrupted long Codex conversations**: after a switch the old instance keeps its own Codex kernel and exits once its conversations finish, for up to 60 minutes. If the new instance fails to take over, it returns to standby instead of stopping halfway. (#4895)
- **Old tasks modified recreated slots on remote nodes**: after a slot is deleted and recreated, leftover writes and cleanup from the old one no longer touch the new one. Verified only with automated tests and simulated failures, not on real remote nodes. (#4895)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.248`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.56` (`payload-2026.12.22-gemini-0.6.56`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Plan for a brief outage**: this release has no database migrations and the bundled kernels are unchanged. However, the blue-green handover works differently, and switching from an older version to this one has not been tested in practice. For the first upgrade and for rollback, run `deploy/bluegreen/bg-deploy.sh --restart` during off-peak hours instead of a blue-green switch.
- **Check `.env` first**: with any of the settings below, the whole control plane goes to Node after the upgrade. Separate `KIN_ROUTE_OWNER_<control plane group>=rust` settings are overridden, with a warning in the startup log.
  - `KIN_CONTROL_PLANE=node`
  - Any `KIN_ROUTE_OWNER_<GROUP>=node` (including `INFERENCE`)
  - `KIN_RUST_DATAPLANE_MODE` or `KIN_RUST_DATAPLANE_PLATFORMS` used to narrow the Rust inference platforms
- **Limitations when Node owns the control plane**:
  - These panel features are unavailable and their endpoints return 404: plugins, aggregated risk logs, live usage logs, computer specs, the computer database, progress and retry of Gemini onboarding verification, editing dynamic risk rules, manual device and session bans (unbanning still works) and key scope preview. With pure Node or a gateway without the Rust data plane, the Google AI Plan management API is unavailable too.
  - If Rust still handles Claude inference, Claude quotas in the panel update only with probes. Enable scheduled quota probes (off by default).
- **Returning to all-Rust**: remove `KIN_CONTROL_PLANE=node` and every `KIN_ROUTE_OWNER_*=node`, clear `KIN_RUST_DATAPLANE_MODE` and `KIN_RUST_DATAPLANE_PLATFORMS`, then recreate the container. A plain restart does not reread `.env`. Pure Node deployments must also remove `KIN_LEGACY_NODE` and `KIN_GATEWAY_ENABLED=0`.
- **Sync the Gemini host scripts**: on machines with a Gemini host, update `scripts/gemini-host.py` and `scripts/gemini_host_account.py` together, then restart the host. The two files depend on each other; updating only one makes startup fail.
- **Upgrading from v2.0.246**: also update `scripts/gemini-maintenance.py` and add the new `config/capacity-defaults.json`, without which the host fails to start. Accounts without individual settings switch to the default capacity for their plan; see the v2.0.247 notes.
- **Upgrading from earlier versions**: proxy egress moves to separate containers, and redaction rules must be checked first; see the v2.0.246 notes.

## 2.0.247 — 2026-12-22

## Summary

The VM and Keys pages have a new interface that makes it easier to check status and choose a scope. Default concurrency and session counts for all three platforms are now set by account plan. Read about the capacity changes below before upgrading.

## Highlights

- **VM page**: there is now a single interface. “Quick overview” is the default; press `V` for the “Detailed operations” table. Platforms switch within the page, details of each VM open in a drawer on the right, and refresh or Back returns you to the same place. Write operations were verified only with simulated data. (#4899)
- **Keys page**: when creating or editing a key, choose “All available”, specific platforms or group pools. The bottom of the window shows how many accounts and channels the key can use. The scope of existing keys does not change automatically. You can also set spending limits per time window, an expiry date and a billing group. (#4884)
- **Plan defaults**: the new “Plan defaults” section in settings controls concurrency, session seats and subagent limits by plan. Restore defaults in one click or apply them to all slots. Accounts with individual settings always keep their own values. (#4902)
- **Claude language conversion plugin**: translates the user’s Chinese message for the current turn into English before sending it to Claude. English to Chinese and conversion between Simplified and Traditional Chinese are supported too. Off by default; translation between Chinese and English requires a DeepSeek key. If translation fails, the original text is sent by default. If the original must not leave your system, change the failure policy to “Reject”. Not yet tested with real DeepSeek and Claude accounts. (#4790)

## Bug fixes

- **Healthy Codex accounts marked as degraded**: accounts are no longer considered degraded when `gpt-6.1-sol` opens a new WebSocket connection. (#4904)
- **Quota display on the VM page**: exceeded quota shows 0% instead of a negative number, and Fable quota past its reset time shows “Refresh pending”. (#4899)
- **Outdated key list after group pool changes**: the key list updates immediately after a group pool is bound or unbound. (#4884)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.247`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.56` (`payload-2026.12.22-gemini-0.6.56`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Default capacity changes**: accounts without individual settings switch to the values below right after the upgrade. Previously changed global concurrency, Claude and Google session counts and the Claude subagent limit no longer apply. Set them again under “Plan defaults” in settings.

  | Platform | Plan | Concurrency | Session seats | Subagents per session |
  |---|---|---:|---:|---:|
  | Claude | Pro, Team, Enterprise and unknown plans | 2 | 2 | 2 |
  | Claude | Max 5x | 6 | 6 | 6 |
  | Claude | Max 20x | 12 | 12 | 12 |
  | OpenAI | Plus, Business and others | 3 | unchanged | unchanged |
  | OpenAI | Pro $100 / $200 / $500 | 15 / 30 / 60 | unchanged | unchanged |
  | Google | Basic plan | 2 | 2 | unchanged |
  | Google | Pro | 3 | 3 | unchanged |
  | Google | Ultra $100 / $200 | 10 / 20 | 10 / 20 | unchanged |

- **Pay attention to session seats and subagents**: Claude session seats used to default to 5, 12 and 20, and subagents were unlimited. Google session seats used to default to 10. Google accounts with explicit concurrency keep it, but their session seats switch to the new values.
- **Sync the Gemini host files**: on machines with a Gemini host, update `scripts/gemini-host.py`, `scripts/gemini-maintenance.py` and the new `config/capacity-defaults.json` together, then restart the host. Without the new file the host fails to start.
- **Upgrading from v2.0.246**: no database migrations or other breaking changes. Blue-green upgrades are possible.
- **Upgrading from earlier versions**: run `deploy/bluegreen/bg-deploy.sh --restart` during off-peak hours instead of a blue-green switch, because proxy egress moves to separate containers. After the upgrade, confirm that all `kin-cp-egress-*` containers are running. If they fail to start, set `KIN_EGRESS_RUNTIME=process` in `.env` and recreate the control plane container. Also check the redaction rules for invalid regexes first and update `scripts/gemini_host_account.py`; see the v2.0.246 notes.

## 2.0.246 — 2026-12-22

## Summary

Personal Google unified login accounts are no longer misjudged as using an unsupported client during initialization. Redaction rules set in the panel now actually apply, and control plane restarts no longer interrupt the slots’ proxy network.

## Highlights

- **Google unified login accounts**: requests for eligibility, models and quota now include the account identifier Google requires, so accounts with an assigned project can read their plan and project directly. For one account, queries succeeded once the identifier was added; the full initialization flow has not yet been tested with real accounts. (#4898)
- **Redaction rules take effect**: custom rules, the allowlist and “Ignore case” in the panel used to be saved without working. They are now applied. When saving, an invalid regex is reported along with the rule it belongs to. (#4893)
- **Proxy egress runs independently**: in Docker Compose deployments each proxy egress is now a separate container, so restarting the control plane no longer cuts the slots’ proxy network. (#4883)
- **“Endpoint” column in logs**: the logs page shows the method and path of every request. (#4888)

## Bug fixes

- **Sessions wrongly blocked for ten minutes**: a request referring to a tool that no longer exists no longer blocks the whole session. Once the client is fixed, it can resend right away. (#4879)
- **Occasional blue-green switch failures**: a new instance that receives the switch signal just after becoming ready no longer exits. (#4880)
- **Slow VM page**: while the proxy pool is being saved, the list and diagnostics wait at most half a second, then show the previous data. (#4883)
- **Leftovers after deleting a slot**: scheduling, stickiness and group pool records are now removed too, so a slot recreated with the same ID does not inherit old state. (#4883)
- **Conflicting group pool and key changes**: simultaneous edits now report a conflict instead of overwriting each other. A failed group pool deletion no longer disconnects active sessions prematurely. (#4883)

## Internal improvements

- **Less memory allocation contention**: the all-Rust control plane may use more allocation arenas by default. This reduces waiting under high concurrency and may slightly increase memory usage. (#4879)
- **Extension points**: backend routes and frontend pages have reserved places for extensions. None are enabled and existing features are unchanged. (#4882, #4888)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.246`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.56` (`payload-2026.12.22-gemini-0.6.56`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Plan for a brief outage**: this release has no database migrations, but proxy egress moves from the control plane process to separate containers. Run `deploy/bluegreen/bg-deploy.sh --restart` during off-peak hours. Local slots using a proxy disconnect briefly and recover automatically. A blue-green switch is not recommended this time: the old instance holds the egress ports until it exits, the new egress cannot start, and scheduling to these slots may be paused.
- **Check proxy egress after upgrading**: confirm that all `kin-cp-egress-*` containers are running. If they fail to start, set `KIN_EGRESS_RUNTIME=process` in `.env` and recreate the control plane container to return to the old mode. Separate containers are already used on one production server, but the transition from the old mode has not been tested in practice.
- **Check redaction rules first**: if redaction is enabled, rules that previously did nothing will start masking content. If an invalid regex is saved, requests return `503`; fix or delete it first. Old sessions with signed thinking content return `409` when a rule matches and must be started anew.
- **Sync the host scripts**: on machines with a Gemini host, update `gemini_host_account.py` to this release and restart the Gemini host for the unified login fix to take effect.
- **Machines short on memory**: set `MALLOC_ARENA_MAX=2` in `.env` to restore the previous limit.

## 2.0.245 — 2026-12-22

## Summary

When Google account initialization fails, you can now see which step it stopped at and retry step by step. Codex accounts with only a weekly quota become available promptly once it resets, and usage is less likely to be lost during upgrades with downtime.

## Highlights

- **Google account initialization**: results of the first check, activation, waiting and recheck are recorded in order. If a step fails or times out, the email already obtained is kept. The retry endpoint has a new `single_step` parameter to run one step at a time; it is off by default and the automatic flow is unchanged. Not yet tested with real accounts. (#4877)
- **Claude model preset comparison**: model settings list the differences between current parameters and this release’s presets. Apply them one by one without a full reset. Existing settings are not changed automatically. (#4857)
- **Browser desktop**: Firefox is now available alongside Chromium, with separate logins. If one browser is blocked during account login, try the other. (#4860)
- **Slots emulating macOS**: CRAG 6.0.43 keeps your own working and memory directories as they are, so Claude Code no longer uses the wrong directory on your Linux machine. (#4876)
- **Key scope (API only)**: one key can grant access to accounts and group pools of several platforms and falls back to channels in the same pool when an account fails. The panel page is not available yet; keys created on the current page still follow the old rules. (#4853, #4881)

## Bug fixes

- **Google login finished too early**: receiving the placeholder project `default-cli-project` is no longer treated as a completed login. (#4877)
- **Slow recovery of weekly-only Codex accounts**: after the quota resets, accounts with only a weekly quota are no longer held back by an old cooldown. Quota messages list only the limits that are actually used up. (#4730)
- **Lost usage records**: during shutdown or a blue-green switch, the gateway waits for usage logs being written to reach the database. On timeout it reports how many are unconfirmed. (#4874)
- **Valid keys returned 503**: on older databases missing group pool tables, billing reconciliation no longer makes valid keys return `503`. (#4871)
- **Codex requests during switches and upgrades**: if the Codex connection drops briefly during a blue-green switch, the gateway waits for it to reconnect, reducing `502` errors. Environments still running a Node control plane update the database before restoring session bindings. (#4856, #4855)
- **Desktop clipboard**: pasting works in the first seconds after connecting and no longer lags after a period of inactivity. (#4858)
- **Fable concurrency display**: VM details no longer show the obsolete “Concurrency 0/4”. Use the number of simultaneous requests instead. (#4878)

## Internal improvements

- **Gateway stack usage**: handling requests uses less stack space, and debug builds no longer overflow the stack in tests. (#4869)

## Component versions and default architecture

| Component | Version and defaults |
|---|---|
| vm2api | `v2.0.245`, all-Rust panel by default, Rust data plane for all platforms |
| CRAG | `6.0.43` (`payload-2026.12.22-crag-6.0.43`) |
| CRAGGemini | `0.6.55` (`payload-2026.12.22-gemini-0.6.55`) |
| Codex kernel | `0.5.25` (`payload-2026.12.22-codex-kernel-0.5.25`) |
| Claude Code | `2.1.354` |
| AGY | `1.6.0` (`AGY_SUPPORTED` updated to match) |

## Upgrade notes

- **Brief outage required**: this release adds database migration `061_key_resource_scope.sql`. Zero-downtime blue-green upgrades are not possible; run `deploy/bluegreen/bg-deploy.sh --restart`.
- **Sync the host scripts**: on machines with a Gemini host, update `gemini-host.py` and `gemini_host_account.py` to this release together. Only then do the new initialization records and step-by-step retry take effect.
- **CRAG kernel**: after the upgrade the default CRAG package on the host is automatically replaced with `6.0.43`, even on machines manually rolled back to `6.0.42`. For existing slots, check the version on the kernel management page. Keys are unchanged.
- **Browser desktop**: Firefox and the clipboard fix become available after the desktop image is published and the desktop container is recreated.
- **Check keys before rolling back**: keys created under the new rules with a restricted scope or group pools are rejected by the old version. If the risk fallback pool contains an enabled API channel, all other new-rule keys stop working too. Old-rule keys and image-only keys are unaffected.
- **Temporarily more database queries**: the key authentication cache format has changed, so it is reloaded from the database after the upgrade.
- **Occasional save conflicts**: saving risk fallback settings and keys at the same time may report a conflict once. Retry.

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

