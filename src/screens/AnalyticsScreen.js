import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { auth, db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function AnalyticsScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [monitored, setMonitored] = useState(0);
  const [blocked, setBlocked] = useState(0);
  const [safetyPct, setSafetyPct] = useState('100');
  const [chartData, setChartData] = useState([0, 0, 0, 0, 0, 0, 0]);
  const [threats, setThreats] = useState([
    { name: 'Medium Risk', pct: 0, count: 0 },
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
        const txSnap = await getDocs(query(
          collection(db, 'transactions'),
          where('userId', '==', user.uid)
        ));
        const txs = txSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        const totalTx = txs.length;
        const suspiciousTx = txs.filter(t => t.status === 'suspicious').length;
        setMonitored(totalTx);
        setBlocked(suspiciousTx);
        setSafetyPct(totalTx > 0
          ? (((totalTx - suspiciousTx) / totalTx) * 100).toFixed(1)
          : '100'
        );

        const today = new Date();
        const last7 = Array(7).fill(0);
        txs.forEach(tx => {
          if (!tx.createdAt) return;
          const txDate = tx.createdAt.toDate();
          const diffDays = Math.floor((today - txDate) / (1000 * 60 * 60 * 24));
          if (diffDays >= 0 && diffDays < 7) last7[6 - diffDays]++;
        });
        const maxVal = Math.max(...last7, 1);
        setChartData(last7.map(v => Math.round((v / maxVal) * 100)));

        const high = txs.filter(t => t.riskLevel === 'High').length;
        const critical = txs.filter(t => t.riskLevel === 'Critical').length;
        const medium = txs.filter(t => t.riskLevel === 'Medium').length;
        const totalThreats = high + critical + medium || 1;
        setThreats([
          { name: 'Medium Risk', pct: Math.round((medium / totalThreats) * 100), count: medium },
          { name: 'High Risk', pct: Math.round((high / totalThreats) * 100), count: high },
          { name: 'Critical', pct: Math.round((critical / totalThreats) * 100), count: critical },
        ]);

        const merchantCount = {};
        txs.filter(t => t.status === 'suspicious').forEach(tx => {
          if (tx.merchant) merchantCount[tx.merchant] = (merchantCount[tx.merchant] || 0) + 1;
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

  // نقط كلهم بيضاء
  const getThreatColor = () => '#FFFFFF';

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
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <Ionicons name="arrow-back" size={22} color={theme.goldText} />
          </TouchableOpacity>
          <View style={s.headerCenter}>

            <Text style={s.title}>Analytics</Text>
          </View>
          <TouchableOpacity style={s.monthBtn}>
            <Ionicons name="calendar-outline" size={13} color={theme.goldText} />
            <Text style={s.monthText}>March 2026</Text>
            <Ionicons name="chevron-down" size={13} color={theme.goldText} />
          </TouchableOpacity>
        </View>

        {/* Stats Cards */}
        <View style={s.statsRow}>
          <View style={s.statCard}>
            <View style={s.statIconBox}>
              <Ionicons name="shield-checkmark-outline" size={20} color={theme.gold} />
            </View>
            <Text style={s.statVal}>{monitored}</Text>
            <Text style={s.statLbl}>Monitored</Text>
          </View>
          <View style={s.statCard}>
            <View style={[s.statIconBox, { backgroundColor: 'rgba(192,57,43,0.12)' }]}>
              <Ionicons name="ban-outline" size={20} color="#C0392B" />
            </View>
            <Text style={[s.statVal, { color: '#C0392B' }]}>{blocked}</Text>
            <Text style={s.statLbl}>Blocked</Text>
          </View>
          <View style={s.statCard}>
            <View style={[s.statIconBox, { backgroundColor: 'rgba(39,174,96,0.12)' }]}>
              <Ionicons name="checkmark-circle-outline" size={20} color="#27AE60" />
            </View>
            <Text style={[s.statVal, { color: '#27AE60' }]}>{safetyPct}%</Text>
            <Text style={s.statLbl}>Safe Rate</Text>
          </View>
        </View>

        {/* Chart */}
        <View style={s.chartCard}>
          <View style={s.chartHeader}>
            <Text style={s.chartTitle}>Activity — Last 7 Days</Text>
            <View style={s.chartBadge}>
              <Ionicons name="trending-up" size={12} color={theme.gold} />
              <Text style={s.chartBadgeText}>Live</Text>
            </View>
          </View>
          <View style={s.barsRow}>
            {chartData.map((val, i) => (
              <View key={i} style={s.barCol}>
                <View style={s.barTrack}>
                  <LinearGradient
                    colors={[theme.gold, theme.goldDark || '#B8860B']}
                    style={[s.bar, { height: `${Math.max(val, 4)}%` }]}
                  />
                </View>
                <Text style={s.barLabel}>{DAYS[i]}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Risk Categories */}
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <MaterialCommunityIcons name="alert-circle-outline" size={16} color={theme.gold} />
            <Text style={s.sectionTitle}>Risk Categories</Text>
          </View>
          {threats.map(t => (
            <View key={t.name} style={s.threatRow}>
              <View style={s.threatLabelBox}>
                <View style={[s.threatDot, { backgroundColor: getThreatColor() }]} />
                <Text style={s.threatName}>{t.name}</Text>
              </View>
              <View style={s.threatBg}>
                <View style={[s.threatFill, { width: `${t.pct}%`, backgroundColor: theme.gold }]} />
              </View>
              <Text style={[s.threatPct, { color: '#FFFFFF' }]}>{t.pct}%</Text>
            </View>
          ))}
        </View>

        {/* Top Merchant */}
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <MaterialCommunityIcons name="store-alert-outline" size={16} color={theme.gold} />
            <Text style={s.sectionTitle}>Most Targeted Merchant</Text>
          </View>
          {topMerchant.count > 0 ? (
            <View style={s.merchantRow}>
              <View style={s.merchantIcon}>
                <FontAwesome5 name="store" size={16} color={theme.goldText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.merchantName}>{topMerchant.name}</Text>
                <Text style={s.merchantSub}>Most attempted fraud target</Text>
              </View>
              <View style={s.attackBadge}>
                <Text style={s.attackNum}>{topMerchant.count}</Text>
                <Text style={s.attackLbl}>attacks</Text>
              </View>
            </View>
          ) : (
            <View style={s.emptyBox}>
              <Ionicons name="checkmark-done-circle-outline" size={28} color="#27AE60" />
              <Text style={s.emptyText}>No suspicious activity yet</Text>
            </View>
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 40 },

  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  headerCenter: { flex: 1, paddingHorizontal: 12 },
  headerSub: { color: t.textMuted, fontSize: 12, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 },
  title: { fontSize: 24, fontWeight: '800', color: t.text },
  monthBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.goldGlow, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: t.goldBorder },
  monthText: { color: t.goldText, fontSize: 12, fontWeight: '600' },

  // Stats
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: t.bgCard, borderRadius: 16, padding: 14, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: t.goldBorder },
  statIconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: t.goldGlow, alignItems: 'center', justifyContent: 'center' },
  statVal: { color: t.goldText, fontSize: 20, fontWeight: '800' },
  statLbl: { color: t.textMuted, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Chart
  chartCard: { backgroundColor: t.bgCard, borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: t.goldBorder },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  chartTitle: { color: t.text, fontSize: 14, fontWeight: '700' },
  chartBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.goldGlow, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  chartBadgeText: { color: t.goldText, fontSize: 11, fontWeight: '600' },
  barsRow: { height: 130, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6 },
  barCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  barTrack: { width: '100%', height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 5, minHeight: 4 },
  barLabel: { color: t.textMuted, fontSize: 9, marginTop: 6, fontWeight: '500' },

  // Section
  section: { backgroundColor: t.bgCard, borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: t.border },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  sectionTitle: { color: t.goldText, fontSize: 14, fontWeight: '700' },

  // Threats
  threatRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  threatLabelBox: { flexDirection: 'row', alignItems: 'center', gap: 6, width: 100 },
  threatDot: { width: 8, height: 8, borderRadius: 4 },
  threatName: { color: t.textSecondary, fontSize: 12 },
  threatBg: { flex: 1, height: 7, backgroundColor: t.bgCardLight || t.border, borderRadius: 4, overflow: 'hidden' },
  threatFill: { height: '100%', borderRadius: 4 },
  threatPct: { fontSize: 12, fontWeight: '700', width: 35, textAlign: 'right' },

  // Merchant
  merchantRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  merchantIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: t.goldGlow, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.goldBorder },
  merchantName: { color: t.text, fontSize: 15, fontWeight: '700' },
  merchantSub: { color: t.textMuted, fontSize: 11, marginTop: 3 },
  attackBadge: { alignItems: 'center', backgroundColor: t.goldGlow, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: t.goldBorder },
  attackNum: { color: t.goldText, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  attackLbl: { color: t.textMuted, fontSize: 9, textAlign: 'center', marginTop: 1 },

  // Empty
  emptyBox: { alignItems: 'center', gap: 8, paddingVertical: 10 },
  emptyText: { color: t.textMuted, fontSize: 13 },
});