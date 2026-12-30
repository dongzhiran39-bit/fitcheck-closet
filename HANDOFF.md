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


## 2026-12-31 07:25 (北京时间) 本地演示就绪

- Clothsy 已恢复。复用了 07:16 成功的牛仔外套结果，再花 **1 个额度**，把黑色阔腿裤叠加到该结果上，生成完整搭配。本次和之前一样的检查只查询了额度；没有购买额度，接口没有再失败。
- 实际剩余：**18 个免费额度**。安装预算使用 2/6。为省额度，没有单独生成裤子试穿；演示中的单件裤子卡片复用完整搭配图，并明确标注。实时模式下，选择外套+裤子+完整搭配仍会报价 1 个额度（单独裤子试穿）。
- 结果缓存：
  - server/data/cache/a2f20582a4ef45909d496a6263ddbf751fdd8ee18bdc4b12f7279982783e987d.jpg（外套）
  - server/data/cache/95d23e70b336d2641be1d7c259e5fb2247dc287e80ea4b16497c097f3a2accb9.jpg（完整搭配）
- 已运行 npm run seed-demo，写入 2 张真实结果。默认选择改为外套+黑裤，零售商示例也改为牛仔外套。实时运行中某一步失败后，会停止该批次后续的新试穿。
- npm test：15/15 通过。npm run build 和 npm run build:static 成功。桌面、手机、零售商入口和 PNG 卡片已在浏览器中检查。
- 截图：screenshots/01-home-desktop.jpg、02-home-mobile.jpg、03-demo-results.jpg、04-retailer-widget.jpg、05-zero-credit-review.jpg、06-mobile-outfit.jpg。
- 视频：/workspace/bounties/hackathons/02-hackthefashion/submission/fitcheck-closet-demo.mp4，1 分 54.5 秒，1280×720。英文 AI 配音（Kokoro），有烧录字幕、转场音效和背景音乐；音乐与音效为自制。同目录有 .srt 字幕和 VIDEO_DESCRIPTION.md。
- Devpost 英文说明：DEVPOST.md，赛道 Styling & Wardrobe。
- 代码：https://github.com/dongzhiran39-bit/fitcheck-closet （公开）。
- 部署：https://dongzhiran39-bit.github.io/fitcheck-closet/ （GitHub Pages，gh-pages 分支）。纯静态，只回放保存的结果，不含 API key，不能消耗额度。
- 本地 prepush.sh 会报告被 git 忽略的 .env 和 .hack/credits.log；发布内容本身没有密钥。推送前在干净克隆上运行 prepush.sh，结果通过。
- 更新部署：先 npm run build，再 STATIC_BASE=/fitcheck-closet/ npm run build:static；只把 dist/static-demo/ 的内容发布到 gh-pages，推送前运行 prepush.sh。

### 还需浏览器完成
1. 将上述视频作为公开视频上传到 YouTube 或 Vimeo，描述中保留 AI 配音说明。
2. 在 https://hackthefashion-global-26.devpost.com/ 登录，创建并提交 FitCheck Closet，复制 DEVPOST.md 内容，上传截图和视频链接。
3. 保持演示网站可用到评审结束（2027-01-29）。提交截止：2027-01-22 07:45 北京时间。
