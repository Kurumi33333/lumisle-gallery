# Lumisle Gallery — R3F Hero Demo v0.2

## Windows 最省事的运行方式

**不要双击 `index.html`。** 这是 Vite + React Three Fiber 项目，浏览器通过 `file://` 打开会因为 ES Module / CORS 被拦截。

直接双击：

`START_DEMO.bat`

第一次运行会自动执行 `npm install`，随后启动本地开发服务器并打开：

`http://127.0.0.1:5173`

以后再次运行会直接启动。

## 手动方式

在项目目录打开终端：

```bash
npm install
npm run dev
```

然后访问终端显示的 localhost 地址。

## 当前 Demo

- 真 R3F / Three.js 3D 场景
- 分段几何动态翻页
- 深棕浮雕皮革书壳
- 厚页块 / 书脊筋条
- 暖色主光 + 冷轮廓光
- Contact Shadows / DOF / Vignette / Noise
- 鼠标轻微视差

当前阶段用于 Hero 视觉验收，不代表最终产品架构。
