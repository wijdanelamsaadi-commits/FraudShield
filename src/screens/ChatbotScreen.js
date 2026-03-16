import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, StatusBar, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, orderBy, limit, getDocs, getDoc, doc } from 'firebase/firestore';

const waitForUser = () => new Promise(resolve => {
  const unsubscribe = onAuthStateChanged(auth, user => { unsubscribe(); resolve(user); });
});

const getUserData = async () => {
  try {
    const u = auth.currentUser || await waitForUser();
    if (!u) return null;
    const s = await getDoc(doc(db, 'users', u.uid));
    return s.exists() ? s.data() : null;
  } catch(e) { return null; }
};

const getUserTransactions = async (max = 10) => {
  try {
    const u = auth.currentUser || await waitForUser();
    if (!u) return [];
    const q2 = query(collection(db, 'transactions'), where('userId', '==', u.uid), orderBy('createdAt', 'desc'), limit(max));
    const s = await getDocs(q2);
    return s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch(e) { return []; }
};

const getUserAlerts = async (max = 10) => {
  try {
    const u = auth.currentUser || await waitForUser();
    if (!u) return [];
    const q2 = query(collection(db, 'fraudAlerts'), where('userId', '==', u.uid), orderBy('createdAt', 'desc'), limit(max));
    const s = await getDocs(q2);
    return s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch(e) { return []; }
};

const getUserCheques = async (max = 10) => {
  try {
    const u = auth.currentUser || await waitForUser();
    if (!u) return [];
    const q2 = query(collection(db, 'cheques'), where('userId', '==', u.uid), orderBy('createdAt', 'desc'), limit(max));
    const s = await getDocs(q2);
    return s.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch(e) { return []; }
};

const QUICK_QUESTIONS = [
  '3lach t-bloquat?', 'Mes transactions', 'Mes alertes', 'Phishing',
  'Activer Face ID', 'Activer 2FA', 'Mes incidents', 'Analyser chèque',
  'Conseils sécurité', 'Urgence',
];

const getAIResponse = async (message) => {
  const msg = message.toLowerCase();

  if (msg.includes("c'était moi") || msg.includes("cétait moi") || msg.includes('legitim') || msg.includes('ana drt') || msg.includes('cest moi')) {
    return { text: "Compris! Si la transaction était légitime:\n\n1. Contactez votre banque\n2. Expliquez que c'était vous\n3. Donnez la référence de l'incident\n4. La transaction sera retraitée\n\nDélai: 24-48h. ✅\n\nPour éviter ça: vérifiez que votre appareil et connexion sont reconnus.", type: 'success' };
  }
  if (msg.includes('pas moi') || msg.includes('machi ana') || msg.includes('machi diyali')) {
    return { text: "🚨 Action immédiate requise!\n\n1. Bloquez votre carte: Profil > My Cards > Bloquer\n2. Appelez votre banque maintenant\n3. Changez votre mot de passe\n4. Activez le 2FA\n5. Déposez plainte au commissariat\n\nFraudShield a déjà bloqué la transaction suspecte. 🛡️", type: 'warning' };
  }
  if ((msg.includes('bloqua') || msg.includes('block') || msg.includes('3lach') || msg.includes('pourquoi')) && !msg.includes('carte')) {
    const als = await getUserAlerts(5);
    if (als.length) {
      const l = als[0];
      return { text: `Votre transaction a été bloquée pour votre protection.\n\nRaison: ${l.reason || 'Comportement inhabituel'}\nMontant: ${l.amount || 'N/A'} MAD\nMarchand: ${l.merchant || 'N/A'}\nRisque: ${l.riskLevel || 'N/A'}\n\nSi c'était vous → tapez "C'était moi"\nSinon → tapez "Pas moi"`, type: 'warning' };
    }
    return { text: "Aucune transaction bloquée récemment. Tout va bien! ✅", type: 'success' };
  }
  if (msg.includes('debloqu') || msg.includes('débloqu') || msg.includes('unlock')) {
    return { text: "Pour débloquer votre compte:\n\n1. Appelez votre banque au numéro habituel\n2. Donnez la référence de l'incident\n3. Confirmez votre identité\n4. Expliquez que la transaction était légitime\n\nDélai: 24-48h.\nSi urgent → passez en agence directement.", type: 'info' };
  }
  if (msg.includes('signal') || msg.includes('report') || (msg.includes('fraude') && !msg.includes('chèque') && !msg.includes('cheque'))) {
    return { text: "Signaler une fraude:\n\n1. 🔴 Bloquez votre carte (Profil > My Cards)\n2. 📞 Appelez votre banque (urgence)\n3. 📸 Gardez toutes les preuves\n4. 🚔 Déposez plainte au commissariat\n5. ✉️ Informez la banque par écrit\n\nFraudShield surveille votre compte 24h/24. 🛡️", type: 'warning' };
  }
  if (msg.includes('proteg') || msg.includes('protég') || msg.includes('protect') || msg.includes('securit') || msg.includes('sécurit') || msg.includes('conseil') || msg.includes('safe')) {
    return { text: "Conseils de sécurité FraudShield:\n\n1. 🔐 Ne partagez JAMAIS votre PIN\n2. 🔔 Activez les notifications\n3. 📋 Vérifiez votre historique régulièrement\n4. 📸 Utilisez la vérification faciale\n5. 🚨 Signalez toute activité suspecte\n6. 🎣 Méfiez-vous du phishing\n7. 🔑 Mot de passe unique et fort\n8. 📵 Ne donnez jamais vos données par téléphone\n9. 🌐 Vérifiez l'URL de votre banque\n10. 🛡️ Activez l'authentification 2FA", type: 'info' };
  }
  if (msg.includes('phishing') || msg.includes('reconnaît') || msg.includes('reconnait') || (msg.includes('faux') && !msg.includes('chèque')) || msg.includes('fake')) {
    return { text: "Comment reconnaître un phishing:\n\n🔴 SIGNES D'ALERTE:\n• Demande de mot de passe / PIN\n• Lien URL suspect ou non officiel\n• Message \"Votre compte sera bloqué\"\n• Demande d'OTP par téléphone\n• Email avec fautes d'orthographe\n• Offre trop belle pour être vraie\n\n✅ RÈGLE D'OR:\nVotre banque ne demande JAMAIS votre mot de passe, PIN ou OTP.\n\nEn cas de doute → ne cliquez pas, appelez votre banque.", type: 'warning' };
  }
  if (msg.includes('email suspect') || msg.includes('mail suspect') || msg.includes('reçu un email') || msg.includes('email phishing') || msg.includes('wslatni email')) {
    return { text: "Vous avez reçu un email suspect?\n\n⚠️ NE FAITES PAS:\n• Ne cliquez sur aucun lien\n• Ne téléchargez aucune pièce jointe\n• Ne répondez pas\n• Ne donnez aucune information\n\n✅ FAITES:\n1. Marquez comme spam\n2. Supprimez l'email\n3. Signalez à votre banque\n4. Changez votre mot de passe\n\nFraudShield analyse les activités suspectes automatiquement. 🛡️", type: 'warning' };
  }
  if (msg.includes('lien suspect') || msg.includes('lien fraude') || msg.includes('lien fraudshield')) {
    return { text: "Lien suspect reçu?\n\n🔴 N'OUVREZ PAS le lien!\n\nFraudShield ne vous envoie JAMAIS:\n• Des liens SMS pour \"vérifier\" votre compte\n• Des demandes de mot de passe\n• Des alertes demandant un paiement\n\nSeul accès officiel → l'application.\n\nSi vous avez cliqué par erreur:\n1. Changez votre mot de passe immédiatement\n2. Activez le 2FA\n3. Contactez votre banque", type: 'warning' };
  }
  if (msg.includes('face id') || msg.includes('faceid') || msg.includes('activer face') || (msg.includes('biométrie') && msg.includes('activer'))) {
    return { text: "Activer Face ID / Biométrie:\n\n1. Profil > Paramètres\n2. Section \"Sécurité\"\n3. Activez \"Vérification faciale\"\n4. Prenez un selfie de référence\n5. Confirmez\n\n✅ Utilisé pour confirmer les transactions à risque élevé.\n🔒 Votre photo est chiffrée et sécurisée localement.", type: 'info' };
  }
  if (msg.includes('2fa') || msg.includes('double auth') || msg.includes('deux facteurs') || msg.includes('activer 2fa') || (msg.includes('authentification') && msg.includes('activer'))) {
    return { text: "Activer la double authentification (2FA):\n\n1. Profil > Paramètres\n2. Section \"Sécurité\"\n3. Activez \"2FA\"\n4. Choisissez: SMS ou Email\n5. Confirmez avec votre code\n\n✅ Chaque connexion nécessite un code unique.\n🛡️ Fortement recommandé!", type: 'info' };
  }
  if (msg.includes('changer pin') || msg.includes('modifier pin') || msg.includes('nouveau pin') || msg.includes('changer mot de passe') || (msg.includes('pin') && msg.includes('chang'))) {
    return { text: "Changer votre PIN:\n\n1. Profil > Paramètres\n2. Section \"Sécurité\"\n3. \"Changer PIN\"\n4. Entrez l'ancien PIN\n5. Entrez le nouveau (6 chiffres)\n6. Confirmez\n\n⚠️ CONSEILS:\n• Évitez votre date de naissance\n• Évitez les séquences (123456)\n• Ne partagez jamais votre PIN\n• Changez-le tous les 3 mois", type: 'info' };
  }
  if ((msg.includes('notification') || msg.includes('notif')) && (msg.includes('activer') || msg.includes('désactiver') || msg.includes('gérer'))) {
    return { text: "Gérer vos notifications:\n\n1. Profil > Paramètres\n2. Section \"Notifications\"\n3. Activez/désactivez:\n\n• 📱 Notifications push\n• 📲 SMS\n• 📧 Email\n• 💬 WhatsApp\n\n✅ Recommandé: Activez tout pour être alerté immédiatement.", type: 'info' };
  }
  if (msg.includes('historique') || msg.includes('mes incident') || msg.includes('voir incident') || (msg.includes('incident') && msg.includes('liste'))) {
    const als = await getUserAlerts(10);
    if (!als.length) return { text: "Aucun incident enregistré. Votre compte est en bonne santé! ✅", type: 'success' };
    const total = als.length;
    const high = als.filter(i => i.riskLevel === 'Critical' || i.riskLevel === 'High').length;
    let r = `Votre historique d'incidents:\n\nTotal: ${total}\nCritiques/Élevés: ${high}\nAutres: ${total - high}\n\nDerniers incidents:\n`;
    als.slice(0, 5).forEach((inc, i) => { r += `${i + 1}. ${inc.reason || 'Activité suspecte'} — ${inc.amount || 0} MAD\n   Risque: ${inc.riskLevel || 'N/A'} | ${inc.merchant || 'N/A'}\n`; });
    return { text: r, type: high > 0 ? 'warning' : 'info' };
  }
  if ((msg.includes("c'est quoi") || msg.includes('quest ce') || msg.includes('definition')) && msg.includes('incident')) {
    return { text: "Un incident FraudShield c'est quoi?\n\nUn incident est créé automatiquement quand:\n\n🔴 Une transaction suspecte est détectée\n🔴 Un chèque frauduleux est identifié\n🔴 Une tentative d'usurpation d'identité\n🔴 Connexion depuis un appareil inconnu\n\nChaque incident contient:\n• Date et heure\n• Montant concerné\n• Raison du blocage\n• Actions prises\n\nConsultez-les dans la section Incidents de l'app.", type: 'info' };
  }
  if (msg.includes('rapport') || msg.includes('télécharger') || msg.includes('telecharger') || msg.includes('export')) {
    return { text: "Télécharger votre rapport:\n\n1. Section \"Incidents\"\n2. Icône export\n3. Choisissez format (PDF / CSV)\n4. Sélectionnez la période\n5. Téléchargez\n\n📋 Le rapport contient:\n• Toutes vos transactions\n• Incidents détectés\n• Alertes reçues\n• Actions prises\n\nUtile pour la banque ou une plainte.", type: 'info' };
  }
  if (msg.includes('ajouter une carte') || msg.includes('ajouter carte') || msg.includes('nouvelle carte') || msg.includes('add card') || msg.includes('zid carte')) {
    return { text: "Ajouter une carte:\n\n1. Accueil > \"My Cards\"\n2. Appuyez sur \"+\"\n3. Scannez ou entrez manuellement:\n   • Numéro de carte\n   • Date d'expiration\n   • CVV\n4. Confirmez avec votre PIN\n5. Activez les alertes pour cette carte\n\n✅ Votre carte est maintenant protégée par FraudShield!", type: 'info' };
  }
  if ((msg.includes('voir') || msg.includes('afficher') || msg.includes('consulter') || msg.includes('mes transaction')) && msg.includes('transaction')) {
    const txs = await getUserTransactions(20);
    if (!txs.length) return { text: "Aucune transaction enregistrée pour le moment.", type: 'info' };
    const total = txs.reduce((s, t) => s + (t.amount || 0), 0);
    const sus = txs.filter(t => t.status === 'suspicious').length;
    let r = `Vos transactions:\n\nTotal: ${txs.length}\nMontant total: ${total.toLocaleString()} MAD\nNormales: ${txs.length - sus} ✅\nSuspectes: ${sus} ⚠️\n\nDernières:\n`;
    txs.slice(0, 5).forEach((t, i) => { r += `${i + 1}. ${t.merchant || 'N/A'} — ${t.amount || 0} MAD ${t.status === 'suspicious' ? '⚠️' : '✅'}\n`; });
    return { text: r, type: sus > 0 ? 'warning' : 'info' };
  }
  if (msg.includes('alerte carte') || msg.includes('activer alerte') || msg.includes('alerte transaction')) {
    return { text: "Activer les alertes carte:\n\n1. Profil > Paramètres > Notifications\n2. Activez \"Alerte par transaction\"\n3. Choisissez: SMS / Email / WhatsApp\n4. Définissez un seuil (ex: > 500 MAD)\n\n✅ Notifié immédiatement à chaque transaction.\n🛡️ En cas de transaction non autorisée, signalez en quelques secondes.", type: 'info' };
  }
  if ((msg.includes('alerte') || msg.includes('alert')) && msg.includes('comment')) {
    return { text: "Comment fonctionnent les alertes:\n\n🔍 DÉTECTION:\nL'IA analyse chaque transaction en temps réel.\n\n⚡ DÉCLENCHEMENT:\nActivité suspecte détectée → alerte immédiate\n\n📬 CANAUX:\n• SMS\n• Email\n• WhatsApp\n• Push notification\n\n⏱️ DÉLAI: Moins de 30 secondes.\n\n✅ Vous pouvez confirmer ou signaler directement depuis la notif.", type: 'info' };
  }
  if (msg.includes('pourquoi') && (msg.includes('whatsapp') || msg.includes('email') || msg.includes('sms'))) {
    return { text: "Pourquoi vous avez reçu cette alerte?\n\nFraudShield vous a contacté car:\n\n🔴 Transaction suspecte détectée\nOU 🔴 Connexion inhabituelle\nOU 🔴 Montant anormalement élevé\nOU 🔴 Transaction depuis l'étranger\n\nConsultez vos alertes dans l'app pour les détails.\n\nSi c'était vous → ignorez\nSinon → signalez immédiatement!", type: 'warning' };
  }
  if ((msg.includes('analyser') || msg.includes('analyse')) && (msg.includes('chèque') || msg.includes('cheque'))) {
    return { text: "Comment analyser un chèque:\n\n1. Accueil > \"Analyse Chèque\"\n2. Prenez une photo du chèque\n3. Entrez le nom du client (optionnel)\n4. Appuyez sur \"Analyser\"\n\nNotre IA vérifie:\n🔍 Falsification (ELA)\n📝 Extraction OCR\n✅ Cohérence des données\n🏦 Authenticité\n\nRésultat en 30-60 secondes.", type: 'info' };
  }
  if ((msg.includes('falsifié') || msg.includes('falsifie') || msg.includes('détecter')) && (msg.includes('chèque') || msg.includes('cheque'))) {
    return { text: "Comment FraudShield détecte un chèque falsifié:\n\n🔬 ANALYSE ELA:\nDétecte les zones modifiées numériquement.\n\n📝 OCR DEEP LEARNING:\nExtrait et vérifie les informations textuelles.\n\n✅ VÉRIFICATION:\n• Montant chiffres = montant lettres?\n• Date valide?\n• Signature présente?\n• Numéro de compte cohérent?\n\n🚨 Si falsification → Incident créé automatiquement.", type: 'info' };
  }
  if (msg.includes('montant incohérent') || msg.includes('montant incorrect') || msg.includes('montant suspect')) {
    return { text: "Montant incohérent détecté!\n\n⚠️ Le montant en chiffres ne correspond pas au montant en lettres → signe de falsification!\n\n🔴 Actions recommandées:\n1. Ne validez pas ce chèque\n2. Contactez l'émetteur pour vérification\n3. Signalez à votre banque\n4. Gardez une copie\n\nFraudShield a créé un incident automatiquement. 🛡️", type: 'warning' };
  }
  if (msg.includes('cheque') || msg.includes('chèque') || msg.includes('chik')) {
    const chs = await getUserCheques(10);
    if (!chs.length) return { text: "Aucun chèque analysé. Utilisez 'Analyse Chèque' dans l'accueil.", type: 'info' };
    let r = `Vos chèques analysés:\n\n`;
    chs.forEach((c, i) => { r += `${i + 1}. ${c.bankName || 'N/A'} — ${c.amount || 0} MAD — ${c.status === 'valid' ? '✅ Valide' : '🚨 Frauduleux'}\n`; });
    const fr = chs.filter(c => c.status !== 'valid').length;
    if (fr) r += `\n⚠️ ${fr} chèque(s) frauduleux détecté(s)!`;
    return { text: r, type: fr > 0 ? 'warning' : 'info' };
  }
  if (msg.includes('selfie') || msg.includes('vérification selfie') || msg.includes('verification faciale') || (msg.includes('comment') && msg.includes('selfie'))) {
    return { text: "Comment fonctionne la vérification selfie:\n\n1. Transaction à risque élevé détectée\n2. L'app vous demande un selfie\n3. L'IA compare avec votre photo de référence\n4. ✅ Match → Transaction approuvée\n5. ❌ No match → Transaction bloquée\n\n🔬 Technologie: FaceNet / DeepFace (précision > 99%)\n⏱️ Durée: 2-5 secondes\n\nBon éclairage recommandé.", type: 'info' };
  }
  if (msg.includes('données biométriques') || msg.includes('photo sécurisée') || msg.includes('photo stockée') || (msg.includes('données') && msg.includes('sécurisé'))) {
    return { text: "Vos données biométriques sont-elles sécurisées?\n\n✅ OUI, absolument!\n\n🔒 COMMENT:\n• Photo chiffrée (AES-256)\n• Stockée uniquement sur votre appareil\n• Jamais envoyée à des tiers\n• Supprimée si vous désactivez la fonctionnalité\n\n🛡️ FraudShield respecte le RGPD.\n\nSupprimez vos données: Profil > Paramètres > Sécurité.", type: 'success' };
  }
  if (msg.includes('transaction') || msg.includes('chhal') || msg.includes('combien') || msg.includes('paiement') || msg.includes('achat')) {
    const txs = await getUserTransactions(20);
    if (!txs.length) return { text: "Aucune transaction enregistrée.", type: 'info' };
    const total = txs.reduce((s, t) => s + (t.amount || 0), 0);
    const sus = txs.filter(t => t.status === 'suspicious').length;
    let r = `Vos transactions:\n\nTotal: ${txs.length}\nMontant: ${total.toLocaleString()} MAD\nNormales: ${txs.length - sus} ✅\nSuspectes: ${sus} ⚠️\n\nDernières:\n`;
    txs.slice(0, 5).forEach((t, i) => { r += `${i + 1}. ${t.merchant || 'N/A'} — ${t.amount || 0} MAD ${t.status === 'suspicious' ? '⚠️' : '✅'}\n`; });
    return { text: r, type: sus > 0 ? 'warning' : 'info' };
  }
  if (msg.includes('alerte') || msg.includes('alert') || msg.includes('notification') || msg.includes('wslatni')) {
    const als = await getUserAlerts(10);
    if (!als.length) return { text: "Aucune alerte. Votre compte est en sécurité! ✅", type: 'success' };
    let r = `${als.length} alerte(s):\n\n`;
    const unread = als.filter(a => !a.isRead).length;
    if (unread) r += `🔴 ${unread} non lue(s)\n\n`;
    als.slice(0, 5).forEach((a, i) => { r += `${i + 1}. ${a.reason || 'Activité suspecte'}\n   ${a.amount || 0} MAD — ${a.merchant || 'N/A'} — Risque: ${a.riskLevel || 'N/A'}\n\n`; });
    r += "Si une alerte n'est pas de vous, signalez-la immédiatement.";
    return { text: r, type: 'warning' };
  }
  if (msg.includes('carte') || msg.includes('card') || msg.includes('visa')) {
    return { text: "Gestion de vos cartes:\n\n➕ Ajouter: Accueil > My Cards > \"+\"\n🚫 Bloquer: Profil > My Cards > Bloquer\n❌ Supprimer: My Cards > Swipe > Supprimer\n\nChaque carte protégée par:\n• Surveillance temps réel\n• Alertes instantanées\n• Vérification biométrique si besoin", type: 'info' };
  }
  if (msg.includes('comment') || msg.includes('fonctionne') || msg.includes('marche') || msg.includes('kifach') || msg.includes('expliq')) {
    return { text: "Comment FraudShield vous protège:\n\n1. 🔍 Transaction analysée en temps réel\n2. ✅ Risque faible → Approuvée\n3. ⚠️ Risque moyen → Vérification\n4. 📸 Risque élevé → Selfie demandé\n5. ❌ Identité non confirmée → Bloquée\n6. 🚨 Fraude → SMS + Email + WhatsApp\n\nEn plus: analyse chèques (OCR + ELA) + Autoencoder Deep Learning", type: 'info' };
  }
  if (msg.includes('urgence') || msg.includes('aide') || msg.includes('help') || msg.includes('sos')) {
    return { text: "🚨 Aide urgente:\n\n1. Bloquez carte: Profil > My Cards > Bloquer\n2. Appelez votre banque immédiatement\n3. Vol / Agression: Police (19)\n\n📞 Numéros banques Maroc:\n• Attijariwafa: 05 22 29 88 88\n• BMCE: 05 22 46 46 00\n• CIH: 05 22 47 90 00\n• BCP: 05 22 22 69 69\n• Société Générale: 05 22 43 88 88", type: 'warning' };
  }
  if (msg.includes('chkoun') || msg.includes('profil') || msg.includes('mon compte') || msg.includes('mes info') || msg.includes('donnée')) {
    const d = await getUserData();
    if (d) return { text: `Vos informations:\n\nNom: ${d.fullName || 'N/A'}\nEmail: ${d.email || 'N/A'}\nTéléphone: ${d.phone || 'N/A'}\n\nVotre compte est actif et protégé. ✅`, type: 'info' };
    return { text: "Impossible de récupérer vos informations. Vérifiez votre connexion.", type: 'warning' };
  }
  if (msg.includes('salam') || msg.includes('bonjour') || msg.includes('hello') || msg.includes('hi') || msg.includes('salut')) {
    const d = await getUserData();
    const n = d?.fullName?.split(' ')[0] || '';
    return { text: `Bonjour${n ? ' ' + n : ''}! Je suis votre assistant FraudShield. 🛡️\n\nJe peux vous aider avec:\n• 🔒 Sécurité & transactions\n• ⚠️ Phishing & arnaques\n• ⚙️ Paramètres (Face ID, 2FA, PIN)\n• 📋 Incidents & rapports\n• 🧾 Chèques & biométrie\n\nQue souhaitez-vous savoir?`, type: 'info' };
  }
  if (msg.includes('merci') || msg.includes('thank') || msg.includes('choukran')) {
    return { text: "Avec plaisir! N'hésitez pas pour d'autres questions. 😊\n\nVotre sécurité est notre priorité. 🛡️", type: 'success' };
  }
  return { text: "Je peux vous aider avec:\n\n🔒 Sécurité: transaction bloquée, débloquer, signaler fraude\n⚠️ Phishing: reconnaître, email suspect, lien suspect\n⚙️ Paramètres: Face ID, 2FA, PIN, notifications\n📋 Incidents: historique, rapport\n💳 Cartes: ajouter, alertes\n🔔 Alertes: fonctionnement, WhatsApp/email\n🧾 Chèques: analyser, falsification\n📸 Biométrie: selfie, sécurité données\n🚨 Urgence: blocage, numéros banques\n\nEssayez une question!", type: 'info' };
};

export default function ChatbotScreen({ navigation }) {
  const { theme, isDark } = useTheme();
  const [messages, setMessages] = useState([
    { id: 0, from: 'bot', text: "Bonjour! Je suis votre assistant FraudShield. 🛡️\n\nJe suis connecté à votre compte et je peux vous aider avec:\n• 🔒 Sécurité & transactions\n• ⚠️ Phishing & arnaques\n• ⚙️ Paramètres (Face ID, 2FA, PIN)\n• 📋 Incidents & chèques\n\nComment puis-je vous aider?", type: 'info' },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef(null);
  const s = makeStyles(theme);

  const sendMessage = async (text) => {
    const m = text || input;
    if (!m.trim()) return;
    setMessages(p => [...p, { id: Date.now(), from: 'user', text: m.trim() }]);
    setInput('');
    setTyping(true);
    await new Promise(r => setTimeout(r, 600 + Math.random() * 1000));
    const res = await getAIResponse(m);
    setMessages(p => [...p, { id: Date.now() + 1, from: 'bot', text: res.text, type: res.type }]);
    setTyping(false);
  };

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, typing]);

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />

      {/* Header - without back arrow */}
      <View style={s.header}>
        <View style={s.headerCenter}>
          <Text style={s.headerTitle}>TrustGuard Assistant</Text>
          <View style={s.onlineDot} />
        </View>
      </View>

      {/* Messages */}
      <ScrollView ref={scrollRef} style={s.messagesArea} contentContainerStyle={s.messagesContent} showsVerticalScrollIndicator={false}>
        {messages.map(m => (
          <View key={m.id} style={[s.msgRow, m.from === 'user' && s.msgRowUser]}>
            {m.from === 'bot' && <View style={s.botAvatar}><Text style={s.botAvatarText}>FS</Text></View>}
            <View style={[s.msgBubble, m.from === 'user' ? s.msgBubbleUser : s.msgBubbleBot, m.type === 'warning' && s.msgBubbleWarning, m.type === 'success' && s.msgBubbleSuccess]}>
              <Text style={[s.msgText, m.from === 'user' && s.msgTextUser]}>{m.text}</Text>
            </View>
          </View>
        ))}
        {typing && (
          <View style={s.msgRow}>
            <View style={s.botAvatar}><Text style={s.botAvatarText}>FS</Text></View>
            <View style={s.typingBubble}>
              <ActivityIndicator size="small" color={theme.gold} />
              <Text style={s.typingText}>Consultation en cours...</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Quick Questions */}
      {messages.length <= 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.quickRow} contentContainerStyle={s.quickContent}>
          {QUICK_QUESTIONS.map((q, i) => (
            <TouchableOpacity key={i} style={s.quickBtn} onPress={() => sendMessage(q)}>
              <Text style={s.quickText}>{q}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Input */}
      <View style={s.inputRow}>
        <TextInput
          style={s.textInput}
          placeholder="Posez votre question..."
          placeholderTextColor={theme.textMuted}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => sendMessage()}
          returnKeyType="send"
        />
        <TouchableOpacity style={s.sendBtn} onPress={() => sendMessage()} disabled={!input.trim()}>
          <LinearGradient colors={input.trim() ? theme.gradientBtn : [theme.border, theme.border]} style={s.sendGrad}>
            <Text style={[s.sendIcon, !input.trim() && { color: theme.textMuted }]}>{'>'}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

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
        <TouchableOpacity style={s.tab} onPress={() => navigation.navigate('ChequeAnalysis')}>
          <Text style={s.tabIcon}>✎</Text>
          <Text style={s.tabLabel}>Cheque</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tab}>
          <Text style={s.tabIconActive}>✦</Text>
          <Text style={s.tabLabelActive}>Chat</Text>
        </TouchableOpacity>
      </View>

    </KeyboardAvoidingView>
  );
}

const makeStyles = (t) => StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  header: { alignItems: 'center', justifyContent: 'center', paddingTop: 50, paddingBottom: 14, paddingHorizontal: 20, backgroundColor: t.bgCard, borderBottomWidth: 1, borderBottomColor: t.border },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { color: t.text, fontSize: 16, fontWeight: '700' },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#34C759' },
  messagesArea: { flex: 1 },
  messagesContent: { padding: 16, paddingBottom: 8 },
  msgRow: { flexDirection: 'row', marginBottom: 12, alignItems: 'flex-end', gap: 8 },
  msgRowUser: { flexDirection: 'row-reverse' },
  botAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: t.goldGlow, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.goldBorder },
  botAvatarText: { color: t.goldText, fontSize: 10, fontWeight: '800' },
  msgBubble: { maxWidth: '75%', borderRadius: 18, padding: 14 },
  msgBubbleBot: { backgroundColor: t.bgCard, borderWidth: 1, borderColor: t.border, borderBottomLeftRadius: 4 },
  msgBubbleUser: { backgroundColor: t.gold, borderBottomRightRadius: 4 },
  msgBubbleWarning: { borderColor: 'rgba(255,150,0,0.3)', backgroundColor: t.mode === 'dark' ? '#1a1500' : '#FFF8E1' },
  msgBubbleSuccess: { borderColor: 'rgba(52,199,89,0.3)', backgroundColor: t.mode === 'dark' ? '#001a05' : '#E8F5E9' },
  msgText: { color: t.text, fontSize: 14, lineHeight: 21 },
  msgTextUser: { color: '#000' },
  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.bgCard, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: t.border },
  typingText: { color: t.textSecondary, fontSize: 12 },
  quickRow: { maxHeight: 50, borderTopWidth: 1, borderTopColor: t.border },
  quickContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, flexDirection: 'row' },
  quickBtn: { backgroundColor: t.goldGlow, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: t.goldBorder },
  quickText: { color: t.goldText, fontSize: 12, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, paddingBottom: 10, backgroundColor: t.bgCard, borderTopWidth: 1, borderTopColor: t.border, gap: 8 },
  textInput: { flex: 1, backgroundColor: t.bgInput, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, color: t.text, fontSize: 14, borderWidth: 1, borderColor: t.border },
  sendBtn: { borderRadius: 22, overflow: 'hidden' },
  sendGrad: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sendIcon: { color: '#000', fontSize: 20, fontWeight: '800' },
  // Tab Bar
  tabBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.tabBar, borderTopWidth: 1, borderTopColor: t.tabBorder, paddingBottom: 20, paddingTop: 10, paddingHorizontal: 10 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { color: t.textMuted, fontSize: 18 },
  tabIconActive: { color: t.gold, fontSize: 18 },
  tabLabel: { color: t.textMuted, fontSize: 10, fontWeight: '500' },
  tabLabelActive: { color: t.gold, fontSize: 10, fontWeight: '700' },
  tabCenter: { flex: 1, alignItems: 'center', marginTop: -20 },
  tabCenterBtn: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', elevation: 10 },
  tabCenterIcon: { color: '#000', fontSize: 26, fontWeight: '800' },
});