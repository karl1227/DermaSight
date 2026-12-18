import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {
  CroppedImage,
  NormalizedCrop,
} from '../services/imageProcessingService';
import { Colors } from '../theme';

type Props = {
  original: CroppedImage;
  selected: CroppedImage;
  bounds?: NormalizedCrop;
  regions?: NormalizedCrop[];
  cropped: boolean;
  size: number;
  mode: 'crop' | 'highlight';
  animate?: boolean;
  outlineColor?: string;
  onComplete?: () => void;
  onError?: () => void;
};

export function validLesionBounds(
  bounds?: NormalizedCrop,
): bounds is NormalizedCrop {
  return (
    !!bounds &&
    [bounds.left, bounds.top, bounds.right, bounds.bottom].every(
      Number.isFinite,
    ) &&
    bounds.left >= 0 &&
    bounds.top >= 0 &&
    bounds.right <= 1 &&
    bounds.bottom <= 1 &&
    bounds.right > bounds.left &&
    bounds.bottom > bounds.top
  );
}

/** Animate model bounds; gallery highlight mode keeps the original photo. */
export function LesionRegionPreview({
  original,
  selected,
  bounds,
  regions,
  cropped,
  size,
  mode,
  animate = true,
  outlineColor = Colors.accent,
  onComplete,
  onError,
}: Props) {
  const boxes = (regions?.length ? regions : bounds ? [bounds] : []).filter(
    validLesionBounds,
  );
  const hasRegion = boxes.length > 0;
  const [intro, setIntro] = useState(
    animate && hasRegion && (cropped || mode === 'highlight'),
  );
  const completion = useRef(onComplete);
  completion.current = onComplete;
  const completed = useRef(false);
  const failed = useRef(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [originalLoaded, setOriginalLoaded] = useState(false);
  const [cropLoaded, setCropLoaded] = useState(false);
  const outline = useRef(new Animated.Value(0)).current;
  const cropFade = useRef(new Animated.Value(0)).current;
  const previousMode = useRef(mode);
  useEffect(() => {
    if (!intro && cropLoaded && !failed.current && !completed.current) {
      completed.current = true;
      completion.current?.();
    }
  }, [intro, cropLoaded]);
  const imageFailed = () => {
    failed.current = true;
    setIntro(false);
    onError?.();
  };
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(reduced => {
        if (!active) return;
        if (reduced) setIntro(false);
        else setMotionAllowed(true);
      })
      .catch(() => {
        if (active) setIntro(false);
      });
    const change = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      reduced => {
        if (reduced) {
          setIntro(false);
          setMotionAllowed(false);
        }
      },
    );
    return () => {
      active = false;
      change.remove();
    };
  }, []);
  useEffect(() => {
    if (previousMode.current !== mode) setIntro(false);
    previousMode.current = mode;
  }, [mode]);
  useEffect(() => {
    if (!intro || !motionAllowed || !originalLoaded || !cropLoaded) return;
    const animation = Animated.sequence([
      Animated.timing(outline, {
        toValue: 1,
        duration: 350,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.delay(650),
      ...(cropped
        ? [
            Animated.timing(cropFade, {
              toValue: 1,
              duration: 650,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
              isInteraction: false,
            }),
          ]
        : []),
    ]);
    animation.start(({ finished }) => {
      if (finished) setIntro(false);
    });
    return () => animation.stop();
  }, [
    intro,
    motionAllowed,
    originalLoaded,
    cropLoaded,
    outline,
    cropFade,
    cropped,
  ]);

  const fit = Math.min(size / original.width, size / original.height);
  const width = original.width * fit;
  const height = original.height * fit;
  const showOriginal = intro || mode === 'highlight';
  const outlineOpacity = intro ? outline : 1;
  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={{ uri: showOriginal ? original.uri : selected.uri }}
        style={styles.image}
        resizeMode="contain"
        onLoad={() => {
          setOriginalLoaded(true);
          if (!intro || !cropped) setCropLoaded(true);
        }}
        onError={imageFailed}
      />
      {showOriginal &&
        boxes.map((box, index) => {
          // Keep a visible two-point gap at any preview size. This only expands
          // the drawn rectangle; stored detection bounds and model input stay unchanged.
          const left = Math.max(0, box.left * width - 2);
          const top = Math.max(0, box.top * height - 2);
          const right = Math.min(width, box.right * width + 2);
          const bottom = Math.min(height, box.bottom * height + 2);
          return (
            <Animated.View
              key={`${index}-${box.left}-${box.top}`}
              testID="lesion-region-outline"
              pointerEvents="none"
              style={[
                styles.outline,
                {
                  borderColor: outlineColor,
                  backgroundColor: 'transparent',
                },
                {
                  left: (size - width) / 2 + left,
                  top: (size - height) / 2 + top,
                  width: right - left,
                  height: bottom - top,
                  opacity: outlineOpacity,
                },
              ]}
            >
              {boxes.length > 1 && (
                <View
                  style={[
                    styles.regionLabel,
                    { backgroundColor: outlineColor },
                  ]}
                >
                  <Text style={styles.regionNumber}>{index + 1}</Text>
                </View>
              )}
            </Animated.View>
          );
        })}
      {intro && cropped && (
        <Animated.View
          pointerEvents="none"
          style={[styles.crop, { opacity: cropFade }]}
        >
          <Image
            source={{ uri: selected.uri }}
            style={styles.image}
            resizeMode="contain"
            onLoad={() => setCropLoaded(true)}
            onError={imageFailed}
          />
        </Animated.View>
      )}
      {intro && originalLoaded && cropLoaded && (
        <View pointerEvents="none" style={styles.badge}>
          <Text style={styles.badgeText}>Highlighting suggested region…</Text>
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
  outline: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: Colors.accent,
    backgroundColor: 'transparent',
    borderRadius: 0,
  },
  regionLabel: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderBottomRightRadius: 5,
    paddingHorizontal: 3,
  },
  regionNumber: { color: Colors.white, fontSize: 10, fontWeight: '700' },
  crop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surfaceAlt,
  },
  badge: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: Colors.primaryDark,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeText: { color: Colors.white, fontSize: 12 },
});
