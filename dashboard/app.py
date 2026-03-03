"""
FraudShield - Dashboard Streamlit
Visualisation des alertes et monitoring en temps reel
"""

import streamlit as st
import requests
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
from datetime import datetime
import json
import base64
import time

# -- Configuration --
API_URL = "http://localhost:8000"

st.set_page_config(
    page_title="FraudShield Dashboard",
    page_icon="🛡️",
    layout="wide",
    initial_sidebar_state="expanded",
)

# -- Custom CSS --
st.markdown("""
<style>
    .fraud-alert { background-color: #FFE0E0; border-left: 5px solid #FF4444; padding: 15px; border-radius: 5px; margin: 10px 0; }
    .safe-alert { background-color: #E0FFE0; border-left: 5px solid #44FF44; padding: 15px; border-radius: 5px; margin: 10px 0; }
    .ocr-text { background-color: #1E1E1E; color: #00FF00; padding: 15px; border-radius: 5px; font-family: monospace; white-space: pre-wrap; }
</style>
""", unsafe_allow_html=True)

# -- Helpers --
def check_api():
    try:
        r = requests.get(f"{API_URL}/health", timeout=3)
        return r.status_code == 200, r.json()
    except:
        return False, None

def get_incidents():
    try:
        r = requests.get(f"{API_URL}/incidents", timeout=5)
        return r.json() if r.status_code == 200 else {"total": 0, "incidents": []}
    except:
        return {"total": 0, "incidents": []}

def analyze_transaction(montant, heure, appareil_inconnu, ip_etrangere):
    try:
        r = requests.post(f"{API_URL}/analyze/transaction", json={"montant": montant, "heure": heure, "appareil_inconnu": appareil_inconnu, "ip_etrangere": ip_etrangere}, timeout=10)
        return r.json() if r.status_code == 200 else None
    except Exception as e:
        st.error(f"Erreur API: {e}")
        return None

def run_full_pipeline(montant, heure, appareil_inconnu, ip_etrangere=0, selfie_b64=None, registered_b64=None):
    try:
        payload = {"montant": montant, "heure": heure, "appareil_inconnu": appareil_inconnu, "ip_etrangere": ip_etrangere}
        if selfie_b64: payload["selfie_base64"] = selfie_b64
        if registered_b64: payload["registered_base64"] = registered_b64
        r = requests.post(f"{API_URL}/pipeline/full", json=payload, timeout=60)
        return r.json() if r.status_code == 200 else None
    except Exception as e:
        st.error(f"Erreur pipeline: {e}")
        return None

def analyze_cheque_api(cheque_b64, client_nom=None):
    try:
        payload = {"cheque_base64": cheque_b64}
        if client_nom: payload["client_nom"] = client_nom
        r = requests.post(f"{API_URL}/analyze/cheque", json=payload, timeout=120)
        return r.json() if r.status_code == 200 else None
    except Exception as e:
        st.error(f"Erreur OCR: {e}")
        return None

def analyze_autoencoder_api(montant, heure, appareil_inconnu, ip_etrangere):
    try:
        r = requests.post(f"{API_URL}/analyze/autoencoder", json={
            "montant": montant, "heure": heure,
            "appareil_inconnu": appareil_inconnu, "ip_etrangere": ip_etrangere
        }, timeout=30)
        return r.json() if r.status_code == 200 else None
    except Exception as e:
        st.error(f"Erreur Autoencoder: {e}")
        return None

def get_autoencoder_info():
    try:
        r = requests.get(f"{API_URL}/autoencoder/info", timeout=5)
        return r.json() if r.status_code == 200 else None
    except:
        return None

def analyze_autoencoder_api(montant, heure, appareil_inconnu, ip_etrangere):
    try:
        r = requests.post(f"{API_URL}/analyze/autoencoder", json={
            "montant": montant, "heure": heure,
            "appareil_inconnu": appareil_inconnu, "ip_etrangere": ip_etrangere
        }, timeout=30)
        return r.json() if r.status_code == 200 else None
    except Exception as e:
        st.error(f"Erreur Autoencoder: {e}")
        return None

