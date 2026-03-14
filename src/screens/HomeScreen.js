import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, Dimensions, TextInput, Modal, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { auth, db } from '../firebase';
import { collection, query, where, orderBy, limit, onSnapshot, doc, getDoc } from 'firebase/firestore';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width - 80;

const DEFAULT_CARDS = [
  { id: 1, type: 'VISA', number: '****  ****  ****  4678', name: 'Adam Benali', exp: '09/28' },
];

export default function HomeScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [cards, setCards] = useState(DEFAULT_CARDS);
  const [activeCard, setActiveCard] = useState(0);
  const [showAddCard, setShowAddCard] = useState(false);
  const [newCardNumber, setNewCardNumber] = useState('');
  const [newCardName, setNewCardName] = useState('');
  const [newCardExp, setNewCardExp] = useState('');

  // 👇 Data من Firestore
  const [userName, setUserName] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [alertsCount, setAlertsCount] = useState(0);
  const [totalSpend, setTotalSpend] = useState(0);
  const [loading, setLoading] = useState(true);

  const s = makeStyles(theme);

  // جيب معلومات User
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    // جيب اسم المستخدم
    const userRef = doc(db, 'users', user.uid);
    getDoc(userRef).then(snap => {
      if (snap.exists()) {
        setUserName(snap.data().fullName || '');
      }
    });

    // جيب آخر 5 transactions realtime
    const txQuery = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
    const unsubTx = onSnapshot(txQuery, snap => {
      const txs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setTransactions(txs);
      // حساب totalSpend
      const spend = txs.reduce((sum, t) => sum + (t.amount || 0), 0);
      setTotalSpend(spend);
      setLoading(false);
    });

    // جيب عدد fraud alerts
    const alertQuery = query(
      collection(db, 'fraudAlerts'),
      where('userId', '==', user.uid),
      where('isRead', '==', false)
    );
    const unsubAlerts = onSnapshot(alertQuery, snap => {
      setAlertsCount(snap.size);
    });

    return () => { unsubTx(); unsubAlerts(); };
  }, []);

  const addCard = () => {
    if (newCardNumber.length >= 4 && newCardName) {
      const last4 = newCardNumber.slice(-4);
      setCards([...cards, {
        id: Date.now(),
        type: 'VISA',
        number: `****  ****  ****  ${last4}`,
        name: newCardName,
        exp: newCardExp || '12/28',
      }]);
      setNewCardNumber(''); setNewCardName(''); setNewCardExp('');
      setShowAddCard(false);
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.headerGreeting}>Welcome back 👋</Text>
            <Text style={s.headerTitle}>{userName || 'My Cards'}</Text>
          </View>
          <TouchableOpacity style={s.addBtn} onPress={() => setShowAddCard(true)}>
            <Text style={s.addText}>+ Add</Text>
          </TouchableOpacity>
        </View>

        {/* Cards Carousel */}
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={s.carousel}
          onMomentumScrollEnd={e => setActiveCard(Math.round(e.nativeEvent.contentOffset.x / CARD_WIDTH))}>
          {cards.map(card => (
            <LinearGradient key={card.id} colors={theme.gradientCard} style={s.cardBody}>
              <View style={s.cardTop}>
                <LinearGradient colors={theme.gradientBtn} style={s.chip}>
                  <Text style={{ color: '#000', fontSize: 10, fontWeight: '700' }}>CC</Text>
                </LinearGradient>
                <Text style={s.cardType}>{card.type}</Text>
              </View>
              <Text style={s.cardNumber}>{card.number}</Text>
              <View style={s.cardBottom}>
                <View>
                  <Text style={s.cardName}>{card.name}</Text>
                  <Text style={s.cardExp}>{card.exp}</Text>
                </View>
                <View style={s.protBadge}><Text style={s.protText}>Protected</Text></View>
              </View>
              <View style={s.cardBorder} />
            </LinearGradient>
          ))}
        </ScrollView>

        <View style={s.dotsRow}>
          {cards.map((_, i) => <View key={i} style={[s.dot, activeCard === i && s.dotActive]} />)}
        </View>

        {/* Stats — من Firestore */}
        <View style={s.statsRow}>
          <View style={s.statBox}>
            <Text style={s.statLabel}>Total Balance</Text>
            <Text style={s.statValue}>$20,000</Text>
          </View>
          <View style={s.statBox}>
            <Text style={s.statLabel}>Monthly Spend</Text>
            <Text style={s.statValue}>{totalSpend.toFixed(0)} MAD</Text>
          </View>
          <View style={s.statBox}>
            <Text style={s.statLabel}>Alerts</Text>
            <Text style={[s.statValue, { color: alertsCount > 0 ? theme.danger : theme.success }]}>
              {alertsCount}
            </Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={s.quickActions}>
          <TouchableOpacity style={s.qaBtn} onPress={() => navigation.navigate('NewTransaction')}>
            <Text style={s.qaIcon}>💳</Text>
            <Text style={s.qaLabel}>Transaction</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.qaBtn} onPress={() => navigation.navigate('ChequeAnalysis')}>
            <Text style={s.qaIcon}>📝</Text>
            <Text style={s.qaLabel}>Cheque</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.qaBtn} onPress={() => navigation.navigate('Incidents')}>
            <Text style={s.qaIcon}>🚨</Text>
            <Text style={s.qaLabel}>Incidents</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.qaBtn} onPress={() => navigation.navigate('Analytics')}>
            <Text style={s.qaIcon}>📊</Text>
            <Text style={s.qaLabel}>Analytics</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Transactions — من Firestore */}
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Recent transactions</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Incidents')}>
            <Text style={s.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={theme.gold} style={{ marginTop: 20 }} />
        ) : transactions.length === 0 ? (
          <Text style={s.emptyText}>No transactions yet</Text>
        ) : (
          transactions.map(tx => (
            <TouchableOpacity key={tx.id} style={s.txRow}>
              <View style={[s.txIconBox, (tx.riskLevel === 'High' || tx.riskLevel === 'Critical') && s.txIconDanger]}>
                <Text style={[s.txIconText, (tx.riskLevel === 'High' || tx.riskLevel === 'Critical') && { color: theme.danger }]}>
                  {tx.merchant ? tx.merchant[0].toUpperCase() : '?'}
                </Text>
              </View>
              <View style={s.txInfo}>
                <Text style={s.txMerchant}>{tx.merchant || 'Unknown'}</Text>
                <Text style={s.txDate}>{tx.createdAt?.toDate?.()?.toLocaleDateString() || ''}</Text>
              </View>
              <Text style={[s.txAmount, (tx.riskLevel === 'High' || tx.riskLevel === 'Critical') && { color: theme.danger }]}>
                -{tx.amount} MAD
              </Text>
              <Text style={s.txArrow}>{'>'}</Text>
            </TouchableOpacity>
          ))
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Add Card Modal */}
      <Modal visible={showAddCard} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>Add New Card</Text>
            <TextInput style={s.modalInput} placeholder="Card Number" placeholderTextColor={theme.textMuted} value={newCardNumber} onChangeText={setNewCardNumber} keyboardType="numeric" maxLength={16} />
            <TextInput style={s.modalInput} placeholder="Cardholder Name" placeholderTextColor={theme.textMuted} value={newCardName} onChangeText={setNewCardName} />
            <TextInput style={s.modalInput} placeholder="Expiry (MM/YY)" placeholderTextColor={theme.textMuted} value={newCardExp} onChangeText={setNewCardExp} />
            <TouchableOpacity style={s.modalBtn} onPress={addCard}>
              <LinearGradient colors={theme.gradientBtn} style={s.modalBtnGrad}>
                <Text style={s.modalBtnText}>Add Card</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowAddCard(false)}>
              <Text style={s.modalCancel}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Tab Bar */}
      <View style={s.tabBar}>
        <TouchableOpacity style={s.tab}><Text style={s.tabLabelActive}>Home</Text></TouchableOpacity>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Analytics')}><Text style={s.tabLabel}>Analytics</Text></TouchableOpacity>
        <TouchableOpacity style={s.tabCenter} onPress={() => navigation.navigate('NewTransaction')}>
          <LinearGradient colors={theme.gradientBtn} style={s.tabCenterBtn}>
            <Text style={s.tabCenterIcon}>+</Text>
          </LinearGradient>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Incidents')}><Text style={s.tabLabel}>History</Text></TouchableOpacity>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Profile')}><Text style={s.tabLabel}>Profile</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 56 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, marginBottom: 20 },
  headerGreeting: { color: t.textMuted, fontSize: 13, marginBottom: 2 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: t.text },
  addBtn: { backgroundColor: t.goldGlow, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: t.goldBorder },
  addText: { color: t.goldText, fontSize: 13, fontWeight: '700' },
  carousel: { paddingLeft: 24 },
  cardBody: { width: CARD_WIDTH, height: 190, borderRadius: 20, padding: 20, marginRight: 16, justifyContent: 'space-between', overflow: 'hidden' },
  cardBorder: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 20, borderWidth: 1.5, borderColor: t.goldBorder },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: { width: 36, height: 26, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  cardType: { color: t.text, fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  cardNumber: { color: t.text, fontSize: 20, fontWeight: '600', letterSpacing: 2, textAlign: 'center' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  cardName: { color: t.goldText, fontSize: 13, fontWeight: '600' },
  cardExp: { color: t.textMuted, fontSize: 11, marginTop: 2 },
  protBadge: { backgroundColor: t.goldGlow, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  protText: { color: t.goldText, fontSize: 10, fontWeight: '600' },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 14, marginBottom: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.border },
  dotActive: { backgroundColor: t.gold, width: 20 },
  statsRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 24, marginBottom: 24 },
  statBox: { flex: 1, backgroundColor: t.bgCard, borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: t.border },
  statLabel: { color: t.textMuted, fontSize: 10, textTransform: 'uppercase' },
  statValue: { color: t.goldText, fontSize: 16, fontWeight: '800', marginTop: 4 },
  quickActions: { flexDirection: 'row', paddingHorizontal: 24, gap: 10, marginBottom: 24 },
  qaBtn: { flex: 1, backgroundColor: t.bgCard, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: t.goldBorder },
  qaIcon: { fontSize: 22, marginBottom: 4 },
  qaLabel: { color: t.goldText, fontSize: 10, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, marginBottom: 14 },
  sectionTitle: { color: t.text, fontSize: 18, fontWeight: '700' },
  seeAll: { color: t.gold, fontSize: 13, fontWeight: '600' },
  emptyText: { color: t.textMuted, textAlign: 'center', marginTop: 20, fontSize: 14 },
  txRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.border },
  txIconBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: t.goldGlow, alignItems: 'center', justifyContent: 'center' },
  txIconDanger: { backgroundColor: 'rgba(255,59,59,0.1)' },
  txIconText: { color: t.goldText, fontSize: 18, fontWeight: '700' },
  txInfo: { flex: 1, marginLeft: 14 },
  txMerchant: { color: t.text, fontSize: 15, fontWeight: '600' },
  txDate: { color: t.textMuted, fontSize: 12, marginTop: 2 },
  txAmount: { color: t.text, fontSize: 15, fontWeight: '700', marginRight: 8 },
  txArrow: { color: t.gold, fontSize: 18 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', paddingHorizontal: 24 },
  modalContent: { backgroundColor: t.bgCard, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: t.goldBorder },
  modalTitle: { color: t.text, fontSize: 20, fontWeight: '800', marginBottom: 20, textAlign: 'center' },
  modalInput: { backgroundColor: t.bgInput, borderRadius: 12, borderWidth: 1, borderColor: t.border, paddingHorizontal: 16, height: 50, color: t.text, fontSize: 15, marginBottom: 12 },
  modalBtn: { borderRadius: 14, overflow: 'hidden', marginBottom: 10 },
  modalBtnGrad: { paddingVertical: 15, alignItems: 'center', borderRadius: 14 },
  modalBtnText: { color: '#000', fontSize: 16, fontWeight: '800' },
  modalCancel: { color: t.textSecondary, fontSize: 14, textAlign: 'center', paddingVertical: 8 },
  tabBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: t.tabBar, borderTopWidth: 1, borderTopColor: t.tabBorder, paddingBottom: 20, paddingTop: 12, paddingHorizontal: 10 },
  tab: { flex: 1, alignItems: 'center' },
  tabLabel: { color: t.textMuted, fontSize: 11, fontWeight: '500' },
  tabLabelActive: { color: t.gold, fontSize: 11, fontWeight: '700' },
  tabCenter: { flex: 1, alignItems: 'center', marginTop: -20 },
  tabCenterBtn: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', elevation: 10 },
  tabCenterIcon: { color: '#000', fontSize: 26, fontWeight: '800' },
});