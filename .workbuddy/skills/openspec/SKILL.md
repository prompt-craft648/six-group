---
name: openspec
description: 本项目（yudao-mall-uniapp，shopro 芋道商城）的 OpenSpec 规范驱动开发技能，采用"计划自动→人工确认→执行自动→人工验证→人工发起归档"模型。触发条件：① 用户提出任何开发需求——新增功能、修改行为、修 BUG、重构、技术调整——自动跑完计划阶段（理解需求→建变更→一气呵成生成 proposal/specs/design/tasks 四工件→校验），产出"方案确认卡"（含摘要与工件文件）后停下等人工确认【停点①】；用户确认后自动完成执行阶段（apply 逐条实施→校验）并停下等人工验证【停点②】；用户验证通过并明确发起归档时，才执行 archive 收尾合并【停点③，人工发起】。仅在遇阻（任务超 spec、校验失败、设计需回改）时提前停下报告。② 用户提到 openspec、提案、变更、规范驱动、SDD、delta spec、归档、/opsx 等词。③ 用户问"系统现在是什么行为/当初为什么这么设计"时，读 openspec/specs 主规范回答。例外：纯文档 typo、配置微调等一眼可验证的小改动可直接做，但业务行为变更一律走本技能。
---

# OpenSpec 规范驱动开发（本项目）

> 依据：Fission-AI/OpenSpec v1.10.0（本机已全局安装）；官方 `.agents/skills/openspec-*` 六个工作流全文已随清理移除，需要时可用 `openspec init --tools agents --language zh` 重新生成
> 理念：**先约定，后编码（Agree before you build）** —— 需求落成可版本化、可审阅的 Markdown 工件，人和 AI 对齐后再动手。
> 自动边界：**计划全自动 → 确认卡【停点①】→ 执行全自动 → 待验证【停点②】→ 归档由人工发起【停点③】**。三个停点之外不中途打断用户，除非需求实质歧义或执行遇阻。

## 0. 环境事实（已就绪，勿重复初始化）

- CLI：`openspec` v1.10.0 已全局安装（npm 包 `@fission-ai/openspec`；升级用 `npm install -g @fission-ai/openspec@latest`，新版要求 Node ≥ 22.12，本项目满足）。
- 项目已执行 `openspec init --tools agents --language zh`：
  - `openspec/specs/` —— 规范主库（真相源，描述系统**当前**行为，只在归档合并时改动）；
  - `openspec/changes/` —— 变更工作台（每次变更一个文件夹，含四个工件）；
  - `openspec/config.yaml` —— 已填好本项目技术栈 context 与工件 rules；
  - `.agents/skills/openspec-*` —— 官方六个工作流权威全文的安装位置；本仓库未纳入版本管理，如需可随时 `openspec init --tools agents --language zh` 重新生成。
- 遥测提示属噪音；如需关闭：`openspec config set telemetry.enabled false`。

## 1. 意图路由（先判断用户要什么，再选动作）

| 用户意图（示例） | 动作 | 前置条件 |
|---|---|---|
| "我想加个 XX 功能" / "修一下 XX BUG" / "把 XX 改成 YY" | **走主线**：自动计划（§3.1）→ 确认卡【停点①】（§3.2）→ 确认后自动执行（§3.3）→ 待验证【停点②】（§3.4）→ 人工发起归档（§3.5） | 无 |
| 需求还比较模糊，想先讨论清楚方案 | **explore**（§3.6）讨论，落档后回到主线 | 无 |
| "方案要改一下 / 设计换成了 Z"（确认卡阶段） | **update**（§3.6）修订工件后重出确认卡 | 该变更已存在 |
| "验证通过，归档吧 / 收尾 / 完成" | **archive**（§3.5，人工发起） | 执行完成且已验证 |
| "把规范合并回主库（但先不归档）" | **sync**（§3.6） | 变更有 delta specs |
| "现在系统是什么行为 / 有哪些规范" | 读 `openspec/specs/` 或 `openspec list --specs`、`openspec show <capability>` | — |

> 主线即"计划→确认→执行→验证→归档"五段，是默认路径；explore/update/sync 是辅助动作，按需穿插。

## 2. 核心模型（30 秒速览）

一次变更（change）= `openspec/changes/<名称>/` 里的四个工件：

