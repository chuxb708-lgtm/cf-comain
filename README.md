# ☁️ CF 域名管理工具

一站式 Cloudflare 域名批量管理工具，支持域名生成、批量添加、邮件路由配置、状态查询。

> 双击 exe 即用，自动打开浏览器，关闭网页自动退出进程。

## ✨ 功能

| 功能 | 说明 |
|------|------|
| **域名生成器** | 按前缀 + 序号 + 后缀批量生成域名列表 |
| **批量添加** | 一键添加域名到 Cloudflare + 启用邮件路由 + 配置 Catch-All 转发 |
| **查询状态** | 批量查询域名 NS、邮件路由、Catch-All 状态，支持导出 CSV |
| **添加记录** | 自动记录每日添加统计，按日期汇总，支持查看批次明细 |
| **系统设置** | API Key 验证、自动获取邮箱和 Account ID |

## 🛠️ 技术栈

- **前端**：Vue 3 + Vuetify 3 (Material Design)
- **后端**：Python 标准库 HTTP Server（API 代理 + 静态文件服务）
- **打包**：PyInstaller 单文件 exe
- **设计风格**：现代 SaaS 风格（类似 Notion / Vercel）

## 📦 使用方式

### 方式一：直接使用 exe（推荐）

1. 从 [Releases](../../releases) 下载 `CF域名管理.exe`
2. 双击运行，浏览器自动打开
3. 在「设置」页填入 Cloudflare Global API Key，点击验证
4. 开始使用

### 方式二：源码运行

```bash
# 安装前端依赖
cd web
npm install

# 开发模式（前端热更新）
npm run dev

# 另开终端，启动后端
cd ..
python server.py
```

### 方式三：自行打包

```bash
# 构建前端
cd web && npm run build && cd ..

# 打包 exe
pyinstaller --onefile --windowed --name "CF域名管理" --add-data "web/dist;web_dist" --icon app-icon.ico server.py
```

## 🔑 获取 API Key

1. 打开 [Cloudflare API Tokens](https://dash.cloudflare.com/profile/api-tokens)
2. 页面下拉 → **API 密钥** → **Global API Key** → 查看
3. 输入 Cloudflare 密码 → 复制 Key
4. 粘贴到工具的「设置」页

## 📁 项目结构

```
├── server.py                  # Python 服务端（静态文件 + CF API 代理 + 心跳）
├── app-icon.ico               # 应用图标
├── web/
│   ├── package.json
│   ├── vite.config.js         # Vite 配置 + CF API 代理（开发模式）
│   └── src/
│       ├── main.js
│       ├── App.vue            # 主布局 + Tab 导航 + 日志终端
│       ├── plugins/vuetify.js # Vuetify 主题配置
│       ├── styles/main.css    # 全局样式
│       ├── composables/
│       │   └── useCloudflare.js  # CF API + 状态管理 + 历史记录
│       └── views/
│           ├── GeneratorView.vue  # 域名生成器
│           ├── BatchAddView.vue   # 批量添加
│           ├── QueryView.vue      # 查询状态
│           ├── HistoryView.vue    # 添加记录
│           └── SettingsView.vue   # 系统设置
```

## ⚙️ 特性

- **单实例**：重复双击 exe 不会多开进程，只会唤起浏览器
- **自动退出**：关闭网页后 15 秒内服务器自动退出，不留残余进程
- **本地持久化**：配置和历史记录保存在 exe 同目录的 JSON 文件中，不依赖浏览器
- **零依赖运行**：单文件 exe，不需要安装 Python / Node.js

## 📄 License

MIT
