import { Buffer } from 'buffer';
import * as jpeg from 'jpeg-js';
import RNFS from 'react-native-fs';
import { CLASSIFIER_INPUT_SIZE } from '../config/classifier';
import { expandToSquareCrop } from './roiGeometry';

export interface ImageMetadata {
  width?: number;
  height?: number;
  fileSize?: number;
}

export interface ImageSource {
  base64?: string;
  mimeType?: string;
  filePath?: string;
}

export interface NormalizedCrop {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CroppedImage {
  uri: string;
  path: string;
  width: number;
  height: number;
  fileSize: number;
}

export interface QualityCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'info';
  detail: string;
}

export interface QualityAssessment {
  checks: QualityCheck[];
  overallStatus: 'pass' | 'warn';
  summary: string;
  metrics: {
    brightness: number;
    sharpness: number;
    width: number;
    height: number;
  };
}

const DEFAULT_IMAGE_SIZE = CLASSIFIER_INPUT_SIZE;

/** Inspect a local file's encoding without decoding/re-encoding its pixels. */
export async function isOriginalJpegSource(
  source: ImageSource,
): Promise<boolean> {
  const path = source.filePath?.replace(/^file:\/\//, '');
  // Scoped content/library URIs and base64-only sources need the native converter.
  if (!path?.startsWith('/')) return false;
  try {
    const header = Buffer.from(await RNFS.read(path, 3, 0, 'base64'), 'base64');
    return (
      header.length === 3 &&
      header[0] === 0xff &&
      header[1] === 0xd8 &&
      header[2] === 0xff
    );
  } catch {
    return false;
  }
}

function stripDataPrefix(base64: string): string {
  return base64.includes(',') ? base64.split(',').pop() ?? base64 : base64;
}

function decodeRgbFromJpeg(buffer: Buffer): {
  width: number;
  height: number;
  rgb: Uint8Array;
} {
  const decoded = jpeg.decode(buffer, { useTArray: true, formatAsRGBA: true });
  if (!decoded?.data?.length) {
    throw new Error('Could not decode JPEG pixels.');
  }

  const rgb = new Uint8Array(decoded.width * decoded.height * 3);
  for (let i = 0, j = 0; i < decoded.data.length; i += 4, j += 3) {
    rgb[j] = decoded.data[i];
    rgb[j + 1] = decoded.data[i + 1];
    rgb[j + 2] = decoded.data[i + 2];
  }

  return { width: decoded.width, height: decoded.height, rgb };
}

async function decodeSource(
  source: ImageSource,
): Promise<{ width: number; height: number; rgb: Uint8Array }> {
  const base64 =
    source.base64 ??
    (source.filePath
      ? await RNFS.readFile(
          source.filePath.startsWith('file://')
            ? source.filePath.slice(7)
            : source.filePath,
          'base64',
        )
      : undefined);
  if (!base64) {
    throw new Error('No image payload available for decoding.');
  }

  const buffer = Buffer.from(stripDataPrefix(base64), 'base64');
  return decodeRgbFromJpeg(buffer);
}

function bilinearResize(
  srcData: Uint8Array,
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
): Uint8Array {
  const dst = new Uint8Array(dstWidth * dstHeight * 3);
  const xRatio = srcWidth / dstWidth;
  const yRatio = srcHeight / dstHeight;

  for (let dstY = 0; dstY < dstHeight; dstY++) {
    for (let dstX = 0; dstX < dstWidth; dstX++) {
      const srcX = dstX * xRatio;
      const srcY = dstY * yRatio;

      const x0 = Math.floor(srcX);
      const y0 = Math.floor(srcY);
      const x1 = Math.min(x0 + 1, srcWidth - 1);
      const y1 = Math.min(y0 + 1, srcHeight - 1);

      const xFrac = srcX - x0;
      const yFrac = srcY - y0;

      const idx00 = (y0 * srcWidth + x0) * 3;
      const idx10 = (y0 * srcWidth + x1) * 3;
      const idx01 = (y1 * srcWidth + x0) * 3;
      const idx11 = (y1 * srcWidth + x1) * 3;

      const w00 = (1 - xFrac) * (1 - yFrac);
      const w10 = xFrac * (1 - yFrac);
      const w01 = (1 - xFrac) * yFrac;
      const w11 = xFrac * yFrac;

      const dstIdx = (dstY * dstWidth + dstX) * 3;
      for (let c = 0; c < 3; c++) {
        dst[dstIdx + c] = Math.round(
          srcData[idx00 + c] * w00 +
            srcData[idx10 + c] * w10 +
            srcData[idx01 + c] * w01 +
            srcData[idx11 + c] * w11,
        );
      }
    }
  }

  return dst;
}

export async function loadResizedImageRgb(
  source: ImageSource,
  size = DEFAULT_IMAGE_SIZE,
): Promise<Uint8Array> {
  const decoded = await decodeSource(source);
  return bilinearResize(decoded.rgb, decoded.width, decoded.height, size, size);
}

/** Persists an automatically selected AOI crop as a JPEG. */
export async function cropImageToJpeg(
  source: ImageSource,
  bounds: NormalizedCrop,
  options?: { square: boolean; minimumSide?: number },
): Promise<CroppedImage> {
  const base64 =
    source.base64 ??
    (source.filePath
      ? await RNFS.readFile(
          source.filePath.startsWith('file://')
            ? source.filePath.slice(7)
            : source.filePath,
          'base64',
        )
      : undefined);
  if (!base64) throw new Error('No image payload available for AOI crop.');

  const decoded = jpeg.decode(Buffer.from(stripDataPrefix(base64), 'base64'), {
    useTArray: true,
    formatAsRGBA: true,
  });
  if (!decoded?.data?.length)
    throw new Error('Could not decode image for AOI crop.');

  const square = options?.square
    ? expandToSquareCrop(
        bounds,
        decoded.width,
        decoded.height,
        options.minimumSide,
      )
    : undefined;
  if (options?.square && !square)
    throw new Error('The lesion region cannot fit inside a square crop.');
  const left =
    square?.left ??
    Math.max(
      0,
      Math.min(decoded.width - 1, Math.floor(bounds.left * decoded.width)),
    );
  const top =
    square?.top ??
    Math.max(
      0,
      Math.min(decoded.height - 1, Math.floor(bounds.top * decoded.height)),
    );
  const right =
    square?.right ??
    Math.max(
      left + 1,
      Math.min(decoded.width, Math.ceil(bounds.right * decoded.width)),
    );
  const bottom =
    square?.bottom ??
    Math.max(
      top + 1,
      Math.min(decoded.height, Math.ceil(bounds.bottom * decoded.height)),
    );
  const width = right - left;
  const height = bottom - top;
  const data = Buffer.alloc(width * height * 4);
  for (let row = 0; row < height; row += 1) {
    const from = ((top + row) * decoded.width + left) * 4;
    data.set(decoded.data.subarray(from, from + width * 4), row * width * 4);
  }

  const encoded = jpeg.encode({ data, width, height }, 92).data;
  const path = `${RNFS.CachesDirectoryPath}/lesion-aoi-${Date.now()}.jpg`;
  await RNFS.writeFile(path, encoded.toString('base64'), 'base64');
  return {
    uri: `file://${path}`,
    path,
    width,
    height,
    fileSize: encoded.length,
  };
}

function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function analyzeBrightness(rgb: Uint8Array): {
  mean: number;
  min: number;
  max: number;
} {
  let total = 0;
  let min = 255;
  let max = 0;

  for (let i = 0; i < rgb.length; i += 3) {
    const value = luminance(rgb[i], rgb[i + 1], rgb[i + 2]);
    total += value;
    if (value < min) min = value;
    if (value > max) max = value;
  }

  return {
    mean: total / (rgb.length / 3),
    min,
    max,
  };
}

function analyzeSharpness(
  rgb: Uint8Array,
  width: number,
  height: number,
): number {
  const intensities = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      intensities[y * width + x] = luminance(
        rgb[idx],
        rgb[idx + 1],
        rgb[idx + 2],
      );
    }
  }

  let total = 0;
  let count = 0;
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const current = intensities[y * width + x];
      const right = intensities[y * width + x + 1];
      const down = intensities[(y + 1) * width + x];
      total += Math.abs(current - right) + Math.abs(current - down);
      count += 2;
    }
  }

  return count > 0 ? total / count : 0;
}