```
proposal.md   为什么做、改什么、影响范围（给人审查用）
specs/        Delta Specs —— 只写这次"改了什么"（ADDED/MODIFIED/REMOVED/RENAMED）
design.md     技术方案与关键决策（可按条件省略）
tasks.md      带复选框的实施清单（按页面/接口/状态分组）
```

依赖是**使能器不是门控**：proposal → (specs, design) → tasks 构成 DAG，但可以先写 specs 再补 design，跳过条件性工件也行。工件三态（BLOCKED/READY/DONE）只看**文件在不在磁盘上**。

闭环：**propose（规划）→ apply（实施）→ archive（归档合并）**。归档时 delta 合并回主规范，主库随变更一次次长出来。

## 3. 主线工作流

### 3.0 总览与自动边界

```
用户需求
   │
   ▼  【自动·计划阶段】（§3.1）一气呵成，不中途停顿
   理解需求 ──(实质歧义就先问一次)──▶ new change
        ▼
   逐个生成 proposal → specs → design → tasks
        ▼
   openspec validate "<name>"
   │
   ▼  【停点①·人工确认】（§3.2）方案确认卡：摘要 + 工件文件
   ──────────── 等用户确认 ────────────
   │ 改方案                │ 确认
   ▼ update                ▼
  重出确认卡      【自动·执行阶段】（§3.3）apply 逐条实施 + validate
                 ▼
                 【停点②·人工验证】（§3.4）停下，汇报实施情况
                 ──── 等用户验证实施结果 ────
                 │ 有问题            │ 验证通过且用户发起归档
                 ▼ 修/回 update       ▼
               修复         【归档·人工发起】（§3.5）
                          openspec archive "<name>" -y
                          （sync + 合并主规范 + 移动）
                          ▼
                          汇报：归档路径 / 主规范更新
```

**自动边界（硬性）**：

- 计划阶段不逐步问用户——四工件一次性产出，只在需求有影响范围/兼容性/验收标准的**实质歧义**时问**一次**，小细节做合理假设并记入工件。
- **三个停点必须等人**，其余不中途打断：
  - **停点① 方案确认卡**（§3.2）：用户不确认，不得进入执行、不得写业务代码；
  - **停点② 实施待验证**（§3.4）：apply 完成即停下，等用户验证实施结果，**不自动归档**；
  - **停点③ 归档**（§3.5）：必须由用户明确发起（"归档/收尾/完成"），不自动触发。
- 执行阶段（§3.3）确认后自动跑完 apply + validate，仅以下**中断条件**提前停下报告：① 某任务需超出 spec 的工作量（显式报告新增范围等确认）；② validate 失败且修不掉；③ 发现设计问题需回改工件（转 update）；④ 代码层遇阻（依赖缺失、编译不过等）。

### 3.1 自动·计划阶段（propose，一气呵成）

触发：用户提出开发需求（且无活跃变更待确认）时自动进入，无需用户说"开始 propose"。

1. **理解需求**：从用户描述推导 kebab-case 变更名（动词+对象，如 `add-device-binding`、`fix-login-redirect`，禁用 `updates`/`wip`）。仅当存在影响范围/兼容性/验收标准的**实质歧义**时，先问一次用户（开放式，不给预设选项）；否则做合理假设并记入工件，**不打断**。
2. **建变更**：`openspec new change "<name>"`（绝不手工建目录）。
3. **取状态**：`openspec status --change "<name>" --json` → 取 `applyRequires`、`artifacts`（含 `requires` 依赖边）、`changeRoot`、`artifactPaths`。
4. **逐个生成工件**（按依赖顺序，全自动循环）：
   - 每个工件先 `openspec instructions <artifact-id> --change "<name>" --json` 拿 `template`/`instruction`/`resolvedOutputPath`/`dependencies`；从磁盘重读已完成依赖工件（用户可能改过），按 `template` 写到 `resolvedOutputPath`；specs 路径是 glob（`specs/**/*.md`），按 capability 路径选具体文件。
   - `context`/`rules` 是约束，**不要**抄进工件。工件正文中文，结构标题与 RFC 2119 关键词英文。
   - **必需集** = `applyRequires` 沿 `requires` 边递归闭包（spec-driven 下即四个工件全量）。status 只看文件存在（tasks 提前写会假性 done），用依赖边判断真实进度。`design.md` 条件性可省（须在确认卡注明）；specs 只能因 `.openspec.yaml` 声明 `skip_specs: true` 跳过。
   - 每写完一个工件 re-run status，直到必需集全部 done/skipped。
