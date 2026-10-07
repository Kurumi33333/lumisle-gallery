# Lumisle Gallery — Gemini 迁移上下文

> 这是一个“继续开发”任务，不是重新设计任务。请先完整阅读本文件，再解压并检查 `lumisle-hero-r3f-v02-fixed.zip`，然后对照 `01_CONCEPT_NORTH_STAR.png` 与 `02_ACCEPTED_STATIC_V02.png` 工作。

## 0. 当前任务一句话

把当前已经“差不多对胃口”的 Lumisle Gallery Hero Demo，继续升级成 **真正的高质量 3D 复古相册 Hero**：重点只做 **浮雕皮革魔法书壳、真实纸张翻页、PBR 光影和真实桌面道具**，不要扩功能，不要推翻构图。

---

## 1. 项目定位（来自原开发手册）

项目名：`lumisle-gallery`

定位：一本运行在浏览器里的复古 3D 相册。用户看到的不是照片网格，而是一本文艺、沉浸、可翻页的皮质相册。核心体验关键词：**温馨、艺术、设计感、沉浸**。

原产品技术栈：
- Next.js（原手册写 Next.js 15 / App Router）
- React Three Fiber
- Drei
- Three.js
- GSAP
- Zustand
- Tailwind
- Vercel Static

产品架构原则：**无后端**。照片 + `album.json` 在构建阶段合并 EXIF，生成 `manifest.json` 与缩略图，浏览器静态读取。

注意：当前阶段是 **视觉 Hero Demo**，不是完整产品。不要现在做数据管道、上传、BGM、后台、移动端完整功能。

---

## 2. 用户已经锁死的视觉方向

### 2.1 视觉北极星

`01_CONCEPT_NORTH_STAR.png` 是最重要的视觉目标。用户评价它：

> “图1最符合 简直就是神迹”

目标气质：
- 暖金色 / 琥珀色电影感
- 深色胡桃木桌面
- 中央一本厚重的复古皮革相册
- 奶油色厚纸页
- 旅行 / 生活照片像真实相纸一样贴在内页
- 一张页面处于优雅的翻页中段
- 背景有老相机、旧书、信纸、钢笔等，但都只能辅助主书
- 轻微景深、暗角、胶片颗粒
- 画面高级、克制、怀旧、收藏品感

### 2.2 “魔法书”的正确理解

用户后来明确：主书外形要更像 **有浮雕皮革材质的魔法书 / grimoire**。

但不是 RPG 道具书。

正确关键词：
- premium embossed leather grimoire
- antique embossed spellbook
- carved / debossed leather tome
- ornate but restrained leather book
- deep brown / wine-brown leather
- thick spine with raised bands
- thick page block
- embossed border / shallow relief / subtle gold stamping

必须避免：
- 大眼球
- 骷髅
- 锁链封印
- 大块发光符文
- 巨大宝石
- 尖刺
- 过量金属装甲
- 廉价 RPG 道具感

核心概念：

> **“去魔法化的高级魔法书”**：保留厚重、浮雕、仪式感、收藏感；删除夸张魔法符号。

---

## 3. 当前用户已接受的构图

`02_ACCEPTED_STATIC_V02.png` 是当前已接受的视觉基线。用户看到此前版本后说：

> “差不多对胃口了”

因此以下布局不要轻易改：
- 左上：`Lumisle Gallery`
- 左上副标题：`YOUR STORIES. A BRIGHTER PLACE.`
- 右上：极简说明和音乐/全屏/更多图标
- 中央：打开的相册，占画面绝对视觉重心
- 左后：少量旧书
- 右后：复古相机
- 左前：信纸 + 黑金钢笔
- 底部中间：页码导航
- 右下：极轻的交互提示

不要改成：
- 卡片墙
- SaaS dashboard
- 多面板 UI
- 大量玻璃卡片
- 花哨游戏 HUD

---

## 4. 当前代码/文件状态

### 4.1 视觉参考版

`lumisle-hero-demo-v02.zip`

用途：**视觉基线，不是最终技术路线**。

特点：
- 零依赖 / 轻量版
- 可以直接打开
- 当前构图已经被用户接受
- 有暖光、旧书、相机、钢笔、相册、基础翻页视觉

问题：
- 本质不是最终真 3D
- 翻起的页仍像“硬板”
- 真实纸张卷曲不足
- 相机等道具偏占位

不要继续在这个版本上堆复杂功能。它主要用来比视觉。

### 4.2 当前真正要继续开发的版本

`lumisle-hero-r3f-v02-fixed.zip`

这是当前 **R3F / 真 3D 路线** 的起点。

