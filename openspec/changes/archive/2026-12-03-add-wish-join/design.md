# Design: 加入心愿模块（第 6 组）

## Context

本项目为 `yudao-mall-uniapp`（`shopro` 芋道商城），采用 Vue 3 `<script setup>` + JavaScript + Pinia + `luch-request` + HBuilderX 手写 `pages.json` 路由架构。相关业务背景与受影响模块见 `proposal.md`。

第 6 组（`#IKGCRQ`、`#IKRC05`）的 8 个接口统一采用 `/api/admin/...` 前缀与 `token` 请求头，而现有商城全局 `sheep/request/index.js` 默认将 `baseURL` 设为 `baseUrl + apiPath`（即拼接了 `.env` 中的 `SHOPRO_API_PATH=/app-api`）。如何在不破坏既有商城接口的前提下接入第 6 组接口，并兼顾微信小程序、H5 与 App 三端运行差异，是本设计要解决的核心技术问题。

## Goals / Non-Goals

**Goals:**

- 无侵入复用现有 `sheep/request` 拦截器与错误处理机制，使第 6 组 8 个接口准确请求 `${baseUrl}/api/admin/...`。
- 高保真还原《拼单详情》《确认加入并绑定身份》《退出心愿确认》3 张原型图布局与交互状态流转。
- 复用仓库既有 `s-layout`、`su-popup`、`s-empty`、`uni-icons`、`uni-easyinput`、`uni-load-more` 组件，避免重复造轮子。
- 通过条件编译干净隔离微信小程序与 H5/App 在静默登录、群分享上的平台差异。

**Non-Goals:**

- 不改动现有商城 `/app-api` 业务接口、登录态体系（`sheep/store/user.js`）及既有商城页面。
- 不在本变更中实现其他小组负责的“创建心愿”“需求明细填报页（`/pages/wish/fill`）”或“采购汇总”页面。

## Decisions

### 1. 请求基址与令牌头隔离（复用 `sheep/request` vs 新建 `Request` 实例）

- **决策**：在 `sheep/api/wish/index.js` 中复用 `@/sheep/request`，通过每次请求显式传入 `baseURL: baseUrl`（来自 `@/sheep/config`）覆盖实例默认的 `baseUrl + apiPath`（`/app-api`），并在 `header` 中同步注入第 6 组规范要求的 `token` 头。
- **理由**：`luch-request` 支持单次请求级 `baseURL` 覆盖，既能复用全局的 loading 计数、网络超时与错误 Toast 逻辑，又完全不影响现有商城接口的 `/app-api` 前缀；同时通过独立 `wish_token` 本地存储键（`uni.getStorageSync('wish_token')`）与 `sheep/store/wish.js` 管理心愿鉴权令牌，避免与商城会员登录态互相覆盖。
- **备选方案**：新建一套 `luch-request` 实例。放弃原因：会重复编写 loading 控制、HTTP 状态码映射及网络异常处理代码。

### 2. 第 6 组 8 个接口映射清单

| 编号 | 接口名称 | 方法与路径 | 调用模块 |
| :--- | :--- | :--- | :--- |
| 1 | 微信静默登录 | `POST /api/admin/auth/wx-login` | `WishApi.wxLogin(code)` |
| 2 | 用户身份信息预加载 | `GET /api/admin/user/profile` | `WishApi.getProfile()` |
| 3 | 心愿活动详情 | `GET /api/admin/wish/{wishId}/detail` | `WishApi.getDetail(wishId)` |
| 4 | 获取分享卡片配置 | `GET /api/admin/wish/{wishId}/share-info` | `WishApi.getShareInfo(wishId)` |
| 5 | 参与成员列表 | `GET /api/admin/wish/{wishId}/members` | `WishApi.getMembers(wishId, params)` |
| 6 | 当前用户参与状态 | `GET /api/admin/wish/{wishId}/my-status` | `WishApi.getMyStatus(wishId)` |
| 7 | 确认加入并绑定身份 | `POST /api/admin/wish/{wishId}/join` | `WishApi.join(wishId, data)` |
| 8 | 退出心愿（级联清理） | `POST /api/admin/wish/{wishId}/quit` | `WishApi.quit(wishId, data)` |

### 3. 多端条件编译方案（微信小程序 vs H5 / App）

