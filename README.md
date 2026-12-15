# 见光 · 摄影手册

适配手机和桌面的中文摄影网页：认识国内外摄影师、阅读通俗摄影教程、浏览上海每月摄影展。摄影师入口、分类搜索、快门互动和浏览器收藏均保留。

这是为 GitHub Pages 准备的独立静态版本。原 Sites / Cloudflare 网站保持原样；本站不包含 Cloudflare 服务端接口、登录令牌或 R2 密钥。迁移版通过同一站点的 `data/exhibitions/YYYY-MM.json` 读取展讯，不依赖原网站接口。收藏保存在当前浏览器，换域名后不会自动搬迁原域名的收藏。

## 发布状态

网站已于 2026-12-15 部署并核验：[打开见光](https://cary-chan.github.io/light-atlas/)；源码仓库为 [Cary-Chan/light-atlas](https://github.com/Cary-Chan/light-atlas)。推送到 `main` 后自动运行发布工作流；实际部署状态见仓库的 Actions 页面。

GitHub Pages 发布的是可公开访问的网页。仓库是否允许使用 Pages 及能否保持私有，取决于 GitHub 账户套餐与仓库设置；不要把令牌、个人资料或其他私密文件放入本站源码或 `public/`。

首次配置一次即可：进入仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。之后推送到 `main`，或在 Actions 中手动运行 **Deploy GitHub Pages**，会执行依赖安装、内容保护测试、类型及数据检查、构建和发布。应看到部署成功并打开实际 Pages 地址确认，才算上线完成。

工作流自动使用仓库名作为路径前缀。普通项目仓库使用 `/仓库名/`；若仓库为 `<用户名>.github.io`，则使用 `/`。图片、月份数据及打包资源均需通过相同的网站路径访问。

## 本地开发

使用 Node.js 24（最低 22.13）与 npm：

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

如需模拟项目站点的路径，构建时设置 `PAGES_BASE_PATH=/light-atlas/`。`dist/` 是生成的静态发布目录，不直接提交到源码仓库。

## 更新内容

- 摄影师资料：`src/data/photographers.json`。
- 入门教程：`src/data/lessons.json`。
- 展览月刊：`public/data/exhibitions/YYYY-MM.json`，保留历史月份，不将旧展改年份冒充新展。
- 本地图片及图标：`public/images/` 和 `public/favicon.svg`。

`npm run check` 校验月刊文件名、真实日期、展期与月份交集、重复 ID、来源链接、条目数量及本地图片文件。检测到错误会中止部署。来源 URL 的结构检查不代表已查证页面内容，编辑者仍须核实官方展讯。

## 每月更新

现有 Codex 月更任务已于 2026-12-15 接入本仓库，保持每月 1 日北京时间 09:00。任务核实官方展讯后提交月份 JSON 到 `main`，触发 Pages 部署并核对公开数据，同时继续同步原 Sites 私有站。下一次计划运行于 2027-01-01 09:00；定时任务首次向 GitHub 更新将在该次运行发生，不能将配置完成称作已执行未来更新。具体步骤见 [MONTHLY-UPDATES.md](MONTHLY-UPDATES.md)。

首批 2026 年 11 月与 12 月月刊已随迁移发布；已核验的 12 月月刊含 9 场展览。不能只定时重新构建而声称已经核实新的展讯。

## 图片与内容署名

图片版权属于原作者或相应权利人；来源、署名与许可字段保留在摄影师数据中，并在卡片中显示。本站没有把第三方作品重新授权为开源素材。首页相机图是摄影主题示意，非任何收录摄影师的作品；展览信息卡是本站整理的排版，非官方海报。未为第三方图片附加 MIT 或其他额外许可。
