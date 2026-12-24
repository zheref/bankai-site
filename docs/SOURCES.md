# Sources

Every command, version, count, name and factual claim the site shows, with where it was read. `sources.json` holds the **build pins**: what `scripts/sources/fetch.mjs` checks out and the collector reads. For hatsu, nen and the handbooks, `.github/workflows/sources-refresh.yml` proposes each newer published release as a proved repin pull request, so **build-time** values follow every release the maintainer merges. The commits below are a different claim: the ones the hand-written **copy** was verified against, by hand, on 2026-11-04. They do not move with a release repin, and copy is only as current as its last hand verification. Values marked **build-time** are read by `scripts/sources/collect.mjs` on every build and never typed into a page; values marked **copy** are hand-written from the cited source; values marked **unverified** could not be confirmed in the repositories and are listed for Sergio.

| Repository | Commit | Version read | From |
|---|---|---|---|
| zheref/hatsu | `3c582c18a4a74119b748c76fbf2aa8ca275ef776` (origin/main) | plugin `0.159.0` | `.claude-plugin/plugin.json` |
| zheref/nen | `d7a720ddcd5c482da8ab2f40ce678a51828cb7a8` (origin/main) | `0.29.0`, latest tag `v0.29.0` | `package.json`; `git describe --tags --abbrev=0` in the checkout, refused when it disagrees with `sources.json` |
| zheref/bankai-handbooks | `39b8e06d3c662977794a0bfb5c8ced48a18b91ab` (origin/main) | `v0.13` | `handbooks/VERSION` |

## Build-time reads (collector)

| What the site shows | Read from |
|---|---|
| Hatsu version, name, description | hatsu `.claude-plugin/plugin.json` |
| The 18 agents and their order | hatsu `.claude-plugin/plugin.json` → `agents[]`; each `claude/agents/<name>.md` frontmatter (`description`, `model`) |
| The 66 skills | hatsu `claude/skills/*/SKILL.md` frontmatter (`name`, `description`) |
| Per skill: what it does, steps · calls, called by, group | hatsu `README.md` § *The skills*, the five tables (Session and host · The turn loop · The PR side · Issues, backlog and reports · Release, consumers and canon). `okiro` has no README row and is shown from its frontmatter only |
| Per skill: prerequisites, what runs | hatsu `README.md` § *Workflows*, rows whose *Start it* names the skill |
| Kurapika's six modes, lane, where work stops | hatsu `README.md` § *The roster* → *Lifecycle personas* (older pins used *Kurapika, the lead persona*) |
| Independents: discipline, raised by, standing | hatsu `README.md` § *The roster* tables |
| Quick start rows per surface (install, open a session, a request, push, review, update) | hatsu `README.md` § *Quickstart* |
| Install and usage snippets per surface | hatsu `docs/using/claude-code.md`, `codex.md`, `cursor.md`, `antigravity.md` § 2 *Setup* (first code block) and § 3 *Usage* (first code block) |
| The gates table (G1, G1-M, G2, G3, G4, G5, clauses, delegability) | hatsu `README.md` § *The gates* |
| Model tiers per surface | hatsu `README.md` § *Models and surfaces* |
| The phases only a human calls | hatsu `docs/WORKFLOW.md` § 4 table |
| Run profiles (fast, standard, thorough) | hatsu `docs/WORKFLOW.md` § `profile` table |
| Configuration files | hatsu `docs/config/README.md` § *The files* |
| Nen pin: `dependency.minimum` 0.28, `pinned_ref` v0.28.0, bootstrap URL and script digest | hatsu `nen/contract.json` |
| Nen bootstrap command at the pinned ref | nen `README.md` § *Install*, with the ref substituted from hatsu's pin (the README prints the latest tag, `v0.29.0`, shown separately) |
| Nen "Try it" block | nen `README.md` § *Try it* |
| The 177 verbs, families, purpose, reads, `--json` | nen `docs/USAGE.md` § *Verb index* |
| Handbook families and prefixes | bankai-handbooks `README.md` first table |
| Generated handbooks reference (rule families, per-stack rule files, stack matrix, port pairs, `MIGRATION.md`, `docs/PUBLIC-REDACTION.md`) | bankai-handbooks `CONSTITUTION.md`, `CONVENTIONS.md`, `MIGRATION.md`, `docs/PUBLIC-REDACTION.md`, `handbooks/*.md`, `handbooks/spec/*.md`, `handbooks/stacks/*/*.md`, `handbooks/stacks/*/rules/*.md`, `handbooks/ports/*.md` |
| UX rules UX-1…UX-13 | bankai-handbooks `handbooks/ux-baseline.md` |
| Changelog sections | each repository's `CHANGELOG.md`, the latest 12 `##` sections with a version in the heading |

