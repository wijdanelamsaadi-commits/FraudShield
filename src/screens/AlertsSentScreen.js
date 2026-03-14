import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';

export default function AlertsSentScreen({ navigation, route }) {
  const { theme, isDark } = useTheme();
  const { amount, merchant, riskLevel } = route.params || {};
  const s = makeStyles(theme);

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <Text style={s.logo}>🛡️ FraudShield</Text>
      <View style={s.iconArea}>
        <View style={s.glow} />
        <View style={s.checkCircle}>
          <Text style={s.checkIcon}>✓</Text>
        </View>
      </View>
      <Text style={s.title}>Alert Saved.</Text>
      <Text style={s.subtitle}>Transaction analyzed and recorded{'\n'}in your FraudShield database</Text>

      <View style={s.actionsCard}>
        {[
          { icon: '💳', title: `Amount: ${amount || '—'} MAD`, sub: `Merchant: ${merchant || 'Unknown'}`, status: 'Recorded' },
          { icon: '🚨', title: `Risk Level: ${riskLevel || '—'}`, sub: 'Auto-detected by AI', status: 'Analyzed' },
          { icon: '🔒', title: 'Transaction saved', sub: 'Stored in Firestore', status: 'Done' },
        ].map((a, i) => (
          <React.Fragment key={i}>
            {i > 0 && <View style={s.actionDivider} />}
            <View style={s.actionRow}>
              <Text style={{ fontSize: 20 }}>{a.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.actionTitle}>{a.title}</Text>
                <Text style={s.actionSub}>{a.sub}</Text>
              </View>
              <View style={s.doneBadge}>
                <Text style={s.doneIcon}>✓</Text>
                <Text style={s.doneText}>{a.status}</Text>
              </View>
            </View>
          </React.Fragment>
        ))}
      </View>

      <TouchableOpacity style={s.primaryBtn} onPress={() => navigation.navigate('Home')}>
        <LinearGradient colors={theme.gradientBtn} style={s.primaryGrad}>
          <Text style={s.primaryText}>Back to Home</Text>
        </LinearGradient>
      </TouchableOpacity>
      <Text style={s.powered}>Powered by FraudShield AI 🛡️</Text>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  logo: { position: 'absolute', top: 56, color: t.goldText, fontSize: 15, fontWeight: '600' },
  iconArea: { alignItems: 'center', justifyContent: 'center', width: 120, height: 120, marginBottom: 20 },
  glow: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: t.goldGlow },
  checkCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: t.goldGlow, borderWidth: 2.5, borderColor: t.gold, alignItems: 'center', justifyContent: 'center' },
  checkIcon: { fontSize: 36, color: t.gold, fontWeight: '300' },
  title: { fontSize: 26, fontWeight: '800', color: t.text, marginBottom: 6 },
  subtitle: { fontSize: 14, color: t.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 28 },
  actionsCard: { width: '100%', backgroundColor: t.bgCard, borderRadius: 16, borderWidth: 1, borderColor: t.goldBorder, padding: 4, marginBottom: 24 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  actionTitle: { color: t.text, fontSize: 14, fontWeight: '600' },
  actionSub: { color: t.textMuted, fontSize: 11, marginTop: 1 },
  actionDivider: { height: 1, backgroundColor: t.border, marginHorizontal: 14 },
  doneBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(52,199,89,0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  doneIcon: { color: t.success, fontSize: 12, fontWeight: '700' },
  doneText: { color: t.success, fontSize: 11, fontWeight: '600' },
  primaryBtn: { width: '100%', borderRadius: 16, overflow: 'hidden', marginBottom: 12 },
  primaryGrad: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  primaryText: { color: '#000', fontSize: 17, fontWeight: '800' },
  powered: { color: t.textMuted, fontSize: 11 },
});