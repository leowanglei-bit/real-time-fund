# 基金取数链路对照表（real-time-fund · 我方 fork）

> 生成时间：2026-11-30 16:30 CST ｜ 依据：`app/api/fund.js`（2487 行，第 5 个本地版本）+ 实测探活
> 用途：上游同步时的判据表——凡是改动本表任一行对应代码的上游提交，按「绿档（默认全收）」处理，
> 除非该提交同时改了 UI，才降为黄档逐个批。

## 1. 链路清单

| #   | 链路                     | 函数（行号）                                                                   | 接口 / 端点                                                                                | 覆盖（实测样本）                                                   | 失败降级            | 维护方                            |
| --- | ------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------- | --------------------------------- |
| 1   | 盘中估值·数据源1         | `fetchFundValuationLastBatched`(1017) / `processFundValuationLastQueue`(932)   | `fundcomapi.tiantianfunds.com/mm/newCore/FundValuationLast`（批量 50、stale 10s、超时 8s） | 指数型 2/2 有值；主动 2 只、QDII 1 只、债 1 只全为 null            | 抛错 → 链路 5       | 上游作者适配东财                  |
| 2   | 盘中估值·数据源2/3       | `fetchSinaEstimateNetworthResponse`(1070) → `fetchFundValuationBySource`(1310) | `stock.finance.sina.com.cn/.../getEstimateNetworthPic`（JSONP、超时 10s、inflight 去重）   | 指数 2/2、主动 2/2 有值；QDII 有值但时间戳滞后一日；债券**无数据** | 抛错 → 链路 5       | 上游作者适配新浪                  |
| 3   | 盘中估值·数据源4（QDII） | `fetchQdiiValuationFromSupabase`(1136)                                         | Supabase `gs_qdii` 表                                                                      | 本地/Pages **未配置 Supabase → 恒 null**                           | 返回 null           | 上游作者（需自建后端）            |
| 4   | 净值与历史指标           | `fetchNavMetricsFromTrendFallback`(725)                                        | `fund.eastmoney.com/pingzhongdata/{code}.js`（缓存 1h）                                    | 4/4 样本有值，2272–3293 个净值点                                   | 返回 null，字段留空 | 上游作者适配东财                  |
| 5   | 估值失败兜底包           | `fetchFundDataFallback`(828)                                                   | 复用链路 4 + 链路 8                                                                        | 所有类型可出「净值、涨跌、上一净值」，`noValuation:true`           | 彻底失败才 reject   | 上游作者                          |
| 6   | 申赎确认天数             | `fetchFundConfirmDays`(1391)                                                   | `fundmobapi.eastmoney.com/FundMNewApi/FundMNBaseInfo`（缓存 24h）                          | 实测 161725/002910/000032 = T+1，161130(QDII) = T+2                | 返回 null           | 上游作者                          |
| 7   | 前十大重仓               | `fetchFundHoldings`(1531)                                                      | `FundMNInverstPosition` + 腾讯 `qt.gtimg.cn`（个股涨跌）                                   | 实测两只均 10 只持仓                                               | pingzhongdata 兜底  | 上游作者                          |
| 8   | 基金搜索                 | `searchFunds`(1716)                                                            | `fundsuggest.eastmoney.com/FundSearch/api/FundSearchAPI.ashx`                              | 实测 002910 命中                                                   | 抛错                | 上游作者                          |
| 9   | 大盘指数                 | `fetchMarketIndices`(1924)                                                     | 腾讯 `qt.gtimg.cn` + `getgztpx.934585316.workers.dev`（TOPIX）                             | 上证/深证/创业板正常；**TOPIX Worker 在本机网络不可用**            | 单项缺失            | 上游作者（Worker 是作者私有服务） |
| 10  | 关联板块报价             | `fetchEastmoneySectorQuotesBatch`(301)                                         | `push2delay.eastmoney.com/api/qt/ulist.np/get`                                             | 实测 BK0475/BK0447 正常                                            | 板块列留空          | 上游作者                          |
| 11  | 分红记录                 | `fetchFundDividends`(641)                                                      | 复用链路 4                                                                                 | —                                                                  | 返回空              | 上游作者                          |
| 12  | 区间/历史走势            | `fetchFundHistory`(2243)、`fetchFundPeriodReturns`(2225)                       | 复用链路 4                                                                                 | —                                                                  | 返回空              | 上游作者                          |
| 13  | 反馈提交                 | `submitFeedback`(2011)                                                         | `api.web3forms.com/submit`                                                                 | 可选功能                                                           | 静默失败            | 上游作者                          |