- **静默登录（`ensureAuth`）**：
  - `#ifdef MP-WEIXIN`：无有效 `wish_token` 时调用 `uni.login({ provider: 'weixin' })` 拿取临时 `code`，请求 `POST /api/admin/auth/wx-login` 换取 `token` 并缓存。
  - `#ifndef MP-WEIXIN`（H5 / App）：不调用 `uni.login`（H5 端不支持），优先读取 URL query 中的 `token` 参数或本地缓存 `wish_token`；无令牌时提示或保留只读预览，避免阻塞 H5 调试。
- **分享到群（`分享到群` 按钮与 `onShareAppMessage`）**：
  - `#ifdef MP-WEIXIN`：使用 `<button open-type="share">` 配合页面 `onShareAppMessage` 回调，优先使用预加载的 `shareTitle` / `sharePath` / `coverImgUrl`。
  - `#ifndef MP-WEIXIN`（H5 / App）：点击“分享到群”调用 `WishApi.getShareInfo(wishId)`，通过 `uni.setClipboardData` 复制分享链接与邀请文案并提示用户粘贴发送。

### 4. 页面架构与组件复用

- `pages/wish/detail.vue`：使用 `s-layout`（`navbar="inner"`）承接整体页面壳与自定义导航；顶部渐变状态卡片展示活动标题、`集愿中/已截单/已结束` 标签、发起人信息与实时倒计时（基于 `remainingSeconds` / `deadlineTimestamp` 本地每秒递减）；规则说明卡片；成员看板（4×3 最多 12 位头像+姓名网格 + `查看全部 >` 跳转 `pages/wish/members`）；底部固定操作栏按状态动态渲染：
  - `集愿中` + `未加入`：`分享到群` + `立即加入心愿`
  - `集愿中` + `已加入`：`分享到群` + `去填报需求`（次级或主操作）+ 顶部/设置入口提供 `退出心愿`（当 `canQuit === true`）
  - `已截单` / `已结束`：展示状态提示并禁用加入/退出操作
- `pages/wish/members.vue`：完整参与成员列表页，支持下拉刷新与触底分页加载（`page`、`limit=12`），使用 `uni-load-more` 与 `s-empty`。
- `pages/wish/components/join-identity-modal.vue`：基于 `su-popup`（`type="center"`）实现《确认加入并绑定身份》弹窗，使用 `uni-easyinput` 输入真实姓名（2~10 字符）与宿舍号/学号（1~30 字符），打开时触发 `getProfile()` 自动预填。
- `pages/wish/components/quit-confirm-modal.vue`：基于 `su-popup`（`type="center"`）实现《退出心愿确认》弹窗，展示黄色预警提示与 `再想想` / `确认退出` 按钮，防连点提交锁。
- **跳转衔接（`redirectUrl`）**：加入成功后后端返回 `redirectUrl`（如 `/pages/wish/fill?wishId=...`）。由于第 1 组“填报需求”页面尚未合入本仓库，跳转时使用 `uni.navigateTo({ url: redirectUrl, fail: () => ... })` 优雅兜底：目标页存在则正常跳转，不存在时提示“加入成功”并刷新当前详情页状态。

### 5. 错误码与交互映射

依据 `#IKRC05` 全局响应规范，接口 HTTP 200 返回 `{ code, msg, time, data }`：
- `0`：成功。
- `4003`：Token 无效或已过期 → 清空 `wish_token`，在 `#ifdef MP-WEIXIN` 自动重新静默登录后重试一次，H5/App 给出提示。
- `4004`：查询对象不存在 → 详情页切换为空状态提示（`s-empty`）。
- `5001`：活动已截单锁定 → Toast 提示并刷新详情使界面同步为“已截单”。
- `5002`：用户已加入活动 → Toast 提示并刷新 `myStatus` 同步为“已加入”。
- `5003`：用户未在该活动名单中 → Toast 提示并刷新 `myStatus` 同步为“未加入”。

## Risks / Trade-offs

- **无本地后端服务时的预览联调** → 若本地 `SHOPRO_DEV_BASE_URL` 尚未启动第 6 组后端服务，页面请求会触发网络错误 Toast，可通过后续配置 `.env` 中的 `SHOPRO_DEV_BASE_URL` 指向团队后端地址直接联调。
- **跨组页面 `redirectUrl` 依赖** → 第 1 组 `/pages/wish/fill` 尚未合并前，`uni.navigateTo` 会走 `fail` 回调兜底停留在详情页并刷新状态，待第 1 组页面合入后自动无缝衔接。
