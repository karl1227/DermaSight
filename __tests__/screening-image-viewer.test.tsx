jest.mock('../src/services/imageStorageService', () => ({
  toImageUri: (path: string) =>
    path.startsWith('file://') ? path : `file://${path}`,
  deleteLocalImage: jest.fn(async () => {}),
}));
import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { AccessibilityInfo, Image, TouchableOpacity } from 'react-native';
import { ScreeningImageViewer } from '../src/components/ScreeningImageViewer';
import { LesionRegionPreview } from '../src/components/LesionRegionPreview';
import { readLesionHighlight } from '../src/utils/lesionHighlight';
const highlight = {
  uri: '/preview.jpg',
  width: 600,
  height: 450,
  bounds: { left: 0.2, top: 0.2, right: 0.7, bottom: 0.8 },
};
let tree: Renderer.ReactTestRenderer;
afterEach(async () => {
  if (tree) await act(async () => tree.unmount());
  jest.restoreAllMocks();
});
test('Next displays the real green annotation and Previous returns to the original photo', async () => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  await act(async () => {
    tree = Renderer.create(
      <ScreeningImageViewer imageUri="file:///raw.jpg" highlight={highlight} />,
    );
  });
  expect(tree.root.findByType(Image).props.source.uri).toBe('file:///raw.jpg');
  await act(async () =>
    tree.root
      .findAllByType(TouchableOpacity)
      .find(n => n.props.accessibilityLabel === 'Next image')!
      .props.onPress(),
  );
  const region = tree.root.findByType(LesionRegionPreview);
  expect(region.props.bounds).toEqual(highlight.bounds);
  expect(region.props.outlineColor).toBe('#198754');
  expect(region.props.cropped).toBe(false);
  expect(tree.root.findByType(Image).props.source.uri).toBe(
    'file:///preview.jpg',
  );
  await act(async () =>
    tree.root
      .findAllByType(TouchableOpacity)
      .find(n => n.props.accessibilityLabel === 'Previous image')!
      .props.onPress(),
  );
  expect(tree.root.findByType(Image).props.source.uri).toBe('file:///raw.jpg');
});
test('a legacy record has only the original image and no invented second view', async () => {
  await act(async () => {
    tree = Renderer.create(<ScreeningImageViewer imageUri="file:///old.jpg" />);
  });
  expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(0);
  expect(tree.root.findByType(Image).props.source.uri).toBe('file:///old.jpg');
});
test('annotation parsing rejects missing or malformed historical metadata', () => {
  expect(readLesionHighlight(null)).toBeUndefined();
  expect(readLesionHighlight('not-json')).toBeUndefined();
  expect(
    readLesionHighlight(
      JSON.stringify({
        ...highlight,
        bounds: { ...highlight.bounds, right: 2 },
      }),
    ),
  ).toBeUndefined();
  expect(readLesionHighlight(JSON.stringify(highlight))).toEqual(highlight);
});

test('deleting an annotated screening removes both local images', async () => {
  const {
    deleteScreeningImages,
  } = require('../src/services/screeningImageCleanup');
  const { deleteLocalImage } = require('../src/services/imageStorageService');
  await deleteScreeningImages({
    image_path: '/raw.jpg',
    lesion_highlight: JSON.stringify(highlight),
  });
  expect(deleteLocalImage).toHaveBeenCalledWith('/raw.jpg');
  expect(deleteLocalImage).toHaveBeenCalledWith('/preview.jpg');
});

test('pagination dots switch views and announce the active image', async () => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  await act(async () => {
    tree = Renderer.create(
      <ScreeningImageViewer imageUri="file:///raw.jpg" highlight={highlight} />,
    );
  });
  const original = () =>
    tree.root
      .findAllByType(TouchableOpacity)
      .find(n => n.props.accessibilityLabel === 'Show original image')!;
  const highlighted = () =>
    tree.root
      .findAllByType(TouchableOpacity)
      .find(n => n.props.accessibilityLabel === 'Show highlighted image')!;
  expect(original().props.accessibilityState.selected).toBe(true);
  await act(async () => highlighted().props.onPress());
  expect(highlighted().props.accessibilityState.selected).toBe(true);
  expect(original().props.accessibilityState.selected).toBe(false);
  expect(
    tree.root
      .findAllByType(TouchableOpacity)
      .find(n => n.props.accessibilityLabel === 'Next image')!.props.disabled,
  ).toBe(true);
});