def get_autoencoder_info():
    try:
        r = requests.get(f"{API_URL}/autoencoder/info", timeout=5)
        return r.json() if r.status_code == 200 else None
    except:
        return None

# -- Sidebar --
with st.sidebar:
    st.image("https://img.icons8.com/color/96/shield--v1.png", width=80)
    st.title("🛡️ FraudShield")
    st.caption("Detection de Fraude par IA")
    st.divider()
    api_online, health = check_api()
    if api_online:
        st.success("✅ API en ligne")
        st.caption(f"Modele: {health.get('model_type', 'N/A')}")
        st.caption(f"Features: {health.get('n_features', 'N/A')}")
    else:
        st.error("❌ API hors ligne")
    st.divider()
    page = st.radio("Navigation", ["📊 Dashboard", "🔍 Analyser Transaction", "🔄 Pipeline Complet", "🔎 Analyse Cheque (OCR)", "🧠 Autoencoder (DL)", "📋 Incidents"], label_visibility="collapsed")

# ══════════════════════════════════════════════════════════════════════════════
if page == "📊 Dashboard":
    st.title("🛡️ FraudShield")
    st.caption("Systeme de Detection de Fraude Financiere par IA")
    st.divider()
    incidents = get_incidents()
    col1, col2, col3, col4 = st.columns(4)
    col1.metric("🚨 Incidents", incidents["total"])
    col2.metric("🤖 Modele", "XGBoost" if api_online else "N/A")
    col3.metric("📊 Precision", "> 98%", "AUC-ROC")
    col4.metric("⚡ Latence", "< 200ms")
    st.divider()
    st.subheader("🏗️ Architecture")
    st.code("FraudShield v2.0\n├── ML Engine (XGBoost, 406 features)\n├── DL Engine (Autoencoder PyTorch) ← NEW\n├── CV Engine (DeepFace/FaceNet)\n├── OCR Engine (EasyOCR CRNN + ELA)\n├── FastAPI Backend\n└── n8n Orchestration (Email + WhatsApp)", language=None)
    st.divider()
    st.subheader("🧪 Use Cases")
    c1, c2, c3 = st.columns(3)
    c1.info("**UC1 — Legitime**\n\n500 MAD | 14h\n\nScore: ~0.26 → ✅")
    c2.warning("**UC2 — Score eleve**\n\n80K MAD | 3h | IP etr.\n\nScore: ~0.97 → CV ✅")
    c3.error("**UC3 — Usurpateur**\n\n30K MAD | Inconnu\n\nScore: ~0.75 → CV ❌ → 🚨")

# ══════════════════════════════════════════════════════════════════════════════
elif page == "🔍 Analyser Transaction":
    st.header("🔍 Analyser une Transaction")
    with st.form("tx_form"):
        c1, c2 = st.columns(2)
        with c1:
            montant = st.number_input("💰 Montant (MAD)", min_value=0.0, value=80000.0, step=1000.0)
            heure = st.slider("🕐 Heure", 0, 23, 3)
        with c2:
            appareil = st.selectbox("📱 Appareil", ["Connu", "Inconnu"])
            ip = st.selectbox("🌐 IP", ["Locale", "Etrangere"])
        submitted = st.form_submit_button("🔍 Analyser", use_container_width=True)
    if submitted:
        with st.spinner("Analyse ML..."):
            result = analyze_transaction(montant, heure, 1 if appareil == "Inconnu" else 0, 1 if ip == "Etrangere" else 0)
        if result:
            fig = go.Figure(go.Indicator(mode="gauge+number", value=result["ml_score"], title={'text': "Score ML"}, gauge={'axis': {'range': [0, 1]}, 'steps': [{'range': [0, 0.3], 'color': "#90EE90"}, {'range': [0.3, 0.7], 'color': "#FFD700"}, {'range': [0.7, 1.0], 'color': "#FF6B6B"}], 'threshold': {'line': {'color': "red", 'width': 4}, 'thickness': 0.75, 'value': 0.7}}))
            fig.update_layout(height=300)
            st.plotly_chart(fig, use_container_width=True)
            if result["decision"] == "autorisee": st.success(f"✅ {result['message']}")
            elif result["decision"] == "cv_required": st.warning(f"📸 {result['message']}")
            with st.expander("📋 Details"): st.json(result)

