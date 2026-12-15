# 上海摄影展的 GitHub 月度更新

此文件描述 GitHub Pages 迁移后的更新流程。**见光｜上海摄影展月度更新** 已于 2026-12-15 接入本仓库，保持每月 1 日北京时间 09:00，不另建重复任务。仓库提交、Pages 部署及公开月刊回读均已核验。下一次计划运行于 2027-01-01 09:00；配置已保存，未来月份的运行结果须另行确认。

## 目的地与访问

目的地为 `Cary-Chan/light-atlas` 的 `main` 分支，公开站点为 https://cary-chan.github.io/light-atlas/ 。将来如更换仓库名，应同时修改本说明、构建路径与任务提示。月份文件位于 `public/data/exhibitions/YYYY-MM.json`，网页通过同源静态文件读取，无 API 服务器。月份文件不存在时显示待发布状态，不把请求时间写成核查时间。

使用用户已连接的 GitHub 插件或已授权的 GitHub CLI 提交文件。浏览器端不需要 GitHub 令牌，仓库中不得保存令牌、Sites 服务访问令牌或 R2 密钥。原 Sites 网站和现有数据保持原样；若任务继续同步两个网站，应分别核对结果，并说明其中任何一端的失败。

## 每次执行

1. 按 `Asia/Shanghai` 确定当月，读取本仓库对应月份与相邻历史月份的 JSON，了解已有项目和稳定 ID。
2. 打开并核实主办方及场馆的官方展讯，优先使用 Fotografiska 上海、上海美术馆、上海市文旅局及市区政府公告。不要使用已改作他用的历史域名，不沿用已停办的上海摄影艺术中心 SCoP 作为活跃场馆。
3. 只纳入与该月展期相交的摄影或影像展。开始于当月的项目由网页标为“本月新开”；跨月展出归入当月全部列表。逐项核实标题、作者、场馆、上海地址、开始及结束日期、官方来源。不能确认票价时省略 `price`。
4. 用实际核查日期填写 `checkedAt`（`YYYY-MM-DD`），用实际更新时间填写 `updatedAt`（完整 ISO 时间戳）。沿用同一展览的稳定 ID，保留其它月份文件。
5. 修改或新增月份 JSON，运行 `npm run check` 与 `npm test`，通过 GitHub 插件提交到 `main`。对受保护分支遵循仓库规则，不能绕过审查或强推。
6. 回读 GitHub 文件，核对月刊、展览 ID、数量及核查日期；等待 **Deploy GitHub Pages** 工作流成功，再打开部署地址的 `data/exhibitions/YYYY-MM.json`，确认实际站点也显示同一份记录。

只在完成核查后才能提交空月刊。来源不可用、授权失效、工作流失败或内容验证失败时保留原记录并说明问题；没有变化时保持安静，仅在内容有实质变化、失败或需要用户处理时通知。

## 月刊结构

```json
{
  "month": "2026-12",
  "updatedAt": "2026-12-01T09:00:00+08:00",
  "checkedAt": "2026-12-01",
  "exhibitions": [],
  "note": "这里仅说明字段结构，不代表已完成核查。"
}
```

每个展览条目必须包含 `id`、`title`、`artist`、`venue`、`address`、`startDate`、`endDate`、`description`、`url`；`price` 可省略。`url` 应链接到直接支持该展期的官方页面。月刊最多 64 条，文件最多 256 KiB；不接受未知字段、无效日期、重复 ID、带账号密码或脚本协议的来源网址。构建前由 `scripts/validate-content.mjs` 复用 `src/exhibition-schema.ts` 执行严格检查。

## 部署触发方式

GitHub Actions 的 Pages 工作流由 `main` 推送及 `workflow_dispatch` 触发，不通过定时空构建生成展讯。已连接的 GitHub 插件提交数据后触发部署；若以后另用仓库内 Actions 提交，必须核实 GitHub 对 `GITHUB_TOKEN` 产生的提交是否触发后续工作流，不能假定它与外部提交相同。
