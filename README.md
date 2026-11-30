# 星海与吉隆坡 · Dalian ↔ KL 加密私密家庭云端小站

> 跨越 4,430 公里、共享同一片 UTC+8 时区，连接马来西亚吉隆坡（爸爸）与辽宁大连（妈妈 & 高二女儿）的温暖私密云端小站。

---

## 核心特性

1. **真 · 端到端静态加密（AES-256-GCM + PBKDF2-SHA256）**
   - 构建时由 [`scripts/encrypt-vault.mjs`](scripts/encrypt-vault.mjs) 将全部文字内容（日记、观影清单、高考学习资料）与**每一张家庭照片**使用 210,000 轮 PBKDF2 派生密钥加密成密文（`public/vault/vault.enc.json` 与 `public/vault/media/*.enc`）。
   - 部署产物 `dist/` 中**不含任何明文日记或原图**；妈妈和女儿在大连打开页面输入家庭暗号后，浏览器通过原生 Web Crypto API 实时解密展示。
2. **大连直连免 VPN 秒开**
   - 零 Google Fonts、零海外地图/分析脚本、零第三方 CDN 阻塞依赖。
   - 纯静态输出，推荐使用 **腾讯云 EdgeOne Pages**（国内访问极速）或 **GitHub Pages** 免费托管。
3. **三大温暖家庭板块**
   - **爸爸的 KL 日记**：吉隆坡晚霞、Bukit Jalil 球场蓝天、地道茶室美食与置顶家书时间线，支持大图灯箱与分类筛选；配套 Telegram Bot 自动同步脚本（多图自动合并为一篇、自动压缩图片）。
   - **家庭观影清单（Shared Watchlist）**：分类覆盖悬疑推理、韩剧/韩影、沈腾/国产喜剧、科幻大片、Netflix / Disney+ 精选；支持「等放假一起看」寒暑假团聚片池、家庭随机抽片机、评分与短评，并支持一键复制微信同步码发给爸爸合并更新。
   - **高二 → 高三「高考与专业探索」加油站**：2028 年 6 月 7 日高考实时倒计时、爸爸的每周鼓励信笺、大学热门专业科普与 **2~3 专业并排对比表**、以及高二进阶英文精读卡片（双语译文切换 + 点击词汇展开例句 + 精读打卡）。

---

## 快速本地预览

```bash
# 1. 复制环境变量模板并修改你自己的家庭口令（默认演示口令：dalian-kl-2028）
cp .env.example .env

# 2. 安装依赖
npm install

# 3. 启动本地开发（会自动先执行 AES-256-GCM 加密）
npm run dev
```

打开浏览器访问终端输出的地址，输入家庭暗号（未改 `.env` 时默认为 `dalian-kl-2028`）即可推门进屋。

---

## 本地自动化工作流（爸爸在 MacBook 上使用）

### 1. Telegram 随手拍 → 自动同步 KL 日记

1. 在 Telegram 搜索 `@BotFather`，输入 `/newbot` 创建一个属于你自己的私密机器人，复制 `Token` 填入 `.env` 的 `TELEGRAM_BOT_TOKEN`。
2. 在 Telegram 里给你的机器人发一句“你好”，然后运行：
   ```bash
   npm run sync:telegram -- --discover
   ```
   复制终端显示的你自己的 `chat_id`，填入 `.env` 的 `TELEGRAM_ALLOWED_CHAT_ID`（只允许爸爸本人写入，陌生人消息会被自动忽略）。
3. 以后你在吉隆坡随手给机器人发照片+几句话（可带 `#晚霞`、`#高尔夫`、`#美食`、`#家书`，多图一起发会自动归入同一篇日记；发 `/movie 片名 | 悬疑推理 | 推荐理由` 可直接加进观影清单），在 MacBook 上运行：
   ```bash
   npm run sync:telegram
   # 如果已关联 Git 仓库并开启自动部署，可直接一键同步并推送上线：
   npm run sync:telegram -- --publish
   ```

### 2. 本地 Ollama → 为女儿生成大学专业对比 / 英文精读 / 每周寄语

确保本地已运行 Ollama（默认读取 `.env` 中的 `OLLAMA_BASE_URL` 与 `OLLAMA_MODEL`）：

```bash
# 生成一张新的大学专业科普卡片
npm run study:generate -- major "建筑学"

# 生成一篇高二/高考进阶英文精读 + 5张核心词汇卡片
npm run study:generate -- reading "人工智能如何保护海洋生态"

# 起草一封爸爸的每周鼓励寄语
npm run study:generate -- letter "这周高二期中考试刚结束，鼓励女儿松弛有度"
```

每次生成后会自动写入 `content/study.json` 并重新加密保险箱。

### 3. 一键合并妈妈/女儿微信发来的观影清单更新

妈妈或女儿在手机网页上添加了新电影、改了状态或写了影评后，点页面里的「同步给爸爸 → 一键复制发到微信群」。你在 MacBook 上复制那条微信消息后，只需运行：

```bash
npm run sync:watchlist
```

脚本会自动从剪贴板解析新增和修改的片单，合并入 `content/watchlist.json` 并重新加密！

---

## 免费部署建议（大连免 VPN 秒开）

### 推荐方案 A：腾讯云 EdgeOne Pages（国内极速）
1. 将本项目推送到你的 **GitHub 私有仓库**（强烈建议设为 Private，这样 `content/` 原始素材也完全私密）。
2. 登录腾讯云 EdgeOne Pages，关联该仓库：
   - **构建命令**：`npm run build`
   - **输出目录**：`dist`
   - **环境变量**：添加 `FAMILY_PASSCODE=你的真实家庭口令`（以及可选的 `FAMILY_PASSCODE_HINT`）。
3. 每次 `git push` 自动加密构建并发布，大连手机端打开秒开！

### 备选方案 B：GitHub Pages
仓库已内置 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)：
1. 在 GitHub 仓库 `Settings → Secrets and variables → Actions` 新增 Secret：`FAMILY_PASSCODE`。
2. 在 `Settings → Pages` 中将 Source 设为 **GitHub Actions**。
3. 推送到 `main` 分支即自动加密并部署上线。

---

## 目录结构

```text
dalian-kl-home/
├── content/                 # 家庭原始数据（日记/片单/学习资料/照片）
│   ├── site.json            # 双城信息、2028高考倒计时配置
│   ├── diary.json           # 爸爸的 KL 日记
│   ├── watchlist.json       # 家庭观影清单
│   ├── study.json           # 专业探索、英文精读与爸爸每周寄语
│   └── media/               # 日记照片原图（构建时自动加密，不会暴露到 dist/）
├── public/vault/            # 脚本生成的 AES-256-GCM 密文与加密图片（.enc）
├── scripts/
│   ├── encrypt-vault.mjs    # 构建时端到端加密脚本
│   ├── sync-telegram.mjs    # Telegram Bot 日记/片单自动同步
│   ├── generate-study.mjs   # 本地 Ollama 高考/专业/英语生成脚本
│   └── merge-watchlist.mjs  # 合并微信发来的观影清单更新
└── src/                     # Vite + React + TypeScript 前端应用
```
