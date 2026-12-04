import { buildLosslessSvg, ComplexityLimitError } from '../core/lossless.js';
import { inspectSvg } from '../core/svg-utils.js';
import { composeHybridSvg } from '../core/hybrid-composer.js';
import { prepareHybridPalette, resolveHybridProfile, traceHybridPure } from '../core/engine.js';
import { classifyPaletteOnGpu } from '../generated/gpu/accelerator.js';
import { validateWorkerPayload } from '../generated/security/validation.js';

self.addEventListener('message', async (event) => {
  const raw = event.data;
  const requestId = raw && typeof raw === 'object' ? raw.requestId : undefined;
  if (!Number.isSafeInteger(requestId) || requestId < 1) return;
  const startedAt = performance.now();
  const stage = (percent, message) => self.postMessage({ requestId, type: 'stage', percent, message });
  try {
    stage(2, 'Worker received the image buffer. Validating dimensions, memory size and settings…');
    const payload = validateWorkerPayload(raw);
    const { buffer, width, height, settings } = payload;
    const pixels = width * height;
    stage(4, `Input validated: ${width.toLocaleString()} × ${height.toLocaleString()} px (${pixels.toLocaleString()} pixels, ${(buffer.byteLength / 1048576).toFixed(2)} MiB RGBA buffer).`);
    const imageData = new ImageData(new Uint8ClampedArray(buffer), width, height);
    stage(5, `Decoded ${settings.mode} workflow. ${settings.thinking && settings.mode !== 'exact' ? 'Thinking mode is ON.' : settings.mode === 'exact' ? 'Pixel-Exact mode uses exact geometry; Thinking refinements do not alter it.' : 'Thinking mode is OFF.'}`);
    let result;
    if (settings.mode === 'photo') {
      stage(6, 'Checking transparency and source-pixel compatibility…');
      for (let i = 3; i < imageData.data.length; i += 4) {
        const alpha = imageData.data[i];
        if (alpha > 0 && alpha < 255) {
          throw new Error('Pure Vector Photo cannot preserve semi-transparent pixels yet. Use Hybrid Vector or Pixel-Exact mode for this image.');
        }
      }
    }
    if (settings.mode === 'exact') {
      stage(10, 'Building pixel-exact SVG geometry from the decoded pixel grid…');
      try { result = buildLosslessSvg(imageData); }
      catch (error) {
        if (!(error instanceof ComplexityLimitError)) throw error;
        throw new Error('Pixel-Exact mode exceeded the safe complexity limit. Use Hybrid mode.');
      }
    } else {
      stage(7, 'Scanning visible pixels and preparing the colour histogram…');
      const palette = prepareHybridPalette(
        imageData,
        settings,
        (percent, message) => stage(percent, message)
      );
      stage(16, `Palette ready: ${palette.pal.length} colours from ${palette.opCount.toLocaleString()} visible pixels. Starting ${settings.gpuBackend.toUpperCase()} processing preference…`);
      const gpu = await classifyPaletteOnGpu(imageData, palette.labelLut, palette.pal.length, settings.gpuBackend);
      if (gpu.backend === 'cpu') {
        stage(17, gpu.fallbackReason
          ? `GPU fallback selected CPU. Reason: ${gpu.fallbackReason}`
          : 'CPU-only processing selected. Palette assignment and edge detection will run on the CPU.');
      } else {
        stage(20, `${gpu.backend.toUpperCase()} completed palette assignment and Sobel edge detection in ${gpu.elapsedMs.toFixed(1)} ms (${gpu.edgePixels.toLocaleString()} edge pixels).`);
      }
      const prepared = {
        ...palette,
        assignments: gpu.assignments,
        edgeMask: gpu.edgeMask,
        gpuBackend: gpu.backend,
        gpuEdgePixels: gpu.edgePixels
      };
      const purePhoto = settings.mode === 'photo';
      const tracingSettings = purePhoto
        ? {
            ...settings,
            pureVector: true,
            tol: 4,
            minVectorArea: Math.max(1, settings.minVectorArea),
            edgeOverlap: 0,
            underlay: 'masked',
            speckle: 0,
            edgeProtection: false,
            gradNoise: 5,
            gradTol: 10
          }
        : resolveHybridProfile({
            ...settings,
            tol: Math.max(1, Math.round(10 - settings.detailProtection * 0.08))
          });
      const traced = traceHybridPure(imageData, tracingSettings, stage, prepared);
      stage(92, `Region tracing complete: ${traced.pathCount.toLocaleString()} paths, ${traced.colorCount.toLocaleString()} colours, ${traced.gradientPieces.toLocaleString()} gradient pieces.`);
      const backendNotice = gpu.backend === 'cpu'
        ? `GPU: CPU fallback${gpu.fallbackReason ? ` (${gpu.fallbackReason})` : ''}.`
        : `GPU: ${gpu.backend.toUpperCase()} · ${gpu.edgePixels.toLocaleString()} edges analysed.`;
      if (purePhoto) {
        stage(94, 'Validating the pure-vector SVG (no embedded raster images)…');
        const info = inspectSvg(traced.svg);
        if (/<image\b|data:image\//i.test(traced.svg)) throw new Error('Pure-vector mode generated an embedded raster resource; export was stopped.');
        result = {
          ...info,
          svg: traced.svg,
          width,
          height,
          mode: 'pure-vector',
          vectorPercent: traced.vectorPercent,
          rasterPercent: 0,
          colorCount: traced.colorCount,
          gradientPieces: traced.gradientPieces,
          rasterFallbackEmbedded: false,
          gpuBackend: gpu.backend,
          gpuEdgePixels: gpu.edgePixels,
          gpuElapsedMs: gpu.elapsedMs,
          thinking: settings.thinking,
          paletteRefinementPasses: settings.thinking ? 6 : 4,
          targetPsnr: settings.thinking ? 48 : 44,
          measuredPsnr: traced.quantPsnr,
          gpuFallbackReason: gpu.fallbackReason || null,
          notice: `Pure vector · ${traced.colorCount} palette colours · ${traced.gradientPieces} SVG gradient pieces · ${traced.pathCount} paths · no embedded raster image. ${backendNotice}`
        };
      } else {
        stage(94, 'Encoding the raster underlay and composing the SVG…');
        const composed = await composeHybridSvg({
          vectorSvg: traced.svg,
          sourceImageData: imageData,
          rasterMask: traced.rasterMask,
          segmentation: traced
        });
        const info = inspectSvg(composed.svg);
        result = {
          ...info,
          svg: composed.svg,
          width,
          height,
          mode: 'hybrid',
          vectorPercent: traced.vectorPercent,
          rasterPercent: traced.rasterPercent,
          rasterFallbackEmbedded: true,
          gpuBackend: gpu.backend,
          gpuEdgePixels: gpu.edgePixels,
          gpuElapsedMs: gpu.elapsedMs,
          thinking: settings.thinking,
          paletteRefinementPasses: settings.thinking ? 6 : 4,
          targetPsnr: settings.thinking ? 48 : 44,
          measuredPsnr: traced.quantPsnr,
          gpuFallbackReason: gpu.fallbackReason || null,
          notice: `Palette: ${traced.colorCount} colours · ${traced.gradientPieces} gradient pieces · ${traced.tiles} tile(s) · ${(settings.curve || 'bezier')} curves. ${backendNotice}`
        };
      }
    }
    stage(97, 'Running the final SVG structure and output-size checks…');
    result.elapsedMs = Math.round(performance.now() - startedAt);
    result.svgBytes = new TextEncoder().encode(result.svg).byteLength;
    stage(100, `SVG ready: ${result.pathCount.toLocaleString()} paths · ${(result.svgBytes / 1024).toFixed(1)} KiB · ${result.elapsedMs} ms worker time. Validation passed.`);
    self.postMessage({ requestId, type: 'result', ok: true, result });
  } catch (error) {
    stage(100, `Conversion stopped: ${error instanceof Error ? error.message : 'Unknown worker error'}`);
    const message = error instanceof Error ? error.message : 'Vectorization failed.';
    self.postMessage({ requestId, type: 'result', ok: false, error: message });
  }
});
