# 钢铁禁区 · 工程架构

## 构建与运行边界

开发入口为 [index.html](index.html) 和 [src/main.ts](src/main.ts)。TypeScript 工程由 Vite 处理，Three.js 是唯一的运行时 npm 依赖。`npm run build` 先运行严格类型检查，再生成 ES2022 的 IIFE 脚本和一份合并的 CSS。最后由 [offlinePage 插件](vite.config.ts) 将脚本、样式和 Three.js 许可写回 HTML，移除中间资源。

[verify-build.mjs](scripts/verify-build.mjs) 检查 `dist` 下文件数量、外部资源标签、内联脚本数量和 JavaScript 语法。离线浏览器测试直接打开 `file:///…/dist/index.html`，同时监视远程请求、加载失败、控制台和未捕获异常。单文件无需本地 HTTP 服务。字体使用系统可用字体，模型、贴图、图标和音频均由本地代码创建。

## 一帧如何运行

```text
键鼠 / 页面手势 ──→ Game ──→ Session + Flow ──→ 基地交易 / 对局 / 结算
                     │               │                       │
                     │          SaveStore ←───────────────────┘
requestAnimationFrame│
                     ├──→ FixedLoop ──→ Raid.step ──→ Combat / AI / Evac
                     │                       │
                     │                事件队列与当前状态
                     └──→ Display / HUD / Sound ←────┘
```

- [Game](src/app.ts) 负责 DOM、浏览器生命周期、输入与视听表现的衔接。`requestAnimationFrame` 用实际帧间隔驱动 [FixedLoop](src/core/loop.ts)。模拟的步长为 1/60 秒，单帧最多补 12 步。后台标签停止推进，过长的积压会丢弃，以免卡顿后连续追帧。对局时间跟随模拟时间。
- [Flow](src/core/flow.ts) 区分标题、基地、出击和结算。对话框使用栈结构。只有出击且栈为空才是 `live`。在搜查里进入改装台，返回时仍能回到原容器。若已拆除远程搜查所需配件，超出范围的容器会关闭。
- [Session](src/core/session.ts) 拥有玩家档案、当前任务、暂停快照和上次结算。`launch` 从基地扣出备用组件并复制出发装配。`suspend` 和 `resume` 在运行对象与数据快照间转换。`finish` 只为匹配当前车架与种子的任务结算一次。
- [Raid](src/gameplay/raid.ts) 先更新移动与交互，再处理飞艇、掉落物、访问区域、可搜查容器和撤离。一次性音效与视觉反馈由 `Combat.drain()` 取出。游戏逻辑可以不创建 DOM、WebGL 或 AudioContext 就在 Node 中运行。

## 模块入口

| 目录 | 主要职责与修改位置 |
| --- | --- |
| [config](src/config) | `rules.ts` 管理计时、驾驶、资源和经济基数。`vehicles.ts` 定义车架、模块、联动与属性合成。`map.ts`、`bots.ts`、`items.ts`、`settings.ts` 分别管地图、机械单位、货物和用户偏好 |
| [world](src/world) | 地形函数、道路、建筑与碰撞体布局、出击计划、初始填充、动态空投 |
| [physics](src/physics) 和 [vehicle](src/vehicle) | 二维空间索引、圆形与矩形碰撞、地形采样、驾驶、装配校验 |
| [ai](src/ai) | 机械状态、视线、有限追逐、回归、局部寻路与分离 |
| [gameplay](src/gameplay) 和 [extraction](src/extraction) | 对局状态与快照、能量和护盾、可识别目标、撤离计时与结果 |
| [inventory](src/inventory) | 物品表驱动的掉落、堆叠、转移、容量、排序和价值 |
| [economy](src/economy) 和 [progression](src/progression) | 交易、维修、出击扣账、经验、委托、入库与损失处理 |
| [render](src/render) | 图形上下文、车架装配、场景、镜头、地形、特效、天空和展示台 |
| [ui](src/ui) 和 [audio](src/audio) | 事件委派、HTML/CSS、地图画布、HUD、程序音效 |
| [save](src/save) | 本地存档、版本迁移、快照检查和可携带的备份文件 |
| [tests](src/tests) 和 [scripts](scripts) | 逻辑测试、模拟探索、地图审计、真实浏览器回归和性能测量 |