5. **校验**：`openspec validate "<name>" --strict`。失败就按报错修工件，修好再校验；修不掉才停下报告。
6. **产出确认卡**（§3.2）并停下——**同一轮回复里不得开始写业务代码**。

### 3.2 停点① · 方案确认卡（人工确认）

计划阶段产出后，**必须**输出以下确认卡并停下等用户确认。确认卡要让用户无需打开终端就能审阅方案：

**输出格式（严格遵守）**：

```
## 方案确认卡：<变更名>

**目标**：<一句话说清这次变更做什么、解决什么问题>
**影响范围**：<受影响的 pages/* 页面目录 / sheep/api 模块 / sheep/store / 平台差异等>

### 能力点（spec 变更）
- 新增 capability：`<capability-path>` —— <简介>
- 修改 capability：`<capability-path>` —— <改了什么>
（若无 spec 变更，注明 skip_specs 及理由）

### 任务概要（tasks.md，共 N 条）
- 页面/组件：<条数> 条 —— <概述>
- 接口/数据：<条数> 条 —— <概述>
- 状态/校验：<条数> 条 —— <概述>

### 工件文件（请审阅）
- proposal.md：<绝对路径>
- specs/<capability>/spec.md：<绝对路径>
- design.md：<绝对路径 或 "本次省略：纯行为变更无设计取舍">
- tasks.md：<绝对路径>
```

**配套动作**：

- 调用 `present_files` 把上述工件文件的绝对路径呈现出来（让用户在面板里直接点开查看）；design 省略时只呈现其余三个。
- 末尾固定提示语：
  > 请审阅以上方案。**确认无误回复"确认/开始"，我将自动完成实施并停下等你验证；如需调整，请说明改动要点（我会走 update 修订后重新出确认卡）。**

**流转**：用户确认 → 进 §3.3 自动执行；用户要改 → 进 §3.6 update 修订后重出本卡。

### 3.3 自动·执行阶段（apply，完成后停下等验证）

触发：用户在停点①确认后**自动执行**，不逐步停顿；apply 完成后**必须停下**进停点②，不归档。

1. **取实施上下文**：`openspec instructions apply --change "<name>" --json` → 读 `contextFiles` 全部工件、进度、任务清单。state 为 `blocked` 说明工件缺失（不应发生，回到 §3.1 补齐）；`all_done` 直接进停点②。
2. **逐条实施 tasks**（全自动循环）：
   - 按顺序做一条、改一处，**只在任务行为完整落地时**把 `- [ ]` 勾成 `- [x]`，再下一条；部分完成不勾。
   - **中断条件**（停下报告，等用户指示）：
     - 任务需要超出 spec 描述的工作量 → 显式报告新增范围，等确认（绝不默默缩小/推迟/简化掉已约定行为）；
     - 代码层遇阻（依赖缺失、编译/类型错误修不掉、平台差异卡住）→ 报告阻塞点与可选解法；
     - 发现 design/spec 本身有问题 → 停下，转 §3.6 update 修工件后回到本阶段继续。
   - 中断时汇报：已完成条数、总进度 N/M、阻塞原因、建议下一步。
3. **校验**：全部任务勾完后跑 `openspec validate --all --strict`。失败按报错修根因（代码或工件），修好再校验；修不掉停下报告。禁止 `--no-validate` 绕过。
4. **停下进停点②**（§3.4）：校验通过后**不得自动归档**，产出"实施完成汇报"等人工验证。

### 3.4 停点② · 实施待验证（人工验证）

apply 完成且 validate 通过后，**必须停下**输出以下汇报，等用户验证实施结果：

**输出格式**：

```
## 实施完成，请验证：<变更名>

**进度**：N/N 任务完成 ✓（openspec validate --strict 通过）

### 本次改动
- 新增/修改的代码文件：<逐个列出路径与一句话说明>
- 关键行为落地：<对照 tasks.md 概述实现了什么>

### 建议验证方式
- <按平台提示，如：HBuilderX 运行到微信开发者工具（运行 → 运行到小程序模拟器），重点验证 XX 场景>
- <或：HBuilderX 运行到浏览器（H5），访问 XX 路径验证；App 用运行到手机基座验证>

### 工件文件（可对照查看）
- tasks.md：<绝对路径>（已全部勾选 [x]）
- specs/<capability>/spec.md：<绝对路径>（验收标准在此）
```

