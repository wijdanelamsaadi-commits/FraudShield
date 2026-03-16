import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, ActivityIndicator, Alert, Platform
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { auth, db } from '../firebase';
import { collection, query, where, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';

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
      setIncidents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const getColor = (riskLevel) => {
    if (riskLevel === 'Critical') return '#C0392B';
    if (riskLevel === 'High')     return '#E67E22';
    if (riskLevel === 'Medium')   return '#D4AC0D';
    return '#27AE60';
  };

  const getStatus = (riskLevel) => {
    if (riskLevel === 'Critical') return 'Fraud Blocked';
    if (riskLevel === 'High')     return 'High Risk';
    if (riskLevel === 'Medium')   return 'Medium Risk';
    return 'Safe';
  };

  const getIcon = (riskLevel) => {
    if (riskLevel === 'Critical') return <MaterialCommunityIcons name="shield-off-outline" size={18} color="#C0392B" />;
    if (riskLevel === 'High')     return <Ionicons name="warning-outline" size={18} color="#E67E22" />;
    if (riskLevel === 'Medium')   return <Ionicons name="alert-circle-outline" size={18} color="#D4AC0D" />;
    return <Ionicons name="checkmark-circle-outline" size={18} color="#27AE60" />;
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    return timestamp.toDate().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const blocked = incidents.filter(i => i.riskLevel === 'Critical' || i.riskLevel === 'High').length;
  const safe    = incidents.filter(i => i.riskLevel === 'Low').length;

  const handleDownload = async () => {
    try {
      const html = `
        <html>
          <body style="font-family: Arial; padding: 20px;">
            <h1 style="color: #C9A84C;">TrustGuard Report</h1>
            <p>Generated: ${new Date().toLocaleDateString()}</p>
            <hr/>
            <h3>Summary</h3>
            <p>Total: ${incidents.length} | Blocked: ${blocked} | Safe: ${safe}</p>
            <hr/>
            <h3>Transactions</h3>
            ${incidents.map(inc => `
              <div style="margin-bottom:10px;padding:10px;border:1px solid #ddd;border-radius:8px;">
                <b style="color:${getColor(inc.riskLevel)}">${getStatus(inc.riskLevel)}</b><br/>
                Merchant: ${inc.merchant || 'Unknown'}<br/>
                Amount: ${inc.amount} MAD<br/>
                Date: ${formatDate(inc.createdAt)}
              </div>
            `).join('')}
          </body>
        </html>`;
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
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              for (const inc of incidents) await deleteDoc(doc(db, 'transactions', inc.id));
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

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.navigate('Home')} style={s.backBtn}>
            <Ionicons name="arrow-back" size={22} color={theme.goldText} />
          </TouchableOpacity>
          <Text style={s.title}>Incident History</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Pills — sans icônes */}
        <View style={s.pillsRow}>
          <View style={s.pill}>
            <Text style={s.pillText}>{incidents.length}</Text>
            <Text style={s.pillLabel}>Total</Text>
          </View>
          <View style={[s.pill, { borderColor: '#C0392B44' }]}>
            <Text style={[s.pillText, { color: '#C0392B' }]}>{blocked}</Text>
            <Text style={s.pillLabel}>Blocked</Text>
          </View>
          <View style={[s.pill, { borderColor: '#27AE6044' }]}>
            <Text style={[s.pillText, { color: '#27AE60' }]}>{safe}</Text>
            <Text style={s.pillLabel}>Safe</Text>
          </View>
        </View>

        {/* Divider */}
        <View style={s.divider} />

        {/* List */}
        {loading ? (
          <ActivityIndicator color={theme.gold} style={{ marginTop: 40 }} />
        ) : incidents.length === 0 ? (
          <View style={s.emptyBox}>
            <Ionicons name="checkmark-done-circle-outline" size={48} color="#27AE60" />
            <Text style={s.emptyTitle}>All Clear</Text>
            <Text style={s.emptyText}>No transactions recorded yet</Text>
          </View>
        ) : (
          incidents.map(inc => (
            <TouchableOpacity key={inc.id} style={s.incCard}>
              <View style={[s.incIconBox, { backgroundColor: getColor(inc.riskLevel) + '18' }]}>
                {getIcon(inc.riskLevel)}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.incStatus, { color: getColor(inc.riskLevel) }]}>
                  {getStatus(inc.riskLevel)}
                </Text>
                <Text style={s.incMerchant}>{inc.merchant || 'Unknown'}</Text>
                <Text style={s.incAmount}>{inc.amount} MAD</Text>
              </View>
              <View style={s.incRight}>
                <Text style={s.incDate}>{formatDate(inc.createdAt)}</Text>
                <Ionicons name="chevron-forward" size={16} color={theme.gold} style={{ marginTop: 6 }} />
              </View>
            </TouchableOpacity>
          ))
        )}

        {/* Buttons */}
        <View style={s.btnGroup}>
          <TouchableOpacity style={s.downloadBtn} onPress={handleDownload}>
            <View style={s.btnInner}>
              <Feather name="download" size={18} color={theme.goldText} />
              <Text style={s.downloadText}>Download Report</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={s.clearBtn} onPress={handleClearHistory}>
            <View style={s.btnInner}>
              <Feather name="trash-2" size={17} color={theme.textSecondary} />
              <Text style={s.clearText}>Clear History</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 56, paddingHorizontal: 20 },

  // Header
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 24,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: t.text },

  // Pills — sans icônes
  pillsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  pill: {
    flex: 1, flexDirection: 'column', alignItems: 'center', gap: 4,
    backgroundColor: t.bgCard, paddingVertical: 12, paddingHorizontal: 8,
    borderRadius: 16, borderWidth: 1, borderColor: t.goldBorder,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 6 },
      android: { elevation: 3 }
    }),
  },
  pillText: { color: t.goldText, fontSize: 18, fontWeight: '800' },
  pillLabel: { color: t.textMuted, fontSize: 10, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.5 },

  // Divider
  divider: { height: 1, backgroundColor: t.border, marginBottom: 16 },

  // Empty
  emptyBox: { alignItems: 'center', gap: 10, marginTop: 50, paddingBottom: 20 },
  emptyTitle: { color: t.text, fontSize: 18, fontWeight: '700' },
  emptyText: { color: t.textMuted, fontSize: 13 },

  // Incident Card — bordure dorée uniforme
  incCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: t.bgCard, borderRadius: 16,
    padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: t.border,
    borderLeftWidth: 4, borderLeftColor: '#FFD700',
    gap: 12,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 8 },
      android: { elevation: 4 }
    }),
  },
  incIconBox: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  incStatus: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  incMerchant: { color: t.textSecondary, fontSize: 12 },
  incAmount: { color: t.goldText, fontSize: 13, fontWeight: '700', marginTop: 3 },
  incRight: { alignItems: 'flex-end' },
  incDate: { color: t.textMuted, fontSize: 12 },

  // Buttons
  btnGroup: { gap: 10, marginTop: 20 },
  downloadBtn: {
    backgroundColor: t.goldGlow, borderRadius: 18,
    paddingVertical: 16, paddingHorizontal: 20,
    borderWidth: 1, borderColor: t.goldBorder,
    ...Platform.select({
      ios: { shadowColor: t.gold, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 10 },
      android: { elevation: 5 }
    }),
  },
  clearBtn: {
    backgroundColor: t.bgCard, borderRadius: 18,
    paddingVertical: 16, paddingHorizontal: 20,
    borderWidth: 1, borderColor: t.border,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 6 },
      android: { elevation: 2 }
    }),
  },
  btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  downloadText: { color: t.goldText, fontSize: 15, fontWeight: '700' },
  clearText: { color: t.textSecondary, fontSize: 15, fontWeight: '600' },
});