<div align="center">

# Raster2Vector

### Turn your images into scalable SVG artwork — right in your browser.

[![Runs in browser](https://img.shields.io/badge/runs-in%20your%20browser-16a34a?style=for-the-badge)](#privacy-first)
[![Python](https://img.shields.io/badge/Python-testing%20only-3776AB?style=for-the-badge&logo=python&logoColor=white)](#testing)
[![JavaScript](https://img.shields.io/badge/JavaScript-app%20engine-F7DF1E?style=for-the-badge&logo=javascript&logoColor=111827)](#)

**Upload a picture. Choose how it should be converted. Download an SVG.**

</div>

---

## What is Raster2Vector?

Raster2Vector is a browser-based image converter. It rebuilds a picture as an SVG file, so you can open the result in vector-editing software and scale vector artwork without the usual pixel blur.

Your image is processed on your own device. Raster2Vector does not need a Python server, an online conversion API, or an account to convert an image.

## Features

- Open PNG, JPG, WEBP, GIF, BMP and AVIF images.
- Choose between three conversion modes.
- Preview the original image and the SVG result.
- Adjust colours, detail and conversion settings with a plain-language guide.
- Watch live conversion logs in a terminal-style monitor, then copy or clear them.
- Use Thinking mode for deeper palette refinement (enabled by default).
- Use WebGPU or WebGL2 when supported, with an automatic CPU fallback.
- Work on desktop, tablet and mobile layouts.
- Download the result as an SVG file.
- Process images locally in your browser.

<details>
<summary><strong>See the three conversion modes</strong></summary>

| Mode | What it does | Best for |
|---|---|---|
| **Pure Vector Photo** | Rebuilds the image using SVG shapes and gradients. It does not put a PNG or JPG inside the SVG. | Artwork you want to zoom into or scale up. Small photo details may look different. |
| **Hybrid Vector** | Combines vector shapes with an image layer to keep more of the photo's detail. The image layer can look blurry when highly zoomed. | Photos where keeping the original appearance is important. |
| **Pixel-Exact** | Recreates the picture using its original pixel information. The SVG can be very large. | Pixel art and images where pixels must stay as they are. |

**Tip:** Pure Vector Photo is the default mode. It is designed for scalable output. For images with transparency, choose Hybrid Vector or Pixel-Exact.

</details>

## Conversion terminal and Thinking mode

The **Conversion terminal** shows real events from the running conversion rather than a decorative timer. It records file decoding, input validation, working-image dimensions, active settings, palette-refinement passes, GPU selection, fallback reasons, region grouping, contour/tile tracing, SVG validation and the final export summary. Use **Copy log** to copy the visible log or **Clear** to start a fresh log. The terminal retains up to 500 lines so a long session cannot grow the page memory without limit.

**Thinking mode is ON by default.** For Pure Vector Photo and Hybrid Vector it performs six palette-refinement passes and uses a 48 dB palette-fidelity target. Turning it OFF uses four passes and a 44 dB target. The terminal reports the target and the measured palette PSNR after processing. These are palette-quantization metrics, not a promise that every visual detail will be reproduced perfectly. Thinking mode does not change Pixel-Exact output because that mode encodes the decoded pixel grid directly.

### CPU, RAM and GPU behaviour

Raster2Vector runs the conversion engine in a dedicated Web Worker so the page can remain responsive. The CPU still performs much of the vector work: connected-region analysis, gradient fitting and contour/path generation. The GPU is used for the supported per-pixel palette assignment and Sobel edge-detection stage; it does not run every part of the vectorizer.

The browser decides how operating-system CPU threads and memory are scheduled. A website cannot safely reserve every CPU core, consume all physical RAM or take over all GPU memory. Thinking mode therefore increases useful refinement work without trying to exhaust the device. Where available, the interface reports the browser's logical CPU-thread count and a coarse device-memory estimate. Chromium's `performance.memory` value, when exposed, is only a JavaScript-heap estimate—not total system RAM. These figures are informational, not live hardware-utilization meters.

### GPU fallback sequence

With **GPU processing → Auto**, the worker tries **WebGPU**, then **WebGL2**, then the CPU. If a GPU API, adapter, context, shader, memory allocation or readback step fails, the app records the reason in the terminal and continues with the CPU path. Choosing **Prefer WebGPU** or **Prefer WebGL2** tries that backend first and still falls back to CPU if it cannot run. **CPU only** skips GPU initialization. The automated tests exercise both forced-backend failure and the complete Auto-to-CPU fallback path in a non-GPU test environment.

## Settings explained

The same explanations are available from **What every setting does** in the app.

| Setting | What it changes | Useful trade-off |
|---|---|---|
| **Thinking mode** | Six or four palette-refinement passes and the palette-fidelity target. | ON keeps more colour nuance but takes longer. |
| **Artwork profile** | Hybrid-mode colour tolerance and minimum region size. | Photo keeps texture; Illustration, Poster and Logo favour cleaner regions. |
| **GPU processing** | Selects Auto, WebGPU, WebGL2 or CPU processing for palette assignment and edge detection. | Auto is recommended; failed GPU attempts fall back to CPU. |
| **Colour detail** | Maximum number of palette colours (8–512). | More colours can preserve shades but create more paths and work. |
| **Curve smoothing** | How much Hybrid contour geometry is simplified. | Low keeps corners; high creates smoother, usually smaller paths. |
| **Speckle cleanup** | Removes small isolated contour islands. | Higher values reduce noise but may remove small marks. |
| **Fidelity target** | Controls how much complex texture Hybrid protects in the raster fallback. | Higher values protect more texture but reduce the vector-covered area. |
| **Minimum vector region** | Smallest connected region eligible to become a vector shape. | Lower values keep smaller details and may increase path count. |
| **Seam protection** | Overlaps the raster fallback boundary under vector areas. | More overlap reduces hairline gaps but can enlarge the raster area. |
| **Raster underlay** | Full retains the complete source below vector paths; Masked embeds only fallback areas. | Full prioritizes seam safety; Masked can reduce file size. |
| **Curve fitting** | Bézier or legacy quadratic curve construction. | Bézier is the default smooth, compact option. |
| **Gradient fills** | Represents smooth colour transitions using native SVG gradients. | Enabled can reduce flat-colour fragments; disabled uses more solid regions. |
| **Large-image tiles** | Splits large images into overlapping trace areas. | Auto enables tiling above four megapixels to limit temporary working memory. |
| **Working resolution** | Caps the longest side of the working image (1,000–6,000 px). | Higher values retain more detail and need more time and memory. |

The app also enforces its existing 25 MB upload and 12-megapixel processing limits. Pixel-Exact mode can create very large SVGs, so it may take longer and use more memory than the other modes.

## Get started

### What do I need?

| Tool | Needed to use the app? | Why? |
|---|---:|---|
| Modern web browser | **Yes** | Runs the app and converts your images. |
| Node.js | Only to run the included local preview server or developer tests | Starts the local web server and runs JavaScript tools. |
| Python 3 | **No — testing only** | Used by optional real-image and browser automation tests. It is not used by the app or its conversion features. |

> **Important:** Python is only for the optional test tools. You do not need Python to use Raster2Vector or convert images. When deploying to a static host such as GitHub Pages, visitors only need a modern browser.

### Run it on your computer

The included local server uses Node.js and its built-in modules. It does not need Python packages.

1. Download this repository and unzip it.
2. Install [Node.js](https://nodejs.org/) if it is not already installed.
3. Open a terminal in the `raster2vector` folder.
4. Run:

```bash
npm run serve
```

5. Open <http://127.0.0.1:8000> in your browser.

On Linux, you can also run:

```bash
./run-linux.sh
```

Keep the terminal open while using the app. Press <kbd>Ctrl</kbd> + <kbd>C</kbd> to stop the server.

### Convert your first image

1. Open Raster2Vector in your browser.
2. Drop an image into the upload area, or click it to choose a file.
3. Choose a conversion mode. Start with **Pure Vector Photo** for scalable artwork.
4. Change the settings if you want to. The default settings are ready to use.
5. Click **Generate** and wait for the preview.
6. Click **Download SVG** to save your new file.

<blockquote>
<strong>Image limits:</strong> up to 25 MB and 12 megapixels.
</blockquote>

## Testing

Python is **only required for the Python-based tests**. It is not part of the website, image processing engine, or SVG export feature.

### 1. Install developer tools

Install [Node.js](https://nodejs.org/) and then run:

```bash
npm install
```

### 2. Run the main tests (Python not needed)

```bash
npm test
```

### 3. Run real-image tests (Python needed)

Install the Python test packages:

```bash
python3 -m pip install "playwright>=1.48" "Pillow>=10.0" "numpy>=1.26" "scikit-image>=0.23" "CairoSVG>=2.7"
```

Run the image tests:

```bash
npm run test:photo
npm run test:hybrid
```

### 4. Run the optional browser test (Python needed)

Install Playwright's Chromium browser once:

```bash
python3 -m playwright install chromium
```

Then run:

```bash
npm run test:e2e
```

GPU test results depend on your browser, graphics drivers and hardware. The main Node test suite also verifies that Auto falls back through WebGPU → WebGL2 → CPU when both GPU paths are unavailable. Responsive layout, terminal controls, Thinking-mode defaults and settings-guide coverage are checked by the UI regression test.

## Project layout

```text
raster2vector/
├── index.html             Main web page
├── assets/
│   ├── css/               Page styles
│   └── js/                App, conversion engine and Web Worker
├── src/                   TypeScript source files
├── tests/                 Automated tests and sample images
│   └── terminal-thinking-regression.mjs  UI, terminal and Thinking-mode regression checks
├── package.json           Project commands and development tools
├── serve.mjs              Small local web server (Node.js)
└── run-linux.sh           Linux start script
```

## Privacy first

- Images are opened and processed in your browser.
- The conversion engine does not upload your picture to a conversion service.
- You choose where to save the exported SVG.

## Contributing

Bug reports, ideas and improvements are welcome. Please include clear steps to reproduce a problem and, when possible, a small sample image that you are allowed to share.

## License

Raster2Vector is licensed under the **MIT License**. The project metadata declares the license as `MIT` in `package.json`.

---

<div align="center">

**Raster2Vector · Image to SVG, made simple.**

</div>
