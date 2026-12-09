import React, { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { SCREENING_CONSENT } from '../content/information';
import { IntroductionConsentScreen } from '../components/IntroductionConsentScreen';
import { returnToDashboard } from '../navigation/screeningFlow';
import { useAuth } from '../auth/AuthContext';
import { markFirstRunCompleted } from '../database/database';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'PrivacyConsent'>;
};
const SECTIONS = [
  {
    title: 'Your screenings stay on this phone',
    body: 'Your screening details and photos are processed locally. Saved records are not automatically backed up to the cloud.',
  },
  {
    title: 'Accounts connect online',
    body: 'If you register or sign in, your account details go to the project account service. Google is used when you choose Google Sign-In.',
  },
  {
    title: 'You control saved records',
    body: 'Manage or delete your screening history in Settings. Signing out does not delete your saved records.',
  },
];
export const PrivacyConsentScreen: React.FC<Props> = ({ navigation }) => {
  const { completeConsent, completeOnboarding } = useAuth();
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingLock = useRef(false);
  const handleAgree = async () => {
    if (!accepted || savingLock.current) return;
    savingLock.current = true;
    setSaving(true);
    try {
      await markFirstRunCompleted();
      // The complete introduction includes both notices, not only the slides.
      await completeOnboarding();
      completeConsent();
      returnToDashboard(navigation);
    } catch {
      Alert.alert('Could not save consent', 'Please try again.');
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  };
  return (
    <IntroductionConsentScreen
      step={2}
      title="Privacy & Data Consent"
      subtitle="A quick look at how your information is used."
      icon="shield"
      sections={SECTIONS}
      policy="privacy"
      checked={accepted}
      onCheck={setAccepted}
      acknowledgment={SCREENING_CONSENT}
      action="Agree and Continue"
      saving={saving}
      onContinue={handleAgree}
      onBack={() => navigation.goBack()}
    />
  );
};
