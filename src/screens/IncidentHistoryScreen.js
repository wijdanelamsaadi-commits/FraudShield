import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, ActivityIndicator, Alert } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { auth, db } from '../firebase';
import { collection, query, where, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';

export default function IncidentHistoryScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const s = makeStyles(theme);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsub = onSnapshot(q, snap => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setIncidents(data);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const getColor = (riskLevel) => {
    if (riskLevel === 'Critical') return '#FF3B3B';
    if (riskLevel === 'High') return '#FF9500';
    if (riskLevel === 'Medium') return '#FFD60A';
    return '#34C759';
  };

  const getStatus = (riskLevel) => {
    if (riskLevel === 'Critical') return 'Fraud Blocked';
    if (riskLevel === 'High') return 'High Risk';
    if (riskLevel === 'Medium') return 'Medium Risk';
    return 'Safe';
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate();
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const blocked = incidents.filter(i => i.riskLevel === 'Critical' || i.riskLevel === 'High').length;
  const safe = incidents.filter(i => i.riskLevel === 'Low').length;

  const handleDownload = async () => {
    try {
      const html = `
        <html>
          <body style="font-family: Arial; padding: 20px;">
            <h1 style="color: #C9A84C;">🛡️ FraudShield Report</h1>
            <p>Generated: ${new Date().toLocaleDateString()}</p>
            <hr/>
            <h3>Summary</h3>
            <p>Total: ${incidents.length} | Blocked: ${blocked} | Safe: ${safe}</p>
            <hr/>
            <h3>Transactions</h3>
            ${incidents.map(inc => `
              <div style="margin-bottom: 10px; padding: 10px; border: 1px solid #ddd; border-radius: 8px;">
                <b style="color: ${getColor(inc.riskLevel)}">${getStatus(inc.riskLevel)}</b><br/>
                Merchant: ${inc.merchant || 'Unknown'}<br/>
                Amount: ${inc.amount} MAD<br/>
                Date: ${formatDate(inc.createdAt)}
              </div>
            `).join('')}
          </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
    } catch (e) {
      Alert.alert('Error', 'Could not generate report');
    }
  };

  const handleClearHistory = () => {
    Alert.alert(
      'Clear History',
      'Are you sure you want to delete all transactions?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              for (const inc of incidents) {
                await deleteDoc(doc(db, 'transactions', inc.id));
              }
            } catch (e) {
              Alert.alert('Error', 'Could not clear history');
            }
          }
        }
      ]
    );
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        <View style={s.header}>
          <Text style={s.title}>Incident History</Text>
          <Text style={{ color: theme.gold, fontSize: 18 }}>🔽</Text>
        </View>

        {/* Pills */}
        <View style={s.pillsRow}>
          <View style={s.pill}><Text style={s.pillText}>{incidents.length} Total</Text></View>
          <View style={s.pill}><Text style={s.pillText}>{blocked} Blocked</Text></View>
          <View style={s.pill}><Text style={s.pillText}>{safe} Safe</Text></View>
        </View>

        {/* List */}
        {loading ? (
          <ActivityIndicator color={theme.gold} style={{ marginTop: 40 }} />
        ) : incidents.length === 0 ? (
          <Text style={s.emptyText}>No transactions yet </Text>
        ) : (
          incidents.map(inc => (
            <TouchableOpacity key={inc.id} style={s.incCard}>
              <View style={[s.dot, { backgroundColor: getColor(inc.riskLevel) }]} />
              <View style={{ flex: 1 }}>
                <Text style={[s.incStatus, { color: getColor(inc.riskLevel) }]}>
                  {getStatus(inc.riskLevel)}
                </Text>
                <Text style={s.incMerchant}>{inc.merchant || 'Unknown'}</Text>
                <Text style={s.incAmount}>{inc.amount} MAD</Text>
              </View>
              <Text style={s.incDate}>{formatDate(inc.createdAt)}</Text>
              <Text style={s.incArrow}>›</Text>
            </TouchableOpacity>
          ))
        )}

        <TouchableOpacity style={s.downloadBtn} onPress={handleDownload}>
          <Text style={s.downloadText}> Download Report</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.clearBtn} onPress={handleClearHistory}>
          <Text style={s.clearText}> Clear History</Text>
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
        <TouchableOpacity style={s.tab}>
          <Text style={{ fontSize: 20 }}>📋</Text>
          <Text style={s.tabLabelActive}>History</Text>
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  title: { fontSize: 24, fontWeight: '800', color: t.text },
  pillsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  pill: { backgroundColor: t.bgCard, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: t.border },
  pillText: { color: t.text, fontSize: 12, fontWeight: '600' },
  emptyText: { color: t.textMuted, textAlign: 'center', marginTop: 40, fontSize: 14 },
  incCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.bgCard, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: t.goldBorder, gap: 14 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  incStatus: { fontSize: 15, fontWeight: '700' },
  incMerchant: { color: t.textSecondary, fontSize: 12, marginTop: 2 },
  incAmount: { color: t.goldText, fontSize: 14, fontWeight: '700', marginTop: 2 },
  incDate: { color: t.textMuted, fontSize: 13 },
  incArrow: { color: t.gold, fontSize: 20, marginLeft: 8 },
  downloadBtn: { backgroundColor: t.goldGlow, borderRadius: 16, paddingVertical: 17, alignItems: 'center', marginTop: 10, borderWidth: 1, borderColor: t.goldBorder, marginBottom: 10 },
  downloadText: { color: t.goldText, fontSize: 16, fontWeight: '700' },
  clearBtn: { backgroundColor: t.bgCard, borderRadius: 16, paddingVertical: 17, alignItems: 'center', borderWidth: 1, borderColor: t.border },
  clearText: { color: t.textSecondary, fontSize: 16, fontWeight: '600' },
  tabBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: t.tabBar, borderTopWidth: 1, borderTopColor: t.tabBorder, paddingBottom: 20, paddingTop: 10, paddingHorizontal: 20 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  tabIcon: { fontSize: 20, opacity: 0.5 },
  tabLabel: { color: t.textMuted, fontSize: 10 },
  tabLabelActive: { color: t.gold, fontSize: 10, fontWeight: '700' },
});