历史问题：之前用户直接双击 `index.html`，浏览器通过 `file://` 读取 `src/main.jsx`，触发 ES Module/CORS 拦截，白屏。

现在已经补了启动方式：
- 解压
- 双击 `START_DEMO.bat`
- 首次会自动安装依赖
- 用 Vite 本地服务器打开（不要再 `file://` 双击 index.html）

用户最新回复“好了”，说明启动问题已经解决。

当前 R3F v0.2 方向：
- 真 3D 场景
- 分段页面几何
- 当前实现目标是让页面实时弯曲，而不是整体刚性旋转
- 皮革壳、纸张、灯光、DOF 等都准备往 PBR 路线升级

**请先实际运行、截图、检查当前代码，再改。不要凭本文件猜代码结构。**

---

## 5. 翻页：关键技术方向

原开发手册已把翻页定义为最大技术难点。

目标状态机：

`IDLE -> DRAGGING -> SNAPPING -> FLIPPING -> IDLE`

最终需要：
- 点击翻页
- 后续支持 drag / pointer progress
- 页面中轴弯曲
- 页角卷曲
- 翻页过程中的阴影变化
- 正反面材质正确
- 不能出现镜像文字
- 纸张不能像硬塑料板

### 5.1 最值得借鉴的轮子：Wawa 3D Book Slider

官方教程：
https://wawasensei.dev/tuto/3d-book-slider-landing-page-threejs-and-react

最终源码：
https://github.com/wass08/r3f-animated-book-slider-final

Demo：
https://r3f-animated-book-slider-final.vercel.app/

这是当前最重要的动态页面参考。

其核心实现（此前已审计过源码）：
- R3F + Drei + Three + maath
- 页面使用 `BoxGeometry`
- 沿页面宽度切成约 30 segments
- Bone chain + Skeleton + SkinnedMesh
- 根据 x 坐标做 skin weight
- `useFrame` 内控制各 bone rotation
- 同时叠加 inside curve / outside curve / turning curve / fold
- 使用 `easing.dampAngle`
- 翻页时间约 400ms 量级

此前源码中的典型参数：
- `PAGE_WIDTH = 1.28`
- `PAGE_HEIGHT = 1.71`
- `PAGE_DEPTH = 0.003`
- `PAGE_SEGMENTS = 30`
- `insideCurveStrength = 0.18`
- `outsideCurveStrength = 0.05`
- `turningCurveStrength = 0.09`
- `easingFactorFold = 0.3`

不要机械照抄数值；重点是 **skinned page + 多骨骼渐进弯曲** 的方法。

用户非常认可 Wawa 的视觉，曾明确说：

> “Wawa 3D Book Slider最牛逼”

### 5.2 推荐最终书结构

```
Grimoire shell (GLB / mesh)
├─ FrontCover
├─ BackCover
├─ Spine
├─ static thick PageBlock
└─ removable Ornaments
+
Dynamic Pages
├─ 1~2 active SkinnedMesh pages
├─ ~30 bones or equivalent segmented deformation
├─ independent front/back photo materials
└─ click -> later drag controlled flip progress
```

关键性能思路：
- 不要真的模拟 200 张动态页
- 静态 page block 假出厚度
- 只有当前 1~2 张页是真动态几何

---

## 6. 已研究 / 已锁定的 3D 资产

非常重要：**“锁定”不等于已经下载到项目里。**

很多是候选资产/采购对象。接手后必须检查本地项目里是否真的存在对应 GLB/FBX/纹理；没有就不要假装已经导入。

### 6.1 主书视觉母版：已锁方向

**Ancient Leather-Bound Tome with Lock — CGTrader**

https://www.cgtrader.com/3d-models/various/various-models/ancient-leather-bound-tome-with-lock

用户在候选图里直接选了它（“3”）。

优点：
- old worn leather
- aged cracked leather binding
- gold embossing
- metal corners
- ripped/aged page edges
- fabric bookmark
- PBR textures
- UV mapped

定位：**视觉母版 / 外壳气质参考**。

风险：
- 当前已看到的信息没有明确证明它本身 rigged/openable
- 所以不要假设它能负责翻页

### 6.2 主书技术母版：已锁

**Old Magic Book Openable — CGTrader**

https://www.cgtrader.com/3d-models/interior/office-interior/old-magic-book-openable

此前核验到：
- fully rigged and animated
- 可从单页/中间打开
- 7 individual pages
- page turn animation baked in FBX
- 每张可翻页是 separate object + separate material
- 提供无图片版页面纹理，便于自定义

定位：**技术结构参考 / 可用 rig 参考**。

用户的整体策略已经对齐为：

> 视觉外壳参考 3 号 Tome；动态页参考 Openable / Wawa。