## 2. 基金类型 × 估值通道覆盖矩阵（2026-11-30 16:05 实测）

| 基金                           | 类型        | 数据源1 天天基金 GSZ/GSZZL/GZTIME | 数据源2 新浪 ds2                          | 数据源3 新浪 ds3      | 结论                           |
| ------------------------------ | ----------- | --------------------------------- | ----------------------------------------- | --------------------- | ------------------------------ |
| 161725 招商中证白酒指数(LOF)A  | 指数型-股票 | 0.5718 / +0.20% / 15:00 ✓         | 0.5718 / +0.199%                          | 0.5716 / +0.161%      | 三源一致，ds1 优先             |
| 110020 易方达沪深300ETF联接A   | 指数型      | 1.7061 / +1.26% / 15:00 ✓         | 1.7054 / +1.214%                          | 1.6954 / +0.622%      | 同上                           |
| 002910 易方达供给改革混合      | 混合型-灵活 | **null**                          | 7.2638 / +1.679%                          | 7.1665 / +0.316%      | 只在 sina 有 → 我方兜底生效    |
| 110022 易方达消费行业股票      | 股票型      | **null**                          | 2.9602 / +0.346%                          | 2.9622 / +0.413%      | 同上                           |
| 161130 易方达纳斯达克100(QDII) | 指数型-海外 | **null**                          | 4.0850 / +4.17%（**时间戳 11-28 05:04**） | 4.0262 / +2.67%（同） | 新浪滞后一日，QDII 应走数据源4 |
| 000032 易方达信用债A           | 债券型-长债 | **null**                          | **无数据（0 点）**                        | 无数据                | 债券类无盘中估值，属正常       |

要点：

- 天天基金对**主动管理型**已停止下发盘中估值（GSZ/GSZZL 恒 null），指数型仍正常。
- 新浪 ds2 与天天基金口径一致（161725：0.20% vs 0.199%），ds3 为更保守的另一套加权。
- 债券基金四个通道都没有盘中估值，只能显示最新净值与涨跌，不是 bug。

## 3. 我方补丁层（同步时必须「重放」，不可被上游覆盖）

| 补丁                                                  | 文件                                        | 判据（怎么确认它还在）                                            |
| ----------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| 估值兜底：ds1 无 GSZ 时依次试 ds2、ds3（QDII 不兜底） | `app/api/fund.js` `fetchFundData` 内 ~18 行 | 主动基金（002910）页面有估算涨幅；`valuationSource` 为 `sina_ds2` |
| `basePath` / `assetPrefix`                            | `next.config.js`                            | 线上 CSS 请求带 `/real-time-fund/` 前缀且 200                     |
| Pages 部署权限 `pages:write` + `id-token:write`       | `.github/workflows/nextjs.yml`              | CI deploy job 绿                                                  |
| 扫描导入去登录门槛                                    | `app/hooks/useScanImport.js`                | 未登录点相机直接弹「选择持仓截图」                                |
| 嵌入模式 + 主题跟随                                   | `app/layout.jsx` + `app/globals.css`        | 被内嵌时 `.brand/.footer` 为 none、`data-theme` 随 `?theme=`      |

## 4. 已知外部风险（不在我们控制内）

1. **TOPIX Cloudflare Worker**（链路 9）：`getgztpx.934585316.workers.dev` 是上游作者私有服务。实测本机直连超时、经代理返 404（Cloudflare error 1042），当前**取不到东证指数**。影响面仅行情指数展示，不影响基金估值与收益。
2. **Supabase 未配置**（链路 3）：数据源4、关联板块、云端同步全部依赖它；未配置时这些列为空/不可用，属预期行为。
3. **东财接口随时会变**：`fundgz.1234567.com.cn` 与 `F10DataApi.aspx` 已先后下线，全靠上游跟得更快；这就是「取数类提交默认绿档全收」的理由。
4. **新浪 ds2/ds3 是估算**：前十大重仓加权，季报滞后，与真实净值通常有偏差；不得当作净值使用。
