# Lumisle Gallery · 可以翻动的 3D 相册

按住书页向旁边拖，纸张会沿着手势弯曲；松手后，它会翻过去，或落回书脊原来的一侧。Lumisle 把网页相册做成桌上的一本书：封面、纸张、环境光和照片都在同一个 Three.js 场景里。

![Lumisle 运行画面：桌面上的立体相册与照片](qa/visual-compare-p1-p2/atelier.jpg)

*项目视觉验收中保留的 Atelier 场景画面。*

## 翻一页，实际上发生了什么？

1. **识别读者的动作。** [交互控制器](src/hooks/useBookInteraction.js)处理点击、拖动、甩页和连续翻页请求；向前和向后共用同一套页序。
2. **让纸弯起来。** [动态书页](src/components/Book/SkinnedDynamicPage.jsx)用骨骼变形表达卷曲，而不是旋转一张硬平面。
3. **接住下一张照片。** [相册数据](src/data/albumData.js)协调静态跨页、运动中的纸张正反面和最终落页的纹理。原型有 48 页翻阅空间，其中 8 页是独立内容，其余复用以测试连续翻动。

场景由 React Three Fiber 组织，Three.js 负责渲染，GSAP 编排入场。想看镜头、灯光和桌面道具如何组合，直接从 [SceneStage](src/components/SceneStage.jsx) 开始。

## 本地打开

需要 Node.js 20+。在仓库根目录运行：

```bash
npm install
npm run dev
```

打开终端显示的 Vite 地址。点击或拖动书页体验翻页；在地址末尾加 `?studio=1` 可打开场景调试面板。

| 想做什么 | 命令 / 入口 |
| --- | --- |
| 检查翻页运动和几何约束 | `npm run test:logic` |
| 预览生产构建 | `npm run build`，然后 `npm run preview`；构建包含测试和素材准备 |
| 了解各模块职责 | [架构说明](docs/ARCHITECTURE.md) |
| 核对模型及第三方素材来源 | [第三方素材声明](THIRD_PARTY_NOTICES.md) |
