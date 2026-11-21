# 安装包发布与更新源

从 2.1.4 起，版本检查匿名访问 `https://gitee.com/api/v5/repos/luozhang52/edge-switch-releases/releases?per_page=100`，不依赖私有源码仓库，不在客户端放置访问令牌。

下载入口固定为 `https://gitee.com/luozhang52/edge-switch-releases/releases`。现有功能检查 SemVer 版本后引导用户打开发布页手动下载安装，并非后台自动安装。未发布时显示“仓库暂无已发布版本”；网络或权限失败不会误报为已经最新。

发布步骤：

1. 完成验证并提交代码，版本元数据保持一致，构建安装包和便携包。
2. 运行 `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/prepare-gitee-release.ps1`，生成 `dist/gitee/v<版本>/` 的上传文件。
3. Gitee 发行版使用标签 `v<版本>`，标题 `Edge Switch v<版本>`，发布说明使用 `docs/releases/v<版本>.md`。
4. 只上传 `dist/gitee/v<版本>/` 的文件；其中仅包含安装包、便携包、独立 EXE、第三方图标许可和 SHA256，不包含源码 ZIP、日志或个人配置。
5. 发布后匿名查询 Gitee API，验证标签可见、附件可下载、校验值匹配，再用低版本号验证升级提示。

源码 ZIP 仍由现有打包脚本在 `dist/tauri/` 本地生成作为源码备份。Gitee 网页自动提供的“源代码 ZIP”来自发布仓库自身，仓库只应维护发布说明及下载资料，不同步应用源码。

从 GitHub 更新源切换过来，需要先手动安装 2.1.4 或后续版本。首次发布前，Gitee 没有发行版，检查将正常显示暂无已发布版本。
