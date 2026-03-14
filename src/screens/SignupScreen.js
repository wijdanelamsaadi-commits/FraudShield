import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, StatusBar, KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { registerUser } from '../services/firebaseService';

export default function SignupScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const s = makeStyles(theme);

  const getStrength = () => {
    if (!password) return { level: 0, color: theme.textMuted };
    if (password.length < 4) return { level: 1, color: theme.danger };
    if (password.length < 8) return { level: 2, color: theme.warning };
    if (password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password)) return { level: 4, color: theme.success };
    return { level: 3, color: theme.gold };
  };
  const strength = getStrength();

  const handleSignup = async () => {
    if (!fullName || !email || !phone || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    if (!agreed) {
      Alert.alert('Error', 'Please accept the terms first');
      return;
    }
    setLoading(true);
    try {
      await registerUser({ fullName, email, phone, password });
      navigation.navigate('Home');
    } catch (error) {
      const messages = {
        'auth/email-already-in-use': 'This email is already registered.',
        'auth/invalid-email': 'Invalid email address.',
        'auth/weak-password': 'Password must be at least 6 characters.',
      };
      Alert.alert('Error', messages[error.code] || error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={s.backRow} onPress={() => navigation.goBack()}>
          <Text style={s.backArrow}>←</Text>
          <Text style={s.headerLogo}>🛡️ FraudShield</Text>
        </TouchableOpacity>

        <Text style={s.title}>Create your account</Text>
        <Text style={s.subtitle}>Start protecting your money today</Text>

        <View style={s.shieldRow}>
          <LinearGradient colors={theme.gradientBtn} style={s.miniShield}>
            <Text style={{ fontSize: 22 }}>🛡️</Text>
          </LinearGradient>
        </View>

        <View style={s.inputBox}>
          <Text style={s.inputIcon}>👤</Text>
          <TextInput style={s.input} placeholder="Full Name" placeholderTextColor={theme.textMuted} value={fullName} onChangeText={setFullName} />
        </View>
        <View style={s.inputBox}>
          <Text style={s.inputIcon}>✉️</Text>
          <TextInput style={s.input} placeholder="Email address" placeholderTextColor={theme.textMuted} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        </View>
        <View style={s.inputBox}>
          <Text style={s.inputIcon}>📱</Text>
          <TextInput style={s.input} placeholder="Phone number" placeholderTextColor={theme.textMuted} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <View style={s.flagPill}><Text style={s.flagText}>🇲🇦 +212</Text></View>
        </View>
        <View style={s.inputBox}>
          <Text style={s.inputIcon}>🔐</Text>
          <TextInput style={s.input} placeholder="Password" placeholderTextColor={theme.textMuted} value={password} onChangeText={setPassword} secureTextEntry />
          {password.length > 0 && <Text style={{ fontSize: 16, color: strength.color }}>{strength.level >= 3 ? '✓' : '○'}</Text>}
        </View>

        {password.length > 0 && (
          <View style={s.strengthRow}>
            <Text style={s.strengthLabel}>Weak</Text>
            <View style={s.strengthTrack}>
              {[1,2,3,4].map(i => <View key={i} style={[s.strengthSeg, { backgroundColor: i <= strength.level ? strength.color : theme.bgCardLight }]} />)}
            </View>
            <Text style={s.strengthLabel}>Strong</Text>
          </View>
        )}

        <TouchableOpacity style={s.termsBox} onPress={() => setAgreed(!agreed)}>
          <View style={[s.checkbox, agreed && { backgroundColor: theme.gold, borderColor: theme.gold }]}>
            {agreed && <Text style={s.checkmark}>✓</Text>}
          </View>
          <Text style={s.termsText}>I agree to the <Text style={s.termsLink}>Terms & Privacy Policy</Text></Text>
        </TouchableOpacity>

        <View style={s.dividerRow}>
          <View style={s.dividerLine} />
          <Text style={s.dividerLabel}>or sign up with</Text>
          <View style={s.dividerLine} />
        </View>

        <TouchableOpacity style={s.createBtn} activeOpacity={0.85} onPress={handleSignup} disabled={loading}>
          <LinearGradient colors={theme.gradientBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.createGradient}>
            {loading
              ? <ActivityIndicator color="#000" />
              : <Text style={s.createText}>Create Account</Text>
            }
          </LinearGradient>
        </TouchableOpacity>

        <View style={s.bottomRow}>
          <TouchableOpacity style={s.altBtn} onPress={() => navigation.navigate('Login')}>
            <Text style={s.altText}>Already have an account?</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.altBtn}>
            <Text style={s.goldSmall}>G Google  🍎 Sign in</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingHorizontal: 24, paddingTop: 56, paddingBottom: 40 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  backArrow: { color: t.goldText, fontSize: 24, fontWeight: '300' },
  headerLogo: { color: t.goldText, fontSize: 16, fontWeight: '700' },
  title: { fontSize: 26, fontWeight: '800', color: t.text, textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 14, color: t.textSecondary, textAlign: 'center', marginBottom: 18 },
  shieldRow: { alignItems: 'center', marginBottom: 22 },
  miniShield: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.bgInput, borderRadius: 14, borderWidth: 1, borderColor: t.goldBorder, paddingHorizontal: 16, height: 54, marginBottom: 12 },
  inputIcon: { fontSize: 15, marginRight: 12 },
  input: { flex: 1, color: t.text, fontSize: 15 },
  flagPill: { backgroundColor: t.goldGlow, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  flagText: { color: t.textSecondary, fontSize: 12 },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14, marginTop: 2 },
  strengthLabel: { fontSize: 11, color: t.textMuted },
  strengthTrack: { flex: 1, flexDirection: 'row', gap: 4, height: 4 },
  strengthSeg: { flex: 1, borderRadius: 2, height: 4 },
  termsBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.bgInput, borderRadius: 14, borderWidth: 1, borderColor: t.goldBorder, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 18, gap: 12 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: t.border, alignItems: 'center', justifyContent: 'center' },
  checkmark: { color: '#000', fontSize: 13, fontWeight: '700' },
  termsText: { color: t.textSecondary, fontSize: 13, flex: 1 },
  termsLink: { color: t.goldText, fontWeight: '600' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  dividerLine: { flex: 1, height: 1, backgroundColor: t.border },
  dividerLabel: { color: t.textMuted, fontSize: 13, marginHorizontal: 16 },
  createBtn: { borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
  createGradient: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  createText: { color: '#000', fontSize: 17, fontWeight: '800' },
  bottomRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, flexWrap: 'wrap' },
  altBtn: { backgroundColor: t.bgCardLight, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: t.border },
  altText: { color: t.textSecondary, fontSize: 12, fontWeight: '500' },
  goldSmall: { color: t.goldText, fontSize: 12, fontWeight: '600' },
});