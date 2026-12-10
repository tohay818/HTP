# 数据贡献 Worker 部署说明

用户在结果页点「我愿意贡献此数据」后，浏览器把报告发到这个 Cloudflare Worker，Worker 写入公开仓库 `tohay818/HTP`：

```
contributions/2026-12-10/20261210071530-1a2b3c4d/
  ├── README.md     # 在 GitHub 上直接可读的展示页
  ├── drawing.png   # 原始绘画
  └── report.json   # 结构化数据
```

GitHub Token 只保存在 Worker 的加密变量里，静态网页中看不到。

## 2. 生成 Token

GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token：

- Repository access：Only select repositories → `HTP`
- Permissions → Repository permissions → **Contents: Read and write**
- 其他权限保持不开

复制生成的 `github_pat_...`。

## 3. 部署 Worker（网页控制台，不用装任何东西）

1. 登录 <https://dash.cloudflare.com> → Workers & Pages → Create → Create Worker，名字填 `htp-contribute` → Deploy。
2. 进入该 Worker → Edit code，把 [index.js](index.js) 全部内容粘贴进去替换 → Deploy。
3. Settings → Variables and Secrets，添加：

| 名称 | 类型 | 值 |
|---|---|---|
| `GITHUB_TOKEN` | **Secret** | 第 2 步的 token |
| `GITHUB_REPO` | Text | `tohay818/HTP` |
| `GITHUB_BRANCH` | Text | `main` |
| `ALLOWED_ORIGINS` | Text | `https://tohay818.github.io` |

4. 记下 Worker 地址，形如 `https://htp-contribute.xxx.workers.dev`。

## 4. 接到网站

编辑仓库根目录的 `js/config.js`：

```js
contributeEndpoint: 'https://htp-contribute.xxx.workers.dev'
```

提交推送后，结果页就会出现贡献按钮。本地用 `http://localhost:8000` 测试时，把它也加进 `ALLOWED_ORIGINS`（逗号分隔）。

## 限制

- 只接受 `ALLOWED_ORIGINS` 里的来源；单次最大 10MB；每个 IP 每小时最多 20 次（单实例内存计数，尽力而为）。
- 免费版每天 10 万次请求，超出只会被拒绝，不会扣费。
