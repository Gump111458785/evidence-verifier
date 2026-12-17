<div align="center">

# Trisight 三省 · Evidence Verifier

**面向遗漏前提补全的大模型回答核查系统**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-blue.svg)](app/README.md)
[![Live Workbench](https://img.shields.io/badge/Online-evidence--verifier.edgeone.dev-111827.svg)](https://evidence-verifier.edgeone.dev/)
[![Extension v0.6.8](https://img.shields.io/badge/Chrome_Extension-v0.6.8-0f766e.svg)](app/extension/README.md)
[![Architecture](https://img.shields.io/badge/Architecture-Multi--Agent-145e4c.svg)](docs/system-architecture.md)

</div>

---

大模型回答软件 / API 问题时，常遗漏版本要求、边界条件等必要前提，或写错细节。**Trisight 三省**是一个外置的回答审阅系统：原模型给出回答后，**核查模型**逐条判断回答中的断言（claim）并给出引文，**补充模型**补全回答遗漏的前提条件与替代写法。它不替换原来的模型，以 Web 审阅工作台和 Chrome 侧边栏插件两种形态提供服务。

<p align="center">
  <a href="https://evidence-verifier.edgeone.dev/">
    <img src="docs/images/trisight-web-home.png" alt="Trisight 三省在线工作台首页" width="100%">
  </a>
</p>

> [!NOTE]
> 项目包含两部分：**已上线的审阅产品**（本仓库公开代码，见第 2–4 节），以及**后训练研究**（核查模型、补充模型与级联路由，见第 5 节）。后训练代码暂不开源，实验结果将在评测完成后公布。

> [!TIP]
> **直接体验在线版本**：访问 **[https://evidence-verifier.edgeone.dev/](https://evidence-verifier.edgeone.dev/)** 可浏览预设案例库；审阅工作台、历史记录和插件需要受邀账号（申请方式见 [7. 快速开始](#7-快速开始)）。

---

## 1. 要解决的问题

**1. 遗漏必要前提。** 回答在默认假设下是对的，换一个环境就失效。例如用户问"pandas 怎么给 DataFrame 追加一行"，回答 `df = df.append(row)` 在 pandas 1.5 能运行，在 2.0 会直接报错，因为 `append` 已被移除，而回答没有说明这一点。

**2. 细节错误难以察觉。** 回答整体通顺，但版本号、参数默认值、API 名称等细节悄悄出错，用户很难逐条核对。

**3. 补充内容难以检验。** 常用的 rubric 奖励由评审模型阅读补充内容后打分，它能判断补充"写得像不像样"，却检验不了补充里的代码能否运行。

三省的做法是：核查模型负责**纠错**，每个判断都绑定可回查的证据；补充模型负责**补全前提**，并以实际执行结果作为训练信号。

---

## 2. 核心能力与展示

| 能力 | 标识 | 作用 |
| --- | --- | --- |
| **纠错（Correct）** | 红色删除线 / 纠错卡片 | 拆解回答中的断言并检索核对；只有被证据明确反驳的断言才标红，附更正、原文引文与来源；有证据支持的断言附引文，未能核实的单独标出 |
| **补充（Supplement）** | 蓝色补充要点 | 指出原回答遗漏的必要前提与适用条件；回答已完整时返回「无需补充」，不为凑篇幅扩写 |
| **预测（Predict）** | 追问建议 / 一键填入 | 根据问题、回答与上文预测用户最可能的下一问（只生成问题，不生成答案） |

### 2.1 纠错：逐条取证与修正

<p align="center">
  <img src="docs/images/trisight-deepseek-correct.png" alt="DeepSeek 对话页右侧三省插件实时纠错与核验卡片" width="100%">
</p>

### 2.2 补充：补全遗漏的前提与口径说明

<p align="center">
  <img src="docs/images/trisight-deepseek-supplement.png" alt="DeepSeek 对话页右侧三省插件补充遗漏细节与口径说明" width="100%">
</p>

### 2.3 预测：预测下一问并一键填入输入框

<p align="center">
  <img src="docs/images/trisight-deepseek-predict.png" alt="DeepSeek 对话页三省插件预测下一问并一键填入输入框" width="100%">
</p>

---

## 3. Chrome 侧边栏插件（v0.6.8）

Chrome MV3 侧边栏插件（[`app/extension/`](app/extension/README.md)）把审阅能力嵌入日常 AI 对话：

- **自动读取，一键审查**：打开对话页即读取最新一轮问答与前几轮上文；`自动审查` 运行纠错、补充、预测三种模式，`手动审查` 可只选其中几种。
- **隐私边界**：只读取页面可见问答，不读取隐藏思维链；提示词只填入输入框，不自动发送。
- **多站点适配**：内置 DeepSeek、ChatGPT、Claude、Gemini 页面提取器（DeepSeek 与 ChatGPT 已完成实网端到端验证，Claude / Gemini 为结构化适配器实现）。
- **审查与历史双视图**：顶栏切换 `审查 ｜ 历史`，随时回看历次审查记录。

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/trisight-plugin-manual-qa.png" alt="插件审查视图：查看提取的 QA 与手动审查模式" width="100%"><br>
      <sub><b>审查视图</b>：展开 <code>查看 QA</code> 核对提取内容，切换自动 / 手动审查</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/trisight-plugin-history.png" alt="插件历史视图：查阅过往审查记录" width="100%"><br>
      <sub><b>历史视图</b>：集中查看历次审查记录</sub>
    </td>
  </tr>
</table>

---

## 4. Web 审阅工作台

长文本、无插件浏览器或演示场景下，可通过 Web 工作台（`/assist.html`、`/library.html`、`/history.html`）完成完整审阅：

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/trisight-web-timeline.png" alt="Web 工作台四阶段实时审阅进度" width="100%"><br>
      <sub><b>分阶段进度</b>：<code>判断与初审 → 检索原文 → 逐条核验 → 修订回答</code></sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/trisight-web-report.png" alt="Web 工作台批注原文与逐条依据核验报告" width="100%"><br>
      <sub><b>批注原文与证据报告</b>：行内批注与纠错、证实、补充卡片对照</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/trisight-web-library.png" alt="Web 预设案例库" width="100%"><br>
      <sub><b>预设案例库</b>：内置多组演示案例，点击即看完整批注结果</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/trisight-web-history.png" alt="Web 历史记录页" width="100%"><br>
      <sub><b>历史记录</b>：回看提交过的问答审查与修正结果</sub>
    </td>
  </tr>
</table>

---

## 5. 后训练研究

> [!NOTE]
> 本节为正在进行的后训练研究，训练代码暂不开源；实验结果将在评测完成后公布。当前线上产品由 DeepSeek API 驱动，下述自托管模型与级联路由完成验收后接入。

### 5.1 总体设计

两个模型基于同一个 8B 底座（Qwen3-8B）分别训练；线上采用级联路由，多数请求由自托管 Qwen3-8B 处理，低置信度样本才升级给更强的商用模型：

```mermaid
flowchart LR
    Q[问题 + 回答] --> V[自托管 Qwen3-8B<br/>核查模型 / 补充模型]
    V -->|置信度 ≥ 阈值| R[返回结果]
    V -->|置信度 < 阈值| F[DeepSeek-V4.1-Flash]
    F --> R
```

| 模型 | 输入 | 输出 |
| --- | --- | --- |
| 核查模型 | 问题 + 回答 + 检索证据 | 每个 claim 的判定（支持 / 矛盾 / 证据不足）与引文 |
| 补充模型 | 问题 + 原回答 | 遗漏的前提条件 + 替代写法 |

### 5.2 数据构造

| 对象 | 构造方式 |
| --- | --- |
| 核查模型训练数据 | 由 DeepSeek-V4.1-Flash 生成核查轨迹，经 Qwen3-14B 一致性校验与引文归因校验后保留；分层人工抽审数据质量 |
| 反事实样本 | 删除原样本中支撑结论的关键证据句并重新编号，标签改为「证据不足」，抑制模型依赖参数化记忆、确保判断以证据为据 |
| 补充模型训练任务 | 从常用库中自动构建环境对，覆盖依赖版本、运行时配置与输入边界三类前提；只保留原回答一侧通过、一侧失败的任务，并经执行验证 |
| 测试集 | 与训练数据按来源隔离；可执行验证的标签由实际运行代码确定，其余由两人独立标注、第三人裁决，报告 Cohen's κ |

### 5.3 核查模型训练

- **流程**：在 4×RTX 5090 上基于 veRL 完成 SFT → 拒绝采样微调 → GRPO。
- **奖励**：在 TruthRL 式三元奖励（判对 +1、弃权 0、判错 −1）的基础上加入引文精确率。
- **约束**：以弃权率上下界约束（拉格朗日乘子法）和 claim 召回奖励，抑制过度弃权与 claim 漏检。

### 5.4 约束解码

- 扩展 vLLM / veRL：采样时 claim 只能取回答原文片段、引文只能取证据句编号，杜绝虚构引用；token 掩码按约束状态缓存，供同组采样复用。
- 训练端复用采样掩码计算 logprob，消除训练与推理的分布不一致。
- 掩码并入 Liger 融合交叉熵的分块计算，避免在完整词表 logits 上额外分配掩码张量，降低峰值显存。

### 5.5 补充模型训练：反事实差分执行奖励

补充模型经 SFT + DPO 预热后进行 GRPO 训练。为解决 rubric 奖励无法检验补充代码能否运行的问题，奖励改为在环境对上实际执行。一份补充需要同时满足三项要求：

| 要求 | 检验方式 | 防止的问题 |
| --- | --- | --- |
| 两侧均通过 | 原回答一侧通过、一侧失败的环境对上，每一侧用该侧对应的写法运行，均需通过 | 补充写错、无法运行 |
| 不改动原回答核心实现 | AST 检查原回答的核心调用仍然保留，禁止用裸 `try/except` 包裹 | 直接重写答案，绕开问题 |
| 模拟用户选对方案 | 冻结的模拟用户模型只读补充中的前提条件，判断每一侧应采用原实现还是替代实现 | 只写"注意版本差异"等空泛表述 |

模拟用户的可信度通过两项措施保证：

- **匿名化**：交给模拟用户前，把库名、版本号、API 名、配置项等替换为代号，使其无法凭预训练记忆作答，只能依据补充内容判断；
- **无补充对照**：不给补充时模拟用户已能选对的任务，不计入这一项奖励。

误报率（回答已完整却给出补充）通过拉格朗日乘子法约束在 5%。

### 5.6 评测指标

| 对象 | 指标 | 对照 | 结果 |
| --- | --- | --- | --- |
| 核查模型 | 测试集准确率 | SFT / 拒绝采样微调 / GRPO 各阶段；Qwen3-14B 基线 | 待公布 |
| 核查模型 | LLM-AggreFact 平均平衡准确率 | MiniCheck-7B | 待公布 |
| 约束解码 | 有效引文精确率 | 无约束模型 | 待公布 |
| 约束解码 | 峰值显存 | 朴素实现 | 待公布 |
| 补充模型 | 补充代码执行失败率 | rubric 奖励 | 待公布 |
| 补充模型 | 误报率 5% 时的修复率、负向翻转率 | rubric 奖励 | 待公布 |
| 级联路由 | 系统准确率、单条成本 | DeepSeek-V4.1-Flash | 待公布 |

---

## 6. 系统架构

Trisight 线上审阅流程采用「1 个监督规划 Agent + 5 个核心专业 Agent + 3 个确定性基础设施」的分层受控闭环：Supervisor 只提出动作，由确定性 Runtime 校验合法性、管理不可变版本与状态，最终由不调用 LLM 的 Quality Gate 判定能否发布。

<p align="center">
  <img src="docs/images/system-architecture.svg" alt="Trisight 三省多 Agent 总体架构图" width="100%">
</p>

角色边界与机制细节见 **[架构说明](docs/system-architecture.md)**。

### 6.1 仓库目录

| 目录 / 模块 | 定位与职责 | 入口 |
| --- | --- | --- |
| `app/` | 本地研究版服务（Python 标准库 HTTP 服务）、静态前端与基础核验、原文定位、关系判定与补搜修复引擎 | [`app/README.md`](app/README.md) |
| `app/extension/` | Chrome MV3 侧边栏插件 | [`app/extension/README.md`](app/extension/README.md) |
| `api_edition/` | 基于 OpenAI-compatible 模型接口与向量检索的验证版本与评测脚本 | [`api_edition/README.md`](api_edition/README.md) |
| `sdk/` | 轻量 Python SDK | [`sdk/README.md`](sdk/README.md) |
| `cloud_runtime/` & `deploy/edgeone/` | 线上审阅接口（纠错 / 补充 / 预测分步任务、账号、预算）与 EdgeOne Pages 部署配置 | [`docs/edgeone-deployment.md`](docs/edgeone-deployment.md) |
| `scripts/` | 文档链接检查、发布门禁、诊断复现与打包脚本 | [`scripts/check_publication.py`](scripts/check_publication.py) |
| `docs/` | 产品方案、集成说明、后训练方案与验证记录 | [`docs/trisight-assist.md`](docs/trisight-assist.md) |

---

## 7. 快速开始

### 7.1 线上体验或启动本地服务

- **方式 A：直接访问在线版**
  打开 **[https://evidence-verifier.edgeone.dev/](https://evidence-verifier.edgeone.dev/)**。案例库无需登录；审阅工作台、历史记录、插件与 API 需要受邀账号，申请试用请在 [GitHub Issues](https://github.com/Gump111458785/evidence-verifier/issues) 留言。
- **方式 B：本地启动研究版（只需 Python 3.11+ 标准库）**

```bash
python3 app/server.py --port 8790
```

启动后访问 `http://127.0.0.1:8790`。本地研究版用于回放诊断与离线核验，不运行纠错 / 补充 / 预测三种模式（相关接口返回 `501 cloud_only`）；三种模式运行在云端，自行部署见 [`docs/edgeone-deployment.md`](docs/edgeone-deployment.md)。

### 7.2 调用审阅接口（`/api/assist`）

审阅接口需要受邀账号。登录后用会话令牌创建任务，再反复调用 `advance_path` 推进，直到 `state` 为 `completed`；每次推进最多产生一次模型或检索调用：

```bash
BASE=https://evidence-verifier.edgeone.dev
TOKEN=$(curl -s -X POST $BASE/api/auth/login -H 'Content-Type: application/json' \
  -d '{"identifier":"<用户名>","password":"<密码>"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["session_token"])')

curl -s -X POST $BASE/api/assist \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{
    "question": "pandas 怎么给 DataFrame 追加一行？",
    "answer": "可以用 df = df.append(row)，append 在 pandas 2.0 中仍然可用。",
    "modes": ["correct", "supplement", "predict"],
    "compose": false
  }'
# 返回 {"id": ..., "state": "queued", "advance_path": "/api/assist/<id>/advance", ...}
curl -s -X POST $BASE/api/assist/<id>/advance -H "Authorization: Bearer $TOKEN"
```

字段、限制与结果格式见 [Trisight 审阅接口](docs/trisight-assist.md)；本地研究版的离线核验接口见 [`docs/integration.md`](docs/integration.md)。

### 7.3 使用插件

1. **下载安装包**：下载 **[`evidence-verifier-extension.zip`](https://evidence-verifier.edgeone.dev/downloads/evidence-verifier-extension.zip)**（仓库同步路径：[`app/static/downloads/evidence-verifier-extension.zip`](app/static/downloads/evidence-verifier-extension.zip)）并解压；也可用 `python3 app/scripts/build_extension.py --out <路径>.zip` 从源码打包（`app/extension/` 目录本身不含侧栏页面，不能直接加载）。
2. **加载到浏览器**：打开 `chrome://extensions`，开启 **开发者模式**，点击 **加载已解压的扩展程序**，选择解压后的目录。
3. **开始审查**：打开 [DeepSeek](https://chat.deepseek.com/)、[ChatGPT](https://chatgpt.com/)、[Claude](https://claude.ai/) 或 [Gemini](https://gemini.google.com/) 对话页，点击扩展图标打开侧边栏。插件经国内可直连的 Qoder 中转（`https://trisight-sansheng-laed2yludt9.qoder.website/functions/v1/app`）访问审阅服务，配合 DeepSeek 使用无需 VPN，也无需注册或登录。

更多细节见 [`docs/conversation-sidecar.md`](docs/conversation-sidecar.md) 与 [`app/extension/README.md`](app/extension/README.md)。

### 7.4 运行测试与质量检查

```bash
# Chrome 扩展单测（适配器、历史存储、上下文提取与渲染逻辑）
node --test app/tests/extension/*.test.cjs

# 服务端核心、API 与脚本测试
python3 -m unittest discover -s app/tests -p 'test_*.py'
python3 -m unittest discover -s api_edition/tests -p 'test_*.py'
python3 -m unittest discover -s scripts/tests -p 'test_*.py'

# 文档链接完整性与发布门禁
python3 scripts/check_doc_links.py
python3 scripts/check_publication.py
```

---

## 8. 交付状态

| 模块 / 能力 | 状态 | 说明 |
| --- | --- | --- |
| 在线工作台（首页 / 审阅 / 案例库 / 历史） | **已上线** | 部署于 EdgeOne（`evidence-verifier.edgeone.dev`） |
| Chrome 插件核心 + 历史视图 + `查看 QA` + `获取上下文` | **已实现并测试** | `node --test app/tests/extension/*.test.cjs` |
| DeepSeek / ChatGPT 网页端实网审查 | **已实网验证** | 对话页捕获、核验与回填 |
| Claude / Gemini 网页端适配器 | **代码已接入** | 站点提取器与测试覆盖；真实页面回归待补充 |
| 离线 Python 核验内核（Grounding / Relations / Repair） | **已验证** | `app/tests` 与 [`docs/evaluation.md`](docs/evaluation.md) |
| 核查模型、补充模型与约束解码 | **研究进行中，暂不开源** | 方法见 [5. 后训练研究](#5-后训练研究) |
| 自托管 Qwen3-8B + 级联路由 | **研究进行中** | 模型验收后接入线上服务 |

---

## 9. 文档导航

- **产品与架构**：[`docs/system-architecture.md`](docs/system-architecture.md) · [`docs/trisight-assist.md`](docs/trisight-assist.md) · [`docs/conversation-sidecar.md`](docs/conversation-sidecar.md) · [`docs/product-workbench.md`](docs/product-workbench.md)
- **部署与集成**：[`docs/edgeone-deployment.md`](docs/edgeone-deployment.md) · [`docs/integration.md`](docs/integration.md) · [`api_edition/README.md`](api_edition/README.md) · [`sdk/README.md`](sdk/README.md)
- **评测、数据与训练**：[`docs/evaluation.md`](docs/evaluation.md) · [`docs/data.md`](docs/data.md) · [`docs/post-training.md`](docs/post-training.md)
- **版本记录**：[`CHANGELOG.md`](CHANGELOG.md) · [`docs/roadmap.md`](docs/roadmap.md) · [`docs/delivery.md`](docs/delivery.md)

---

## 10. 许可与致谢

- 公开代码遵循 [`LICENSE`](LICENSE)（MIT License）。
- 随仓库分发的字体与第三方组件许可见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) 与 [`app/static/fonts/LICENSE.txt`](app/static/fonts/LICENSE.txt)。