# ══════════════════════════════════════════════════════════════════════════════
elif page == "🔄 Pipeline Complet":
    st.header("🔄 Pipeline Complet (ML → CV → n8n)")
    with st.form("pipe_form"):
        c1, c2 = st.columns(2)
        with c1:
            montant = st.number_input("💰 Montant (MAD)", min_value=0.0, value=80000.0, step=1000.0)
            heure = st.slider("🕐 Heure", 0, 23, 3)
        with c2:
            appareil = st.selectbox("📱 Appareil", ["Connu", "Inconnu"])
            ip = st.selectbox("🌐 IP", ["Locale", "Etrangere"])
        st.subheader("📸 Verification CV")
        c1, c2 = st.columns(2)
        with c1: selfie_file = st.file_uploader("Selfie", type=["jpg", "jpeg", "png"])
        with c2: registered_file = st.file_uploader("Photo enregistree", type=["jpg", "jpeg", "png"])
        submitted = st.form_submit_button("🚀 Lancer", use_container_width=True)
    if submitted:
        selfie_b64 = registered_b64 = None
        if selfie_file: selfie_file.seek(0); selfie_b64 = base64.b64encode(selfie_file.read()).decode()
        if registered_file: registered_file.seek(0); registered_b64 = base64.b64encode(registered_file.read()).decode()
        with st.spinner("Pipeline en cours..."):
            result = run_full_pipeline(montant, heure, 1 if appareil == "Inconnu" else 0, 1 if ip == "Etrangere" else 0, selfie_b64, registered_b64)
        if result:
            ml = result.get("etape_1_ml", {})
            st.subheader("🤖 Etape 1: ML")
            c1, c2, c3 = st.columns(3)
            c1.metric("Score", f"{ml.get('score', 0):.4f}")
            c2.metric("Risque", ml.get('risk_level', 'N/A'))
            c3.metric("Seuil", "OUI" if ml.get('above_threshold') else "NON")
            cv = result.get("etape_2_cv")
            if cv:
                st.subheader("📸 Etape 2: CV")
                c1, c2 = st.columns(2)
                c1.metric("Similarite", f"{cv.get('similarity', 0):.4f}")
                c2.metric("Verifie", "✅ Oui" if cv.get('verified') else "❌ Non")
                if not cv.get("verified"): st.error("❌ Identite NON confirmee — Le selfie ne correspond PAS")
            n8n = result.get("etape_3_n8n")
            if n8n:
                st.subheader("⚡ Etape 3: n8n")
                st.error("🚨 FRAUDE DETECTEE — Actions n8n declenchees:")
                for a in n8n.get("actions", []): st.write(f"  ✅ {a}")
                if n8n.get("webhook_success"): st.success("✅ Webhook n8n: envoye")
                else: st.warning("⚠️ Webhook n8n: echec")
            st.divider()
            d = result.get("decision_finale", {})
            if d.get("decision") == "autorisee": st.success(f"### ✅ AUTORISEE\n\n{d.get('message', '')}")
            elif d.get("decision") == "cv_required": st.warning(f"### 📸 CV REQUISE\n\n{d.get('message', '')}")
            elif d.get("decision") == "fraude_bloquee": st.error(f"### 🚨 FRAUDE BLOQUEE\n\n{d.get('message', '')}")
            with st.expander("📋 JSON complet"): st.json(result)

