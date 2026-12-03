# Proposal: 加入心愿模块（第 6 组）

## Why

落地第 6 组《03-加入心愿》核心业务闭环，解决被邀请同学查看心愿详情、身份绑定加入、查看参与成员以及截单前主动退出的班级拼单协作需求，并与班级统一的 `/api/admin/` 后端接口规范对齐。

## What Changes

- 新增心愿详情与加入页、参与成员完整分页列表页，支持实时截单倒计时、规则查看与成员看板展示。
- 新增确认加入身份绑定弹窗与退出心愿二次确认弹窗，支持真实姓名/宿舍号预加载、防重复加入及截单前级联清理退出。
- 接入第 6 组统一的 8 个 `/api/admin/` 接口（微信静默登录、用户身份预加载、详情、分享配置、成员列表、参与状态、确认加入、退出心愿），并建立独立的心愿状态管理。
- 在手写路由表注册心愿分包页面；本次不修改现有商城 `/app-api` 接口及既有页面（无 **BREAKING** 变更）。

## Capabilities

### New Capabilities

- `wish-join`: 加入心愿全流程能力，覆盖入口静默鉴权与身份预加载、心愿详情与倒计时规则展示、参与成员看板与分页、身份绑定确认加入、截单前退出级联清理及分享扩散。

### Modified Capabilities

<!-- 无既有 capability 变更 -->

## Impact

- 受影响页面目录：`pages/wish`（新增 `detail.vue`、`members.vue`、`components/join-identity-modal.vue`、`components/quit-confirm-modal.vue`）
- 受影响接口模块：`sheep/api/wish/index.js`（新增，复用 `@/sheep/request` 并显式覆盖 `baseURL` 指向 `/api/admin/` 路由）
- 受影响状态模块：`sheep/store/wish.js`（新增 Pinia store）
- 受影响路由配置：`pages.json`（新增 `pages/wish` 分包）
