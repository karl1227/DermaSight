import type { ScreeningRecord } from '../types';
import { readLesionHighlight } from '../utils/lesionHighlight';
import { deleteLocalImage } from './imageStorageService';

export async function deleteScreeningImages(record: ScreeningRecord) {
  const highlight = readLesionHighlight(record.lesion_highlight);
  const paths = new Set(
    [record.image_path, highlight?.uri].filter(Boolean) as string[],
  );
  await Promise.all(Array.from(paths, path => deleteLocalImage(path)));
}