### 6.3 备用主书：可用但不是首选

**Ancient Leather Bound Tome (With LOD) — Fab**

https://www.fab.com/listings/25994f8c-f078-413e-bb12-e73848942db3?lang=en

特点：
- dark brown weathered leather
- debossed patterns
- aged yellow pages
- leather strap + clasp
- FBX / GLTF / GLB / USDZ

优势：对 Web/R3F 格式最友好。

但视觉“神性”略弱于用户选中的 3 号方向。

### 6.4 华丽浮雕参考：不要直接照搬

**Ornate Leather Fantasy Grimoire Book — CGTrader**

https://www.cgtrader.com/3d-models/architectural/decoration/ornate-leather-fantasy-grimoire-book

可参考：
- embossed / ornate leather
- brass-like metal corner details
- spine strapping

风险：金属装饰过多，容易变 RPG 道具。

---

## 7. 已锁背景道具资产

### 7.1 Victorian Books：已通过用户视觉验收

Fab：
https://www.fab.com/listings/b854a7da-235a-4c18-aa88-4e832efbbfcf

此前检索并核验到的包内容包括：
- 10 本独立 Victorian 旧书
- 2 组书堆
- 1 本打开书
- 8 张独立纸条/信纸
- 1 个烛台
- 4K PBR
- clean topology
- non-overlapping UV
- FBX / GLTF / GLB / USDZ

用户对这套直接回复：

> “过”

因此它同时解决：
- 旧书堆
- 信纸
- 烛台/暖金属小道具

真正导入场景时只放少量：
- 1 本暗红厚书
- 1 本深棕旧书
- 1 本墨绿/黑色书

不要把整个资产包堆满桌面。

### 7.2 老相机

方向已经确定为 Leica / vintage rangefinder 风格。

但 **当前没有最终锁定具体可交付模型**。

现有 Demo 里的相机仍偏占位/符号化。

下一阶段应选：
- 深色机身
- 黄铜/银色少量金属
- 不要大 Logo 抢戏
- 真 3D、可近景
- 最好 GLB/FBX + PBR

### 7.3 钢笔

方向：黑色 + 暖金/黄铜细节的 fountain pen。

当前 Demo 的前景钢笔构图可保留，但最终资产还未明确锁死。

### 7.4 橄榄枝 + 花瓶

曾研究过，但用户决定：**先做，不继续囤资产**。

因此目前不是必须项。

后续如补：
- 稀疏橄榄枝
- 黑陶 / 深灰陶 / 做旧陶器
- 不推荐透明现代玻璃瓶

---

## 8. 已锁材质 / 环境方向

### 8.1 Leather PBR

Poly Haven Brown Leather：
https://polyhaven.com/a/brown_leather

目标：
- deep brown / wine brown
- roughness 较高
- 真实皮革 grain
- 用 normal/bump 呈现细纹
- 浮雕边框/图案最好用 geometry 或 height/normal，而不是纯贴图画出来

当前 R3F 项目里已有本地 `public/textures/leather.jpg`，但请检查它具体来源与用途，不要假设已经达到最终 PBR 质量。

### 8.2 Wooden table

Poly Haven Wood Table 001：
https://polyhaven.com/a/wood_table_001

目标：深胡桃木、暖棕、低调，不出现特别现代的木纹。

### 8.3 HDRI / environment

Poly Haven Ferndale Studio 08：
https://polyhaven.com/a/ferndale_studio_08

只作为环境/反射基础。最终仍需要显式主光塑造书。

---

## 9. 灯光 / 材质基线

原开发手册的方向可以保留，但要按视觉调：

### Leather
- MeshStandard/Physical
- roughness 高（约 0.75~0.9 起调）
- metalness 很低
- normal/bump 必须可见
- 浮雕压纹有真实微阴影

### Paper
- 暖奶油色，而不是纯白
- MeshPhysicalMaterial
- 有轻微 sheen / paper fiber softness
- 页边有厚度与层叠
- 翻页时应有透光/阴影差异

### Photo
- 像真实相纸贴在纸上
- 有 1~2 mm 的视觉抬高感
- 小阴影
- 不要完全融进页面纹理

### Lights
- 暖主光：左上约 45°
- 柔补光
- 轻微冷轮廓光只用于分离背景
- contact shadow 很重要

### Post
- DOF：轻，焦点必须在主书/当前页
- Vignette：轻
- Noise/grain：轻
- Chromatic aberration：极轻或不用
- 禁止“滤镜感过重”

---

## 10. 当前视觉问题（下一阶段必须优先修）

用户接受当前构图，但还没到最终质量。

### P0：翻页纸感

`02_ACCEPTED_STATIC_V02.png` 中翻起的右页仍然很像一块硬板。