export async function assessImageQuality(
  source: ImageSource,
  metadata: ImageMetadata = {},
): Promise<QualityAssessment> {
  const rgb = await loadResizedImageRgb(source);
  const width = DEFAULT_IMAGE_SIZE;
  const height = DEFAULT_IMAGE_SIZE;
  const brightness = analyzeBrightness(rgb);
  const sharpness = analyzeSharpness(rgb, width, height);
  const sourceWidth = metadata.width ?? width;
  const sourceHeight = metadata.height ?? height;
  const sourcePixels = Math.max(1, sourceWidth * sourceHeight);
  const bytesPerPixel = (metadata.fileSize ?? 0) / sourcePixels;

  const resolutionPass =
    sourceWidth >= DEFAULT_IMAGE_SIZE && sourceHeight >= DEFAULT_IMAGE_SIZE;
  const brightnessPass = brightness.mean >= 65 && brightness.mean <= 205;
  const sharpnessPass = sharpness >= 10 || bytesPerPixel >= 0.12;

  const checks: QualityCheck[] = [
    {
      id: 'resolution',
      label: 'Resolution meets model input size',
      status: resolutionPass ? 'pass' : 'warn',
      detail: resolutionPass
        ? `Captured image is ${sourceWidth}×${sourceHeight}.`
        : `Image is below the recommended ${DEFAULT_IMAGE_SIZE}×${DEFAULT_IMAGE_SIZE} minimum and may reduce accuracy.`,
    },
    {
      id: 'lighting',
      label: 'Lighting estimate',
      status: brightnessPass ? 'pass' : 'warn',
      detail: brightnessPass
        ? `Estimated average brightness is ${brightness.mean.toFixed(
            0,
          )} / 255, within the recommended range.`
        : brightness.mean < 65
        ? `Estimated average brightness is ${brightness.mean.toFixed(
            0,
          )} / 255, suggesting the image may be underexposed.`
        : `Estimated average brightness is ${brightness.mean.toFixed(
            0,
          )} / 255, suggesting the image may be overexposed.`,
    },
    {
      id: 'sharpness',
      label: 'Sharpness estimate',
      status: sharpnessPass ? 'pass' : 'warn',
      detail: sharpnessPass
        ? `Estimated edge contrast score is ${sharpness.toFixed(
            1,
          )}, consistent with acceptable detail.`
        : `Estimated edge contrast score is ${sharpness.toFixed(
            1,
          )}, which may indicate blur or heavy compression.`,
    },
    {
      id: 'compressed',
      label: 'File compression is acceptable',
      status: bytesPerPixel >= 0.12 ? 'pass' : 'info',
      detail: metadata.fileSize
        ? `File size is ${Math.round(
            metadata.fileSize / 1024,
          )} KB, about ${bytesPerPixel.toFixed(2)} bytes per source pixel.`
        : 'File size was not available, so compression quality could not be estimated.',
    },
  ];

  const failedChecks = checks.filter(check => check.status === 'warn').length;
  return {
    checks,
    metrics: {
      brightness: brightness.mean,
      sharpness,
      width: sourceWidth,
      height: sourceHeight,
    },
    overallStatus: failedChecks > 0 ? 'warn' : 'pass',
    summary:
      failedChecks > 0
        ? 'Automated image-quality estimates need attention before analysis.'
        : 'Automated image-quality estimates are within the recommended ranges.',
  };
}
