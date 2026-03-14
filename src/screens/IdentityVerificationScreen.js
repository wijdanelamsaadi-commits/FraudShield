import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, Image, ActivityIndicator, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { verifyFace, imageToBase64 } from '../services/api';

export default function IdentityVerificationScreen({ navigation, route }) {
  const { theme, isDark } = useTheme();
  const params = route?.params || {};
  const [step, setStep] = useState(0); // 0=ready, 1=captured, 2=analyzing, 3=done
  const [selfieUri, setSelfieUri] = useState(null);
  const [registeredUri, setRegisteredUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const s = makeStyles(theme);

  // Take selfie with camera
  const takeSelfie = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Camera access is needed for identity verification');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      allowsEditing: false,
      aspect: [3, 4],
    });
    if (!result.canceled) {
      setSelfieUri(result.assets[0].uri);
      setStep(1);
    }
  };

  // Pick registered photo (from gallery)
  const pickRegistered = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled) {
      setRegisteredUri(result.assets[0].uri);
    }
  };

  // Verify with DeepFace API
  const verifyIdentity = async () => {
    if (!selfieUri) {
      Alert.alert('Error', 'Please take a selfie first');
      return;
    }

    setStep(2);
    setLoading(true);

    try {
      // Convert images to base64
      const selfieB64 = await imageToBase64(selfieUri);
      const registeredB64 = registeredUri ? await imageToBase64(registeredUri) : null;

      if (!selfieB64) {
        throw new Error('Failed to process selfie image');
      }

      const txId = params.transactionId || `TX-${Date.now()}`;

      // Call DeepFace API
      const result = await verifyFace(txId, selfieB64, registeredB64);

      setStep(3);
      setLoading(false);

      if (result && result.verified) {
        // Identity CONFIRMED → Transaction Approved
        setTimeout(() => {
          navigation.replace('TransactionResult', {
            ...params,
            isHighRisk: false,
            riskScore: params.riskScore || 0.97,
            cvVerified: true,
            cvSimilarity: result.similarity,
          });
        }, 1500);
      } else if (result && !result.verified) {
        // Identity NOT confirmed → FRAUD BLOCKED
        setTimeout(() => {
          navigation.replace('TransactionResult', {
            ...params,
            isHighRisk: true,
            riskScore: params.riskScore || 0.97,
            cvVerified: false,
            cvSimilarity: result.similarity || 0,
          });
        }, 1500);
      } else {
        // API error → fallback
        Alert.alert('Connection Error', 'Could not reach the verification server. Using simulation mode.', [
          { text: 'OK', onPress: () => {
            navigation.replace('TransactionResult', {
              ...params,
              isHighRisk: true,
              riskScore: params.riskScore || 0.97,
            });
          }}
        ]);
      }
    } catch (error) {
      setLoading(false);
      Alert.alert('Error', 'Verification failed: ' + error.message, [
        { text: 'Retry', onPress: () => setStep(1) },
        { text: 'Skip', onPress: () => {
          navigation.replace('TransactionResult', { ...params, isHighRisk: true });
        }},
      ]);
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={s.back}>{'<'}</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>Identity Verification</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Selfie Preview or Frame */}
      <View style={s.frameArea}>
        {selfieUri ? (
          <Image source={{ uri: selfieUri }} style={s.selfiePreview} />
        ) : (
          <View style={s.frameOuter}>
            <View style={s.faceOutline} />
            <View style={[s.corner, s.cTL]} />
            <View style={[s.corner, s.cTR]} />
            <View style={[s.corner, s.cBL]} />
            <View style={[s.corner, s.cBR]} />
          </View>
        )}
      </View>

      {/* Instructions */}
      <Text style={s.title}>
        {step === 0 ? 'Take a selfie to verify' :
         step === 1 ? 'Selfie captured' :
         step === 2 ? 'Verifying with DeepFace...' :
         'Verification complete'}
      </Text>
      <Text style={s.subtitle}>
        {step === 0 ? 'Your photo will be compared with your registered face using FaceNet AI' :
         step === 1 ? 'You can also select your registered photo, or use the default' :
         step === 2 ? 'Comparing biometric data with FaceNet neural network' :
         'Redirecting...'}
      </Text>

      {/* Step indicators */}
      <View style={s.stepsRow}>
        {['Capture', 'Analyze', 'Confirmed'].map((name, i) => (
          <React.Fragment key={i}>
            {i > 0 && <View style={s.stepLine} />}
            <View style={s.stepItem}>
              <View style={[s.stepDot, (step >= i + (i === 0 ? 0 : 1)) && s.stepDotActive]}>
                <Text style={{ color: step > i ? theme.gold : theme.textMuted, fontSize: 14, fontWeight: '700' }}>
                  {step > i ? 'v' : 'o'}
                </Text>
              </View>
              <Text style={[s.stepLabel, step >= i + (i === 0 ? 0 : 1) && { color: theme.goldText }]}>{name}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>

      {/* Registered photo (optional) */}
      {step === 1 && (
        <TouchableOpacity style={s.registeredBtn} onPress={pickRegistered}>
          <Text style={s.registeredText}>
            {registeredUri ? 'Registered photo selected' : 'Select registered photo (optional)'}
          </Text>
        </TouchableOpacity>
      )}

      {/* Action Buttons */}
      {step === 0 && (
        <TouchableOpacity style={s.captureBtn} onPress={takeSelfie}>
          <LinearGradient colors={theme.gradientBtn} style={s.captureGrad}>
            <Text style={s.captureText}>Take Selfie</Text>
          </LinearGradient>
        </TouchableOpacity>
      )}

      {step === 1 && (
        <View style={{ width: '100%' }}>
          <TouchableOpacity style={s.captureBtn} onPress={verifyIdentity}>
            <LinearGradient colors={theme.gradientBtn} style={s.captureGrad}>
              <Text style={s.captureText}>Verify Identity</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={s.retakeBtn} onPress={() => { setSelfieUri(null); setStep(0); }}>
            <Text style={s.retakeText}>Retake Selfie</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 2 && (
        <View style={s.loadingBox}>
          <ActivityIndicator size="large" color={theme.gold} />
          <Text style={s.loadingText}>DeepFace + FaceNet analyzing...</Text>
        </View>
      )}

      {step === 3 && (
        <View style={s.loadingBox}>
          <Text style={[s.loadingText, { color: theme.gold, fontSize: 18 }]}>Done! Redirecting...</Text>
        </View>
      )}

      {/* Privacy */}
      <View style={s.privacyRow}>
        <Text style={s.privacyText}>Biometric verification powered by DeepFace/FaceNet</Text>
      </View>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg, alignItems: 'center', paddingHorizontal: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingTop: 56, marginBottom: 16 },
  back: { color: t.goldText, fontSize: 22, fontWeight: '600' },
  headerTitle: { color: t.goldText, fontSize: 17, fontWeight: '700' },

  frameArea: { marginBottom: 20 },
  frameOuter: {
    width: 220, height: 260, borderRadius: 24,
    borderWidth: 2, borderColor: t.goldBorder,
    backgroundColor: t.bgCard, alignItems: 'center', justifyContent: 'center',
    position: 'relative',
  },
  faceOutline: { width: 110, height: 150, borderRadius: 55, borderWidth: 1.5, borderColor: t.goldBorder, borderStyle: 'dashed' },
  corner: { position: 'absolute', width: 24, height: 24, borderColor: t.gold },
  cTL: { top: -1, left: -1, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 24 },
  cTR: { top: -1, right: -1, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 24 },
  cBL: { bottom: -1, left: -1, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 24 },
  cBR: { bottom: -1, right: -1, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 24 },

  selfiePreview: { width: 220, height: 260, borderRadius: 24, borderWidth: 2, borderColor: t.gold },

  title: { fontSize: 18, fontWeight: '700', color: t.text, marginBottom: 4, textAlign: 'center' },
  subtitle: { fontSize: 12, color: t.textSecondary, marginBottom: 20, textAlign: 'center', lineHeight: 18, paddingHorizontal: 10 },

  stepsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, justifyContent: 'center' },
  stepItem: { alignItems: 'center', gap: 4 },
  stepDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: t.border, backgroundColor: t.bgCardLight, alignItems: 'center', justifyContent: 'center' },
  stepDotActive: { borderColor: t.gold, backgroundColor: t.goldGlow },
  stepLabel: { color: t.textMuted, fontSize: 11 },
  stepLine: { width: 36, height: 1.5, backgroundColor: t.border, marginHorizontal: 6 },

  registeredBtn: { backgroundColor: t.bgCard, borderRadius: 12, borderWidth: 1, borderColor: t.border, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16 },
  registeredText: { color: t.goldText, fontSize: 13, fontWeight: '600', textAlign: 'center' },

  captureBtn: { width: '100%', borderRadius: 16, overflow: 'hidden', marginBottom: 10 },
  captureGrad: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  captureText: { color: '#000', fontSize: 17, fontWeight: '800' },

  retakeBtn: { width: '100%', paddingVertical: 14, alignItems: 'center', borderRadius: 16, borderWidth: 1.5, borderColor: t.goldBorder },
  retakeText: { color: t.goldText, fontSize: 14, fontWeight: '600' },

  loadingBox: { alignItems: 'center', gap: 12, marginVertical: 20 },
  loadingText: { color: t.textSecondary, fontSize: 13 },

  privacyRow: { position: 'absolute', bottom: 30 },
  privacyText: { color: t.textMuted, fontSize: 11, textAlign: 'center' },
});