# ══════════════════════════════════════════════════════════════════════════════
elif page == "🔎 Analyse Cheque (OCR)":
    st.header("🔎 Analyse de Cheque Bancaire")
    st.caption("Detection de falsification (ELA) + Extraction OCR (Deep Learning CRNN) + Verification de coherence")
    st.markdown("`Upload Cheque` → `ELA (Falsification?)` → `OCR (Extraction)` → `Coherence` → `Decision`")
    st.divider()
    with st.form("cheque_form"):
        cheque_file = st.file_uploader("📄 Image du cheque", type=["jpg", "jpeg", "png"])
        client_nom = st.text_input("👤 Nom du client (optionnel)", placeholder="Ex: LYDEC")
        submitted = st.form_submit_button("🔍 Analyser le Cheque", use_container_width=True)
    if submitted and cheque_file:
        cheque_file.seek(0)
        cheque_b64 = base64.b64encode(cheque_file.read()).decode()
        cheque_file.seek(0)
        st.image(cheque_file, caption="Cheque uploade", use_container_width=True)
        with st.spinner("🔍 Analyse en cours (ELA + OCR)... 30-60s la premiere fois"):
            result = analyze_cheque_api(cheque_b64, client_nom if client_nom else None)
        if result:
            st.divider()
            # Etape 1: ELA
            st.subheader("🔬 Etape 1: Detection de Falsification (ELA)")
            f = result.get("etape_1_falsification", {})
            c1, c2, c3 = st.columns(3)
            c1.metric("Score ELA", f"{f.get('ela_score', 0):.2f}")
            c2.metric("Pixels Suspects", f"{f.get('zones', {}).get('suspicious_percentage', 0):.1f}%")
            c3.metric("Verdict", f.get('verdict', 'N/A'))
            if f.get("is_forged"): st.error(f"🚨 FALSIFIE — {f.get('raison', '')}")
            else: st.success(f"✅ Authentique — {f.get('raison', '')}")
            fig = go.Figure(go.Indicator(mode="gauge+number", value=f.get('ela_score', 0), title={'text': "Score ELA"}, gauge={'axis': {'range': [0, 100]}, 'steps': [{'range': [0, 30], 'color': "#90EE90"}, {'range': [30, 60], 'color': "#FFD700"}, {'range': [60, 100], 'color': "#FF6B6B"}], 'threshold': {'line': {'color': "red", 'width': 4}, 'thickness': 0.75, 'value': 30}}))
            fig.update_layout(height=250)
            st.plotly_chart(fig, use_container_width=True)
            st.divider()
            # Etape 2: OCR
            st.subheader("📝 Etape 2: OCR (EasyOCR — Deep Learning CRNN)")
            ocr = result.get("etape_2_ocr", {})
            if ocr:
                c1, c2 = st.columns(2)
                c1.metric("Detections", ocr.get("n_detections", 0))
                c2.metric("Confiance", f"{ocr.get('avg_confidence', 0):.1%}")
                st.markdown("**Texte extrait:**")
                st.markdown(f'<div class="ocr-text">{ocr.get("full_text", "Aucun texte")}</div>', unsafe_allow_html=True)
            st.divider()
            # Etape 3: Infos
            st.subheader("📊 Etape 3: Informations Extraites")
            infos = result.get("etape_3_infos", {})
            if infos:
                c1, c2, c3 = st.columns(3)
                c1.metric("💰 Montant", f"{infos.get('montant_chiffres', 'N/A')} MAD" if infos.get('montant_chiffres') else "Non detecte")
                c2.metric("📅 Date", infos.get('date', 'Non detecte'))
                c3.metric("👤 Beneficiaire", infos.get('beneficiaire', 'Non detecte'))
            st.divider()
            # Etape 4: Coherence
            st.subheader("✅ Etape 4: Coherence")
            coh = result.get("etape_4_coherence", {})
            if coh:
                c1, c2 = st.columns(2)
                c1.metric("Score Risque", f"{coh.get('risk_score', 0):.2f}")
                c2.metric("Verdict", coh.get('verdict', 'N/A'))
                anomalies = coh.get("anomalies", [])
                if anomalies:
                    st.warning(f"⚠️ {len(anomalies)} anomalie(s):")
                    for a in anomalies:
                        icons = {"CRITIQUE": "🔴", "ELEVEE": "🟠", "MOYENNE": "🟡"}
                        st.write(f"  {icons.get(a.get('severity',''), '⚪')} **{a.get('type','')}** — {a.get('detail','')}")
                else:
                    st.success("✅ Aucune anomalie")
            st.divider()
            # Decision
            d = result.get("decision_finale", {})
            if d.get("decision") == "cheque_valide": st.success(f"### ✅ CHEQUE VALIDE\n\n{d.get('message', '')}")
            elif d.get("decision") == "fraude_cheque": st.error(f"### 🚨 CHEQUE FRAUDULEUX\n\n{d.get('message', '')}")
            inc = result.get("incident")
            if inc:
                st.subheader("📋 Incident")
                c1, c2 = st.columns(2)
                c1.metric("Incident ID", inc.get("incident_id", "N/A"))
                c2.metric("Cheque ID", result.get("cheque_id", "N/A"))
            st.caption(f"⏱️ {result.get('latency_ms', 0):.0f}ms")
            with st.expander("📋 JSON complet"): st.json(result)
    elif submitted: st.warning("⚠️ Uploadez une image")

