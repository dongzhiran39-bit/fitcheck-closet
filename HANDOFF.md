# FitCheck Closet — HANDOFF

## 2026-12-29 19:45 (北京时间) MVP 第一轮

做了什么
- Codex 写了 MVP：Vite + React 前端 + Express 代理（key 只在服务端 .env）。功能：上传全身照（浏览器缩到 1600px）、示例人物照、6 件示例服装、上传/粘贴商品图 URL、多选试穿、链式搭配（上衣结果再试下装，最多 3 套）、前后对比滑块、PNG 穿搭卡片下载、零售商嵌入 widget（/widget.js + For retailers 区块 + 模拟商品页）、演示模式、磁盘缓存、幂等键、额度预估、安装级额度上限 MAX_LIVE_TRYONS=6、.hack/credits.log 记录。
- 之后我改了三处：START_FAILED 的友好提示；Clothsy 拒绝启动（没扣额度）时退回本地预算名额；429/500/502/503 用同一个 Idempotency-Key 最多重试 3 次；轮询等待从 3 分钟放宽到 20 分钟（有参赛者报告 Clothsy 出图要 10–17 分钟）。
- npm test 13/13 通过，npm run build 成功。

真实调用情况（阻塞）
- 通过应用发起的真实试穿全部被 Clothsy 拒绝：502 START_FAILED「The try-on could not be started. No credit was used.」
- 另外手动试了：上传的图片 id、Clothsy 官方示例图（app 的 person/jacket）、公开 URL 商品图、sync 接口、官方 SDK clothsy-ai，结果都一样。上传图片和 GET /account 正常。
- 额度：仍是 20，没有扣。预算计数 0/6。.hack/credits.log 里只有手动诊断记录，没有成功的扣费调用。
- 所以演示模式目前只能显示标注清楚的占位图（原示例照，衣服没变）。真实结果出来后跑 npm run seed-demo，把缓存结果放进 public/demo/。

运行
- cd fitcheck-closet && npm install && npm run build && npm start → http://localhost:8787
- 开发：npm run dev → http://localhost:5173

截图：screenshots/01-home-desktop.jpg, 02-home-mobile.jpg, 03-demo-results.jpg（占位）, 04-retailer-widget.jpg, 05-live-start-failed.jpg

下一步
1. 过一段时间再试一次真实试穿（1 额度）。成功后：上衣+下装+1 套链式搭配（约 3 额度），npm run seed-demo，重拍截图。
2. 如果一直 START_FAILED，考虑通过 Clothsy 支持渠道问一下（对外发消息要先给 Jerry 看）。
3. 部署（Render/Vercel 等，key 放服务端环境变量）、1–3 分钟演示视频、Devpost 英文说明。公开之前都要先给 Jerry 看。没有推送 GitHub，没有部署。
