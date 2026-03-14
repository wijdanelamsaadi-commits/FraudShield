import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, StatusBar, Alert, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';

// 👇 زيد هاد import
import { auth } from '../firebase';
import { sendPasswordResetEmail } from 'firebase/auth';

export default function ForgotPasswordScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const s = makeStyles(theme);

  // 👇 هاد الفونكسيون كاملة
  const handleSendReset = async () => {
    if (!email || !email.includes('@')) {
      Alert.alert('Erreur', 'Entrez une adresse email valide.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      Alert.alert(
        '✅ Email envoyé !',
        `Un lien de réinitialisation a été envoyé à ${email}`,
        [{ text: 'OK', onPress: () => navigation.navigate('Login') }]
      );
    } catch (error) {
          console.log('Firebase error code:', error.code);
          console.log('Firebase error message:', error.message);

          const messages = {
            'auth/user-not-found': 'Aucun compte trouvé avec cet email.',
            'auth/invalid-email': 'Adresse email invalide.',
            'auth/too-many-requests': 'Trop de tentatives. Réessayez plus tard.',
            'auth/network-request-failed': 'Pas de connexion internet.',
            'auth/operation-not-allowed': 'Reset par email non activé dans Firebase.',
          };
          Alert.alert('Erreur', messages[error.code] || `Code: ${error.code}`);
        } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <TouchableOpacity style={s.backRow} onPress={() => navigation.goBack()}>
        <Text style={s.backArrow}>←</Text>
      </TouchableOpacity>
      <View style={s.content}>
        <Text style={s.title}>Forgot Password?</Text>
        <Text style={s.subtitle}>Enter your email address and we'll send{'\n'}you a reset link</Text>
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

        {/* 👇 زيد onPress={handleSendReset} و disabled={loading} */}
        <TouchableOpacity style={s.resetBtn} activeOpacity={0.85} onPress={handleSendReset} disabled={loading}>
          <LinearGradient colors={theme.gradientBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.resetGradient}>
            {loading
              ? <ActivityIndicator color="#000" />
              : <Text style={s.resetText}>Send Reset Link</Text>
            }
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Login')}>
          <Text style={s.backLink}>Back to Sign In</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// styles ديالك بحالهم ما تبدلش والو
const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg, paddingHorizontal: 28 },
  backRow: { paddingTop: 56, marginBottom: 20 },
  backArrow: { color: t.goldText, fontSize: 24, fontWeight: '300' },
  content: { flex: 1, justifyContent: 'center', paddingBottom: 80 },
  title: { fontSize: 28, fontWeight: '800', color: t.text, textAlign: 'center', marginBottom: 10 },
  subtitle: { fontSize: 14, color: t.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 36 },
  inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.bgInput, borderRadius: 14, borderWidth: 1, borderColor: t.goldBorder, paddingHorizontal: 16, height: 56, marginBottom: 24 },
  inputIcon: { fontSize: 16, marginRight: 12 },
  input: { flex: 1, color: t.text, fontSize: 15 },
  resetBtn: { borderRadius: 16, overflow: 'hidden', marginBottom: 20 },
  resetGradient: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  resetText: { color: '#000', fontSize: 17, fontWeight: '800' },
  backLink: { color: t.goldText, fontSize: 14, fontWeight: '600', textAlign: 'center', textDecorationLine: 'underline' },
});