# ══════════════════════════════════════════════════════════════════════════════
elif page == "🧠 Autoencoder (DL)":
    st.header("🧠 Autoencoder — Detection d'Anomalies (Deep Learning)")
    st.caption("Unsupervised Anomaly Detection avec PyTorch — Comparaison avec XGBoost")
    
    # Info modele
    ae_info = get_autoencoder_info()
    if ae_info and ae_info.get("loaded"):
        st.success("✅ Modele Autoencoder charge")
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Framework", "PyTorch")
        c2.metric("Type", "Unsupervised")
        c3.metric("Latent Dim", ae_info.get("latent_dim", "N/A"))
        c4.metric("Threshold", f"{ae_info.get('threshold', 0):.4f}")
        
        with st.expander("🏗️ Architecture du Reseau"):
            st.code(f"Architecture: {ae_info.get('architecture', 'N/A')}", language=None)
            st.markdown("""
**Comment ca marche:**
1. **Encoder**: Compresse 406 features → 16 dimensions (espace latent)
2. **Decoder**: Reconstruit 16 → 406 features
3. **Entrainement**: Uniquement sur transactions **normales**
4. **Detection**: Si la reconstruction error > seuil → **ANOMALIE**

| Composant | Detail |
|-----------|--------|
| Activation | LeakyReLU |
| Regularisation | BatchNorm + Dropout |
| Loss | MSE (Mean Squared Error) |
| Optimizer | Adam (lr=0.001) |
""")
    else:
        st.error("❌ Autoencoder non disponible")
    
    st.divider()
    
    # Formulaire d'analyse
    st.subheader("🔍 Analyser une Transaction")
    st.caption("Compare XGBoost (Supervised) vs Autoencoder (Unsupervised)")
    
    with st.form("ae_form"):
        c1, c2 = st.columns(2)
        with c1:
            montant = st.number_input("💰 Montant (MAD)", min_value=0.0, value=80000.0, step=1000.0)
            heure = st.slider("🕐 Heure", 0, 23, 3)
        with c2:
            appareil = st.selectbox("📱 Appareil", ["Connu", "Inconnu"])
            ip = st.selectbox("🌐 IP", ["Locale", "Etrangere"])
        submitted = st.form_submit_button("🧠 Analyser (ML + DL)", use_container_width=True)
    
    if submitted:
        with st.spinner("Analyse ML + Autoencoder..."):
            result = analyze_autoencoder_api(
                montant, heure,
                1 if appareil == "Inconnu" else 0,
                1 if ip == "Etrangere" else 0
            )
        
        if result:
            ml = result.get("ml_analysis", {})
            ae = result.get("autoencoder_analysis", {})
            combined = result.get("combined", {})
            
            # Comparaison cote a cote
            st.subheader("⚔️ XGBoost vs Autoencoder")
            c1, c2 = st.columns(2)
            
            with c1:
                st.markdown("### 🤖 XGBoost (Supervised)")
                fig_ml = go.Figure(go.Indicator(
                    mode="gauge+number", value=ml.get("score", 0),
                    title={'text': "Score ML"},
                    gauge={'axis': {'range': [0, 1]},
                           'steps': [{'range': [0, 0.3], 'color': "#90EE90"},
                                     {'range': [0.3, 0.7], 'color': "#FFD700"},
                                     {'range': [0.7, 1.0], 'color': "#FF6B6B"}],
                           'threshold': {'line': {'color': "red", 'width': 4}, 'thickness': 0.75, 'value': 0.7}}
                ))
                fig_ml.update_layout(height=250)
                st.plotly_chart(fig_ml, use_container_width=True)
                st.metric("Risque", ml.get("risk_level", "N/A"))
                st.caption(f"Methode: {ml.get('method', '')}")
            
            with c2:
                st.markdown("### 🧠 Autoencoder (Unsupervised)")
                fig_ae = go.Figure(go.Indicator(
                    mode="gauge+number", value=ae.get("anomaly_score", 0),
                    title={'text': "Score Anomalie"},
                    gauge={'axis': {'range': [0, 1]},
                           'steps': [{'range': [0, 0.3], 'color': "#90EE90"},
                                     {'range': [0.3, 0.6], 'color': "#FFD700"},
                                     {'range': [0.6, 1.0], 'color': "#FF6B6B"}],
                           'threshold': {'line': {'color': "red", 'width': 4}, 'thickness': 0.75, 'value': 0.6}}
                ))
                fig_ae.update_layout(height=250)
                st.plotly_chart(fig_ae, use_container_width=True)
                st.metric("Verdict", ae.get("verdict", "N/A"))
                st.caption(f"Methode: {ae.get('method', '')}")
            
            st.divider()
            
            # Details Autoencoder
            st.subheader("📊 Details Autoencoder")
            c1, c2, c3 = st.columns(3)
            c1.metric("Reconstruction Error", f"{ae.get('reconstruction_error', 0):.6f}")
            c2.metric("Threshold", f"{ae.get('threshold', 0):.6f}")
            c3.metric("Anomalie?", "🚨 OUI" if ae.get("is_anomaly") else "✅ NON")
            
            # Latent Space Visualization
            latent = ae.get("latent_vector", [])
            if latent:
                st.subheader("🔬 Espace Latent (16 dimensions)")
                fig_latent = go.Figure(go.Bar(
                    x=[f"z{i}" for i in range(len(latent))],
                    y=latent,
                    marker_color=["#FF6B6B" if abs(v) > 2 else "#4ECDC4" for v in latent],
                ))
                fig_latent.update_layout(
                    height=300,
                    xaxis_title="Dimension latente",
                    yaxis_title="Valeur",
                    title="Representation dans l'espace latent"
                )
                st.plotly_chart(fig_latent, use_container_width=True)
                st.caption("Les barres rouges indiquent des dimensions anormales (|valeur| > 2)")
            
            st.divider()
            
            # Decision combinee
            st.subheader("🎯 Decision Combinee (ML + DL)")
            
            # Bar chart comparaison
            fig_compare = go.Figure(data=[
                go.Bar(name='XGBoost (ML)', x=['Score'], y=[ml.get("score", 0)], marker_color='#4ECDC4'),
                go.Bar(name='Autoencoder (DL)', x=['Score'], y=[ae.get("anomaly_score", 0)], marker_color='#FF6B6B'),
                go.Bar(name='Combine', x=['Score'], y=[combined.get("score", 0)], marker_color='#FFD93D'),
            ])
            fig_compare.update_layout(barmode='group', height=300, title="Comparaison des Scores")
            st.plotly_chart(fig_compare, use_container_width=True)
            
            c1, c2, c3 = st.columns(3)
            c1.metric("Score Combine", f"{combined.get('score', 0):.4f}")
            c2.metric("Risque", combined.get("risk_level", "N/A"))
            c3.metric("Decision", combined.get("decision", "N/A"))
            
            if combined.get("decision") == "fraude_detectee":
                st.error(f"### 🚨 {combined.get('message', '')}")
            elif combined.get("decision") == "suspect":
                st.warning(f"### ⚠️ {combined.get('message', '')}")
            else:
                st.success(f"### ✅ {combined.get('message', '')}")
            
            st.caption(f"⏱️ {result.get('latency_ms', 0):.0f}ms")
            with st.expander("📋 JSON complet"):
                st.json(result)

