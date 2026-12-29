# 主页维护说明

## 本次内容依据

- 内容以 `local/xufangfang_cv_source.pdf` 为准，姓名中文来自 `local/xufangfang.md`，头像来自 `local/xufangfang.jpg`。
- 同目录的 LaTeX 简历与 PDF 有差异，本次采用 PDF 中的学位、项目时间、研究表述及作者顺序。
- 页面以英文为主，保留中文姓名。Spaceland 标注为 bioRxiv 预印本及 Nature Communications 修回状态；Spaceland-omics、OmicsBind 标注为在研项目。
- 作者姓名后的星号与 PDF 一致，暂未额外解释星号的含义。
- `files/Fangfang-Xu-CV.pdf` 是原 PDF 的直接副本。

## 日常修改入口

| 内容 | 文件 |
| --- | --- |
| 联系方式、论文、项目、教育、荣誉 | `_data/academic.yml` |
| 首页个人介绍与栏目顺序 | `_pages/about.md` |
| 在线 CV | `_pages/cv.md` |
| 顶部导航 | `_data/navigation.yml` |
| 全站标题、简介、域名 | `_config.yml` |
| 页面布局与视觉样式 | `_layouts/academic.html`、`assets/css/academic-v2.css` |
| 公开照片、下载版 CV | `images/fangfang-xu.jpg`、`files/Fangfang-Xu-CV.pdf` |

模板示例文件仍保留在仓库中，但已在 `_config.yml` 中排除，不会作为个人成果发布。`local/` 同样不参与网站生成，且已被 Git 忽略。后续新增论文时，应更新学术数据和页面；不要直接启用模板示例集合。

## 访客统计与头像（2026-11-18）

- GoatCounter 在生产构建的学术页面上异步记录访问。站点代码在 `_config.yml` 的 `goatcounter.code`，留空可关闭统计。登录仪表盘可查看访问量、来源、地区和热门页面。<https://xufangfang408.goatcounter.com/>
- 统计脚本随站点发布，浏览器从本站加载脚本，再将访问数据发给 GoatCounter。更新时使用上游 `public/count.js` 并保留 ISC 许可说明。<https://github.com/arp242/goatcounter/blob/master/public/count.js>
- 仪表盘当前需要登录。若日后希望公开，先在 GoatCounter 中打开仪表盘的公开访问，再将 `goatcounter.public_dashboard` 设为 `true`，页脚会显示 `Visitor statistics` 链接。
- 站点从发布这次改动后开始使用 GoatCounter。旧的 Flag Counter 数据单独查看。<https://info.flagcounter.com/dkNY>
- 页面使用系统 Arial，中文使用系统中文字体。头像的圆形裁切通过 `assets/css/academic-v2.css` 设置，照片源文件可继续用作社交分享图。

### 首页访客地图

- 登录 GoatCounter，从右上角账户菜单进入 **API**，创建仅授予 **Stats** 权限的令牌。将令牌保存在 GitHub 仓库 **Settings → Secrets and variables → Actions**，名称为 `GOATCOUNTER_API_TOKEN`。<https://www.goatcounter.com/help/api>
- 在 GoatCounter 的 **Settings → Data collection** 中确认已启用 **Region**。国家列表留空时适用于所有国家。地区统计的粒度是省、州等一级行政区，启用后开始记录。
- 统计窗口从 UTC 日期往前推 6 个月的当天零点开始，到本次同步时间为止。目标月份没有对应日时取月末。每次从 GoatCounter 重新查询整个区间，历史覆盖范围取决于开始采集的时间和数据保留设置。页面读取旧版快照时仍显示原来的天数。
- 推送统计脚本或工作流后会触发 **Actions → Update visitor statistics**，也可手动运行。定时任务每小时的第 7、22、37、52 分钟检查一次。有变化立即更新 `visitor-stats` 分支的 `visitor-stats.json`，无变化时每小时最多发布一次。任务排队、GoatCounter 入库和 GitHub 缓存都可能导致延迟。
- 地图靠近视口且页面在前台时，每 5 分钟重新检查一次。主地址读取失败时改用 GitHub Contents API 获取同一份公开数据。刷新失败或读到更旧的数据时保留已显示的内容。页面以浏览器本地时区显示快照时间。刷新地图不会额外发送访问记录。
- 实心点表示已匹配到省州的访问。空心圈表示只能定位到国家或地区的访问，数量等于该地总数减去已画出省州点的数量。已知名称但缺少坐标的省州仍会列在明细里。没有国家或地区的访问不画点。地图和明细按位置接口的结果统计，若其合计与按小时汇总的全站 `total` 不一致，会标明 `with location data`。没有位置数据时只展示全站总数和空地图提示。
- 省州坐标来自 Natural Earth 的 Admin 1 label points (details)。国家或地区的参考点保存在 `assets/maps/visitor-country-centers.json`，取自 Natural Earth v5.1.2 的 1:10m Admin 0 countries 与 map units 的标签坐标。底图使用 Natural Earth 1:110m 数据，由 World Atlas 2.0.2 转换。<https://www.naturalearthdata.com/downloads/10m-cultural-vectors/> <https://github.com/topojson/world-atlas>
- 来源链接按域名合并，推广链接合并为 `Campaign links`。

