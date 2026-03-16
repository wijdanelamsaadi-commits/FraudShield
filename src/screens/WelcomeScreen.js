import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';

const { width, height } = Dimensions.get('window');

export default function WelcomeScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const s = makeStyles(theme);

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <View style={s.glowCenter} />
      <View style={s.glowTopLeft} />

      <View style={s.shieldArea}>
        <View style={s.shieldGlowOuter} />
        <View style={s.shieldGlowInner} />
        <Image
          source={require("../../assets/shield.png")}
          style={s.shieldImg}
          resizeMode="contain"
        />
      </View>



      <Text style={s.title}>Shield your money{'\n'}from fraud</Text>
      <Text style={s.subtitle}>Advanced AI detection to keep your{'\n'}finances secure.</Text>

      <TouchableOpacity style={s.primaryBtn} onPress={() => navigation.navigate('Signup')} activeOpacity={0.85}>
        <LinearGradient colors={theme.gradientBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.primaryGradient}>
          <Text style={s.primaryText}>Get Started</Text>
        </LinearGradient>
      </TouchableOpacity>

      <TouchableOpacity style={s.secondaryBtn} onPress={() => navigation.navigate('Login')} activeOpacity={0.85}>
        <Text style={s.secondaryText}>I already have an account</Text>
      </TouchableOpacity>

      <View style={s.trustRow}>
        <View style={s.avatarStack}>
          <View style={[s.avatar, { backgroundColor: theme.gold }]} />
          <View style={[s.avatar, { backgroundColor: theme.goldDark, marginLeft: -10 }]} />
        </View>
        <Text style={s.trustText}>Trusted by 2M+ users worldwide</Text>
      </View>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  glowCenter: { position: 'absolute', top: height * 0.15, width: 280, height: 280, borderRadius: 140, backgroundColor: t.goldGlow },
  glowTopLeft: { position: 'absolute', top: 50, left: -40, width: 180, height: 180, borderRadius: 90, backgroundColor: t.goldGlow },
  shieldArea: { alignItems: 'center', justifyContent: 'center', marginBottom: 24, width: 220, height: 220 },
  shieldGlowOuter: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: t.goldGlow },
  shieldGlowInner: { position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: t.goldGlow },
  shieldImg: { width: 300, height: 300, backgroundColor: 'transparent' },
  rtBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.goldGlow, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, marginBottom: 18, borderWidth: 1, borderColor: t.goldBorder },
  rtDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.success, marginRight: 8 },
  rtText: { color: t.goldText, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  title: { fontSize: 30, fontWeight: '800', color: t.text, textAlign: 'center', lineHeight: 38, marginBottom: 10 },
  subtitle: { fontSize: 15, color: t.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 36 },
  primaryBtn: { width: '100%', borderRadius: 16, overflow: 'hidden', marginBottom: 12 },
  primaryGradient: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  primaryText: { color: '#000', fontSize: 17, fontWeight: '800' },
  secondaryBtn: { width: '100%', paddingVertical: 17, alignItems: 'center', borderRadius: 16, borderWidth: 1.5, borderColor: t.goldBorder, marginBottom: 28 },
  secondaryText: { color: t.goldText, fontSize: 15, fontWeight: '600' },
  trustRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarStack: { flexDirection: 'row' },
  avatar: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: t.bg },
  trustText: { color: t.textSecondary, fontSize: 13 },
});