**配套动作**：可调用 `present_files` 呈现 tasks.md 与 delta spec 供用户对照验收。

**末尾固定提示语**：
> 请验证以上实施结果。**验证通过后回复"归档/收尾"，我执行归档合并；发现问题请说明现象，我修复或回 update 调整方案。**

**流转**：用户验证通过且发起归档 → 进 §3.5；用户报问题 → 修复（小问题直接改+重新 validate；设计性问题转 §3.6 update 后回到 §3.3）。

### 3.5 停点③ · 归档（人工发起）

触发：**必须由用户明确发起**（"归档/收尾/完成/merge 吧"）。不得在停点②自动进入。

1. **复检**：`openspec status --change "<name>" --json` 确认工件齐全；`openspec validate --all --strict` 复检通过；读 tasks.md 确认无 `- [ ]` 残留。任一不满足 → 列出问题，停下让用户决定（不强行归档）。
2. **取归档指引**（建议性）：`openspec instructions archive --change "<name>" --json`。
3. **归档执行**（首选 CLI 一体化）：`openspec archive "<name>" -y`（自动 sync delta + 合并主规范 + 移动到 `openspec/changes/archive/YYYY-MM-DD-<name>/`）。
   - 若 CLI 报 delta 无法机械合并：先按 §3.6 sync 手动合并并 `openspec validate --specs` 复核，再手工 `mkdir -p openspec/changes/archive && mv <changeRoot> openspec/changes/archive/$(date +%F)-<name>`（名称已带 `YYYY-MM-DD-` 前缀则不重复叠加）。
   - 工程性/纯工具类变更（无行为变化）用 `openspec archive "<name>" -y --skip-specs`。
4. **归档后汇报**（一次性总结）：变更名、归档路径、主规范更新了哪些 capability（新增/修改/移除/重命名）。随后由 git 技能自动提交（工件与代码同笔入库）。

### 3.6 辅助动作（按需穿插）

**explore**：需求模糊想先讨论时进入。只读代码、画图、比较方案，**绝不写业务代码**；用户决定落档时回到 §3.1 主线。开局先 `openspec list --json` 看活跃变更，读 `openspec/config.yaml` 的 context。

**update**：停点①用户要改方案、或执行中发现设计需回改时进入。只改**已存在**的工件文件（`existingOutputPaths`），不新建工件、不改代码。先读变更全部工件，从请求触及的工件出发做**双向**一致性核对（改 design 可能要回改 proposal/specs）。修订后**重新产出 §3.2 确认卡**让用户再审。变更意图本身变了、或范围膨胀超过约 50% → 建议归档现变更、新开一个。

**sync**（独立使用，archive 已内含）：把 delta 合并回主规范但不归档。delta 路径只认 `openspec status --change "<name>" --json` 里 `artifactPaths.specs.existingOutputPaths`。对每个 capability 做**智能合并**（非整文件覆盖）：
- **ADDED**：主库没有就加；已有视作 MODIFIED 更新对齐；
- **MODIFIED**：定位同名 Requirement 整块替换，**保留 delta 未提及的场景与内容**；
- **REMOVED**：整块移除；仅当移除后一个需求都不剩、且 `.openspec.yaml` 声明 `retire_capabilities: true` 等条件全满足时才删除整个 spec.md，否则停下报告；
- **RENAMED**：`FROM:` → `TO:` 改标题；
- 合并顺序严格：**① RENAMED → ② REMOVED → ③ MODIFIED → ④ ADDED**；
- delta 带 `## Purpose` 仅新建 capability 时播种主规范；主规范已有 Purpose 以主规范为准；
- 主规范**永远不得**残留 `## ADDED/MODIFIED/...` 操作头——合并后统一收进 `## Requirements`；
- 完成后 `openspec validate --specs` 复核，失败不得声称成功。

## 4. 规范格式（严格遵守，validate 会卡）

### 4.1 主规范（openspec/specs/<capability>/spec.md）

