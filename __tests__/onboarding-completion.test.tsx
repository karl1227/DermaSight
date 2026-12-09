import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import { OnboardingScreen } from '../src/screens/OnboardingScreen';
const mockAuth = {
  state: { status: 'guest' },
  consentCompleted: false,
  completeOnboarding: jest.fn(async () => {}),
};
jest.mock('../src/auth/AuthContext', () => ({ useAuth: () => mockAuth }));

test.each([
  ['guest', false, 'MedicalDisclaimer'],
  ['guest', true, 'MedicalDisclaimer'],
  ['authenticated', true, 'MedicalDisclaimer'],
])(
  'finishing %s onboarding with consent=%s opens %s',
  async (status, consent, destination) => {
    mockAuth.state = { status };
    mockAuth.consentCompleted = consent;
    mockAuth.completeOnboarding.mockClear();
    const navigation = { replace: jest.fn(), dispatch: jest.fn() };
    let tree!: Renderer.ReactTestRenderer;
    await act(async () => {
      tree = Renderer.create(
        <OnboardingScreen navigation={navigation as any} />,
      );
    });
    const skip = tree.root
      .findAllByType(TouchableOpacity)
      .find(node =>
        node.findAllByType(Text).some(text => text.props.children === 'Skip'),
      )!;
    await act(async () => skip.props.onPress());
    expect(mockAuth.completeOnboarding).not.toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledWith(destination);
    expect(navigation.dispatch).not.toHaveBeenCalled();
    await act(async () => tree.unmount());
  },
);
