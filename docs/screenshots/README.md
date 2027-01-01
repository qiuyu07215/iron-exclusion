# 实机截图 · 第 17 工业区

下列图片来自 Playwright 在桌面 Chrome 中断网打开游戏单文件时的原始截屏。点击文字可查看原图。测试环境与步骤详见[验收报告](../../TEST_REPORT.md)。

## 八分钟出击

[首次开图](pressure-map.png)显示编号、信号搜索区与本局开放的远端出口。[扫描回波](pressure-scan.png)在任务提示下方报告方向和距离段，画面中 20 米的黄标是已知的入区补给。[损坏维修](pressure-repair.png)显示基地改装台的修复入口和费用。扫描和维修截图使用指定测试存档。下方为历史版本截图，南线接驳站现已关闭。

## 南线五种天气

2026 年 12 月 31 日，1440 × 900，精细画质。使用「砾岩」正常出击，在出生点朝北看回收站，按 X 转向正南看 55 米外的接驳站，再倒车进圈。最后一列拍摄时车辆已进入撤离区，光柱和箭头已隐藏，停车位置随制动时机略有不同。

| 天气 | 种子 | 朝北 · 场坪 | 朝南 · 信标 | 圈内 |
| --- | ---: | --- | --- | --- |
| 晴朗 | 716042 | [入口](south/clear-entry.jpg) | [信标](south/clear-beacon.jpg) | [倒计时](south/clear-extract.jpg) |
| 扬尘 | 1 | [入口](south/dust-entry.jpg) | [信标](south/dust-beacon.jpg) | [倒计时](south/dust-extract.jpg) |
| 阵雨 | 14 | [入口](south/rain-entry.jpg) | [信标](south/rain-beacon.jpg) | [倒计时](south/rain-extract.jpg) |
| 晨雾 | 5 | [入口](south/mist-entry.jpg) | [信标](south/mist-beacon.jpg) | [倒计时](south/mist-extract.jpg) |
| 静夜 | 25 | [入口](south/night-entry.jpg) | [信标](south/night-beacon.jpg) | [倒计时](south/night-extract.jpg) |

### 晴朗天气同机位对照

| 1.1.0 原画面 | T11 调整后 |
| --- | --- |
| ![原回收站场坪](south/before-entry.jpg) | ![调整后的场坪和路肩](south/clear-entry.jpg) |
| ![原接驳站信标](south/before-beacon.jpg) | ![收窄后的接驳站信标](south/clear-beacon.jpg) |

### 不同距离的信标

以下四张用独立测试存档固定车位，画质为流畅，分辨率为 1280 × 720。近处收窄光柱，远处恢复原宽度。南线未启用时只保留红色立柱标识。

[晴朗 18 米](south/range-clear-18.jpg) · [晨雾 150 米](south/range-mist-150.jpg) · [晴朗 250 米](south/range-clear-250.jpg) · [阵雨 55 米，南线未启用](south/range-rain-55.jpg)

以下各节保留 1.0.0 验收时的截图。

## 从基地出发

[主菜单](01-menu.png) · [车库](02-garage.png) · [出击准备](03-deploy.png) · [南线入口](04-entry.png) · [搜查补给](05-search.png) · [大地图](07-map.png)

![单文件主菜单](01-menu.png)

## 模块化车架

打开基地改装台或在局内按 G。点选模型或左侧部位，查看装配效果，再决定是否换装。

[车架分解视图](assembly-overview.png) · [从残骸发现飞轮](assembly-discovery.png) · [现场试装](assembly-field.png) · [成功带出图纸](assembly-unlock.png)

![在能源舱试装惯性飞轮](assembly-field.png)

## 遭遇、撤离与存档

[能量与护盾](pve-recharge.png) · [搜查机械残件](pve-salvage.png) · [飞艇空投](flight-parachute.png) · [撤离倒计时](08-extract.png) · [成功结算](09-results.png) · [失败结算](16-failure.png) · [本地备份](backup-export.png) · [静夜出击](weather-2.png)

![成功带回首批物资](09-results.png)

## 固定位置取景与指定测试存档

以下截图使用指定的车架和位置，或预先放入六件样品的独立测试存档。图片仍由同一发布版实时绘制。常规出击中需自行抵达这些地点、获得并安装相应组件。

[六件试制件与三组联动](scenario-all-modules.png) · [扫描识别休眠机](scenario-reveal.png) · [赤砾矿坑](landmark-quarry.png) · [泊湾拆解坞](landmark-breaker.png) · [天穹阵列](landmark-array.png) · [日镜温室](landmark-farm.png)

![赤砾矿坑的斗轮机](landmark-quarry.png)

[返回操作说明](../../README.md)
