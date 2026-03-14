import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { auth, db } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { logoutUser } from '../services/firebaseService';

const MENU = [
  { icon: '👤', label: 'Personal Information' },
  { icon: '🔔', label: 'Notifications' },
  { icon: '💳', label: 'My Cards' },
  { icon: '🔒', label: 'Security & Privacy' },
  { icon: '❓', label: 'Help & Support' },
];

export default function ProfileScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [userData, setUserData] = useState(null);
  const [txCount, setTxCount] = useState(0);
  const [blockedCount, setBlockedCount] = useState(0);
  const s = makeStyles(theme);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    // جيب معلومات User
    getDoc(doc(db, 'users', user.uid)).then(snap => {
      if (snap.exists()) setUserData(snap.data());
    });

    // عدد Transactions
    getDocs(query(collection(db, 'transactions'), where('userId', '==', user.uid)))
      .then(snap => setTxCount(snap.size));

    // عدد Suspicious/Fraud
    getDocs(query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      where('status', '==', 'suspicious')
    )).then(snap => setBlockedCount(snap.size));
  }, []);

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await logoutUser();
            navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
          },
        },
      ]
    );
  };

  // الحرفين الأولين من الاسم
  const initials = userData?.fullName
    ? userData.fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : '??';

  // حساب Safety %
  const safetyPct = txCount > 0
    ? (((txCount - blockedCount) / txCount) * 100).toFixed(1)
    : '100';

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        <Text style={s.pageTitle}>Profile</Text>

        {/* Avatar */}
        <View style={s.avatarArea}>
          <LinearGradient colors={theme.gradientBtn} style={s.avatarRing}>
            <View style={s.avatarInner}>
              <Text style={s.avatarInit}>{initials}</Text>
            </View>
          </LinearGradient>
        </View>

        <Text style={s.userName}>{userData?.fullName || 'Loading...'}</Text>
        <Text style={s.userEmail}>{userData?.email || ''}</Text>
        <Text style={s.userBadge}>Premium Member 🛡️</Text>

        {/* Stats من Firestore */}
        <View style={s.statsRow}>
          <View style={s.statBox}>
            <Text style={s.statVal}>{txCount}</Text>
            <Text style={s.statLbl}>Transactions</Text>
          </View>
          <View style={[s.statBox, s.statMid]}>
            <Text style={[s.statVal, { color: theme.danger }]}>{blockedCount}</Text>
            <Text style={s.statLbl}>Blocked</Text>
          </View>
          <View style={s.statBox}>
            <Text style={[s.statVal, { color: theme.success }]}>{safetyPct}%</Text>
            <Text style={s.statLbl}>Safety</Text>
          </View>
        </View>

        {/* Menu */}
        <View style={s.menuCard}>
          {MENU.map((m, i) => (
            <TouchableOpacity key={i} style={[s.menuRow, i === MENU.length - 1 && { borderBottomWidth: 0 }]}>
              <Text style={{ fontSize: 18 }}>{m.icon}</Text>
              <Text style={s.menuLabel}>{m.label}</Text>
              <Text style={s.menuArrow}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Sign Out */}
        <TouchableOpacity style={s.signOutBtn} onPress={handleSignOut}>
          <Text style={s.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Tab Bar */}
      <View style={s.tabBar}>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Home')}>
          <Text style={s.tabIcon}>🏠</Text>
          <Text style={s.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Analytics')}>
          <Text style={s.tabIcon}>📊</Text>
          <Text style={s.tabLabel}>Analytics</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabCenter} onPress={() => navigation.navigate('NewTransaction')}>
          <LinearGradient colors={theme.gradientBtn} style={s.tabCenterBtn}>
            <Text style={s.tabCenterIcon}>+</Text>
          </LinearGradient>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Incidents')}>
          <Text style={s.tabIcon}>📋</Text>
          <Text style={s.tabLabel}>History</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab}>
          <Text style={{ fontSize: 20 }}>👤</Text>
          <Text style={s.tabLabelActive}>Profile</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 56, alignItems: 'center', paddingHorizontal: 20 },
  pageTitle: { fontSize: 20, fontWeight: '700', color: t.goldText, marginBottom: 24 },
  avatarArea: { marginBottom: 14 },
  avatarRing: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center', padding: 3 },
  avatarInner: { width: 104, height: 104, borderRadius: 52, backgroundColor: t.bgCard, alignItems: 'center', justifyContent: 'center' },
  avatarInit: { color: t.goldText, fontSize: 32, fontWeight: '800' },
  userName: { fontSize: 22, fontWeight: '800', color: t.text, marginBottom: 2 },
  userEmail: { fontSize: 13, color: t.textMuted, marginBottom: 6 },
  userBadge: { color: t.gold, fontSize: 13, fontWeight: '600', marginBottom: 20 },
  statsRow: { flexDirection: 'row', width: '100%', backgroundColor: t.bgCard, borderRadius: 16, borderWidth: 1, borderColor: t.goldBorder, marginBottom: 20, overflow: 'hidden' },
  statBox: { flex: 1, paddingVertical: 16, alignItems: 'center' },
  statMid: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: t.border },
  statVal: { color: t.goldText, fontSize: 18, fontWeight: '800' },
  statLbl: { color: t.textMuted, fontSize: 10, marginTop: 2, textTransform: 'uppercase' },
  menuCard: { width: '100%', backgroundColor: t.bgCard, borderRadius: 16, borderWidth: 1, borderColor: t.border, overflow: 'hidden', marginBottom: 16 },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: t.border, gap: 14 },
  menuLabel: { flex: 1, color: t.goldText, fontSize: 15, fontWeight: '600' },
  menuArrow: { color: t.gold, fontSize: 22 },
  signOutBtn: { width: '100%', paddingVertical: 16, alignItems: 'center', borderRadius: 16, backgroundColor: 'rgba(255,59,59,0.1)', borderWidth: 1, borderColor: 'rgba(255,59,59,0.2)' },
  signOutText: { color: t.danger, fontSize: 16, fontWeight: '700' },
  tabBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: t.tabBar, borderTopWidth: 1, borderTopColor: t.tabBorder, paddingBottom: 20, paddingTop: 10, paddingHorizontal: 10 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  tabIcon: { fontSize: 20, opacity: 0.5 },
  tabLabel: { color: t.textMuted, fontSize: 10 },
  tabLabelActive: { color: t.gold, fontSize: 10, fontWeight: '700' },
  tabCenter: { flex: 1, alignItems: 'center', marginTop: -20 },
  tabCenterBtn: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', elevation: 10 },
  tabCenterIcon: { color: '#000', fontSize: 26, fontWeight: '800' },
});