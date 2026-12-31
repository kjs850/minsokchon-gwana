[한국어](./README.md) | [English](./README.en.md) | **中文** | [日本語](./README.ja.md)

# 雪后傍晚，龙驹衙门

> 🌐 **在线体验（GitHub Pages）**：https://kjs850.github.io/minsokchon-gwana/
>
> 无需安装，使用支持 WebGPU 的最新版 Chrome、Edge 或 Safari 即可直接漫游。（首次加载会花几秒钟进行光线计算。）

![晚霞中的龙驹衙门](./docs/screenshots/yongguamun.jpg)

使用 Three.js（WebGPU/TSL）制作的实时第一人称 3D 场景。场景按原样还原了韩国龙仁**韩国民俗村的官衙区及前方露天演出场**，只把季节与时间改为了雪后初晴的冬日傍晚。你可以穿过龙驹衙门（门楼），经中院与澄源门走到东轩前，也可以向另一侧经过亭子下到圆形露天演出场。

## 场景截图

| ![澄源门](./docs/screenshots/jingwonmun.jpg) | ![东轩](./docs/screenshots/dongheon.jpg) |
| :---: | :---: |
| 澄源门与中院 | 东轩与陈列刑具的院子 |
| ![亭子与满月](./docs/screenshots/pavilion.jpg) | ![露天演出场](./docs/screenshots/arena.jpg) |
| 亭子上方升起的满月 | 石砌看台环绕的露天演出场 |

![蓝调时刻的龙驹衙门](./docs/screenshots/bluehour.jpg)
*按 `T` 键在晚霞与蓝调时刻之间切换。*

## 与真实场景的异同

- **布局与尺寸**：平面尺寸根据卫星照片测量，建筑高度与开间数量根据 360° 照片估算。建筑高度为照片推算值，可能与实测略有差异。
- **地形**：官衙后山与远处山脊使用真实高程数据生成。
- **艺术加工**：积雪、暮色、青纱灯笼以及室内灯光为场景增添的演出效果。由于未能找到此地雪天照片，屋顶积雪参考了其他瓦屋顶的照片。
- **省略内容**：活动横幅、广告牌、商号及演出场上方的遮阳篷。原址中字迹难以辨认的东轩匾额保留空白。
- **音乐**：由[韩国国立国乐院](https://www.gugak.go.kr/digitaleum/)以公共开放许可（KOGL 第 1 类，注明出处即可使用）公开的真实演奏录音剪辑编排而成。
- 所有模型与纹理均由代码生成。参考照片仅用于观察与测量，未包含在仓库中。

## 本地运行

```bash
npm install
npm run dev      # http://127.0.0.1:5211
```

需要支持 WebGPU 的最新版 Chrome、Edge 或 Safari。首次加载需几秒钟计算光照。

| 按键 | 功能 |
|---|---|
| `WASD`（按住 `Shift` 快走） | 行走 |
| 方向键、`Q` / `E` | 转动视角（可与行走同时使用） |
| 点击 / 拖拽、`Esc` | 使用鼠标环顾 / 释放鼠标 |
| `F` | 打开 / 关闭附近景点的介绍 |
| `T` | 切换晚霞 / 蓝调时刻 |
| `N` | 开始 / 停止下雪 |
| `G` | 开关间接反射光对比 |
| `M` / `J` | 开关音乐 / 下一曲 |
| `H` / `I` | 帮助 / 性能信息 |

**语言**：支持韩语（한국어）、英语（English）、简体中文（中文）与日语（日本語）。可通过右上角按钮切换，默认跟随浏览器语言。靠近 11 处景点时画面下方会出现介绍按钮，按下功能键时也会简短提示变更内容。所有界面文本均位于 `src/ui/text.js`。

语言、音乐开关、帮助栏状态与音量保存在浏览器本地。受浏览器自动播放策略限制，音频会在首次点击或按键后开始播放。

URL 参数：`?lang=ko|en|zh|ja` `?dpr=1`（更流畅） `?dpr=2`（更清晰） `?spp=2048`（GI 采样数） `?hdr=0|1`（强制 HDR 画布） `?cam=x,y,z,tx,ty,tz`

## GitHub Pages 部署

每次向 `main` 分支推送时，`.github/workflows/deploy.yml` 会自动执行构建（`npm ci && npm run build`）并发布到 GitHub Pages。

- **访问地址**：https://kjs850.github.io/minsokchon-gwana/
- **仓库地址**：https://github.com/kjs850/minsokchon-gwana
- **部署设置**：**Settings → Pages → Build and deployment → Source: GitHub Actions**

由于 WebGPU 仅在 HTTPS 环境下工作，若绑定自定义域名也请开启 HTTPS。

## 渲染架构

- **全局光照** `src/gi`：基于静态几何构建 BVH，由 WGSL 计算着色器路径追踪器渐进计算墙面与地面光照贴图，以及三层嵌套辐照度体积（东轩室内、院落、整个区域）。韩纸门窗与灯笼作为面光源采样。天光与人工光分别存储，切换时段时无需重新计算。
- **屋顶** `src/roof`：依据 `src/core/layout.js` 的统一尺寸表，以同一套规则生成 20 座屋顶的椽子、檩条、瓦片、屋脊与积雪；交接屋脊的天沟也使用同一高度函数计算。
- **积雪** `src/core/snow.js`、`src/ground`：屋檐下不积雪，墙头与枝头积雪厚实。脚印与扫雪通道共享同一个高度函数，使行走高度与画面一致。
- **反射** `src/core/planar.js`：湿润泥土与石面在 HDR 平面反射上随机积分 GGX 波瓣。
- **可见性与细节** `src/core/detail.js`、`src/core/visible.js`：基于预先计算的 `public/assets/visible.json` 跳过被门墙遮挡的物体；远处瓦片切换为简化模型，低性能设备会先降低分辨率。
- **后处理** `src/post`：GTAO、TRAA、辉光（Bloom）、镜头畸变、色差、GPU 自动曝光与胶片颗粒。在 HDR 显示器上输出扩展动态范围画布。
- **声音** `src/audio`：来自 `public/assets/music` 的 6 首传统乐曲（约 13 分钟）依次播放（伽倻琴散调、清声曲、玄鹤琴散调、大笒散调等），由国立国乐院乐句按节拍拼接并叠加长鼓伴奏；风声、柴火与脚步声通过 Web Audio 实时合成。
- **场景模块**：`src/env`（天空、月亮、山脊）、`src/ground`（地面、积雪、看台）、`src/front`（龙驹衙门与行廊）、`src/inner`（澄源门与厢房）、`src/hall`（东轩）、`src/around`（舞台、亭子、周边）、`src/trees`（树木与后山）、`src/fx`（烟雾、雪花）、`src/kit`（共用建筑构件）。所有布局基准集中于 `src/core/layout.js`。

景点介绍的事实依据见 [`docs/SOURCES.md`](./docs/SOURCES.md)。

## 音乐出处

本作品编辑使用了**韩国国立国乐院**制作并以**公共开放许可（KOGL 第 1 类）**开放的“国乐器数字音源”（成锦鸢流伽倻琴散调、韩甲得流玄鹤琴散调、大笒散调、清声曲、民俗乐伴奏长鼓）。原始音频可在[韩国国立国乐院数字音源库](https://www.gugak.go.kr/digitaleum/)免费下载。修改或重新公开本项目时，请保留此出处说明。
