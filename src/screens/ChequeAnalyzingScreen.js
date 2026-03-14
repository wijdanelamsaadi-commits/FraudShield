import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, StatusBar, Animated, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeContext";
import { analyzeCheque, imageToBase64 } from "../services/api";
import { db, auth } from '../firebase';
import { doc, updateDoc, collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';

const STEPS = [
  { name: "Image uploaded", icon: "📤" },
  { name: "ELA forgery detection...", icon: "🔍" },
  { name: "OCR text extraction", icon: "📝" },
  { name: "Coherence verification", icon: "✅" }
];

export default function ChequeAnalyzingScreen({ navigation, route }) {
  const { theme, isDark } = useTheme();
  const [step, setStep] = useState(0);
  const [progress] = useState(new Animated.Value(0));
  const s = makeStyles(theme);
  const imageUri = route?.params?.imageUri;

  useEffect(() => {
    Animated.timing(progress, { toValue: 100, duration: 8000, useNativeDriver: false }).start();
    const t1 = setTimeout(() => setStep(1), 1000);
    const t2 = setTimeout(() => setStep(2), 3000);
    const t3 = setTimeout(() => setStep(3), 5000);

    const callAPI = async () => {
      try {
        console.log("ImageURI:", imageUri);
        const base64 = await imageToBase64(imageUri);
        console.log("Base64 length:", base64?.length);
        if (!base64) throw new Error("Failed to convert image");
        console.log("Calling API...");
        const result = await analyzeCheque(base64);
        console.log("API result:", JSON.stringify(result)?.substring(0, 200));

        if (result) {
          const isFraud = result?.decision_finale?.decision === "fraude_cheque";
          const infos = result?.etape_3_infos || {};
          const coherence = result?.etape_4_coherence || {};
          const ela = result?.etape_1_falsification || {};

          // حفظ النتيجة فـ Firestore
          try {
            const user = auth.currentUser;
            if (user) {
              const q = query(
                collection(db, 'cheques'),
                where('userId', '==', user.uid),
                orderBy('createdAt', 'desc'),
                limit(1)
              );
              const snap = await getDocs(q);
              if (!snap.empty) {
                await updateDoc(doc(db, 'cheques', snap.docs[0].id), {
                  status: isFraud ? 'fake' : 'valid',
                  amount: parseFloat(infos.montant_chiffres) || 0,
                  bankName: infos.beneficiaire || 'Unknown',
                  elaScore: ela.ela_score || 0,
                  decision: result?.decision_finale?.message || '',
                });
              }
            }
          } catch (e) {
            console.log('Firestore update error:', e.message);
          }

          setTimeout(() => {
            navigation.replace("ChequeResult", {
              isFraud,
              montant: infos.montant_chiffres || "N/A",
              montantLettres: infos.montant_lettres_value || "N/A",
              beneficiaire: infos.beneficiaire || "N/A",
              date: infos.date || "N/A",
              elaScore: ela.ela_score || 0,
              elaAuthentic: ela.is_authentic ?? true,
              anomalies: coherence.anomalies || [],
              decision: result?.decision_finale?.message || "",
            });
          }, 8000);
        } else {
          throw new Error("No result");
        }
      } catch (e) {
        console.log("Cheque error FULL:", e.message, e.stack);
        setTimeout(() => navigation.replace("ChequeResult", {
          isFraud: false,
          montant: "N/A",
          beneficiaire: "N/A",
          date: "N/A",
          elaScore: 0,
          anomalies: [],
          decision: "Simulation"
        }), 6500);
      }
    };

    callAPI();
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  const pw = progress.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] });

  return (
    <View style={s.container}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.bg} />
      <Text style={s.logo}>🛡️ FraudShield</Text>

      {imageUri
        ? <Image source={{ uri: imageUri }} style={s.chequePreview} resizeMode="contain" />
        : <View style={s.chequePreview}><Text style={{ fontSize: 32 }}>📄</Text></View>
      }

      <Text style={s.title}>Analyzing Cheque...</Text>

      <View style={s.stepsBox}>
        {STEPS.map((st, i) => (
          <View key={i} style={s.stepRow}>
            <View style={[s.stepDot, i < step && s.stepDone, i === step && s.stepActive]}>
              {i < step
                ? <Text style={{ color: theme.success, fontSize: 16, fontWeight: "700" }}>✓</Text>
                : i === step
                  ? <Text style={{ fontSize: 14 }}>{st.icon}</Text>
                  : <View style={s.stepEmpty} />
              }
            </View>
            <Text style={[s.stepText, i <= step && { color: theme.text }]}>
              {st.name}{i === step ? " ⏳" : ""}
            </Text>
          </View>
        ))}
      </View>

      <View style={s.progressBg}>
        <Animated.View style={[s.progressFill, { width: pw }]}>
          <LinearGradient
            colors={theme.gradientBtn}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1, borderRadius: 3 }}
          />
        </Animated.View>
      </View>

      <Text style={s.timeText}>This usually takes 3-4 seconds</Text>
    </View>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg, alignItems: "center", justifyContent: "center", paddingHorizontal: 30 },
  logo: { position: "absolute", top: 56, color: t.goldText, fontSize: 16, fontWeight: "700" },
  chequePreview: { width: 160, height: 100, borderRadius: 12, backgroundColor: t.bgCard, marginBottom: 24, borderWidth: 1, borderColor: t.border },
  title: { fontSize: 24, fontWeight: "800", color: t.goldText, marginBottom: 28 },
  stepsBox: { width: "100%", marginBottom: 28 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 18 },
  stepDot: { width: 30, height: 30, borderRadius: 8, backgroundColor: t.bgCardLight, borderWidth: 1.5, borderColor: t.border, alignItems: "center", justifyContent: "center" },
  stepDone: { backgroundColor: "rgba(52,199,89,0.15)", borderColor: t.success },
  stepActive: { backgroundColor: t.goldGlow, borderColor: t.gold },
  stepEmpty: { width: 12, height: 12, borderRadius: 6, backgroundColor: t.border },
  stepText: { color: t.textMuted, fontSize: 14, fontWeight: "500" },
  progressBg: { width: "100%", height: 6, backgroundColor: t.bgCardLight, borderRadius: 3, overflow: "hidden", marginBottom: 10 },
  progressFill: { height: "100%" },
  timeText: { color: t.textMuted, fontSize: 12 },
});