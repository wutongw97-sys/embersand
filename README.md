# EmberSand v2

[中文](#中文) | [English](#english)

![EmberSand 的沙丘、水池、木栈桥与篝火 / Dunes, a pond, a wooden pier and a campfire in EmberSand](docs/preview.png)

---

## 中文

用鼠标画一块石头，撒上沙子，再加一池水。EmberSand 是一个基于 TypeScript、Vite 和 Canvas 2D 的开源像素物理沙盒：模拟和渲染全部在浏览器中运行，无需后端，也不加载外部素材。

### 功能

- **像素物理沙盒**：320 × 200 网格，每秒固定 60 个物理步，实时显示 FPS 与粒子数。
- **14 种材料与工具**：沙子、水、石头、木头、火焰、烟雾、蒸汽、橡皮擦，以及油、熔岩、酸液、玻璃、植物、炸药（TNT）。
- **材料反应**：油浮在水面，遇火燃烧并冒黑烟；水浇灭火焰并冷却燃烧的木头与植物；熔岩遇水凝成石头、遇沙融成玻璃；酸液缓慢腐蚀木头和石头，但蚀不穿玻璃；植物吸水抽枝，火势会沿枝叶蔓延；TNT 遇火或熔岩爆炸，并引发连锁爆炸、掀飞周围粒子。
- **三个预设场景**：篝火孤岛、熔岩湖畔、酸雨玻璃房，一键切换并可直接在场景上继续绘制，也可以「清空」从空白画布开始。
- **像素渲染**：复用 `ImageData` 绘制网格，配合半分辨率烟汽层、四分之一分辨率柔光层和预计算纹理，呈现像素画质感的动态光影。
- **实时音效**：Web Audio 程序化合成落沙、燃烧、熔岩冷却和爆炸音效，默认静音，不加载任何音频文件。
- **桌面与触屏通用**：鼠标、键盘和触屏拖动都能操作；暂停后仍可继续绘制。

### 快捷键与操作

| 操作 | 鼠标 / 键盘 |
| --- | --- |
| 绘制 / 连续倾倒 | 左键点击、拖动或按住不放 |
| 擦除 | 右键拖动，或者选择橡皮擦 |
| 基础材料 | `1` 沙子、`2` 水、`3` 石头、`4` 木头、`5` 火焰、`6` 烟雾、`7` 蒸汽、`8` 橡皮擦 |
| 反应材料 | `Q` 油、`W` 熔岩、`E` 酸液、`R` 玻璃、`T` 植物、`Y` 炸药（TNT） |
| 笔刷直径 | 滚轮、`[` / `]` 或滑杆，范围 1–31 个网格像素 |
| 暂停 / 继续 | `Space`，暂停时仍可绘制 |
| 单步 | `.`，暂停并推进一个物理时间步 |
| 恢复当前预设 / 清空 | 「重置」/「清空」，都会替换当前画布 |
| 实时音效 | 默认静音，点击工具栏的喇叭按钮开关 |
| 帮助 | `?` 打开，`Esc` 关闭 |

玩法提示：给植物浇水看它抽枝，再点燃叶片；往熔岩湖中分别撒沙、浇水，观察玻璃化和凝固；点燃油池观察黑烟，或用火焰、熔岩引爆炸药。试试把酸液淋在玻璃屋顶和露天木架上，对比玻璃与木石的耐蚀性。篝火和酸雨都是有限的，可重置后暂停、单步观察。

### 本地运行

建议使用 Node.js 24 LTS 和 npm。在项目根目录执行：

```sh
npm ci
npm run dev
```

打开 Vite 打印的本地地址（默认 `http://localhost:5173/`）。若本地没有 `package-lock.json`，可改用 `npm install`。

### 测试与构建

```sh
npm test            # 在 Node 环境运行 Vitest
npm run test:watch  # 开发时监听测试
npm run build       # TypeScript 类型检查，通过后输出到 dist/
npm run preview     # 本地预览生产构建
```

### 代码结构

- `src/sim/`：不依赖 DOM。`World` 以行优先方式存储 320 × 200 的材料编号、寿命和更新标记。每步先处理接触反应，再自下而上扫描，交替反转水平方向，防止持续偏向一侧。移动和密度置换同步交换粒子状态。`stroke` 沿拖动线段逐格插值。
- `src/render/`：复用 `ImageData` 绘制网格，预计算空间噪声和石头纹理，分别用半分辨率烟汽层和四分之一分辨率柔光层合成画面。渲染不修改模拟状态。
- `src/audio/`：在首次开启时才创建 Web Audio 上下文，以落沙、燃烧、熔岩冷却和爆炸计数驱动滤波噪声与低频脉冲，不加载音频文件。
- `src/ui/`：材料面板、笔刷、键盘与指针事件、画布等比缩放和状态显示。
- `src/main.ts`：用 `requestAnimationFrame` 调度渲染，物理时钟以每秒 60 步运行。FPS 表示浏览器帧率；粒子数是所有非空单元的数量。

### 部署到 GitHub Pages

1. 将项目推送到 GitHub 仓库 `embersand` 的 `main` 分支（包含 `package-lock.json` 和 [部署工作流](.github/workflows/deploy.yml)）。
2. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 在 **Actions → Deploy EmberSand to GitHub Pages** 选择 **Run workflow** 手动触发一次；此后每次推送到 `main` 都会自动测试、构建并部署。

Vite 的 `base` 已设置为 `/embersand/`，对应项目站点 `https://<用户名>.github.io/embersand/`。如果仓库改名或部署到其他路径，请同步修改 `vite.config.ts` 中的 `base`。构建产物在 `dist/`，也可以直接上传到任意静态站点，不需要 Node.js 服务。

### 许可

[MIT](LICENSE) © 2026 EmberSand contributors

---

## English

Draw a rock, pour some sand, and add a pool of water. EmberSand is an open-source pixel-physics sandbox built with TypeScript, Vite and Canvas 2D. The simulation and rendering run entirely in the browser — no backend, no external assets.

### Features

- **Pixel physics sandbox**: a 320 × 200 grid running a fixed 60 simulation steps per second, with live FPS and particle counts.
- **14 materials and tools**: sand, water, stone, wood, fire, smoke, steam, eraser, plus oil, lava, acid, glass, plant and TNT.
- **Material reactions**: oil floats on water and burns with heavy black smoke when ignited; water extinguishes fire and cools burning wood and plants; lava solidifies into stone on contact with water and melts sand into glass; acid slowly corrodes wood and stone but cannot eat through glass; plants drink water and grow branches while fire spreads along their leaves; TNT explodes on contact with fire or lava, setting off chain reactions and blasting nearby particles away.
- **Three preset scenes**: Campfire Isle, Lava Lakeside and Acid Rain Greenhouse. Switch at any time and keep painting on top of a scene, or hit Clear to start from an empty canvas.
- **Pixel rendering**: the grid is drawn through a reused `ImageData` buffer, composited with a half-resolution smoke/steam layer, a quarter-resolution glow layer and precomputed textures for a crisp pixel-art look.
- **Procedural sound**: Web Audio synthesizes sand falls, burning, lava cooling and explosions on the fly — muted by default, with zero audio files.
- **Desktop and touch friendly**: works with mouse, keyboard and touch drag; you can keep painting while paused.

### Controls & Shortcuts

| Action | Mouse / keyboard |
| --- | --- |
| Draw / pour | Left click, drag or hold |
| Erase | Right-drag, or pick the eraser |
| Basic materials | `1` sand, `2` water, `3` stone, `4` wood, `5` fire, `6` smoke, `7` steam, `8` eraser |
| Reaction materials | `Q` oil, `W` lava, `E` acid, `R` glass, `T` plant, `Y` TNT |
| Brush diameter | Mouse wheel, `[` / `]`, or the slider — 1 to 31 grid pixels |
| Pause / resume | `Space` (you can still paint while paused) |
| Step one frame | `.` — pauses and advances one physics step |
| Reset / clear | “Reset” restores the current preset, “Clear” empties the canvas |
| Live sound | Muted by default; toggle with the speaker button in the toolbar |
| Help | `?` opens, `Esc` closes |

Things to try: water a plant and watch it branch out, then set the leaves on fire; pour sand and water into the lava lake to see glass forming and lava solidifying; ignite an oil pool for black smoke, or set off TNT with fire or lava. Drizzle acid on the glass roof and the open wooden frame to compare their resistance. The campfire and acid rain are finite — reset, pause and step through them frame by frame.

### Getting Started

Node.js 24 LTS and npm are recommended. From the project root:

```sh
npm ci
npm run dev
```

Open the local URL Vite prints (default `http://localhost:5173/`). Use `npm install` instead if `package-lock.json` is missing.

### Scripts

```sh
npm test            # run Vitest in a Node environment
npm run test:watch  # watch tests during development
npm run build       # TypeScript type-check, then build to dist/
npm run preview     # preview the production build locally
```

### Project Structure

- `src/sim/`: DOM-free simulation. `World` stores material ids, lifetimes and update flags for the 320 × 200 grid in row-major order. Each step resolves contact reactions first, then scans bottom-up while alternating the horizontal direction to avoid a one-sided bias. Movement and density swaps exchange particle state together. `stroke` interpolates cell by cell along the dragged segment.
- `src/render/`: draws the grid with a reused `ImageData`, precomputes spatial noise and stone textures, and composites a half-resolution smoke/steam layer with a quarter-resolution glow layer. Rendering never mutates simulation state.
- `src/audio/`: creates the Web Audio context only on first enable, driving filtered noise and low-frequency pulses from sand-fall, burning, lava-cooling and explosion counters. No audio files are loaded.
- `src/ui/`: material palette, brush controls, keyboard and pointer events, proportional canvas scaling and status readouts.
- `src/main.ts`: schedules rendering with `requestAnimationFrame` while the physics clock runs at 60 steps per second. FPS is the browser frame rate; the particle count is the number of non-empty cells.

### Deploy to GitHub Pages

1. Push the project to the `main` branch of the `embersand` repository on GitHub (including `package-lock.json` and the [deploy workflow](.github/workflows/deploy.yml)).
2. In the repository, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Under **Actions → Deploy EmberSand to GitHub Pages**, choose **Run workflow** once. After that, every push to `main` automatically tests, builds and deploys.

Vite's `base` is set to `/embersand/`, matching the project site `https://<username>.github.io/embersand/`. If you rename the repository or host it under a different path, update `base` in `vite.config.ts`. The build output in `dist/` can also be uploaded to any static host — no Node.js server required.

### License

[MIT](LICENSE) © 2026 EmberSand contributors
