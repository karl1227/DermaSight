import React, { useState } from 'react';
import { Image, StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import type { LesionHighlight } from '../types';
import { LesionRegionPreview, validLesionBounds } from './LesionRegionPreview';
import { LineIcon } from './AccountUI';
import { Colors, Radius, Spacing, Typography } from '../theme';
import { toImageUri } from '../services/imageStorageService';

export function ScreeningImageViewer({
  imageUri,
  highlight,
}: {
  imageUri: string;
  highlight?: LesionHighlight;
}) {
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(300);
  const [rawMissing, setRawMissing] = useState(false);
  const [highlightMissing, setHighlightMissing] = useState(false);
  const hasHighlight = !!highlight && validLesionBounds(highlight.bounds);
  const showHighlight = page === 1 && hasHighlight;
  const multipleRegions = (highlight?.regions?.length ?? 1) > 1;
  const preview = highlight
    ? {
        uri: toImageUri(highlight.uri),
        path: highlight.uri,
        width: highlight.width,
        height: highlight.height,
        fileSize: 0,
      }
    : undefined;
  return (
    <View
      style={styles.card}
      onLayout={event => {
        const next = event.nativeEvent.layout.width;
        if (next > 0) setWidth(next);
      }}
    >
      <View style={[styles.frame, { height: width }]}>
        {showHighlight && preview && !highlightMissing ? (
          <LesionRegionPreview
            original={preview}
            selected={preview}
            bounds={highlight.bounds}
            regions={highlight.regions}
            cropped={false}
            size={width}
            mode="highlight"
            animate={false}
            outlineColor="#198754"
            onError={() => setHighlightMissing(true)}
          />
        ) : showHighlight && highlightMissing ? (
          <Text style={styles.message}>
            The highlighted preview is unavailable. The original image is still
            available.
          </Text>
        ) : imageUri && !rawMissing ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.image}
            resizeMode="contain"
            accessibilityLabel="Original screening image"
            onError={() => setRawMissing(true)}
          />
        ) : (
          <Text style={styles.message}>No image available</Text>
        )}
        {hasHighlight && (
          <>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Previous image"
              accessibilityState={{ disabled: page === 0 }}
              disabled={page === 0}
              onPress={() => setPage(0)}
              activeOpacity={0.8}
              style={[
                styles.arrow,
                styles.leftArrow,
                page === 0 && styles.disabledArrow,
              ]}
            >
              <View style={styles.reverseChevron}>
                <LineIcon name="chevron" color={Colors.primaryDark} size={24} />
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Next image"
              accessibilityState={{ disabled: page === 1 }}
              disabled={page === 1}
              onPress={() => setPage(1)}
              activeOpacity={0.8}
              style={[
                styles.arrow,
                styles.rightArrow,
                page === 1 && styles.disabledArrow,
              ]}
            >
              <LineIcon name="chevron" color={Colors.primaryDark} size={24} />
            </TouchableOpacity>
          </>
        )}
      </View>
      {hasHighlight && (
        <View style={styles.pagination}>
          {[0, 1].map(index => (
            <TouchableOpacity
              key={index}
              accessibilityRole="button"
              accessibilityLabel={
                index === 0 ? 'Show original image' : 'Show highlighted image'
              }
              accessibilityState={{ selected: page === index }}
              onPress={() => setPage(index)}
              style={styles.dotTarget}
            >
              <View style={[styles.dot, page === index && styles.activeDot]} />
            </TouchableOpacity>
          ))}
        </View>
      )}
      <View style={styles.caption}>
        <Text style={styles.label}>
          {showHighlight
            ? multipleRegions
              ? 'Suggested lesion regions'
              : 'Suggested lesion region'
            : 'Original image'}
        </Text>
      </View>
      {showHighlight && (
        <Text style={styles.note}>
          {multipleRegions
            ? 'The green boxes are suggested regions, not confirmed diagnoses. The classifier gives one prediction for the original photo, not a separate result for each box.'
            : 'The green box marks a suggested lesion region, not a confirmed diagnosis. The classifier analysed the original photo.'}
        </Text>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.xl,
    overflow: 'hidden',
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  frame: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surfaceAlt,
  },
  image: { width: '100%', height: '100%' },
  caption: {
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  label: {
    color: Colors.primaryDark,
    fontWeight: '600',
    fontSize: Typography.base,
    flex: 1,
  },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  leftArrow: { left: 10 },
  rightArrow: { right: 10 },
  disabledArrow: { opacity: 0.45 },
  reverseChevron: { transform: [{ rotate: '180deg' }] },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.border },
  activeDot: { width: 20, backgroundColor: Colors.primary },
  message: { padding: Spacing.lg, color: Colors.textSecondary },
  note: {
    padding: Spacing.md,
    paddingTop: 0,
    color: Colors.textSecondary,
    fontSize: Typography.xs,
    lineHeight: 18,
  },
});
