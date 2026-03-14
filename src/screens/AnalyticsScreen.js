import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { auth, db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function AnalyticsScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [monitored, setMonitored] = useState(0);
  const [blocked, setBlocked] = useState(0);
  const [safetyPct, setSafetyPct] = useState('100');
  const [chartData, setChartData] = useState([0, 0, 0, 0, 0, 0, 0]);
  const [threats, setThreats] = useState([
    { name: 'Phishing', pct: 0, count: 0 },
    { name: 'High Risk', pct: 0, count: 0 },
    { name: 'Critical', pct: 0, count: 0 },
  ]);
  const [topMerchant, setTopMerchant] = useState({ name: '-', count: 0 });
  const s = makeStyles(theme);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const fetchData = async () => {
      try {
        // جيب كل transactions
        const txSnap = await getDocs(query(
          collection(db, 'transactions'),
          where('userId', '==', user.uid)
        ));
        const txs = txSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        // Stats أساسية
        const totalTx = txs.length;
        const suspiciousTx = txs.filter(t => t.status === 'suspicious').length;
        setMonitored(totalTx);
        setBlocked(suspiciousTx);
        setSafetyPct(totalTx > 0
          ? (((totalTx - suspiciousTx) / totalTx) * 100).toFixed(1)
          : '100'
        );

        // Chart — آخر 7 أيام
        const today = new Date();
        const last7 = Array(7).fill(0);
        txs.forEach(tx => {
          if (!tx.createdAt) return;
          const txDate = tx.createdAt.toDate();
          const diffDays = Math.floor((today - txDate) / (1000 * 60 * 60 * 24));
          if (diffDays >= 0 && diffDays < 7) {
            last7[6 - diffDays]++;
          }
        });
        const maxVal = Math.max(...last7, 1);
        setChartData(last7.map(v => Math.round((v / maxVal) * 100)));

        // Threat Categories
        const high = txs.filter(t => t.riskLevel === 'High').length;
        const critical = txs.filter(t => t.riskLevel === 'Critical').length;
        const medium = txs.filter(t => t.riskLevel === 'Medium').length;
        const totalThreats = high + critical + medium || 1;
        setThreats([
          { name: 'Medium Risk', pct: Math.round((medium / totalThreats) * 100), count: medium },
          { name: 'High Risk', pct: Math.round((high / totalThreats) * 100), count: high },
          { name: 'Critical', pct: Math.round((critical / totalThreats) * 100), count: critical },
        ]);

        // Top Merchant
        const merchantCount = {};
        txs.filter(t => t.status === 'suspicious').forEach(tx => {
          if (tx.merchant) {
            merchantCount[tx.merchant] = (merchantCount[tx.merchant] || 0) + 1;
          }
        });
        const topM = Object.entries(merchantCount).sort((a, b) => b[1] - a[1])[0];
        if (topM) setTopMerchant({ name: topM[0], count: topM[1] });

      } catch (e) {
        console.log('Analytics error:', e);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <View style={[s.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.gold} />
      </View>
    );
  }

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Header */}
        <View style={s.header}>
          <Text style={s.title}>Analytics</Text>
          <TouchableOpacity style={s.monthBtn}>
            <Text style={s.monthText}>March 2026 ▾</Text>
          </TouchableOpacity>
        </View>

        {/* Stats من Firestore */}
        <View style={s.statsRow}>
          <View style={s.statCard}>
            <Text style={{ fontSize: 20 }}>🛡️</Text>
            <Text style={s.statVal}>{monitored}</Text>
            <Text style={s.statLbl}>Monitored</Text>
          </View>
          <View style={s.statCard}>
            <Text style={{ fontSize: 20 }}>⊘</Text>
            <Text style={[s.statVal, { color: theme.danger }]}>{blocked}</Text>
            <Text style={s.statLbl}>Blocked</Text>
          </View>
          <View style={s.statCard}>
            <Text style={{ fontSize: 20 }}>✓</Text>
            <Text style={[s.statVal, { color: theme.success }]}>{safetyPct}%</Text>
            <Text style={s.statLbl}>Safe</Text>
          </View>
        </View>

        {/* Chart — آخر 7 أيام */}
        <View style={s.chartCard}>
          <Text style={s.chartTitle}>Activity Over Last 7 Days</Text>
          <View style={s.barsRow}>
            {chartData.map((val, i) => (
              <View key={i} style={s.barCol}>
                <LinearGradient
                  colors={[theme.goldLight || theme.gold, theme.goldDark || theme.gold]}
                  style={[s.bar, { height: `${Math.max(val, 4)}%` }]}
                />
                <Text style={s.barLabel}>{DAYS[i]}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Threat Categories */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Risk Categories</Text>
          {threats.map(t => (
            <View key={t.name} style={s.threatRow}>
              <Text style={s.threatName}>{t.name}</Text>
              <View style={s.threatBg}>
                <View style={[s.threatFill, { width: `${t.pct}%`, backgroundColor: theme.gold }]} />
              </View>
              <Text style={s.threatPct}>{t.pct}%</Text>
            </View>
          ))}
        </View>

        {/* Top Merchant */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Most Targeted Merchant</Text>
          {topMerchant.count > 0 ? (
            <View style={s.merchantRow}>
              <View style={s.merchantIcon}>
                <Text style={{ fontSize: 20 }}>🔒</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.merchantName}>{topMerchant.name}</Text>
                <Text style={s.merchantSub}>Most attempted fraud target</Text>
              </View>
              <View>
                <Text style={s.attackNum}>{topMerchant.count}</Text>
                <Text style={s.attackLbl}>attacks</Text>
              </View>
            </View>
          ) : (
            <Text style={s.emptyText}>No suspicious activity yet ✅</Text>
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Tab Bar */}
      <View style={s.tabBar}>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Home')}>
          <Text style={s.tabIcon}>🏠</Text>
          <Text style={s.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab}>
          <Text style={{ fontSize: 20 }}>📊</Text>
          <Text style={s.tabLabelActive}>Analytics</Text>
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
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Settings')}>
          <Text style={s.tabIcon}>⚙️</Text>
          <Text style={s.tabLabel}>Settings</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 56, paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '800', color: t.text },
  monthBtn: { backgroundColor: t.goldGlow, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16 },
  monthText: { color: t.goldText, fontSize: 13, fontWeight: '600' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: t.bgCard, borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: t.goldBorder },
  statVal: { color: t.goldText, fontSize: 20, fontWeight: '800' },
  statLbl: { color: t.textMuted, fontSize: 10, marginTop: 2, textTransform: 'uppercase' },
  chartCard: { backgroundColor: t.bgCard, borderRadius: 16, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: t.goldBorder },
  chartTitle: { color: t.text, fontSize: 15, fontWeight: '700', marginBottom: 16 },
  barsRow: { height: 150, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  barCol: { flex: 1, alignItems: 'center' },
  bar: { width: '100%', borderRadius: 4, minHeight: 4 },
  barLabel: { color: t.textMuted, fontSize: 10, marginTop: 6 },
  section: { backgroundColor: t.bgCard, borderRadius: 16, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: t.border },
  sectionTitle: { color: t.goldText, fontSize: 14, fontWeight: '700', marginBottom: 14 },
  threatRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  threatName: { color: t.textSecondary, fontSize: 12, width: 90 },
  threatBg: { flex: 1, height: 8, backgroundColor: t.bgCardLight, borderRadius: 4, overflow: 'hidden' },
  threatFill: { height: '100%', borderRadius: 4 },
  threatPct: { color: t.goldText, fontSize: 12, fontWeight: '700', width: 35, textAlign: 'right' },
  merchantRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  merchantIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: t.goldGlow, alignItems: 'center', justifyContent: 'center' },
  merchantName: { color: t.text, fontSize: 16, fontWeight: '700' },
  merchantSub: { color: t.textMuted, fontSize: 11, marginTop: 2 },
  attackNum: { color: t.goldText, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  attackLbl: { color: t.textMuted, fontSize: 10, textAlign: 'center' },
  emptyText: { color: t.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 10 },
  tabBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: t.tabBar, borderTopWidth: 1, borderTopColor: t.tabBorder, paddingBottom: 20, paddingTop: 10, paddingHorizontal: 10 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  tabIcon: { fontSize: 20, opacity: 0.5 },
  tabLabel: { color: t.textMuted, fontSize: 10 },
  tabLabelActive: { color: t.gold, fontSize: 10, fontWeight: '700' },
  tabCenter: { flex: 1, alignItems: 'center', marginTop: -20 },
  tabCenterBtn: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', elevation: 10 },
  tabCenterIcon: { color: '#000', fontSize: 26, fontWeight: '800' },
});