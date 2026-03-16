import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, StatusBar, Image, Alert, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { addCheque } from '../services/firebaseService';

export default function ChequeAnalysisScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const s = makeStyles(theme);

  const pickImage = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!r.canceled) setImage(r.assets[0].uri);
  };

  const takePhoto = async () => {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (p.granted) {
      const r = await ImagePicker.launchCameraAsync({ quality: 1 });
      if (!r.canceled) setImage(r.assets[0].uri);
    }
  };

  const handleAnalyze = async () => {
    if (!image) return;
    setLoading(true);
    try {
      await addCheque({
        imageUrl: image,
        amount: 0,
        bankName: 'Unknown',
        status: 'analyzing',
      });
      navigation.navigate('ChequeAnalyzing', { imageUri: image });
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Header - without back arrow */}
        <View style={s.header}>
          <Text style={s.headerTitle}>Cheque Analysis</Text>
        </View>

        <TouchableOpacity style={s.uploadArea} onPress={pickImage}>
          {image ? (
            <Image source={{ uri: image }} style={s.preview} />
          ) : (
            <>
              <View style={s.uploadIconBox}>
                <Text style={{ fontSize: 28 }}>📄</Text>
              </View>
              <Text style={s.uploadTitle}>Upload Cheque Image</Text>
              <Text style={s.uploadSub}>JPG or PNG · Max 10MB</Text>
              <View style={s.chooseBtn}>
                <Text style={s.chooseBtnText}>Choose File</Text>
              </View>
            </>
          )}
        </TouchableOpacity>

        {image && (
          <TouchableOpacity style={s.retakeBtn} onPress={() => setImage(null)}>
            <Text style={s.retakeText}>🔄 Choose Another Image</Text>
          </TouchableOpacity>
        )}

        <View style={s.orRow}>
          <View style={s.orLine} />
          <Text style={s.orText}>OR</Text>
          <View style={s.orLine} />
        </View>

        <TouchableOpacity style={s.cameraCard} onPress={takePhoto}>
          <View style={s.cameraIconBox}>
            <Text style={{ fontSize: 22 }}>📷</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.cameraTitle}>Take a Photo</Text>
            <Text style={s.cameraSub}>Use your camera to scan the cheque</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.analyzeBtn, !image && { opacity: 0.5 }]}
          onPress={handleAnalyze}
          disabled={!image || loading}
        >
          <LinearGradient
            colors={image ? theme.gradientBtn : [theme.border, theme.border]}
            style={s.analyzeGrad}
          >
            {loading
              ? <ActivityIndicator color="#000" />
              : <Text style={[s.analyzeText, !image && { color: theme.textMuted }]}>Analyze Cheque</Text>
            }
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity style={s.sigBtn} onPress={() => navigation.navigate('SignatureVerification')}>
          <Text style={s.sigBtnText}>Verify Signature (Siamese CNN)</Text>
        </TouchableOpacity>

        <Text style={s.secured}>🔒 Secured by FraudShield ELA + OCR</Text>

      </ScrollView>

      {/* Tab Bar */}
      <View style={s.tabBar}>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Home')}>
          <Text style={s.tabIcon}>⌂</Text>
          <Text style={s.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('NewTransaction')}>
          <Text style={s.tabIcon}>⇄</Text>
          <Text style={s.tabLabel}>Transaction</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabCenter}>
          <LinearGradient colors={theme.gradientBtn} style={s.tabCenterBtn}>
            <Text style={s.tabCenterIcon}>+</Text>
          </LinearGradient>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab}>
          <Text style={s.tabIconActive}>✎</Text>
          <Text style={s.tabLabelActive}>Cheque</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('Chatbot')}>
          <Text style={s.tabIcon}>✦</Text>
          <Text style={s.tabLabel}>Chat</Text>
        </TouchableOpacity>
      </View>

    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scroll: { paddingTop: 56, paddingHorizontal: 24, paddingBottom: 100 },
  header: { alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  headerTitle: { color: t.goldText, fontSize: 18, fontWeight: '700' },
  uploadArea: { borderWidth: 2, borderColor: t.goldBorder, borderStyle: 'dashed', borderRadius: 20, paddingVertical: 40, paddingHorizontal: 20, alignItems: 'center', backgroundColor: t.bgCard, marginBottom: 12, overflow: 'hidden' },
  preview: { width: '100%', height: 180, borderRadius: 12, resizeMode: 'contain' },
  uploadIconBox: { width: 60, height: 60, borderRadius: 16, backgroundColor: t.goldGlow, alignItems: 'center', justifyContent: 'center', marginBottom: 14, borderWidth: 1, borderColor: t.goldBorder },
  uploadTitle: { color: t.text, fontSize: 16, fontWeight: '700', marginBottom: 4 },
  uploadSub: { color: t.textMuted, fontSize: 12, marginBottom: 16 },
  chooseBtn: { backgroundColor: t.goldGlow, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: t.goldBorder },
  chooseBtnText: { color: t.goldText, fontSize: 14, fontWeight: '700' },
  retakeBtn: { alignItems: 'center', marginBottom: 16 },
  retakeText: { color: t.goldText, fontSize: 13, fontWeight: '600' },
  orRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  orLine: { flex: 1, height: 1, backgroundColor: t.border },
  orText: { color: t.textMuted, fontSize: 13, marginHorizontal: 16, fontWeight: '600' },
  cameraCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: t.bgCard, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: t.goldBorder, marginBottom: 28 },
  cameraIconBox: { width: 50, height: 50, borderRadius: 14, backgroundColor: t.goldGlow, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.goldBorder },
  cameraTitle: { color: t.text, fontSize: 15, fontWeight: '700' },
  cameraSub: { color: t.textMuted, fontSize: 12, marginTop: 2 },
  analyzeBtn: { borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
  analyzeGrad: { paddingVertical: 17, alignItems: 'center', borderRadius: 16 },
  analyzeText: { color: '#000', fontSize: 17, fontWeight: '800' },
  sigBtn: { backgroundColor: t.goldGlow, borderRadius: 16, paddingVertical: 15, alignItems: 'center', borderWidth: 1, borderColor: t.goldBorder, marginBottom: 12 },
  sigBtnText: { color: t.goldText, fontSize: 15, fontWeight: '700' },
  secured: { color: t.textMuted, fontSize: 11, textAlign: 'center' },
  // Tab Bar
  tabBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: t.tabBar, borderTopWidth: 1, borderTopColor: t.tabBorder, paddingBottom: 20, paddingTop: 10, paddingHorizontal: 10 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { color: t.textMuted, fontSize: 18 },
  tabIconActive: { color: t.gold, fontSize: 18 },
  tabLabel: { color: t.textMuted, fontSize: 10, fontWeight: '500' },
  tabLabelActive: { color: t.gold, fontSize: 10, fontWeight: '700' },
  tabCenter: { flex: 1, alignItems: 'center', marginTop: -20 },
  tabCenterBtn: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', elevation: 10 },
  tabCenterIcon: { color: '#000', fontSize: 26, fontWeight: '800' },
});