import { LesionRegionPreview } from '../components/LesionRegionPreview';
import { takePreparedCapture } from '../services/preparedCaptureCache';
import { screeningLabel } from '../utils/screeningInformation';
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  ActivityIndicator,
  InteractionManager,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../types';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';
import { AppButton } from '../components/AppButton';
import {
  prepareCapture,
  type PreparedCapture,
} from '../services/capturePreparationService';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'ConfirmImage'>;
  route: RouteProp<RootStackParamList, 'ConfirmImage'>;
};

const { width } = Dimensions.get('window');
const IMAGE_SIZE = width - Spacing.xl * 2;

export const ConfirmImageScreen: React.FC<Props> = ({ navigation, route }) => {
  const {
    patientInfo,
    symptoms,
    imageUri,
    imagePath,
    imageData,
    imageType,
    imageMeta,
    imageEntry,
    captureId,
  } = route.params;
  const [prepared, setPrepared] = React.useState<PreparedCapture | null>(null);
  const [stage, setStage] = React.useState('Preparing image');
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  const [isPreparing, setIsPreparing] = React.useState(true);
  const [preparedOnCamera, setPreparedOnCamera] = React.useState(false);
  const request = React.useRef(0);
  const acceptedRequest = React.useRef(0);
  const [viewMode, setViewMode] = React.useState<'crop' | 'highlight'>('crop');

  React.useEffect(() => {
    let active = true;
    const requestId = ++request.current;
    acceptedRequest.current = 0;
    const isActive = () => active && request.current === requestId;
    setViewMode('highlight');
    setIsPreparing(true);
    setPrepared(null);
    setError(null);
    setPreparedOnCamera(false);
    const existing = takePreparedCapture(
      captureId,
      patientInfo.owner,
      imagePath ?? imageUri,
    );
    if (existing) {
      acceptedRequest.current = requestId;
      setPrepared(existing);
      setPreparedOnCamera(true);
      setIsPreparing(false);
      return () => {
        active = false;
      };
    }
    const interaction = InteractionManager.runAfterInteractions(() => {
      prepareCapture(
        {
          base64: imageData,
          mimeType: imageType,
          filePath: imagePath ?? imageUri,
        },
        imageMeta,
        value => {
          if (isActive()) setStage(value);
        },
        () => !isActive(),
        { entry: imageEntry ?? 'camera' },
      )
        .then(value => {
          if (isActive()) {
            acceptedRequest.current = requestId;
            setPrepared(value);
          }
        })
        .catch(reason => {
          if (isActive())
            setError(
              reason instanceof Error
                ? reason.message
                : 'Image checking failed. Please retake the photo.',
            );
        })
        .finally(() => {
          if (isActive()) setIsPreparing(false);
        });
    });
    return () => {
      active = false;
      interaction.cancel();
    };
  }, [
    imageEntry,
    imageData,
    imageMeta,
    imagePath,
    imageType,
    imageUri,
    attempt,
    captureId,
    patientInfo.owner,
  ]);

  const retake = () => {
    request.current++;
    acceptedRequest.current = 0;
    setPrepared(null);
    setIsPreparing(true);
    navigation.goBack();
  };

  const original = prepared?.originalImage;
  const bounds = prepared?.lesionBounds;
  const showOriginal = viewMode === 'highlight' && Boolean(original);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={retake}>
          <Text style={styles.backText}>
            {imageEntry === 'gallery' ? '‹ Back' : '‹ Retake'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {imageEntry === 'gallery'
            ? 'Review Uploaded Image'
            : 'Review Captured Image'}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Patient info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Patient Information</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Patient</Text>
            <Text style={styles.infoValue}>{patientInfo.fullName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Screening ID</Text>
            <Text style={styles.infoValue}>
              {screeningLabel(patientInfo.patientId)}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Location</Text>
            <Text style={styles.infoValue}>{patientInfo.lesionLocation}</Text>
          </View>
        </View>

        <Text style={styles.singleLesionHint}>
          One lesion per screening. Use a clear photo with the lesion centred.
        </Text>
        {/* Highlights are visual only; the full image remains the classifier input. */}
        <View style={styles.imageWrapper}>
          {prepared && original ? (
            <LesionRegionPreview
              key={prepared.preprocessing.id}
              original={original}
              selected={prepared.image}
              bounds={bounds}
              regions={prepared.lesionRegions}
              cropped={prepared.cropped}
              size={IMAGE_SIZE}
              mode={viewMode}
              animate={!preparedOnCamera && !captureId}
            />
          ) : (
            <Image
              source={{ uri: imageUri }}
              style={styles.image}
              resizeMode="contain"
            />
          )}
          {isPreparing && (
            <View
              style={styles.loadingOverlay}
              accessibilityRole="progressbar"
              accessibilityLabel="Checking image"
            >
              <ActivityIndicator size="large" color={Colors.white} />
            </View>
          )}
        </View>

        {prepared?.cropped && original && !isPreparing && (
          <View style={styles.previewModes}>
            <AppButton
              label={bounds ? 'Lesion Highlight' : 'Original Image'}
              variant={showOriginal ? 'primary' : 'outline'}
              size="sm"
              fullWidth={false}
              onPress={() => setViewMode('highlight')}
            />
            <AppButton
              label="Selected ROI"
              variant={showOriginal ? 'outline' : 'primary'}
              size="sm"
              fullWidth={false}
              onPress={() => setViewMode('crop')}
            />
          </View>
        )}

        {isPreparing ? (
          <Text style={styles.unavailableText} accessibilityLiveRegion="polite">
            {stage}…
          </Text>
        ) : error ? (
          <View style={styles.retakeSuggestion} accessibilityRole="alert">
            <Text style={styles.retakeSuggestionText}>{error}</Text>
          </View>
        ) : prepared && !bounds ? (
          <View style={styles.retakeSuggestion}>
            <Text style={styles.retakeSuggestionText}>
              No reliable lesion highlight was found. You can retake a closer,
              centred photo or analyse the original image without a box.
            </Text>
          </View>
        ) : null}

        {(prepared?.lesionRegions?.length ?? 0) > 1 && (
          <View style={styles.retakeSuggestion}>
            <Text style={styles.retakeSuggestionText}>
              {prepared!.lesionRegions!.length} suggested regions are
              highlighted. This screening gives one prediction for the photo,
              not one per box. For a specific lesion, take a clear close-up of
              that lesion.
            </Text>
          </View>
        )}
        {/* Action buttons */}
        <AppButton
          label="Analyze Image"
          onPress={() => {
            if (
              !prepared ||
              isPreparing ||
              error ||
              acceptedRequest.current !== request.current
            )
              return;
            navigation.push('AIClassification', {
              patientInfo,
              symptoms,
              imageUri: prepared.image.uri,
              imagePath: prepared.image.path,
              imageType: 'image/jpeg',
              preprocessingId: prepared.preprocessing.id,
              ...(prepared.lesionBounds
                ? {
                    lesionHighlight: {
                      uri: prepared.originalImage.uri,
                      width: prepared.originalImage.width,
                      height: prepared.originalImage.height,
                      bounds: prepared.lesionBounds,
                      ...(prepared.lesionRegions?.length
                        ? { regions: prepared.lesionRegions }
                        : {}),
                    },
                  }
                : {}),
            });
          }}
          size="lg"
          disabled={!prepared || isPreparing || Boolean(error)}
          loading={isPreparing}
          style={styles.proceedBtn}
        />
        {error && (
          <AppButton
            label="Retry Check"
            onPress={() => setAttempt(value => value + 1)}
            variant="outline"
            style={styles.proceedBtn}
          />
        )}

        <AppButton
          label={
            imageEntry === 'gallery'
              ? 'Back to Camera / Gallery'
              : 'Retake Image'
          }
          onPress={retake}
          variant="outline"
          size="lg"
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primary,
    paddingTop: Spacing.xxxl,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.xl,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backBtn: { marginBottom: Spacing.sm },
  backText: {
    fontSize: Typography.base,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: Typography.medium,
  },
  headerTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.white,
  },
  scroll: { flex: 1 },
  scrollContent: { padding: Spacing.xl, paddingBottom: Spacing.xxxl },
  singleLesionHint: {
    fontSize: Typography.sm,
    color: Colors.primaryDark,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  imageWrapper: {
    position: 'relative',
    marginBottom: Spacing.xl,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    ...Shadow.md,
  },
  image: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
    borderRadius: Radius.xl,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.base,
    lineHeight: 20,
  },
  retakeSuggestion: {
    marginBottom: Spacing.base,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.32)',
  },
  retakeSuggestionText: {
    fontSize: Typography.xs,
    color: '#92400E',
    lineHeight: Typography.xs * 1.45,
  },
  infoCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    marginBottom: Spacing.xl,
    ...Shadow.card,
  },
  infoTitle: {
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  infoLabel: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    marginRight: Spacing.md,
  },
  infoValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
  },
  proceedBtn: { marginBottom: Spacing.md },
  previewModes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
});
