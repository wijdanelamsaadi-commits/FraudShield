import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, StatusBar, KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { loginUser } from '../services/firebaseService';

export default function LoginScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const s = makeStyles(theme);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    setLoading(true);
    try {
      await loginUser({ email, password });
      navigation.navigate('Home');
    } catch (error) {
      const messages = {
        'auth/user-not-found': 'No account found with this email.',
        'auth/wrong-password': 'Incorrect password.',
        'auth/invalid-email': 'Invalid email address.',
        'auth/too-many-requests': 'Too many attempts. Try again later.',
        'auth/invalid-credential': 'Invalid email or password.',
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

        <View style={s.iconArea}>
          <View style={s.iconGlow} />
          <LinearGradient colors={theme.gradientBtn} style={s.iconBox}>
            <Text style={{ fontSize: 28 }}>🛡️</Text>
          </LinearGradient>
        </View>

        <Text style={s.title}>Welcome back.</Text>
        <Text style={s.subtitle}>Sign in to keep your money protected</Text>

        <View style={s.inputBox}>
          <Text style={s.inputIcon}>✉️</Text>
          <TextInput
            style={s.input}
            placeholder="Email address"
            placeholderTextColor={theme.textMuted}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <View style={s.inputBox}>
          <Text style={s.inputIcon}>🔒</Text>
          <TextInput
            style={s.input}
            placeholder="Password"
            placeholderTextColor={theme.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPw}
          />
          <TouchableOpacity onPress={() => setShowPw(!showPw)}>
            <Text style={s.eyeBtn}>{showPw ? '◉' : '◎'}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={s.forgotRow} onPress={() => navigation.navigate('ForgotPassword')}>
          <Text style={s.forgotText}>Forgot password?</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.signInBtn} activeOpacity={0.85} onPress={handleLogin} disabled={loading}>
          <LinearGradient colors={theme.gradientBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.signInGradient}>
            {loading
              ? <ActivityIndicator color="#000" />
              : <Text style={s.signInText}>Sign In</Text>
            }
          </LinearGradient>
        </TouchableOpacity>

        <View style={s.dividerRow}>
          <View style={s.dividerLine} />
          <Text style={s.dividerLabel}>or continue with</Text>
          <View style={s.dividerLine} />
        </View>

        <View style={s.socialRow}>
          <TouchableOpacity style={s.socialBtn}>
            <Text style={s.socialLetter}>G</Text>
            <Text style={s.socialLabel}>Google</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.socialBtn}>
            <Text style={s.socialLetter}>🍎</Text>
            <Text style={s.socialLabel}>Apple</Text>
          </TouchableOpacity>
        </View>

        <View style={s.bottomRow}>
          <Text style={s.bottomGray}>Don't have your account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
            <Text style={s.bottomGold}>Create one</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingHorizontal: 24, paddingTop: 56, paddingBottom: 40 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 28 },
  backArrow: { color: t.goldText, fontSize: 24, fontWeight: '300' },
  headerLogo: { color: t.goldText, fontSize: 16, fontWeight: '700' },
  iconArea: { alignItems: 'center', marginBottom: 22 },
  iconGlow: { position: 'absolute', width: 110, height: 110, borderRadius: 55, backgroundColor: t.goldGlow },
  iconBox: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: t.gold, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 15, elevation: 12 },
  title: { fontSize: 28, fontWeight: '800', color: t.text, textAlign: 'center', marginBottom: 5 },
  subtitle: { fontSize: 14, color: t.textSecondary, textAlign: 'center', marginBottom: 32 },
  inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.bgInput, borderRadius: 14, borderWidth: 1, borderColor: t.goldBorder, paddingHorizontal: 16, height: 56, marginBottom: 14 },
  inputIcon: { fontSize: 16, marginRight: 12 },
  input: { flex: 1, color: t.text, fontSize: 15 },
  eyeBtn: { color: t.goldText, fontSize: 20, padding: 4 },
  forgotRow: { alignSelf: 'flex-end', marginBottom: 24 },
  forgotText: { color: t.goldText, fontSize: 13, fontWeight: '600' },
  signInBtn: { borderRadius: 16, overflow: 'hidden', marginBottom: 24 },
  signInGradient: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  signInText: { color: '#000', fontSize: 17, fontWeight: '800' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  dividerLine: { flex: 1, height: 1, backgroundColor: t.border },
  dividerLabel: { color: t.textMuted, fontSize: 13, marginHorizontal: 16 },
  socialRow: { flexDirection: 'row', gap: 14, marginBottom: 30 },
  socialBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: t.bgCardLight, paddingVertical: 15, borderRadius: 14, borderWidth: 1, borderColor: t.border },
  socialLetter: { fontSize: 16, fontWeight: '700', color: t.text },
  socialLabel: { color: t.text, fontSize: 14, fontWeight: '600' },
  bottomRow: { flexDirection: 'row', justifyContent: 'center' },
  bottomGray: { color: t.textSecondary, fontSize: 14 },
  bottomGold: { color: t.goldText, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
});