## 可复现的世界

世界坐标的 X 轴向东，Z 轴向南，Y 轴为高度。基础骨架种子为 40782。道路和地标由配置定位，地形、碰撞、驾驶与程序化建模共享布局。地图中央是原有工业区，四角各有一组独立的远途地标。[trails.ts](src/world/trails.ts) 提供次级道路，[terrain.ts](src/world/terrain.ts) 计算地高、坡面及地表类型。

[core/math.ts](src/core/math.ts) 的 `Rng` 可分出子随机流并保存状态。新出击种子来自浏览器的 `crypto.getRandomValues` 或手工输入，核心逻辑不调用 `Math.random`。[sortie.ts](src/world/sortie.ts) 将出击计划、位置、货物、机械单位、休眠状态和试制件的随机流分开。初始布局和投放时机可由种子重建。动态空投落点还取决于经过时的玩家位置、视角与周围容器。复现整个过程需要相同的输入轨迹和时间步。

[airlift.ts](src/world/airlift.ts) 先检查落点周围的通行空间、水面、出口和箱子，再计算避开屋顶与山坡的飞行高度。若所有候选都不满足要求，该局跳过飞越。航线、开始时间和已落地的容器编号均进入快照。恢复时沿用原值，编号已经存在就不再生成。

## 移动与遭遇

[Spatial](src/physics/spatial.ts) 按 18 米网格对障碍物分桶，一个障碍可横跨多个桶。查询戳避免同次查询重复处理。驾驶体在 XZ 平面分步移动，用圆形与圆形或轴对齐矩形的穿透量修正，遇到难解的角落回退到最近的安全位置。地面高度和侧倾单独采样。跟随镜头根据遮挡缩短距离并平滑恢复。小型拾取物和草丛可驶过。

[Navigation](src/ai/navigation.ts) 优先检查直达路径。受阻时在 4 米网格做有限 A* 搜索，限制斜向穿角，简化视线直达的中间点。搜索复用类型化数组。AI 远离玩家时减少更新，失去目标或超出活动范围时返回，持续受阻时重算路线或结束巡游。

[brain.ts](src/ai/brain.ts) 有休眠、启动、空闲、巡游、警觉、追逐、交互、返回和失效九种状态。机械清单在开局生成，失效单位不重生。[contacts.ts](src/gameplay/contacts.ts) 分开处理扫描回波、识别和可见标识。扫描可探知遮挡后的活动，但搜查和能量交互仍执行障碍检测。休眠机被唤醒时先进入启动阶段，音效和显示读取同一个事件。

## 模块装配与物资守恒

1. 每个车架有独立的 `Fitting`，键为 `drive / shell / cell / scan / cargo / pulse`。缺少某个键表示该位置原装。`statsFor` 每次从车架基础值开始，应用合法单件，再按组合计算联动。预览与正式结算使用同一份属性函数。
2. 出击时 `launch.fit` 保留出发装配，`Raid.fit` 可变，`licensed` 记录已获图纸。背包与未解锁挂件代表实物。[planSwap](src/vehicle/fitting.ts) 在副本中扣除新样品、退回旧样品，然后用新容量检查整包。检查失败不提交任何更改。成功只把当前能量和护盾截到新上限，保留原有冷却。
3. `Rover.refit` 分槽比较标识，只替换变更的子树并释放其网格。履带挂在车身根节点，传感器和脉冲座跟随上部旋转，其他部件跟随悬挂。[Bench](src/render/bench.ts) 与游戏共用车架生成逻辑，通过射线拾取组件。分解位置和试装状态只存在于视图。
4. [bag.ts](src/inventory/bag.ts) 的转移先求接收方能放下的数量，再从来源扣除完全相同的数量。未拾取的余量留在原处。地面货袋也属于可保存容器。
5. 成功时 [resolveRaid](src/progression/resolve.ts) 将挂载的未解锁实物与背包一起结算，更新库存与图纸，再保存最终搭配。失败时从出发及途中用过的自有模块中按概率损坏一件，所有车架共用损坏记录。任务累计值在结算或基地操作后统一检查，每条任务登记后不再发奖。

