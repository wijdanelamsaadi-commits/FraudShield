import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, Alert, Image, Switch, Modal, TextInput
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../theme/ThemeContext';
import { auth, db } from '../firebase';
import { doc, getDoc, updateDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { logoutUser } from '../services/firebaseService';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';

export default function ProfileScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [userData, setUserData] = useState(null);
  const [txCount, setTxCount] = useState(0);
  const [blockedCount, setBlockedCount] = useState(0);
  const [photo, setPhoto] = useState(null);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [showPersonalModal, setShowPersonalModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const s = makeStyles(theme);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    getDoc(doc(db, 'users', user.uid)).then(snap => {
      if (snap.exists()) {
        setUserData(snap.data());
        setEditName(snap.data().fullName || '');
        setEditEmail(snap.data().email || '');
        if (snap.data().photoURL) setPhoto(snap.data().photoURL);
      }
    });
    getDocs(query(collection(db, 'transactions'), where('userId', '==', user.uid)))
      .then(snap => setTxCount(snap.size));
    getDocs(query(collection(db, 'transactions'), where('userId', '==', user.uid), where('status', '==', 'suspicious')))
      .then(snap => setBlockedCount(snap.size));
  }, []);

  const pickPhoto = async () => {
    const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1],
    });
    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setPhoto(uri);
      const user = auth.currentUser;
      if (user) {
        try {
          await setDoc(doc(db, 'users', user.uid), { photoURL: uri }, { merge: true });
        } catch (e) { console.log('Photo save error:', e); }
      }
    }
  };

  const savePersonalInfo = async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), { fullName: editName, email: editEmail });
      setUserData(prev => ({ ...prev, fullName: editName, email: editEmail }));
      setShowPersonalModal(false);
      Alert.alert('Success', 'Information updated successfully!');
    } catch (e) {
      Alert.alert('Error', 'Failed to update information.');
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out', style: 'destructive', onPress: async () => {
          await logoutUser();
          navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
        }
      },
    ]);
  };

  const handleMenuPress = (label) => {
    switch (label) {
      case 'Personal Information': setShowPersonalModal(true); break;
      case 'My Cards': navigation.reset({ index: 0, routes: [{ name: 'Home' }] }); break;
      case 'Security & Privacy': navigation.navigate('ForgotPassword'); break;
      case 'Help & Support': setShowHelpModal(true); break;
    }
  };

  const initials = userData?.fullName
    ? userData.fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : '??';

  const safetyPct = txCount > 0
    ? (((txCount - blockedCount) / txCount) * 100).toFixed(1)
    : '100';

  const MENU = [
    { label: 'Personal Information', subtitle: 'Name, email, phone' },
    { label: 'My Cards', subtitle: 'Manage your cards' },
    { label: 'Security & Privacy', subtitle: 'PIN, 2FA, Face ID' },
    { label: 'Help & Support', subtitle: 'Contact us' },
  ];

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor={theme.bg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Header */}
        <View style={s.headerRow}>
          <TouchableOpacity onPress={() => navigation.navigate('Home')} style={s.backBtn}>
            <Ionicons name="arrow-back" size={20} color={theme.gold} />
          </TouchableOpacity>
          <Text style={s.pageTitle}>Profile</Text>
          <TouchableOpacity onPress={handleSignOut} style={s.signOutBtn}>
            <Text style={s.signOutBtnText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Avatar */}
        <View style={s.avatarArea}>
          <LinearGradient colors={['#c9a84c', '#8b6914', '#c9a84c']} style={s.avatarRing}>
            <View style={s.avatarInner}>
              {photo
                ? <Image source={{ uri: photo }} style={s.avatarPhoto} />
                : <Text style={s.avatarInit}>{initials}</Text>
              }
            </View>
          </LinearGradient>
          <TouchableOpacity style={s.editPhotoBtn} onPress={pickPhoto}>
            <Ionicons name="pencil" size={13} color="#000" />
          </TouchableOpacity>
        </View>

        {/* Name & Badge */}
        <Text style={s.userName}>{userData?.fullName || 'Loading...'}</Text>
        <Text style={s.userEmail}>{userData?.email || ''}</Text>
        <View style={s.badgeWrap}>
          <Text style={s.badgeBrand}>TrustGuard </Text>
          <Text style={s.badgeText}>Premium Member</Text>
        </View>

        {/* Stats */}
        <View style={s.statsRow}>
          <View style={s.statBox}>
            <Text style={s.statVal}>{txCount.toLocaleString()}</Text>
            <Text style={s.statLbl}>Transactions</Text>
          </View>
          <View style={[s.statBox, s.statMid]}>
            <Text style={[s.statVal, { color: theme.danger }]}>{blockedCount}</Text>
            <Text style={s.statLbl}>Blocked</Text>
          </View>
          <View style={s.statBox}>
            <Text style={[s.statVal, { color: theme.success }]}>{safetyPct}%</Text>
            <Text style={s.statLbl}>Safety %</Text>
          </View>
        </View>

        {/* Notifications */}
        <View style={s.notifCard}>
          <View style={{ flex: 1 }}>
            <Text style={s.menuLabel}>Notifications</Text>
            <Text style={s.menuSub}>Receive fraud alerts</Text>
          </View>
          <Switch
            value={notifEnabled}
            onValueChange={setNotifEnabled}
            trackColor={{ false: theme.border, true: theme.gold }}
            thumbColor={notifEnabled ? '#000' : theme.textMuted}
          />
        </View>

        {/* Menu */}
        <View style={s.menuCard}>
          {MENU.map((m, i) => (
            <TouchableOpacity
              key={i}
              style={[s.menuRow, i === MENU.length - 1 && { borderBottomWidth: 0 }]}
              onPress={() => handleMenuPress(m.label)}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.menuLabel}>{m.label}</Text>
                <Text style={s.menuSub}>{m.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.gold} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Personal Info Modal */}
      <Modal visible={showPersonalModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>Personal Information</Text>
            <Text style={s.modalLabel}>Full Name</Text>
            <TextInput
              style={s.modalInput}
              value={editName}
              onChangeText={setEditName}
              placeholderTextColor={theme.textMuted}
              placeholder="Full name"
            />
            <Text style={s.modalLabel}>Email</Text>
            <TextInput
              style={s.modalInput}
              value={editEmail}
              onChangeText={setEditEmail}
              placeholderTextColor={theme.textMuted}
              placeholder="Email"
              keyboardType="email-address"
            />
            <TouchableOpacity style={s.modalBtn} onPress={savePersonalInfo}>
              <LinearGradient colors={['#c9a84c', '#8b6914']} style={s.modalBtnGrad}>
                <Text style={s.modalBtnText}>Save Changes</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowPersonalModal(false)}>
              <Text style={s.modalCancel}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Help Modal */}
      <Modal visible={showHelpModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>Help & Support</Text>
            <View style={s.helpRow}>
              <Ionicons name="mail" size={18} color={theme.gold} />
              <Text style={s.helpText}>support@trustguard.ma</Text>
            </View>
            <View style={s.helpRow}>
              <Ionicons name="call" size={18} color={theme.gold} />
              <Text style={s.helpText}>+212 5XX-XXXXXX</Text>
            </View>
            <View style={s.helpRow}>
              <Ionicons name="globe" size={18} color={theme.gold} />
              <Text style={s.helpText}>www.trustguard.ma</Text>
            </View>
            <TouchableOpacity style={[s.modalBtn, { marginTop: 20 }]} onPress={() => setShowHelpModal(false)}>
              <LinearGradient colors={['#c9a84c', '#8b6914']} style={s.modalBtnGrad}>
                <Text style={s.modalBtnText}>Close</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 52, alignItems: 'center', paddingHorizontal: 20 },

  // Header
  headerRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', width: '100%', marginBottom: 20,
  },
  pageTitle: { fontSize: 20, fontWeight: '800', color: t.goldText },
  backBtn: {
    paddingVertical: 6, paddingHorizontal: 10,
    borderRadius: 20, borderWidth: 1,
    borderColor: 'rgba(201,168,76,0.3)',
    backgroundColor: 'rgba(201,168,76,0.06)',
  },
  signOutBtn: {
    paddingVertical: 6, paddingHorizontal: 16,
    borderRadius: 20, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  signOutBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },

  // Avatar
  avatarArea: { marginBottom: 14, position: 'relative' },
  avatarRing: {
    width: 110, height: 110, borderRadius: 55,
    alignItems: 'center', justifyContent: 'center', padding: 3,
  },
  avatarInner: {
    width: 104, height: 104, borderRadius: 52,
    backgroundColor: t.bgCard, alignItems: 'center',
    justifyContent: 'center', overflow: 'hidden',
  },
  avatarPhoto: { width: 104, height: 104, borderRadius: 52 },
  avatarInit: { color: t.goldText, fontSize: 32, fontWeight: '800' },
  editPhotoBtn: {
    position: 'absolute', bottom: 2, right: 2,
    backgroundColor: t.gold, width: 30, height: 30,
    borderRadius: 15, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: t.bg,
  },

  // Name
  userName: { fontSize: 22, fontWeight: '800', color: t.text, marginBottom: 3 },
  userEmail: { fontSize: 12, color: t.textMuted, marginBottom: 8 },
  badgeWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(201,168,76,0.1)',
    borderWidth: 1, borderColor: 'rgba(201,168,76,0.3)',
    borderRadius: 20, paddingVertical: 5, paddingHorizontal: 14, marginBottom: 20,
  },
  badgeBrand: { color: t.gold, fontSize: 12, fontWeight: '700' },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '500' },

  // Stats
  statsRow: {
    flexDirection: 'row', width: '100%',
    backgroundColor: t.bgCard, borderRadius: 16,
    borderWidth: 1, borderColor: t.goldBorder,
    marginBottom: 12, overflow: 'hidden',
  },
  statBox: { flex: 1, paddingVertical: 16, alignItems: 'center' },
  statMid: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: t.border },
  statVal: { color: t.goldText, fontSize: 18, fontWeight: '800' },
  statLbl: { color: t.textMuted, fontSize: 10, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Notif card
  notifCard: {
    flexDirection: 'row', alignItems: 'center', width: '100%',
    backgroundColor: t.bgCard, borderRadius: 16,
    borderWidth: 1, borderColor: t.border,
    padding: 14, marginBottom: 10,
  },

  // Menu
  menuCard: {
    width: '100%', backgroundColor: t.bgCard,
    borderRadius: 16, borderWidth: 1,
    borderColor: t.border, overflow: 'hidden', marginBottom: 16,
  },
  menuRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: t.border,
  },
  menuLabel: { color: t.goldText, fontSize: 14, fontWeight: '600' },
  menuSub: { color: t.textMuted, fontSize: 11, marginTop: 2 },

  // Modals
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center', paddingHorizontal: 24,
  },
  modalContent: {
    backgroundColor: t.bgCard, borderRadius: 20,
    padding: 24, borderWidth: 1, borderColor: t.goldBorder,
  },
  modalTitle: { color: t.text, fontSize: 20, fontWeight: '800', marginBottom: 20, textAlign: 'center' },
  modalLabel: { color: t.textMuted, fontSize: 11, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  modalInput: {
    backgroundColor: t.bgInput, borderRadius: 12,
    borderWidth: 1, borderColor: t.border,
    paddingHorizontal: 16, height: 50,
    color: t.text, fontSize: 15, marginBottom: 14,
  },
  modalBtn: { borderRadius: 14, overflow: 'hidden', marginBottom: 10 },
  modalBtnGrad: { paddingVertical: 15, alignItems: 'center', borderRadius: 14 },
  modalBtnText: { color: '#000', fontSize: 16, fontWeight: '800' },
  modalCancel: { color: t.textMuted, fontSize: 14, textAlign: 'center', paddingVertical: 8 },

  // Help
  helpRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  helpText: { color: t.text, fontSize: 14 },
});