# 安装包发布与更新源

从 2.2.0 起，开源项目恢复 GitHub 更新源：

- 发布页：https://github.com/luozhang1024/Edge-switch/releases
- 匿名 API：https://api.github.com/repos/luozhang1024/Edge-switch/releases?per_page=30

应用按 SemVer 比较版本并引导手动下载安装，不自动安装。网络失败或请求限流会明确提示。

验证并提交源码后构建 Windows 安装包、便携包、源码 ZIP 和 SHA256 校验，产物位于 `dist/tauri/v<版本>/`。发布标签使用 `v<版本>`，预发布使用 alpha.N、beta.N 或 rc.N。创建标签和 Release 需要当次明确授权。

Gitee 发布准备脚本保留为可选镜像工具；应用默认检查公开 GitHub 仓库。
