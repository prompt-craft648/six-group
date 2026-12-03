# Tasks: 加入心愿模块（第 6 组）

## 1. 接口与状态层（sheep/api/wish & sheep/store/wish）

- [x] 1.1 新增 `sheep/api/wish/index.js`，封装第 6 组全部 8 个 `/api/admin/` 接口（`wxLogin`、`getProfile`、`getDetail`、`getShareInfo`、`getMembers`、`getMyStatus`、`join`、`quit`），覆盖 `baseURL: baseUrl` 并注入 `token` 请求头，核对所有路径与参数字段同 `#IKRC05` 规范一致。
- [x] 1.2 新增 `sheep/store/wish.js`（Pinia store），管理 `wish_token` 持久化、静默鉴权与 `4003` 失效重试、身份信息预加载缓存、当前心愿详情、成员预览及 `myStatus`，并在多端条件下用 `#ifdef MP-WEIXIN` / `#ifndef MP-WEIXIN` 处理静默登录。

## 2. 交互弹窗组件（pages/wish/components）

- [x] 2.1 在 `pages/wish/components/` 新增 `join-identity-modal.vue`，基于 `su-popup` 与 `uni-easyinput` 实现《确认加入并绑定身份》弹窗，打开时预填身份信息，校验真实姓名（2~10 字）与宿舍号/学号（1~30 字），提交防连点并在加入后刷新状态与处理 `redirectUrl` 兜底跳转。
- [x] 2.2 在 `pages/wish/components/` 新增 `quit-confirm-modal.vue`，基于 `su-popup` 实现《退出心愿确认》二次确认弹窗，展示级联清理警示文案与“再想想 / 确认退出”操作，提交后调用退出接口并同步恢复未加入状态。

## 3. 页面与路由（pages/wish & pages.json）

- [x] 3.1 在 `pages.json` 新增 `pages/wish` 分包，注册 `pages/wish/detail`（心愿详情与加入）与 `pages/wish/members`（参与成员列表），验证 JSON 语法合法。
- [x] 3.2 在 `pages/wish/` 新增 `detail.vue`，实现顶部状态卡与实时倒计时、规则说明卡、12 人头像网格成员看板、4004 空状态处理、已加入退出入口、底部分享/加入操作栏及 `#ifdef MP-WEIXIN` 微信分享与 H5/App 剪贴板复制。
- [x] 3.3 在 `pages/wish/` 新增 `members.vue`，实现参与成员完整列表页，支持总人数展示、下拉刷新、触底分页加载（`page`/`limit=12`）与 `uni-load-more` / `s-empty` 状态。

## 4. 校验与代码格式化

- [x] 4.1 运行 `npm run prettier`（针对新增/修改的 `pages/wish` 与 `sheep` 文件）确保代码风格符合仓库 Prettier 规范。
- [x] 4.2 运行 `openspec validate --all --strict` 确认全部 OpenSpec 工件严格校验通过。