需要：
- 中轴附近先弯
- 页面中段形成连续曲率
- 外侧页角出现二次折/卷
- 页面局部 shadow 随曲率变化
- 页面不应该整块保持同一平面

这是当前最优先问题。

### P0：皮革魔法书壳的“神性”

打开状态下必须仍能明显看到：
- 深棕皮革边缘
- 厚书脊
- raised bands
- 压印 / 浮雕 border
- 少量金色/黄铜细节

不能只剩奶油色纸页，看起来像普通相册。

### P1：真实道具

当前相机太像黑色 icon / placeholder。

应换真实 PBR 模型。

旧书/信纸可以优先用 Victorian Books。

### P1：背景层次

当前整体棕色域接近，容易糊成一片。

改法：
- 主书再亮一点
- 背景再暗一点
- 桌面与背景明度分层
- 书脊/页边高光更漂亮
- 配角道具更暗、更虚

---

## 11. 已明确不要做的事

当前阶段不要：
- 做后台
- 做账号
- 做数据库
- 做云上传
- 做完整照片管理
- 做复杂 UI 工具栏
- 做自动播放
- 做完整 BGM 系统
- 大规模移动端适配
- 无限搜资产而不落地
- 重构成完全不同的首页

优先级只有：

1. Hero scene
2. 主书
3. 翻页
4. 光影
5. 真实道具
6. 再谈功能

---

## 12. 下一阶段建议执行顺序

### Step 1 — 先跑当前 R3F 项目

解压 `lumisle-hero-r3f-v02-fixed.zip`。

使用 `START_DEMO.bat` 启动。

先检查：
- 当前页面 geometry
- 当前翻页逻辑
- texture loader
- camera
- lights
- postprocessing
- 是否已有 page front/back separation

不要直接重写。

### Step 2 — 让 R3F 版视觉追平 accepted static v0.2

先达到 `02_ACCEPTED_STATIC_V02.png` 的：
- 构图
- 标题位置
- 暖色
- 书尺寸
- 道具大致位置

没追平前，不要急着加功能。

### Step 3 — 重做动态页

优先参考 Wawa 的 Skeleton/SkinnedMesh 方案。

如果当前 segmented geometry 已经好用，也可以保留，但视觉标准是：
- 真实连续弯曲
- 不是硬板
- 60fps 量级
- 支持以后把 pointer drag 映射为 `flipProgress 0..1`

### Step 4 — 主书壳升级

短期可以程序化做：
- thick cover
- spine
- page block
- embossed border
- raised bands

中期再换/融合真实 GLB。

不要为了等资产阻塞视觉迭代。

### Step 5 — PBR 与灯光

先让：
- 皮革真实
- 页边真实
- 接触阴影真实
- 翻页 shadow 动起来

然后再 DOF / grain。

### Step 6 — 换真实道具

顺序：
1. Victorian Books
2. vintage camera
3. fountain pen
4. 可选 olive/vase

---

## 13. 每一轮必须做的视觉验收

不要只报告代码改了什么。

每轮至少提供：
- 1920×1080 或接近 16:9 的 Hero screenshot
- 翻页静止状态
- 翻页中段状态（约 40%~60% progress）
- close-up 一张（书脊/皮革浮雕/页边）

对照：
1. `01_CONCEPT_NORTH_STAR.png`
2. `02_ACCEPTED_STATIC_V02.png`

自检：
- 主书是否仍然绝对第一视觉重心？
- 有没有 cheap RPG prop 感？
- 皮革像皮还是塑料？
- 浮雕是真的有体积/阴影还是只是花纹？
- 页面像纸还是像板？
- 道具有没有抢主书？
- 是否比上一轮明显更接近概念图？

如果没有，直接继续修，不要用“功能已经完成”当成功标准。

---

## 14. 用户的质量标准

用户非常看重视觉，接受标准不是“能跑”。

当前静态 v0.2 已经是“差不多对胃口”，但最终期望至少 **8.5/10 级别的视觉完成度**。

用户对“最终效果”的核心判断：

> 主书要有神性，但不是中二；
> 皮革要有高级浮雕；
> 翻页要柔软、优雅、真实；
> 整个 Hero 像一张可以交互的电影静帧。

---

## 15. 你接手后的第一条回复应该怎么做

不要先长篇讲方案。

先：
1. 解压/检查项目
2. 跑起来
3. 明确当前真 3D 版本与 accepted static baseline 的差异
4. 给出本轮只修 3 件事的具体计划
5. 开始改

建议本轮只修：
- 真实翻页曲率
- 浮雕皮革书壳
- 灯光/contact shadow

不要扩范围。