Internal codenames inside repository prose are replaced by the configured Cloud tier label; `src/data/generated/report.json` lists every replacement by field and term, so the count is read there, never typed here.

## Copy (hand-written, cited)

| Claim | Source |
|---|---|
| Tagline, subhead, CTAs, problem, "How it works" parts, Coming later lines, proof points, FAQ answers | Craft: *Bankai · Brand Positioning (EN)*, transcribed to `src/brand/positioning.md`; every string in `src/i18n/en.json` cites its section |
| Hero one-line promise "Agentic delivery that stops at your gates" | Positioning doc, tagline option 7, named by the build prompt |
| 60+ skills, 17 agents | Positioning doc (verified by Laxus, 2026-11-04) and the live counts above |
| Tokens, fonts, marks, geometry, legal lines, light-mode disclaimer grey #5F6876 | Craft: *Bankai · Logo Concepts* → *Build spec (source of truth)*, and the brand asset package README (2026-11-04) |
| Hero terminal commands | hatsu `docs/using/claude-code.md` § 3 (`/kurapika <request>` with the doc's example request, shortened to one line; `/hatsu:aka`; `/hatsu:mukai`), `README.md` § *Workflows* (`en on <CODE>#<N>` with the README's `HA#12` example) |
| Hero terminal step lines | hatsu `README.md` § *How a request flows* and the skill tables (`breath → rasengan → kokusen → amaterasu → spiritual-message → jutaisho`; `gyo → squash unpushed → ao → gyo → push`; `murasaki → hanten → kokusen → kotoamatsukami → byakugan → shibari → landing report`; `sharingan → observe CI and the current-head round`). The output lines are summaries of those steps, not captured tool output |
| SDLC stages and the skills under each | the build prompt's stage list (2026-11-04); availability computed from the skill directories present |
| Stage card descriptions, architecture layer details, quick start lead, OSS table rows, support, services, FAQ "How do I update?" | hatsu `README.md` and `docs/using/`, paraphrased; flagged `review: true` in `src/i18n/en.json` |
| Agent aliases; skill aliases marked `D4` | Craft build-prompt document § D4 (skill and agent names: keep or alias) |
| Skill aliases marked `derived` | the site's reading of the README *Meaning* column; open for review |
| Gate per skill (`gate` in names.json) | hatsu `README.md` § *The gates*, § *Workflows*, § *The skills* and the agent and skill files; editorial, open for review |
| Services: ValleIA setup 2,500–7,500 USD, care plan 500–1,500 USD per month, all TBD | the build prompt and Craft § F (Sergio, 2026-11-04) |
| Pricing frame (Solo 19, Team 15 per dev min 5 or 49 per repo, Enterprise custom, public repos free, trial TBD) | the build prompt and Craft § E5/F; all TBD |
| Credentials rule (maintainer's subscriptions for internal use only; customers bring their own key) | the build prompt and Craft § F |
| GitHub Sponsors URL | the build prompt (`https://github.com/sponsors/zheref`) |
| Disclaimer, full and short | the build prompt, the Build spec and the asset README (identical wording) |

### Pending sources

The Hatsu v1.0.3 roster includes book. It renders as a published skill and carries no pending marker. All ten first-batch guides were checked against their pinned SKILL.md files. Seven parser calls were replayed with Nen v1.0.0, including the nested izanagi call from the en guide. The [second guide batch](https://github.com/zheref/bankai-site/pull/38) completed the 63 guides. The [unit tests](../tests/unit/skill-pages.test.tsx) verify that every cited source line is nonblank and follows the closing frontmatter delimiter. The [production build test](../tests/build/pricing-hidden.test.ts) verifies all 72 citation URLs emitted at the current pin, including their commit and line number.

A names.json pendingSource value is the URL of one specific zheref/hatsu pull request; the marked entry must be absent from the pinned source and must not render anywhere (pages, cards, nav, search, sitemap); when the pin later contains the skill the marker is removed in that repin PR; if that upstream PR closes unmerged or the skill ships under another name, drop the entry in the next bankai-site PR.

### Nen v0.31.0 copy verification — 2026-11-25

These citations cover the new release notes only; the 2026-11-04 verification table above remains a historical record.

| Claim | Source |
|---|---|
| `nen-reference.mdx`: the 0.31 floor; prompt receipts and `--prompt-gate`; Expo detection; label dry-run suffixes and `--ref`; sixth-stop JSON fields and slot release; delta-ledger compatibility; Codex's 32,768-byte refusal | [Nen v0.31.0 release, Breaking / consumer notes](https://github.com/zheref/nen/releases/tag/v0.31.0), checked against [CHANGELOG.md at the tag commit](https://github.com/zheref/nen/blob/a9b41c756d0b7e090c79df8d389bd95a2d8d7a3a/CHANGELOG.md) |
| `getting-started.mdx`: mirror generate/check exit 2 above 32,768 UTF-8 bytes, split source instructions, unchanged limit and no partial mirror | Same release's consumer note for [nen #641](https://github.com/zheref/nen/issues/641) |
| `getting-started.mdx`: Hatsu's own Nen pin remains separate; its 0.31 adoption and instruction split require a later published Hatsu release | The release's repin note; [Hatsu's pinned contract](https://github.com/zheref/hatsu/blob/274934de01c65df39b12d2d8fd05fb13104e458b/nen/contract.json); [bankai-site #11, AC-3](https://github.com/zheref/bankai-site/issues/11) |

### Hatsu v0.188.8 copy verification — 2026-12-02

These citations update the live migration and landing copy; the dated verification records above remain historical.

| Claim | Source |
|---|---|
| Kido rename without an alias, typed invocation, first-anchored ruling text, unchanged port configuration, handbooks residue and consumer rollback | [Hatsu v0.188.8 release, Breaking / Consumer impact](https://github.com/zheref/hatsu/releases/tag/v0.188.8), checked against [kido at the tag commit](https://github.com/zheref/hatsu/blob/f84ce4702cee99921c7e43d50483c0c9699bb53f/claude/skills/kido/SKILL.md) |
| Nen 0.31 floor and pin, Codex source split, seven bare calls, local preview, collapsed Delivery ledger and resume records | Same release's Consumer impact / Added / Changed / Fixed sections; [pinned contract](https://github.com/zheref/hatsu/blob/f84ce4702cee99921c7e43d50483c0c9699bb53f/nen/contract.json) |
| Merge-prompt receipts bind effort, PR, head and gate; attention markers alone do not free a slot; idle callers pass the actual prompt gate | [en prompt receipt](https://github.com/zheref/hatsu/blob/f84ce4702cee99921c7e43d50483c0c9699bb53f/claude/skills/en/SKILL.md), [futon slot accounting](https://github.com/zheref/hatsu/blob/f84ce4702cee99921c7e43d50483c0c9699bb53f/claude/skills/futon/SKILL.md), [Nen v0.31.0](https://github.com/zheref/nen/releases/tag/v0.31.0) |
| Landing caption and FAQ: prompt receipts, generated-file ownership, current upgrade and kido migration | Release sources in each changed `en.json` entry, checked against `src/brand/positioning.md`. Minimum editorial copy retains `review: true` for maintainer wording review; the technical claims have been verified. |

### Nen v1.0.0 copy verification — 2026-12-04

These citations cover the Nen v1.0.0 docs and landing FAQ updates; the dated Hatsu v0.188.8 and earlier verification tables above remain historical records and Hatsu's own `0.31` / `v0.31.0` contract citations remain unchanged.

| Claim | Source |
|---|---|
| `nen-reference.mdx`: 1.0 compatibility floor and 0.x/`/v0.x` refusal; `/v1` schema and contract IDs (and retired `issue.edit-body`/`wc.catch-up` IDs without aliases); `nen/gates.json` two-step `"$schema": "nen.gates/v1"` beside `"version": 1`; Git 2.45+ for `tag cut` and post-cut `release preflight --expect-tag-at` vs Git 2.44+ for `release compare`, `wc ahead` and PR worktree dry runs; `nen tag cut --previous-tag` required in both modes; breaking verbs (`wc catch-up --trailer`, `wc squash`, empty `--line`, `direct` registry validation, stdout unsupported seats); 1.0 major-only breaking stability; 14-of-78 changelog excerpt measure | [Nen v1.0.0 release](https://github.com/zheref/nen/releases/tag/v1.0.0), checked against [CHANGELOG.md](https://github.com/zheref/nen/blob/07024648bb3109c5dfbb59d820071a0f25b6e4a1/CHANGELOG.md), [README.md](https://github.com/zheref/nen/blob/07024648bb3109c5dfbb59d820071a0f25b6e4a1/README.md) and [docs/USAGE.md](https://github.com/zheref/nen/blob/07024648bb3109c5dfbb59d820071a0f25b6e4a1/docs/USAGE.md) at the tag commit `07024648bb3109c5dfbb59d820071a0f25b6e4a1`; excerpt measured after `scripts/sources/collect.mjs` |
| `nen-reference.mdx`: `nen surface marker` read-only `--file` and `--under --surface` inspection, no nested-symlink traversal, retired Antigravity markers distinguishable (`generated: false`, exit 1); Hatsu v0.188.8 has not switched to this verb | [docs/USAGE.md § `nen surface marker`](https://github.com/zheref/nen/blob/07024648bb3109c5dfbb59d820071a0f25b6e4a1/docs/USAGE.md#nen-surface-marker); [nen #695](https://github.com/zheref/nen/pull/695); [Hatsu v0.188.8 release](https://github.com/zheref/hatsu/releases/tag/v0.188.8) |
| `getting-started.mdx` and `concepts.mdx`: Nen v1.0.0 upgrade note, two-step `nen/gates.json` and `/v1` repin sequence, and warning that a 1.0 binary refuses Hatsu v0.188.8's still-pinned `0.31` / `v0.31.0` contract until a later published Hatsu release moves its pin | [docs/USAGE.md § Upgrading a consumer to Nen 1.0](https://github.com/zheref/nen/blob/07024648bb3109c5dfbb59d820071a0f25b6e4a1/docs/USAGE.md#upgrading-a-consumer-to-nen-10); [CHANGELOG.md](https://github.com/zheref/nen/blob/07024648bb3109c5dfbb59d820071a0f25b6e4a1/CHANGELOG.md); [Hatsu v0.188.8 pinned contract](https://github.com/zheref/hatsu/blob/f84ce4702cee99921c7e43d50483c0c9699bb53f/nen/contract.json) |
| `src/i18n/en.json` `faq.items.update`: Nen v1.0.0 is the latest published CLI, a 1.0 binary refuses 0.x pins, and Hatsu v0.188.8 still pins `0.31` until a later published Hatsu release | [Nen v1.0.0 Breaking / consumer notes](https://github.com/zheref/nen/releases/tag/v1.0.0), [Hatsu v0.188.8](https://github.com/zheref/hatsu/releases/tag/v0.188.8), and `src/brand/positioning.md`. Retains `review: true` for maintainer wording review; technical claims verified. |

## Unverified in the repositories

- **ValleIA's site URL**: not in any repository or document read; `site.config.ts` → `services.providerUrl` is unset and the section renders a TBD badge instead of a link. The contact CTA points at the maintainer's GitHub profile until a route is decided.
- **A waitlist URL** for the Cloud tier teaser: unset; the teaser renders "A waitlist opens later" instead of a form.
- **Trial length** for the Cloud tier: TBD, rendered as `—`.
- **The custom domain** bankai.zheref.dev: GitHub Pages hosts the site (`.github/workflows/pages.yml`, the `github-pages` deploy target); until the domain's DNS record and the Pages custom-domain setting exist, it is served at https://zheref.github.io/bankai-site/.
- **"Hosted, autonomous runs in your org, GitHub App agents, managed or self-hosted runners"** as the Cloud tier's rows: from the build prompt; no public repository describes the tier.
- **The stage list** (which skills belong to which SDLC stage): the build prompt's grouping; the hatsu README groups skills by call site, not by SDLC stage.

## Release content proposals

Use the [per-release docs and marketing checklist](RELEASE-CONTENT.md) for each published nen or Hatsu release, including the manual breaking-change, rename and marketing review.

`source-released` repository dispatches start the release refresh immediately. Sender workflows and their
scoped dispatch credentials live in the source repositories; a daily 03:23 UTC fallback and manual dispatch
also discover published releases. Set the repository variable `SOURCE_RELEASE_ACTOR` to the exact sender
App actor (a finite comma-separated list if needed, never `*`); the pinned author action rejects other bots.
The upstream sender issues own App provisioning. Event payloads never supply shell commands or override source pins.

The refresh plans missing skill/agent names and handwritten pages whose upstream dependencies changed,
with added changelog text as evidence. Generated-only changes use the pin-only path. An authoring job runs
only for a nonempty content plan, with a read-only repository token and either the maintainer-provisioned
`ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN`. It cannot publish. The pinned Claude action gets 30 turns;
its notes explain each changed page and cite the release entry, or explain why an inspected page stays correct.

The author job uploads raw content files and notes; no local script runs after the model.
A fresh read-only proof job reconstructs and validates the content bundle using the base's code, then runs source fetch,
unit tests and the build suite. The dependency-free landing job validates again, commits pins and authored
content separately, and updates the existing proposal branch. Only `src/data/names.json` and existing
`src/content/docs/*.mdx` pages are admitted; traversal, symlinks, binaries, executable files, oversized
bundles and missing names/dispositions are refused. Curated `src/data/skill-guides/*.json` files impacted by a `SKILL.md` release change are recorded in `content-plan.json` under `skillGuides` for manual review; automated workflow authoring does not mutate them. Only the maintainer merges; the normal quality and
Nen lanes still run on the proposal branch. Both proof and landing read the original detect/author
artifacts in separate directories; the build runner forwards no publication bytes. Authored pages are
restricted to inert prose: metadata, static component lines and link-bearing lines stay byte-identical.
New JSX, expressions, ESM, code fences and ambiguous escapes are rejected before any build. More complex
page changes require a separately reviewed manual edit.

A failed authoring/proof attempt leaves no proposal. Timeouts, cancellations and partial landing failures
also hold retries, preventing another paid author job merely to repair PR creation or dispatch. Subsequent automatic runs hold the same pins at the
same base using the failed run's `prepared-sources` artifact, retained for 90 days (subject to repository
retention policy). They cite that run rather than repeatedly spend authoring or fail. A manual dispatch
retries after credentials/content are repaired; a new base or new release also permits a new attempt.
After artifact expiry or deletion, an automatic retry can occur. The failed run names the planned content
still owed. No model credential is needed on the pin-only path.

The reference links to the Hatsu roster, workflow and process rulebooks under `docs/` at the collected Hatsu commit. The handbooks and Hatsu source pins move independently.

The reference page uses editorial labels for navigation, search, page descriptions and links. Stack labels and rule prefixes summarize the first family table in the pinned handbooks README and each stack’s architecture guide. The short descriptions of MIGRATION, PUBLIC-REDACTION and the handbook indexes summarize those files at the same commit. The three Hatsu link descriptions summarize the opening sections of its roster, workflow and process documents at the plugin commit. The full handbook text comes from the pinned Markdown files.

## Hatsu 1.x · 2026-12-06

The [published release](https://github.com/zheref/hatsu/releases/tag/v1.0.3) supplies the version, changelog and skill roster. Its [dependency declaration](https://github.com/zheref/hatsu/blob/2b6901ab764e08aaab697a81b9461ad692ff9d25/nen/contract.json) supplies the exact bootstrap build and minimum. The separately reviewed [upgrade guide](https://github.com/zheref/hatsu/blob/c6d91fdbb660b67c2aa0fb1ebd46b9187040c1b4/docs/UPGRADING-TO-1.md) documents migration, shared machines, compatibility and rollback. [Hatsu PR #660](https://github.com/zheref/hatsu/pull/660) merged that guide after v1.0.3 was published. Its merge commit is the authority for this hand-written advice. The guide shipped after v1.0.3 and is present in v1.0.4. It remains a manually cited document because `docs/UPGRADING-TO-1.md` is outside the collector’s allowlist. The build continues to use only the published release for software, versions and generated content.

### Stable sources for Hatsu v1.0.4 and Nen v1.1.0 · 2026-12-06

The [Hatsu release notes](https://github.com/zheref/hatsu/blob/c66bf80605d50f3972e73259f6f0579e524262a1/CHANGELOG.md), [dependency declaration](https://github.com/zheref/hatsu/blob/c66bf80605d50f3972e73259f6f0579e524262a1/nen/contract.json) and [upgrade guide](https://github.com/zheref/hatsu/blob/c66bf80605d50f3972e73259f6f0579e524262a1/docs/UPGRADING-TO-1.md) cover the installation pin, compatible minimum and workflow changes. The release changes the ao and tenkai source files. Their cited example lines still match. Tenkai’s guide now explains the need to review the workflow itself.

The [Nen release notes](https://github.com/zheref/nen/blob/d907a6a61d16c298e96c6abbd91d39d27590169f/CHANGELOG.md) cover the Git 2.45 requirement, report desk and review checks. The initial 1.0 migration remains a two-step change for 0.x consumers.

## Display names and recommendations (2026-12-07)

The [desktop rename](https://forum.cursor.com/t/cursor-is-now-grok-build/179623) changes the quickstart label. The adapter ID and install snippets still come from Hatsu. The Antigravity column and FAQ use Bankai’s tier choices for [Gemini 4](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-builders-projects/) and retain Flash for economy. These recommendations precede the [Hatsu model update](https://github.com/zheref/hatsu/pull/669). The pinned release supplies the other columns and the reference material. The handbook renderer updates the desktop name in surface lists while preserving commands, check names and release history.

### Nen v1.2.0 reference · 2026-12-08

The [release notes at the pinned commit](https://github.com/zheref/nen/blob/dcd107161a2d0f47498d49222d14e30236abfc8f/CHANGELOG.md) document the unchanged 1.0 compatibility floor, Antigravity persona keys and mirror validation exit code in `nen-reference.mdx`. The installation instructions for published Hatsu v1.0.4 retain its own Nen v1.1.0 pin.

### Model matrix

The homepage FAQ links to the tier guide. Each tier uses the provider markers,
bold display names and code-formatted input aliases from Hatsu's Direct matrix.
The four role descriptions follow the pinned README. The model snapshot can
advance ahead of a plugin release. Its source link always identifies its commit.

Run `node scripts/sources/model-matrix.mjs <hatsu-checkout> <full-commit-sha>`
when updating the model map. Review `src/data/model-matrix.json` alongside
`contracts/direct.registry.json` and `nen/workflow.json` at that revision.
Repeated aliases reuse their model. Economy-only names are stated explicitly
in the extractor because Direct has no corresponding snapshot rows.

### Hatsu v1.6.0 copy verification — 2026-12-24

These citations cover the lifecycle-persona landing and docs. Nen stays pinned at published `v1.2.1`. Handbooks stay pinned at `v0.14.0`. Hatsu's `CHANGELOG.md` at this tag still tops out at `v1.1.4`, so the v1.6.0 notes are handwritten from the GitHub release.

| Claim | Source |
|---|---|
| Pin `v1.6.0` at `19cd1003cd72a656b57903ca108daec544e8903c`; three personas; `jajanken` needs no mode flip; Killua-only local trunk merge; reserved work-mode names; spawned sessions never inherit Gon | [Hatsu v1.6.0 release](https://github.com/zheref/hatsu/releases/tag/v1.6.0) |
| Missing `lifecycle.mode` defaults to `production`; per-skill persona behaviour matrix; graduation is the maintainer's call | [docs/PROCESS.md § Project-lifecycle work modes](https://github.com/zheref/hatsu/blob/19cd1003cd72a656b57903ca108daec544e8903c/docs/PROCESS.md) |
| Gon, Killua and Kurapika profiles, rewritten in the site's own words | [docs/personas/gon.md](https://github.com/zheref/hatsu/blob/19cd1003cd72a656b57903ca108daec544e8903c/docs/personas/gon.md), [killua.md](https://github.com/zheref/hatsu/blob/19cd1003cd72a656b57903ca108daec544e8903c/docs/personas/killua.md), [kurapika.md](https://github.com/zheref/hatsu/blob/19cd1003cd72a656b57903ca108daec544e8903c/docs/personas/kurapika.md) |
| Bankai IDE Canon: Grok Build IDE mode with `grok-build --classic` first and `cursor --classic` fallback warning | [docs/BANKAI-IDE-CANON.md](https://github.com/zheref/hatsu/blob/19cd1003cd72a656b57903ca108daec544e8903c/docs/BANKAI-IDE-CANON.md) |
| `lifecycle.mode` values and `production` default; `nen schema check` tolerates the block | [docs/config/workflow.json.md § lifecycle](https://github.com/zheref/hatsu/blob/19cd1003cd72a656b57903ca108daec544e8903c/docs/config/workflow.json.md) |
| Published Nen v1.2.1 has no `debug` or `wc merge` verb; Hatsu documents IDE-canon and `git merge --no-ff` fallbacks | Nen v1.2.1 `docs/USAGE.md` verb index; Hatsu `claude/skills/mangekyo/SKILL.md` and `godspeed/SKILL.md` Residue |
| Landing versions and FAQ: production merge stays the maintainer's; Killua may merge locally onto trunk and pushes only on explicit yes | Same release and PROCESS section; `src/i18n/en.json` `faq.items.merge` retains `review: true` |
