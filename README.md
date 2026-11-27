# sileo-repo

axis 的越狱软件源（**RootHide rootless**，`iphoneos-arm64`），由 GitHub Pages 托管。

## 在 Sileo 添加

```
https://axisovo.github.io/sileo-repo
```

或 Cydia / Zebra 添加同一地址。

## 收录的包

| 包 | 说明 |
|---|---|
| `com.axisovo.dsh-ios-roothide` | DSH 双端（web 端 + CLI 端），自带裁剪运行时，≈ 41 MB |
| `com.axisovo.dsh-ios-roothide-slim` | 同上但依赖设备已有的 dsh，≈ 0.5 MB |
| `com.axisovo.dsh-cli-lingjia` | 纯 CLI + 破甲 `/purge`，≈ 44 KB |
| `com.axisovo.dsh-mobile` | 移动客户端外壳（PWA / WebClip / 控制台），≈ 185 KB |

## 目录结构

```
Packages / Packages.gz   索引（Sileo 读 Packages.gz）
Release                  源元信息 + 校验和
debs/*.deb               实际的包
icons/                   图标
sileo-featured.json      精选位
index.html               浏览器打开时的说明页
build-repo.mjs           从 debs/ 重新生成索引
```

## 发新版

```bash
# 1) 换掉 debs/ 里的包
cp /path/to/new.deb debs/

# 2) 重建索引
node build-repo.mjs

# 3) 推上去
GITHUB_TOKEN=... node scripts/upload.mjs
```

索引里的 `Size` / `SHA256` 都是脚本现算的，不要手改。

## 为什么是 RootHide 格式

- 所有包架构写 `iphoneos-arm64`（rootless）
- 包内路径一律 `/var/jb/...`，不碰 `/var/mobile/Library` 这类裸路径
- 不注入任何进程，RootHide 的隐藏机制与之无关
- 守护进程用 `platform-application` + `no-sandbox` 之外的普通 mobile 身份运行

## License

MIT