#### 自己访问后没有显示

1. 在正式域名打开网页，检查开发者工具 Network 中发往 `xufangfang408.goatcounter.com/count` 的请求是否成功。浏览器拦截、GoatCounter 的忽略 IP 设置、站点主动退出统计等都会影响记录。本地预览默认不计入。可在控制台执行 `window.goatcounter?.filter()` 查看脚本的过滤原因，返回 `false` 表示脚本未过滤，仍需检查网络请求。
2. 在 GoatCounter 仪表盘检查是否已收到访问，以及 **Location** 和 **Region** 是否都已开启。开启会话统计时，同一会话反复刷新同一页面通常只计一次。同一地点的多次访问合并为一个标记。IP 定位受网络出口、代理和 VPN 影响，无法还原个人地址。后续开启地区采集也无法补齐此前未记录的省州。
3. 若仪表盘已更新，核对 [最近的工作流](https://github.com/xufangfang408/xufangfang408.github.io/actions/workflows/visitor-statistics.yml) 与 [公开快照](https://github.com/xufangfang408/xufangfang408.github.io/blob/visitor-stats/visitor-stats.json) 中的 `updatedAt`、`countries` 和 `regions`。仅在 GitHub Actions Secret 中保存 API 令牌。用 `node --test scripts/visitor-statistics.test.cjs` 可在本地离线验证统计逻辑。

## 新布局与发布修复（2026-10-07）

- 使用宽版布局和本地 Lato 字体，正文 18px。首页集中展示简介、照片和学术链接，内页使用简短信息栏。学术数据、照片和原始 PDF 不变。
- 已复现新版 HTML 加载旧版 CSS 时正文缩进原 214px 侧栏的问题。新版改用独立的 `assets/css/academic-v2.css`，引用附带 Jekyll 构建时间版本参数。旧版 `academic.css` 保留，兼容浏览器仍缓存的旧页面。
- `.gitattributes` 统一文本文件为 LF，图片、PDF、字体按二进制保存。无需修改全局 Git 配置，也无需对整个仓库执行换行符重写。
- 字体随站点发布，许可证为 `assets/fonts/Lato-OFL.txt`；中文使用系统字体。
- 构建工作流在 Jekyll 生成之后运行 `node scripts/verify-academic-site.cjs _site`，检查五个页面、独立样式地址与版本、字体、照片及 CV 下载文件，防止遗漏资源。

## 可选补充信息

1. Google Scholar、ORCID 链接（如有）。
2. 是否需要注明博士申请意向、入学年份和目标方向。
3. 论文中三位作者后的 `*` 是否表示共同第一作者／同等贡献，以便添加准确的脚注。
4. Spaceland 的正式论文示意图（如希望在首页展示）。
5. 论文审稿状态、在研项目进展变化后，应同步更新网页与 PDF。

## 本地预览与发布

标准 Jekyll 预览（需安装 Ruby 与 Bundler）：

```sh
bundle install
bundle exec jekyll serve --host 127.0.0.1
```

访问 `http://127.0.0.1:4000`。正式校验命令为 `bundle exec jekyll build --strict_front_matter`。

仓库的 Jekyll 检查工作流已调整为在 main/master 推送、PR 或手动操作时运行。该工作流只检查构建，不负责开启 GitHub Pages。

当前修改保存在本地，未提交或推送。发布时将修改推送至自己的仓库，再检查 GitHub 仓库 Settings → Pages。若采用分支发布，选择实际使用的主分支和根目录。默认网址为 `https://xufangfang408.github.io/`。

本地如无 Ruby，可用 `local/site-preview/` 中的临时预览查看页面。它使用 Liquid 模板生成浏览器预览，不替代完整 Jekyll 构建。

运行中的临时预览可用 `node local/site-preview/preview.cjs --render` 刷新。正式验证应使用 Jekyll 生成的 `_site/`，再执行上面的资源检查；不要把临时预览目录作为发布源。

本次已完成真实 Jekyll 3.10.0／github-pages 232 的生产构建、`--strict_front_matter` 和 `--safe` 检查；生成页面的桌面与手机显示、资源及旧样式缓存回归检查均通过。独立验证环境保存在忽略的 `local/jekyll-runtime/`，可用 `& .\local\jekyll-runtime\build-site.ps1 --safe` 重复正式构建。当前本地浏览器预览已更新为实际 Jekyll 输出。
