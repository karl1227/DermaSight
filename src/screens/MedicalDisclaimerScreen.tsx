import React, { useState } from 'react';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { MEDICAL_ACKNOWLEDGMENT } from '../content/information';
import { IntroductionConsentScreen } from '../components/IntroductionConsentScreen';

type Props = {
  navigation: NativeStackNavigationProp<
    RootStackParamList,
    'MedicalDisclaimer'
  >;
};
const SECTIONS = [
  {
    title: 'A screening guide',
    body: 'DermaSight suggests a possible skin-lesion category. It cannot diagnose skin cancer or determine its severity or stage.',
  },
  {
    title: 'Results have limits',
    body: 'Predictions can be incorrect. A high confidence score or Low Risk result does not confirm that a lesion is harmless.',
  },
  {
    title: 'When in doubt, ask a dermatologist',
    body: 'Seek professional assessment if you are unsure or notice a new, changing, bleeding or non-healing spot.',
  },
];
export const MedicalDisclaimerScreen: React.FC<Props> = ({ navigation }) => {
  const [accepted, setAccepted] = useState(false);
  return (
    <IntroductionConsentScreen
      step={1}
      title="Medical Disclaimer"
      subtitle="Know what DermaSight can do before your first screening."
      icon="medical"
      sections={SECTIONS}
      policy="medical-disclaimer"
      checked={accepted}
      onCheck={setAccepted}
      acknowledgment={MEDICAL_ACKNOWLEDGMENT}
      action="I Understand"
      onContinue={() => {
        if (accepted) navigation.navigate('PrivacyConsent');
      }}
      onBack={() => navigation.replace('Onboarding')}
    />
  );
};
