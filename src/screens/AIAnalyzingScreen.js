import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { analyzeTransaction, analyzeAutoencoder } from '../services/api';

const STEPS = [
  { name: 'XGBoost risk scoring' },
  { name: 'Autoencoder anomaly check' },
  { name: 'Decision in progress...' },
];

export default function AIAnalyzingScreen({ navigation, route }) {
  const { theme, isDark } = useTheme();
  const [currentStep, setCurrentStep] = useState(0);
  const [progress] = useState(new Animated.Value(0));
  const [pulse] = useState(new Animated.Value(1));
  const [riskScore, setRiskScore] = useState(0);
  const [riskText, setRiskText] = useState('Analyzing...');
  const [riskColor, setRiskColor] = useState(theme.goldText);
  const s = makeStyles(theme);
  const params = route?.params || {};

  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.15, duration: 800, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
    ])).start();

    Animated.timing(progress, { toValue: 100, duration: 5000, useNativeDriver: false }).start();

    const t1 = setTimeout(() => setCurrentStep(1), 1500);
    const t2 = setTimeout(() => setCurrentStep(2), 3500);

    const callAPI = async () => {
      try {
        const heure = params.heure || parseInt(params.time?.split(':')[0]) || 14;
        const [mlResult, aeResult] = await Promise.all([
          analyzeTransaction(params.amount || 500, heure, params.unknownDevice, params.foreignIP),
          analyzeAutoencoder(params.amount || 500, heure, params.unknownDevice, params.foreignIP),
        ]);

        const mlScore = mlResult?.ml_score || 0;
        const aeScore = aeResult?.autoencoder_analysis?.anomaly_score || 0;
        const combinedScore = aeResult?.combined?.score || (0.5 * mlScore + 0.5 * aeScore);
        const isHighRisk = combinedScore >= 0.7;

        setRiskScore(combinedScore);
        setRiskText(isHighRisk ? 'High' : 'Low');
        setRiskColor(isHighRisk ? theme.danger : theme.success);

        setTimeout(() => {
          if (isHighRisk) {
            // High risk => go to camera for identity verification
            navigation.replace('IdentityVerification', {
              ...params,
              riskScore: combinedScore,
              mlScore,
              aeScore,
              isHighRisk: true,
              returnTo: 'TransactionResult',
            });
          } else {
            // Low risk => approved directly
            navigation.replace('TransactionResult', {
              ...params,
              riskScore: combinedScore,
              mlScore,
              aeScore,
              riskLevel: 'Low',
              isHighRisk: false,
            });
          }
        }, 5000);
      } catch (e) {
        // Fallback simulation
        const isHighRisk = (params.amount || 0) > 20000 || params.unknownDevice || params.foreignIP;
        const score = isHighRisk ? 0.97 : 0.12;
        setRiskScore(score);
        setRiskText(isHighRisk ? 'High' : 'Low');
        setRiskColor(isHighRisk ? theme.danger : theme.success);

        setTimeout(() => {
          if (isHighRisk) {
            navigation.replace('IdentityVerification', { ...params, riskScore: score, isHighRisk: true });
          } else {
            navigation.replace('TransactionResult', { ...params, riskScore: score, isHighRisk: false });
          }
        }, 5000);
      }
    };

    callAPI();
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  const pw = progress.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <Text style={s.headerLogo}>FraudShield</Text>

      <View style={s.brainArea}>
        <Animated.View style={[s.brainGlow, { transform: [{ scale: pulse }] }]} />
        <View style={s.brainCircle}>
          <Text style={s.aiLabel}>AI</Text>
        </View>
      </View>

      <Text style={s.title}>AI is analyzing...</Text>
      <Text style={s.subtitle}>Our AI is scanning this{'\n'}transaction in real time</Text>

      <View style={s.stepsBox}>
        {STEPS.map((step, i) => (
          <View key={i} style={s.stepRow}>
            <View style={[s.stepDot, i < currentStep && s.stepDone, i === currentStep && s.stepActive]}>
              {i < currentStep ? <Text style={s.stepCheck}>v</Text> : i === currentStep ? <Text style={s.stepSpinner}>o</Text> : null}
            </View>
            <Text style={[s.stepText, i <= currentStep && { color: theme.text }]}>{step.name}</Text>
          </View>
        ))}
      </View>

      <Text style={[s.riskInfo, { color: riskColor }]}>Risk: {riskScore.toFixed(2)} — {riskText}</Text>

      <View style={s.progressBg}>
        <Animated.View style={[s.progressFill, { width: pw }]}>
          <LinearGradient colors={theme.gradientBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: 3 }} />
        </Animated.View>
      </View>

      <Text style={s.powered}>Powered by FraudShield AI</Text>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  headerLogo: { position: 'absolute', top: 56, color: t.goldText, fontSize: 16, fontWeight: '700' },
  brainArea: { alignItems: 'center', justifyContent: 'center', marginBottom: 28, width: 140, height: 140 },
  brainGlow: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: t.goldGlow },
  brainCircle: { width: 90, height: 90, borderRadius: 45, backgroundColor: t.goldGlow, borderWidth: 1.5, borderColor: t.goldBorder, alignItems: 'center', justifyContent: 'center' },
  aiLabel: { color: t.goldText, fontSize: 28, fontWeight: '800' },
  title: { fontSize: 24, fontWeight: '800', color: t.text, marginBottom: 6 },
  subtitle: { fontSize: 14, color: t.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 30 },
  stepsBox: { width: '100%', marginBottom: 24 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  stepDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: t.bgCardLight, borderWidth: 1.5, borderColor: t.border, alignItems: 'center', justifyContent: 'center' },
  stepDone: { backgroundColor: t.goldGlow, borderColor: t.gold },
  stepActive: { backgroundColor: t.goldGlow, borderColor: t.gold },
  stepCheck: { color: t.gold, fontSize: 14, fontWeight: '700' },
  stepSpinner: { color: t.gold, fontSize: 14 },
  stepText: { color: t.textMuted, fontSize: 14, fontWeight: '500' },
  riskInfo: { fontSize: 14, fontWeight: '700', marginBottom: 20 },
  progressBg: { width: '100%', height: 6, backgroundColor: t.bgCardLight, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%' },
  powered: { position: 'absolute', bottom: 40, color: t.textMuted, fontSize: 11 },
});