# ══════════════════════════════════════════════════════════════════════════════
elif page == "🧠 Autoencoder (DL)":
    st.header("🧠 Autoencoder — Detection d'Anomalies (Deep Learning)")
    st.caption("Unsupervised Anomaly Detection avec PyTorch — Comparaison avec XGBoost")
    
    # Info modele
    ae_info = get_autoencoder_info()
    if ae_info and ae_info.get("loaded"):
        st.success("✅ Modele Autoencoder charge")
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Framework", "PyTorch")
        c2.metric("Type", "Unsupervised")
        c3.metric("Latent Dim", ae_info.get("latent_dim", "N/A"))
        c4.metric("Threshold", f"{ae_info.get('threshold', 0):.4f}")
        
        with st.expander("🏗️ Architecture du Reseau"):
            st.code(f"Architecture: {ae_info.get('architecture', 'N/A')}", language=None)
            st.markdown("""
**Comment ca marche:**
1. **Encoder**: Compresse 406 features → 16 dimensions (espace latent)
2. **Decoder**: Reconstruit 16 → 406 features
3. **Entrainement**: Uniquement sur transactions **normales**
4. **Detection**: Si la reconstruction error > seuil → **ANOMALIE**

| Composant | Detail |
|-----------|--------|
| Activation | LeakyReLU |
| Regularisation | BatchNorm + Dropout |
| Loss | MSE (Mean Squared Error) |
| Optimizer | Adam (lr=0.001) |
""")
    else:
        st.error("❌ Autoencoder non disponible")
    
    st.divider()
    
    # Formulaire d'analyse
    st.subheader("🔍 Analyser une Transaction")
    st.caption("Compare XGBoost (Supervised) vs Autoencoder (Unsupervised)")
    
    with st.form("ae_form"):
        c1, c2 = st.columns(2)
        with c1:
            montant = st.number_input("💰 Montant (MAD)", min_value=0.0, value=80000.0, step=1000.0)
            heure = st.slider("🕐 Heure", 0, 23, 3)
        with c2:
            appareil = st.selectbox("📱 Appareil", ["Connu", "Inconnu"])
            ip = st.selectbox("🌐 IP", ["Locale", "Etrangere"])
        submitted = st.form_submit_button("🧠 Analyser (ML + DL)", use_container_width=True)
    
    if submitted:
        with st.spinner("Analyse ML + Autoencoder..."):
            result = analyze_autoencoder_api(
                montant, heure,
                1 if appareil == "Inconnu" else 0,
                1 if ip == "Etrangere" else 0
            )
        
        if result:
            ml = result.get("ml_analysis", {})
            ae = result.get("autoencoder_analysis", {})
            combined = result.get("combined", {})
            
            # Comparaison cote a cote
            st.subheader("⚔️ XGBoost vs Autoencoder")
            c1, c2 = st.columns(2)
            
            with c1:
                st.markdown("### 🤖 XGBoost (Supervised)")
                fig_ml = go.Figure(go.Indicator(
                    mode="gauge+number", value=ml.get("score", 0),
                    title={'text': "Score ML"},
                    gauge={'axis': {'range': [0, 1]},
                           'steps': [{'range': [0, 0.3], 'color': "#90EE90"},
                                     {'range': [0.3, 0.7], 'color': "#FFD700"},
                                     {'range': [0.7, 1.0], 'color': "#FF6B6B"}],
                           'threshold': {'line': {'color': "red", 'width': 4}, 'thickness': 0.75, 'value': 0.7}}
                ))
                fig_ml.update_layout(height=250)
                st.plotly_chart(fig_ml, use_container_width=True)
                st.metric("Risque", ml.get("risk_level", "N/A"))
                st.caption(f"Methode: {ml.get('method', '')}")
            
            with c2:
                st.markdown("### 🧠 Autoencoder (Unsupervised)")
                fig_ae = go.Figure(go.Indicator(
                    mode="gauge+number", value=ae.get("anomaly_score", 0),
                    title={'text': "Score Anomalie"},
                    gauge={'axis': {'range': [0, 1]},
                           'steps': [{'range': [0, 0.3], 'color': "#90EE90"},
                                     {'range': [0.3, 0.6], 'color': "#FFD700"},
                                     {'range': [0.6, 1.0], 'color': "#FF6B6B"}],
                           'threshold': {'line': {'color': "red", 'width': 4}, 'thickness': 0.75, 'value': 0.6}}
                ))
                fig_ae.update_layout(height=250)
                st.plotly_chart(fig_ae, use_container_width=True)
                st.metric("Verdict", ae.get("verdict", "N/A"))
                st.caption(f"Methode: {ae.get('method', '')}")
            
            st.divider()
            
            # Details Autoencoder
            st.subheader("📊 Details Autoencoder")
            c1, c2, c3 = st.columns(3)
            c1.metric("Reconstruction Error", f"{ae.get('reconstruction_error', 0):.6f}")
            c2.metric("Threshold", f"{ae.get('threshold', 0):.6f}")
            c3.metric("Anomalie?", "🚨 OUI" if ae.get("is_anomaly") else "✅ NON")
            
            # Latent Space Visualization
            latent = ae.get("latent_vector", [])
            if latent:
                st.subheader("🔬 Espace Latent (16 dimensions)")
                fig_latent = go.Figure(go.Bar(
                    x=[f"z{i}" for i in range(len(latent))],
                    y=latent,
                    marker_color=["#FF6B6B" if abs(v) > 2 else "#4ECDC4" for v in latent],
                ))
                fig_latent.update_layout(
                    height=300,
                    xaxis_title="Dimension latente",
                    yaxis_title="Valeur",
                    title="Representation dans l'espace latent"
                )
                st.plotly_chart(fig_latent, use_container_width=True)
                st.caption("Les barres rouges indiquent des dimensions anormales (|valeur| > 2)")
            
            st.divider()
            
            # Decision combinee
            st.subheader("🎯 Decision Combinee (ML + DL)")
            
            # Bar chart comparaison
            fig_compare = go.Figure(data=[
                go.Bar(name='XGBoost (ML)', x=['Score'], y=[ml.get("score", 0)], marker_color='#4ECDC4'),
                go.Bar(name='Autoencoder (DL)', x=['Score'], y=[ae.get("anomaly_score", 0)], marker_color='#FF6B6B'),
                go.Bar(name='Combine', x=['Score'], y=[combined.get("score", 0)], marker_color='#FFD93D'),
            ])
            fig_compare.update_layout(barmode='group', height=300, title="Comparaison des Scores")
            st.plotly_chart(fig_compare, use_container_width=True)
            
            c1, c2, c3 = st.columns(3)
            c1.metric("Score Combine", f"{combined.get('score', 0):.4f}")
            c2.metric("Risque", combined.get("risk_level", "N/A"))
            c3.metric("Decision", combined.get("decision", "N/A"))
            
            if combined.get("decision") == "fraude_detectee":
                st.error(f"### 🚨 {combined.get('message', '')}")
            elif combined.get("decision") == "suspect":
                st.warning(f"### ⚠️ {combined.get('message', '')}")
            else:
                st.success(f"### ✅ {combined.get('message', '')}")
            
            st.caption(f"⏱️ {result.get('latency_ms', 0):.0f}ms")
            with st.expander("📋 JSON complet"):
                st.json(result)

# ══════════════════════════════════════════════════════════════════════════════
elif page == "📋 Incidents":
    st.header("📋 Incidents")
    incidents = get_incidents()
    if incidents["total"] == 0:
        st.info("Aucun incident.")
    else:
        st.metric("Total", incidents["total"])
        for inc in incidents["incidents"]:
            with st.expander(f"🚨 {inc.get('incident_id', '')} — {inc.get('transaction_id', '')}"):
                c1, c2, c3 = st.columns(3)
                c1.metric("ML Score", f"{inc.get('ml_score', 0):.4f}")
                cv = inc.get('cv_similarity')
                c2.metric("CV", f"{cv:.4f}" if cv is not None else "N/A")
                c3.metric("Decision", inc.get('decision', ''))
                st.write(f"**Actions:** {', '.join(inc.get('actions_taken', []))}")
                st.write(f"**Time:** {inc.get('timestamp', '')}")