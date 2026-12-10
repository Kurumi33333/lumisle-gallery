# Lumisle Gallery

基于 WebGL 的交互式 3D 相册原型，将照片纹理、书页变形和桌面场景放在同一个 Three.js 渲染流程中。

## 功能

- 支持点击、拖拽和甩动翻页，可双向连续翻阅。
- 动态书页使用骨骼变形，并在静态跨页与运动页之间切换纹理。
- 场景包含 PBR 材质、灯光、响应式镜头和入场动画。
- 原型可翻阅 48 页，其中 8 页为独立内容，其余复用以验证连续交互。

## 界面预览

![Lumisle Gallery 的 3D 相册与桌面场景](qa/visual-compare-p1-p2/atelier.jpg)

Atelier 场景的实际运行截图，来自项目视觉验收。

## 技术栈

React、React Three Fiber、Three.js、GSAP、Vite。

## 快速开始

需要 Node.js 20+、npm 和支持 WebGL 的浏览器。在仓库根目录运行：

```bash
npm ci
npm run dev
```

打开 Vite 输出的地址。可点击书页或拖动边缘进行翻页，URL 参数 `?studio=1` 可打开调试面板。

```bash
npm run test:logic    # 翻页逻辑与几何测试
npm run build         # 测试、素材准备与生产构建
npm run preview       # 预览已生成的构建
```

构建脚本需要联网获取并校验 Poly Haven 素材；独立的浏览器视觉测试命令见[构建说明](docs/BUILD_PIPELINE.md)。

## 项目结构

- [场景与镜头](src/components/SceneStage.jsx) · [书页变形](src/components/Book/SkinnedDynamicPage.jsx)
- [翻页交互](src/hooks/useBookInteraction.js) · [相册内容与纹理映射](src/data/albumData.js)
- [架构说明](docs/ARCHITECTURE.md) · [第三方素材与授权声明](THIRD_PARTY_NOTICES.md)
