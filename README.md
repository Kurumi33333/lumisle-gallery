# Lumisle Gallery

基于 React Three Fiber 的 3D 相册原型，支持双向翻页、可变形书页和响应式桌面场景。
 

[在线演示](https://gallery.theoryu.me/)

![Lumisle Gallery 的 3D 相册与桌面场景](qa/visual-compare-p1-p2/atelier.jpg)

*Atelier 场景的实际运行截图，来自项目视觉验收。*

## 快速开始

需要 Node.js 20+、npm 和支持 WebGL 的浏览器。在仓库根目录执行：

```bash
npm ci
npm run dev
```

打开 Vite 输出的地址。点击或拖动书页边缘；键盘可用左右方向键或 PageUp / PageDown 翻页。URL 加 `?studio=1` 可启用场景调试面板。

## 实现

| 模块 | 职责 |
| --- | --- |
| [场景](src/components/SceneStage.jsx) | Three.js 镜头、PBR 场景与灯光，配合 GSAP 入场动画 |
| [翻页控制](src/hooks/useBookInteraction.js) | 点击或拖动翻页，处理甩动及连续翻动 |
| [动态纸张](src/components/Book/SkinnedDynamicPage.jsx) | 通过骨骼蒙皮卷曲书页；在静态跨页和运动中的页面之间切换纹理 |
| [相册数据](src/data/albumData.js) | 定义跨页和纹理；支持 48 页，其中 8 页为独立内容 |

## 构建与验证

```bash
npm run test:logic   # 翻页运动与几何测试
npm run build        # 逻辑测试、素材准备、生产打包
npm run preview      # 打开本地生产预览
```

生产构建会尝试从 Poly Haven 获取并核验所需素材，并准备模型变体；浏览器截图不在生产构建流程内。需要单独做 WebGL 视觉验收时运行 `npm run qa:visual`，所需的 Playwright / Chromium 见[构建说明](docs/BUILD_PIPELINE.md)。

[架构说明](docs/ARCHITECTURE.md) · [第三方素材与授权声明](THIRD_PARTY_NOTICES.md)
