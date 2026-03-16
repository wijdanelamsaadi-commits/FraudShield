// OTPScreen.js
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, StatusBar, Alert, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';

const API_BASE = 'http://172.16.180.155:8000'; // ← غيّر للـ IP ديالك

export default function OTPScreen({ navigation, route }) {
  const { theme, isDark } = useTheme();
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(60);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const inputs = useRef([]);
  const s = makeStyles(theme);

  // رقم الهاتف من الـ route أو default
  const phone = route?.params?.phone || '+212630853382';
  const maskedPhone = phone.replace(/(\+\d{3})\d+(\d{3})/, '$1•••••$2');

  // إرسال OTP تلقائياً عند فتح الشاشة
  useEffect(() => {
    sendOTP();
  }, []);

  // Timer countdown
  useEffect(() => {
    if (timer > 0 && otpSent) {
      const id = setTimeout(() => setTimer(timer - 1), 1000);
      return () => clearTimeout(id);
    }
  }, [timer, otpSent]);

  const sendOTP = async () => {
    setSending(true);
    try {
      const res = await fetch(`${API_BASE}/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (data.success) {
        setOtpSent(true);
        setTimer(60);
        setCode(['', '', '', '', '', '']);
      } else {
        Alert.alert('Error', 'Failed to send OTP');
      }
    } catch (e) {
      // API offline → simulate
      setOtpSent(true);
      setTimer(60);
    } finally {
      setSending(false);
    }
  };

  const handleChange = (text, i) => {
    const c = [...code];
    c[i] = text;
    setCode(c);
    if (text && i < 5) inputs.current[i + 1]?.focus();
  };

  const handleBack = (key, i) => {
    if (key === 'Backspace' && !code[i] && i > 0) inputs.current[i - 1]?.focus();
  };

  const handleVerify = async () => {
    const fullCode = code.join('');
    if (fullCode.length < 6) {
      Alert.alert('Error', 'Enter the 6-digit code');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: fullCode }),
      });
      const data = await res.json();
      if (data.verified) {
        navigation.navigate('Home');
      } else {
        Alert.alert('Invalid Code', 'The code you entered is incorrect');
      }
    } catch (e) {
      // API offline → navigate anyway
      navigation.navigate('Home');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />

      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={s.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>FraudShield 🛡️</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={s.shieldArea}>
        <View style={s.glowRing1} />
        <View style={s.glowRing2} />
        <LinearGradient colors={theme.gradientBtn} style={s.shieldBox}>
          {sending ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={s.shieldCheck}>✓</Text>
          )}
        </LinearGradient>
      </View>

      <Text style={s.title}>Verify your identity</Text>
      <Text style={s.subtitle}>
        {sending ? 'Sending code via WhatsApp...' : `Enter the 6-digit code sent to`}
        {!sending && '\n'}
        {!sending && <Text style={s.phoneNum}>{maskedPhone}</Text>}
      </Text>

      {/* WhatsApp badge */}
      {otpSent && (
        <View style={s.whatsappBadge}>
          <Text style={s.whatsappText}>📱 Code sent via WhatsApp</Text>
        </View>
      )}

      <View style={s.otpRow}>
        {code.map((d, i) => (
          <React.Fragment key={i}>
            <TextInput
              ref={r => inputs.current[i] = r}
              style={[s.otpBox, d ? s.otpBoxFilled : null]}
              value={d}
              onChangeText={t => handleChange(t, i)}
              onKeyPress={({ nativeEvent }) => handleBack(nativeEvent.key, i)}
              keyboardType="number-pad"
              maxLength={1}
              selectionColor={theme.goldText}
            />
            {i === 2 && (
              <View style={s.otpSep}>
                <View style={s.sepDot} />
                <View style={s.sepDot} />
              </View>
            )}
          </React.Fragment>
        ))}
      </View>

      <Text style={s.timerText}>
        {timer > 0
          ? <>Resend code in <Text style={s.timerCount}>0:{timer < 10 ? `0${timer}` : timer}</Text></>
          : 'You can resend the code now'
        }
      </Text>

      <TouchableOpacity style={s.verifyBtn} activeOpacity={0.85} onPress={handleVerify} disabled={loading}>
        <LinearGradient colors={loading ? [theme.border, theme.border] : theme.gradientBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.verifyGradient}>
          {loading ? <ActivityIndicator color={theme.gold} /> : <Text style={s.verifyText}>Verify Code</Text>}
        </LinearGradient>
      </TouchableOpacity>

      <View style={s.resendRow}>
        <Text style={s.resendGray}>Didn't receive it? </Text>
        <TouchableOpacity onPress={sendOTP} disabled={timer > 0 || sending}>
          <Text style={[s.resendLink, (timer > 0 || sending) && { opacity: 0.4 }]}>Resend</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg, paddingHorizontal: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 56, marginBottom: 30 },
  backArrow: { color: t.goldText, fontSize: 32, fontWeight: '300' },
  headerTitle: { color: t.goldText, fontSize: 17, fontWeight: '700' },
  shieldArea: { alignItems: 'center', justifyContent: 'center', height: 160, marginBottom: 24 },
  glowRing1: { position: 'absolute', width: 160, height: 160, borderRadius: 80, borderWidth: 1.5, borderColor: t.goldBorder },
  glowRing2: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: t.goldGlow },
  shieldBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  shieldCheck: { fontSize: 36, color: '#000', fontWeight: '800' },
  title: { fontSize: 26, fontWeight: '800', color: t.text, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: t.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 12 },
  phoneNum: { color: t.goldText, fontWeight: '600' },
  whatsappBadge: { backgroundColor: '#25D36620', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6, alignSelf: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#25D366' },
  whatsappText: { color: '#25D366', fontSize: 13, fontWeight: '600' },
  otpRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 20 },
  otpBox: { width: 46, height: 56, borderRadius: 14, backgroundColor: t.bgCard, borderWidth: 1.5, borderColor: t.goldBorder, textAlign: 'center', fontSize: 22, fontWeight: '700', color: t.goldText },
  otpBoxFilled: { borderColor: t.gold, backgroundColor: t.goldGlow },
  otpSep: { justifyContent: 'center', alignItems: 'center', gap: 6, marginHorizontal: 4 },
  sepDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: t.goldText },
  timerText: { textAlign: 'center', color: t.textMuted, fontSize: 13, marginBottom: 28 },
  timerCount: { color: t.goldText, fontWeight: '700' },
  verifyBtn: { borderRadius: 16, overflow: 'hidden', marginBottom: 18 },
  verifyGradient: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  verifyText: { color: '#000', fontSize: 17, fontWeight: '800' },
  resendRow: { flexDirection: 'row', justifyContent: 'center' },
  resendGray: { color: t.textSecondary, fontSize: 14 },
  resendLink: { color: t.goldText, fontSize: 14, fontWeight: '700' },
});
