import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, Switch } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export default function SettingsScreen({ navigation }) {
  const { theme, isDark, toggleTheme } = useTheme();
  const [faceId, setFaceId] = useState(true);
  const [twoFA, setTwoFA] = useState(true);
  const [txUpdates, setTxUpdates] = useState(true);
  const [weeklyReport, setWeeklyReport] = useState(false);
  const s = makeStyles(theme);

  const renderToggle = (label, value, setValue) => (
    <View style={s.settingRow}>
      <Text style={s.settingLabel}>{label}</Text>
      <Switch value={value} onValueChange={setValue} trackColor={{ false: theme.switchTrack, true: theme.goldGlow }} thumbColor={value ? theme.gold : '#666'} />
    </View>
  );

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}><Text style={s.backArrow}>←</Text></TouchableOpacity>
          <Text style={s.headerTitle}>Settings</Text>
          <View style={{ width: 24 }} />
        </View>

        <Text style={s.sectionTitle}>Security</Text>
        <View style={s.sectionCard}>
          {renderToggle('Face ID / Biometrics', faceId, setFaceId)}
          {renderToggle('Two-Factor Authentication', twoFA, setTwoFA)}
        </View>

        <Text style={s.sectionTitle}>Notifications</Text>
        <View style={s.sectionCard}>
          {renderToggle('Transaction Updates', txUpdates, setTxUpdates)}
          {renderToggle('Weekly Report', weeklyReport, setWeeklyReport)}
        </View>

        <Text style={s.sectionTitle}>General</Text>
        <View style={s.sectionCard}>
          <View style={s.settingRow}><Text style={s.settingLabel}>Language</Text><Text style={s.settingValue}>English</Text></View>
          <View style={s.settingRow}><Text style={s.settingLabel}>Currency</Text><Text style={s.settingValue}>MAD د.م.</Text></View>
          <View style={s.settingRow}>
            <Text style={s.settingLabel}>App Theme</Text>
            <TouchableOpacity style={s.themePill} onPress={toggleTheme}>
              <Text style={s.themePillText}>{isDark ? '🌙 Dark' : '☀️ Light'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={s.version}>FraudShield v1.0.0</Text>
      </ScrollView>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
  backArrow: { color: t.goldText, fontSize: 24, fontWeight: '300' },
  headerTitle: { color: t.goldText, fontSize: 18, fontWeight: '700' },
  sectionTitle: { color: t.gold, fontSize: 14, fontWeight: '700', marginBottom: 10, marginTop: 8, marginLeft: 4 },
  sectionCard: { backgroundColor: t.bgCard, borderRadius: 16, borderWidth: 1, borderColor: t.goldBorder, overflow: 'hidden', marginBottom: 16 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: t.border },
  settingLabel: { color: t.text, fontSize: 15, fontWeight: '500' },
  settingValue: { color: t.textSecondary, fontSize: 14 },
  themePill: { backgroundColor: t.goldGlow, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: t.goldBorder },
  themePillText: { color: t.goldText, fontSize: 13, fontWeight: '700' },
  version: { color: t.textMuted, fontSize: 12, textAlign: 'center', marginTop: 16 },
});