## 渲染与资源生命周期

- [Display](src/render/display.ts) 共享一个 WebGLRenderer，按界面选择标题和车库的 `Stage`、模块预览 `Bench` 或对局 `RaidView`。主视图使用 sRGB 输出、ACES 色调映射和可选的柔和阴影。展示场景可用深度与颜色缓冲做景深和辉光近似。
- [geometry.ts](src/render/geometry.ts) 合并固定几何，重复的草木、碎石、粒子、能量球和履带痕使用 InstancedMesh。地表分成 12 × 12 块，配合空间分组、视锥和距离裁剪。常规纹理尺寸为 4096，流畅档用 2048。渲染像素比有分档上限，总绘制像素还受 350 万上限约束。
- [industrial.ts](src/render/industrial.ts) 与 [frontier.ts](src/render/frontier.ts) 生成工厂及外围地标。材质使用程序化噪声、磨损、局部暗化与接触阴影近似。天空、远山、河水、烟柱、雨与履带反馈各自更新。逻辑层复用 128 个脉冲条目，视觉粒子使用独立的定长池。
- 地形可跨局复用，天气、机械、容器、车架和特效随本局重建。离开对局时先分离共享地形，再释放局内资源。回到主菜单、流畅档退回车库或下次出击需要切换地形精度时释放地形。[engine.ts](src/render/engine.ts) 集中释放几何、材质、纹理、阴影和实例资源，并防止共享阴影深度材质持有退出场景的贴图。
- [Sound](src/audio/sound.ts) 首次用户输入后创建 Web Audio 上下文。带限噪声、振荡器、滤波器、声像、增益与动态压缩组合出环境、引擎、提示与遭遇声音。事件按距离与相对方位播放。设备不支持音频时不影响模拟。

## 存档与恢复

| 本地键 | 内容 |
| --- | --- |
| `iron-exclusion.career` | v4 版本号、完整性校验值、玩家档案及可选任务快照 |
| `iron-exclusion.career.previous` | 上次正常写入的副本，主记录不可读时尝试恢复 |
| `iron-exclusion.settings` | 单独存储音量、画质、视野等偏好 |

[store.ts](src/save/store.ts) 兼容 v1 仓库字典、v2 档案以及 v3 基地数据。旧版地图快照不强行映射到新世界。加载 v4 时校验车架、任务种子、实体数、物品和容量、有限数值、状态枚举及飞艇容器关系。当前任务数据无法恢复时可保留有效基地进度。新版存档不会被常规自动保存覆盖。校验值用于发现意外损坏，单机版本不做防作弊认证。

局内计时为世界时间 elapsed 与开图、改装时间 planning 之和。旧版 v4 进行中的出击沿用原时限，新出击为 480 秒。局内快照含已侦察区域、用过的模块、当前装配、玩家姿态与冷却、箱子、背包、AI、脉冲池、随机流状态、访问记录及撤离进度。地图与显示资源从配置重建。手工备份由 [backup.ts](src/save/backup.ts) 导出同一格式。文件导入限制为 2 MB 和当前 v4，不能用不完整的局内快照覆盖档案。先解析并显示概要，确认后先写入本地存储，再切换会话。取消、解析失败或主记录写入失败不会替换当前会话。覆盖导入与新建存档都会重建回退副本。

## 验证与扩展

[自动回归入口](scripts/regression.mjs) 在同一份 HTML 上串行运行测试，记录时间、摘要值、退出码与浏览器异常。主流程、改装和战斗的长途撤离段由脚本读取浏览器快照，使用模拟驾驶输入抵达出口，交回浏览器完成倒计时。其余普通流程通过页面操作，稀有组合和截图使用独立的指定快照。十局模拟直接调用真实模拟接口，预先知道目标位置，不修改对局计时或跳过撤离。[测试报告](TEST_REPORT.md) 区分各类证据。

增加组件时需同步更新配置、接点模型与测试。增加试制件还需分配物品定义与发现途径。改变实体数量、世界结构或快照字段前应评估版本迁移，并使用旧档验证恢复与提示。新增资源需要明确由哪个场景持有和释放，之后用 `npm run test:resources` 检查跨局计数。
