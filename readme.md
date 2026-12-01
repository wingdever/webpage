# 书签导航主页 · 部署与维护

ArchLinux 本地静态书签主页，使用 darkhttpd 分发，仅监听 `127.0.0.1:8080`。

## 一、目录结构

```
~/Projects/webpage/
├── index.html          （结构，仅 DOM）
├── styles.css          （全部样式）
├── bookmarks.json      （书签数据源，可编辑）
├── webpage.service     （systemd 用户服务定义）
└── js/
    ├── state.js        （全局状态 + FSA 能力检测 + setStatus/markDirty）
    ├── utils.js        （无副作用的工具函数）
    ├── render.js       （渲染 DOM）
    ├── editor.js       （新建/修改/排序模式 + 模态框）
    ├── drag.js         （拖拽排序逻辑）
    ├── storage.js      （打开/保存/导出 bookmarks.json）
    └── main.js         （入口，负责串联）
```

> 使用 ES Module，无需构建工具，darkhttpd 直接分发生效。

## 二、systemd 用户服务部署

### 首次部署

```bash
cp ./webpage.service ~/.config/systemd/user/webpage.service

systemctl --user daemon-reload
systemctl --user enable --now webpage.service
```

### 常用运维命令

```bash
systemctl --user status  webpage.service    # 查看状态
systemctl --user restart webpage.service    # 重启（一般不需要）
systemctl --user stop    webpage.service    # 停止
systemctl --user disable webpage.service    # 取消开机自启
journalctl --user -u webpage.service -f     # 实时日志
```

> 静态文件更新（HTML/CSS/JS/JSON）**无需重启服务**，直接刷新浏览器即可。

## 三、浏览器配置

| 浏览器 | 方式 | 是否可写入磁盘 |
|---|---|---|
| Firefox | 安装 **New Tab Override** 扩展，指向 `http://127.0.0.1:8080/` | ❌ 只读（可导出备份） |
| Chromium / Chrome / Edge / Brave | 直接设为首页或固定标签页 | ✅ 支持打开/保存 bookmarks.json |

## 四、日常使用流程

### 只读浏览
打开页面即可，支持搜索、导出备份，无需任何额外操作。

### 编辑书签（仅 Chromium 内核）
1. 点击顶部 **「打开 bookmarks.json」**，选择 `~/Projects/webpage/bookmarks.json`；
2. 状态栏变为「已绑定本地 bookmarks.json，可开始编辑」；
3. 此时才能点击 **新建 / 修改 / 排序** 按钮（未打开时点击会提示「不可写入，请先打开 bookmarks.json 文件」）；
4. 操作完成后点击 **「保存回原文件」** 写回磁盘；
5. 刷新页面查看效果。

### 三种编辑模式

| 模式 | 交互 |
|---|---|
| **新建** | 点书签 → 插到它前面；点空白 → 追加到末尾 |
| **修改** | 点书签 → 编辑；点分组标题 → 重命名 |
| **排序** | 按住卡片拖动，可跨分组调整位置 |

`ESC` 退出模式，或再次点击同一个按钮退出。

## 五、数据格式

```json
[
  {
    "group": "AI对话",
    "items": [
      { "name": "DeepSeek", "url": "https://chat.deepseek.com/" },
      { "name": "ChatGPT", "url": "https://chat.openai.com/", "isBlocked": true }
    ]
  }
]
```

- `isBlocked: true` → 卡片右上角显示小黄点，提示需代理访问；
- 字段省略 → 视为可直连，向下兼容旧数据。

### JSON 语法校验

```bash
jq . bookmarks.json
```

## 六、故障排查

| 现象 | 原因 / 解决 |
|---|---|
| 页面显示「加载 bookmarks.json 失败」 | 文件不在同目录，或 JSON 语法错误（用 `jq .` 校验） |
| 点「新建/修改/排序」弹「不可写入」 | 没先点「打开 bookmarks.json」，或浏览器不是 Chromium 内核 |
| 点「保存回原文件」失败 | 未授予读写权限，重新打开文件并点「允许」 |
| 改完文件刷新无变化 | 浏览器缓存，按 `Ctrl+Shift+R` 强刷 |
| 编辑模式点书签没反应 | 检查控制台是否有 JS 报错；确认 `js/` 目录完整 |

## 七、备份与恢复

- **页面内导出**：点「导出备份 JSON」下载 `bookmarks-backup.json`；
- **命令行备份**：
  ```bash
  cp bookmarks.json bookmarks.json.bak.$(date +%Y%m%d)
  ```
- **恢复**：把备份文件改回 `bookmarks.json` 覆盖原文件，刷新页面。

## 八、开发约定

1. 所有 JS 使用 ES Module（`type="module"`），通过 `import`/`export` 组织；
2. **状态集中在 `state.js`**，其他模块不得私建全局变量；
3. **渲染函数 `render()` 纯函数化**：只读 `state.bookmarks`，输出 DOM；
4. **编辑操作修改对象引用**，不依赖数组下标，避免筛选后错位；
5. CSS 使用半角符号，禁止全角短横线（曾导致编辑模式失效的历史 bug）。
