import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineIcon, type IconName } from './AccountUI';
import { ConsentCheckbox } from './ConsentCheckbox';
import { AppButton } from './AppButton';
import { PolicyLink } from './PolicyLink';
import { Colors, Typography, Spacing, Radius } from '../theme';

interface Props {
  step: 1 | 2;
  title: string;
  subtitle: string;
  icon: IconName;
  sections: ReadonlyArray<{ title: string; body: string }>;
  policy: 'privacy' | 'medical-disclaimer';
  checked: boolean;
  onCheck: (checked: boolean) => void;
  acknowledgment: string;
  action: string;
  saving?: boolean;
  onContinue: () => void;
  onBack: () => void;
}

/** Brief first-use introduction, intentionally separate from Settings policy views. */
export function IntroductionConsentScreen({
  step,
  title,
  subtitle,
  icon,
  sections,
  policy,
  checked,
  onCheck,
  acknowledgment,
  action,
  saving,
  onContinue,
  onBack,
}: Props) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <TouchableOpacity
            onPress={onBack}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={styles.back}
          >
            <LineIcon name="back" size={22} color={Colors.primary} />
          </TouchableOpacity>
          <Text style={styles.step}>Before you begin · {step} of 2</Text>
        </View>
        <View
          style={styles.track}
          accessibilityLabel={`Introduction step ${step} of 2`}
        >
          <View style={styles.activeTrack} />
          <View
            style={[styles.trackSegment, step === 2 && styles.activeTrack]}
          />
        </View>
        <View style={styles.hero}>
          <View style={styles.icon}>
            <LineIcon name={icon} size={32} color={Colors.primary} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View style={styles.summary}>
          {sections.map((section, index) => (
            <View
              key={section.title}
              style={[styles.item, index > 0 && styles.divider]}
            >
              <View style={styles.number}>
                <Text style={styles.numberText}>{index + 1}</Text>
              </View>
              <View style={styles.itemContent}>
                <Text style={styles.itemTitle}>{section.title}</Text>
                <Text style={styles.body}>{section.body}</Text>
              </View>
            </View>
          ))}
        </View>
        <View style={styles.footer}>
          <PolicyLink kind={policy} />
          <ConsentCheckbox
            checked={checked}
            onChange={onCheck}
            label={acknowledgment}
          />
          <AppButton
            label={action}
            onPress={onContinue}
            disabled={!checked || saving}
            loading={saving}
            size="lg"
          />
          <Text style={styles.revisit}>
            You can read the full details again in Profile → Settings.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  back: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  step: {
    color: Colors.textSecondary,
    fontSize: Typography.xs,
    fontWeight: Typography.medium,
  },
  track: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
  activeTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  trackSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  hero: { paddingVertical: Spacing.xl },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: Colors.primaryUltraLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.base,
  },
  title: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.primary,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: Typography.base,
    lineHeight: 23,
    color: Colors.textSecondary,
  },
  summary: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  item: {
    flexDirection: 'row',
    paddingVertical: Spacing.base,
    gap: Spacing.md,
  },
  divider: { borderTopWidth: 1, borderTopColor: Colors.borderLight },
  number: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.primaryUltraLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: {
    fontSize: Typography.xs,
    color: Colors.primary,
    fontWeight: Typography.bold,
  },
  itemContent: { flex: 1 },
  itemTitle: {
    fontSize: Typography.sm,
    color: Colors.textPrimary,
    fontWeight: Typography.semiBold,
    marginBottom: 5,
  },
  body: {
    fontSize: Typography.sm,
    lineHeight: 21,
    color: Colors.textSecondary,
  },
  footer: { marginTop: 'auto', paddingTop: Spacing.base },
  revisit: {
    textAlign: 'center',
    fontSize: Typography.xs,
    color: Colors.textMuted,
    lineHeight: 18,
    marginTop: Spacing.md,
  },
});
