import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, StatusBar, Switch, Alert, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { addTransaction, addFraudAlert } from '../services/firebaseService';

export default function NewTransactionScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [time, setTime] = useState('14:32');
  const [unknownDevice, setUnknownDevice] = useState(false);
  const [foreignIP, setForeignIP] = useState(false);
  const [loading, setLoading] = useState(false);
  const s = makeStyles(theme);

  const heure = parseInt(time.split(':')[0]) || 14;

  const getRiskLevel = () => {
    const amt = parseFloat(amount) || 0;
    let risk = 0;
    if (amt > 20000) risk++;
    if (unknownDevice) risk++;
    if (foreignIP) risk++;
    if (risk === 0) return { text: 'Low', color: theme.success, width: '20%' };
    if (risk === 1) return { text: 'Medium', color: theme.warning, width: '50%' };
    if (risk === 2) return { text: 'High', color: '#FF9500', width: '75%' };
    return { text: 'Critical', color: theme.danger, width: '100%' };
  };

  const risk = getRiskLevel();

  const handleAnalyze = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    setLoading(true);
    try {
      // حفظ فـ Firestore
      await addTransaction({
        amount,
        merchant,
        time,
        unknownDevice,
        foreignIP,
        riskLevel: risk.text,
      });

      // إذا كان risk عالي — زيد fraud alert
      if (risk.text === 'High' || risk.text === 'Critical') {
        await addFraudAlert({
          amount,
          merchant,
          riskLevel: risk.text,
          reason: 'Auto-detected by AI',
        });
      }

      // روح لـ AI Analyzing
      navigation.navigate('AIAnalyzing', {
        amount: amt,
        merchant,
        time,
        heure,
        unknownDevice,
        foreignIP,
      });
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={s.backArrow}>{'<'}</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>New Transaction</Text>
          <View style={{ width: 24 }} />
        </View>
        <Text style={s.subtitle}>Fill in the details to analyze this transaction</Text>

        <View style={s.inputBox}>
          <View style={s.inputIconBox}><Text style={s.inputIconText}>$</Text></View>
          <Text style={s.inputTitle}>Amount (MAD)</Text>
          <TextInput style={s.inputValue} placeholder="0.00" placeholderTextColor={theme.textMuted} value={amount} onChangeText={setAmount} keyboardType="numeric" />
        </View>

        <View style={s.inputBox}>
          <View style={s.inputIconBox}><Text style={s.inputIconText}>M</Text></View>
          <TextInput style={s.inputFull} placeholder="Amazon, Carrefour..." placeholderTextColor={theme.textMuted} value={merchant} onChangeText={setMerchant} />
        </View>

        <View style={s.inputBox}>
          <View style={s.inputIconBox}><Text style={s.inputIconText}>T</Text></View>
          <Text style={s.inputTitle}>Time</Text>
          <TextInput style={s.inputValue} value={time} onChangeText={setTime} placeholderTextColor={theme.textMuted} />
        </View>

        <View style={s.inputBox}>
          <View style={s.inputIconBox}><Text style={s.inputIconText}>C</Text></View>
          <Text style={s.inputTitle}>Card</Text>
          <View style={s.cardPill}>
            <Text style={s.cardPillText}>**** 4678</Text>
            <Text style={s.cardArrow}>{'>'}</Text>
          </View>
        </View>

        <View style={s.toggleCard}>
          <View style={s.toggleRow}>
            <Text style={s.toggleLabel}>Unknown Device</Text>
            <Switch value={unknownDevice} onValueChange={setUnknownDevice} trackColor={{ false: theme.switchTrack, true: theme.goldGlow }} thumbColor={unknownDevice ? theme.gold : '#666'} />
          </View>
          <View style={[s.toggleRow, { borderBottomWidth: 0 }]}>
            <Text style={s.toggleLabel}>Foreign IP</Text>
            <Switch value={foreignIP} onValueChange={setForeignIP} trackColor={{ false: theme.switchTrack, true: theme.goldGlow }} thumbColor={foreignIP ? theme.gold : '#666'} />
          </View>
        </View>

        <View style={s.riskCard}>
          <Text style={s.riskTitle}>Estimated Risk:</Text>
          <View style={s.riskBarBg}>
            <View style={[s.riskBarFill, { width: risk.width, backgroundColor: risk.color }]} />
          </View>
          <Text style={[s.riskText, { color: risk.color }]}>{risk.text}</Text>
        </View>

        <TouchableOpacity style={s.analyzeBtn} activeOpacity={0.85} onPress={handleAnalyze} disabled={loading}>
          <LinearGradient colors={theme.gradientBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.analyzeBtnGradient}>
            {loading ? <ActivityIndicator color="#000" /> : <Text style={s.analyzeBtnText}>Analyze Transaction</Text>}
          </LinearGradient>
        </TouchableOpacity>

        <Text style={s.powered}>Powered by XGBoost + Autoencoder AI</Text>
      </ScrollView>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 56, paddingHorizontal: 24, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  backArrow: { color: t.goldText, fontSize: 22, fontWeight: '600' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: t.text },
  subtitle: { color: t.textMuted, fontSize: 13, textAlign: 'center', marginBottom: 24 },
  inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.bgCard, borderRadius: 14, borderWidth: 1, borderColor: t.goldBorder, paddingHorizontal: 14, height: 56, marginBottom: 12, gap: 10 },
  inputIconBox: { width: 28, height: 28, borderRadius: 8, backgroundColor: t.goldGlow, alignItems: 'center', justifyContent: 'center' },
  inputIconText: { color: t.goldText, fontSize: 14, fontWeight: '700' },
  inputTitle: { color: t.textSecondary, fontSize: 14, flex: 1 },
  inputValue: { color: t.text, fontSize: 16, fontWeight: '600', textAlign: 'right', minWidth: 80 },
  inputFull: { flex: 1, color: t.text, fontSize: 15 },
  cardPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.goldGlow, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  cardPillText: { color: t.goldText, fontSize: 13, fontWeight: '600' },
  cardArrow: { color: t.goldText, fontSize: 14 },
  toggleCard: { backgroundColor: t.bgCard, borderRadius: 14, borderWidth: 1, borderColor: t.border, marginBottom: 16, overflow: 'hidden' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.border },
  toggleLabel: { color: t.text, fontSize: 14, fontWeight: '500' },
  riskCard: { backgroundColor: t.bgCard, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: t.border, marginBottom: 24 },
  riskTitle: { color: t.textSecondary, fontSize: 12, marginBottom: 8 },
  riskBarBg: { height: 6, backgroundColor: t.bgCardLight, borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  riskBarFill: { height: '100%', borderRadius: 3 },
  riskText: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  analyzeBtn: { borderRadius: 16, overflow: 'hidden', marginBottom: 12 },
  analyzeBtnGradient: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  analyzeBtnText: { color: '#000', fontSize: 17, fontWeight: '800' },
  powered: { color: t.textMuted, fontSize: 11, textAlign: 'center' },
});