```markdown
# <Capability> Specification

## Purpose
一句话说明这个能力做什么、为什么存在。

## Requirements

### Requirement: <能力名>
系统 SHALL <用户可观察的行为>。

#### Scenario: <场景名>
- **GIVEN** <前置条件（可选）>
- **WHEN** <触发动作>
- **THEN** <系统响应>
- **AND** <追加断言（可选）>
```

### 4.2 Delta Spec（changes/<name>/specs/<capability-path>/spec.md）

```markdown
## ADDED Requirements

### Requirement: <新能力>
系统 SHALL <行为>。

#### Scenario: <场景>
- **WHEN** ...
- **THEN** ...

## MODIFIED Requirements

### Requirement: <已有能力>（须完整重写：正文 + 存活的全部场景）
系统 SHALL <新行为>。

(Previously: <原行为一句话>)

## REMOVED Requirements

### Requirement: <废弃能力>

## RENAMED Requirements

- FROM: `### Requirement: 旧名`
- TO: `### Requirement: 新名`
```

### 4.3 强度词（RFC 2119）

SHALL 绝对要求｜MUST 强制｜SHOULD 推荐｜MAY 可选。写"必须"级别的事就用 SHALL。

## 5. 六个高频坑（硬性约束，前三个会静默失败）

1. **Scenario 必须四个 #**：`#### Scenario: 名称`。写成 `###` 或 bullet 不报错，但归档时 delta 被静默忽略。
2. **MODIFIED 必须写完整内容**：只写变化的那句，归档会丢掉未提及的原有细节。整条 Requirement 连同全部场景完整贴一遍 + `(Previously: ...)`。
3. **spec 不写实现细节**：组件名、目录结构、框架选型属于 design.md；spec 只说"系统做什么"。
4. **变更命名**：动词 + 对象，kebab-case。
5. **update 还是新开**：同一意图精修 → update 后重出确认卡；意图已变 / 范围膨胀 >50% → 归档后新开。
6. **三个闸门，归档由人发起**：方案确认（停点①）、实施验证（停点②）必须人工把关；归档（停点③）必须人工发起——apply 完成不自动归档，等用户验证通过并明确说"归档"才执行。

## 6. 验证与巡检（日常可用）

```bash
openspec list                     # 活跃变更
openspec list --specs             # 主规范库
openspec show <name>              # 看某个变更/规范
openspec status --change "<n>"    # 工件完成度
openspec validate --all --strict  # 全量严格校验（提交前跑）
openspec validate --archived      # 归档项任务是否全勾（pre-commit 用）
openspec doctor                   # 目录健康检查
openspec view                     # 交互式面板
```

validate 失败 = 流程未完成：按报错修根因，禁止 `--no-validate` 绕过（CLI 自身也要求确认）。

## 7. 边界与协作

- **自动边界总纲**：计划全自动 → 确认卡【停点①】→ 执行全自动 → 待验证【停点②】→ 归档人工发起【停点③】。任何"apply 完就自动归档"或"中途逐工件/逐任务征求确认"都是偏离本模型；要么是需求实质歧义（§3.1 步骤 1 问一次），要么是执行遇阻（§3.3 步骤 2 中断条件），二者之外不得中途停顿，但两个停点必须停、归档必须等人发起。
- **与 git 技能衔接**：openspec/ 的工件与代码同仓库走版本管理。归档完成（停点③）后，git 技能自动把工件+代码作为一次阶段性提交入库（如 `feat(goods): ...`）；停点①/②阶段产出的工件若需提前入库，按需单独 `chore` 提交。
- **权威文本**：官方原文在 `.agents/skills/openspec-*/SKILL.md`（含 store 跨仓库、bulk 等边缘场景），本仓库未纳入；如需安装可跑 `openspec init --tools agents --language zh`（或 `openspec update` 刷新）。本技能是精炼路由版，自成一体可用。
- **渐进式严谨**：不是每个 diff 都要立变更——纯 typo、注释、依赖小升级可直接做并提交；但凡改变**系统对外行为**，一律走本技能主线。
- **多工具复用**：`openspec init --tools <tools>` 可为 CodeBuddy/Trae/Cursor 等补装指令文件（`openspec init --help` 看全部可选项）；规范跟着仓库走，换工具不重来。
