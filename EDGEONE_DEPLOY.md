# EdgeOne（原 EdgeOne Pages，现 EdgeOne Makers）部署说明

本项目「期数记录」的增删需要能读写数据，所以线上靠 **Edge Function + KV** 实现，接口路径与本机 dev 环境完全一致（都是 `/__records`），页面代码不用区分环境。

- 本机 `npm run dev`：走 `vite.config.js` 里的中间件，数据写进 `src/utils/record.js` 文件
- 线上 EdgeOne：走 `edge-functions/` 里的 Edge Function，数据存在 KV 命名空间

---

## 一、新增的文件

```
edge-functions/
├── __records/
│   ├── index.js      → 路由 /__records      GET 读取所有记录，POST 新增
│   └── [id].js       → 路由 /__records/:id  DELETE 删除一条
edgeone.json          → 构建配置（输出 dist、构建命令 npm run build、Node 20）
```

两个函数共用同一个 KV key：`records`，里面存整个记录数组的 JSON。

## 二、部署步骤

### 1. 上传代码

任选一种：

- **Git 集成（推荐）**：把项目推到 GitHub，EdgeOne 控制台 → 创建项目 → 导入 Git 仓库 → 框架会自动识别 Vite（构建命令 `npm run build`，输出目录 `dist`，已写进 `edgeone.json`）
- **直接上传**：本机执行 `npm run build`，把 **`dist` 文件夹**（要求 `index.html` 在最外层）连同 `edgeone.json`、`edge-functions` 一起上传

### 2. 开通并创建 KV

控制台 → **KV 存储** → 点击「立即申请」开通 → 「创建命名空间」，名称随意，例如 `records`。

### 3. 绑定命名空间（关键一步）

进入项目的 **KV 存储** 菜单 → 「绑定命名空间」：

- **变量名必须填 `records_kv`**（代码里按这个名字取）
- 命名空间选上一步创建的那个

> 如果你一定要用别的变量名，把 `edge-functions/__records/index.js` 和 `[id].js` 里 `getKV` 的 `records_kv` 一并改掉即可。

### 4. 重新部署

绑定 KV 后重新触发一次部署，让函数能读到绑定关系。之后访问站点 → 「记录」页即可增删，数据存在 KV 里，刷新、换设备都还在。

## 三、注意事项

- **免费配额**：KV 免费版读 100 万次/月、写（含删除）1 万次/月、存储 1 GB。你这个场景每添加或删除一条就是 1 次写，完全够用。
- **最终一致**：EdgeOne KV 是全球多节点、最终一致（最长 60 秒同步）。函数写完后直接把最新列表返回给前端，页面显示用的是返回值，所以看不到延迟；但如果两台设备同时操作，可能需要等一会儿才同步。
- **`record.js` 在线上是只读快照**：它会被打包进前端产物，只作为本地 dev 的存储。线上首次读取时 KV 是空的，列表就是空的，需要自己录入；想预置数据的话，先在线上录几条（或手动往 KV 的 `records` key 里塞 JSON 数组）。
- **路由无需额外配置**：项目用的是 hash 路由（`/#/about`）+ 相对路径资源（`base: './'`），部署到根域名或子路径都能直接访问。
- **本地与线上是两套存储**：本机录入的数据只在 `record.js` 里，不会同步到线上；线上数据也不会回到本地文件。
- **lock 文件**：项目里同时有 `package-lock.json` 和 `pnpm-lock.yaml`。平台检测到哪一个就用哪个装依赖，一般都能成功；如果构建时报依赖安装异常，删掉其中一个再推一次即可。

## 四、接口约定（排查问题时参考）

| 方法 | 路径 | 请求体 | 返回 |
|---|---|---|---|
| GET | `/__records` | — | `{ list: [{id, periods, value}] }` |
| POST | `/__records` | `{ periods, value }` | `{ list, message }`，校验失败返回 400 + `message` |
| DELETE | `/__records/:id` | — | `{ list, message }`，不存在返回 404 |

校验规则两端一致：`periods` 必须是大于 0 的整数且不能与已有记录重复，`value` 必须是 1~49 的整数。

## 五、构建环境注意（实际踩过的坑）

`edgeone.json` 里的 `nodeVersion` 必须是平台**预装的完整版本号**，否则构建直接失败：

```
14.21.3  16.20.2  18.20.4  20.18.0  22.11.0  22.17.1  22.21.1  24.5.0  24.11.0
```

另外 Vite 8.2.2 的 `engines` 要求是 `^20.19.0 || >=22.12.0`，所以：

| 配置 | 结果 |
|---|---|
| `"20"` | 非法版本号，配置校验后立刻 `Build error` |
| `"22.11.0"` | 合法但低于 22.12.0，vite 拒绝启动 → `ELIFECYCLE Command failed with exit code 1`，约 1 秒失败 |
| `"22.17.1"` | ✅ 正常构建 |

判断依据：构建日志里出现 `Node.js vX.X.X` 那行就是实际用的版本；如果是秒级失败且没有任何 vite 输出，基本就是 Node 版本问题。

