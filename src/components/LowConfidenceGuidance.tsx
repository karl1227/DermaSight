import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from './AppButton';
import { AppCard } from './AppCard';
import { Colors, Spacing, Typography } from '../theme';
import { CLASSIFIER_CONFIDENCE_THRESHOLD } from '../config/classifier';

export function LowConfidenceGuidance({
  onRetake,
  onHome,
}: {
  onRetake: () => void;
  onHome: () => void;
}) {
  return (
    <AppCard style={styles.card}>
      <Text accessibilityRole="alert" style={styles.title}>
        Low confidence — please try again
      </Text>
      <Text style={styles.body}>
        The model did not reach the app’s {CLASSIFIER_CONFIDENCE_THRESHOLD}%
        confidence cutoff. A lesion prediction is not shown, and this attempt
        has not been saved as a completed screening.
      </Text>
      <Text style={styles.label}>Why can this happen?</Text>
      <Text style={styles.body}>
        Blur, shadows, glare, or a lesion that appears too small in the photo
        can make classification harder. The image may also look different from
        the examples the model learned. The score alone cannot tell us the exact
        reason.
      </Text>
      <Text style={styles.label}>For your next photo</Text>
      <Text style={styles.body}>
        Use even lighting, clean the lens, and hold the phone steady. Center the
        lesion with some surrounding skin and move close enough to show detail
        while keeping the camera in focus. You can also choose a clearer photo
        from Gallery.
      </Text>
      <Text style={styles.body}>
        Retaking does not guarantee a higher score or a correct prediction. Low
        confidence does not mean low risk. If you are unsure or concerned, see a
        dermatologist rather than repeatedly retaking photos for a reassuring
        result.
      </Text>
      <View style={styles.actions}>
        <AppButton label="Retake Image" onPress={onRetake} size="lg" />
        <AppButton label="Back to Home" onPress={onHome} variant="outline" />
      </View>
    </AppCard>
  );
}
const styles = StyleSheet.create({
  card: { width: '100%', marginBottom: Spacing.base },
  title: {
    color: Colors.primaryDark,
    fontSize: Typography.lg,
    fontWeight: '700',
    marginBottom: Spacing.md,
  },
  label: {
    color: Colors.textPrimary,
    fontSize: Typography.base,
    fontWeight: '600',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  body: {
    color: Colors.textSecondary,
    fontSize: Typography.base,
    lineHeight: 23,
    marginBottom: Spacing.md,
  },
  actions: { gap: Spacing.sm, marginTop: Spacing.sm },
});
