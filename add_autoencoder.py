"""
Script to add Autoencoder endpoint + Dashboard page
Run: python add_autoencoder.py
"""

# ═══ 1. UPDATE main.py ═══
with open('api/main.py', encoding='utf-8') as f:
    main_content = f.read()

# Add import after existing imports
import_marker = "from ocr_module import analyze_cheque_complete, extract_text_from_image, analyze_forgery"
autoencoder_import = """from ocr_module import analyze_cheque_complete, extract_text_from_image, analyze_forgery

# ── Load Autoencoder Model ───────────────────────────────────────────────────
import torch
DL_MODEL_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dl", "autoencoder_model.pth")
autoencoder_detector = None
try:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dl"))
    from autoencoder_model import AnomalyDetector
    autoencoder_detector = AnomalyDetector.load(DL_MODEL_PATH)
    logger.info(f"Autoencoder charge: latent_dim={autoencoder_detector.latent_dim}, threshold={autoencoder_detector.threshold:.6f}")
except Exception as e:
    logger.warning(f"Autoencoder non disponible: {e}")"""

main_content = main_content.replace(import_marker, autoencoder_import)

# Add Pydantic model for autoencoder request
pydantic_marker = "class IncidentRecord(BaseModel):"
autoencoder_pydantic = """class AutoencoderRequest(BaseModel):
    montant: float = Field(..., examples=[80000])
    heure: int = Field(..., ge=0, le=23, examples=[3])
    appareil_inconnu: int = Field(default=0, ge=0, le=1)
    ip_etrangere: int = Field(default=0, ge=0, le=1)

class IncidentRecord(BaseModel):"""

main_content = main_content.replace(pydantic_marker, autoencoder_pydantic)

# Add endpoint before incidents section
incidents_marker = """# ══════════════════════════════════════════════════════════════════════════════
# INCIDENTS + WEBHOOK
# ══════════════════════════════════════════════════════════════════════════════"""

autoencoder_endpoint = """# ══════════════════════════════════════════════════════════════════════════════
# ENDPOINT — AUTOENCODER (Deep Learning PyTorch)
# ══════════════════════════════════════════════════════════════════════════════

@app.post("/analyze/autoencoder")
async def analyze_autoencoder(req: AutoencoderRequest):
    \"\"\"Analyse par Autoencoder (detection d'anomalies unsupervised)\"\"\"
    start = time.time()
    tx_id = f"AE-{uuid.uuid4().hex[:8].upper()}"
    
    if autoencoder_detector is None:
        raise HTTPException(status_code=503, detail="Autoencoder non charge")
    
    # Construire le vecteur de features (meme format que XGBoost)
    tx_df = build_feature_vector(
        montant=req.montant, heure=req.heure,
        appareil_inconnu=req.appareil_inconnu,
        ip_etrangere=req.ip_etrangere
    )
    
    # Score ML (XGBoost) pour comparaison
    ml_score = predict_fraud_score(tx_df)
    ml_risk = classify_risk(ml_score)
    
    # Score Autoencoder (Deep Learning)
    ae_result = autoencoder_detector.predict(tx_df.values)
    
    # Decision combinee
    combined_score = 0.5 * ml_score + 0.5 * ae_result["anomaly_score"]
    combined_risk = classify_risk(combined_score)
    
    if combined_score >= 0.7:
        decision = "fraude_detectee"
        message = f"ANOMALIE DETECTEE — Score combine: {combined_score:.4f}"
    elif combined_score >= 0.4:
        decision = "suspect"
        message = f"Transaction suspecte — Score combine: {combined_score:.4f}"
    else:
        decision = "normal"
        message = f"Transaction normale — Score combine: {combined_score:.4f}"
    
    latency = (time.time() - start) * 1000
    
    return {
        "transaction_id": tx_id,
        "ml_analysis": {
            "score": round(ml_score, 4),
            "risk_level": ml_risk,
            "method": "XGBoost (Supervised)",
        },
        "autoencoder_analysis": {
            "reconstruction_error": ae_result["reconstruction_error"],
            "threshold": ae_result["threshold"],
            "anomaly_score": ae_result["anomaly_score"],
            "is_anomaly": ae_result["is_anomaly"],
            "risk_level": ae_result["risk_level"],
            "verdict": ae_result["verdict"],
            "method": "Autoencoder (Unsupervised)",
            "latent_vector": ae_result["latent_vector"],
        },
        "combined": {
            "score": round(combined_score, 4),
            "risk_level": combined_risk,
            "decision": decision,
            "message": message,
        },
        "timestamp": datetime.now().isoformat(),
        "latency_ms": round(latency, 2),
    }

@app.get("/autoencoder/info")
async def autoencoder_info():
    \"\"\"Informations sur le modele Autoencoder\"\"\"
    if autoencoder_detector is None:
        return {"loaded": False}
    return {
        "loaded": True,
        "architecture": f"{autoencoder_detector.input_dim} -> 128 -> 64 -> 32 -> {autoencoder_detector.latent_dim} -> 32 -> 64 -> 128 -> {autoencoder_detector.input_dim}",
        "input_dim": autoencoder_detector.input_dim,
        "latent_dim": autoencoder_detector.latent_dim,
        "threshold": round(autoencoder_detector.threshold, 6),
        "framework": "PyTorch",
        "type": "Unsupervised Anomaly Detection",
    }


# ══════════════════════════════════════════════════════════════════════════════
# INCIDENTS + WEBHOOK
# ══════════════════════════════════════════════════════════════════════════════"""

main_content = main_content.replace(incidents_marker, autoencoder_endpoint)

# Update root endpoint to include new endpoints
main_content = main_content.replace(
    '"/incidents", "/health",',
    '"/analyze/autoencoder", "/autoencoder/info",\n            "/incidents", "/health",'
)

with open('api/main.py', 'w', encoding='utf-8') as f:
    f.write(main_content)

print("main.py updated!")


# ═══ 2. UPDATE app.py ═══
with open('dashboard/app.py', encoding='utf-8') as f:
    app_content = f.read()

# Add autoencoder helper function
helper_marker = "# -- Sidebar --"
autoencoder_helper = """def analyze_autoencoder_api(montant, heure, appareil_inconnu, ip_etrangere):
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

# -- Sidebar --"""

app_content = app_content.replace(helper_marker, autoencoder_helper)

# Add navigation option
app_content = app_content.replace(
    'page = st.radio("Navigation", ["📊 Dashboard", "🔍 Analyser Transaction", "🔄 Pipeline Complet", "🔎 Analyse Cheque (OCR)", "📋 Incidents"], label_visibility="collapsed")',
    'page = st.radio("Navigation", ["📊 Dashboard", "🔍 Analyser Transaction", "🔄 Pipeline Complet", "🔎 Analyse Cheque (OCR)", "🧠 Autoencoder (DL)", "📋 Incidents"], label_visibility="collapsed")'
)

# Update architecture in dashboard
app_content = app_content.replace(
    'st.code("FraudShield v2.0\\n├── ML Engine (XGBoost, 406 features)\\n├── CV Engine (DeepFace/FaceNet)\\n├── OCR Engine (EasyOCR CRNN + ELA) ← NEW\\n├── FastAPI Backend\\n└── n8n Orchestration (Email + WhatsApp)", language=None)',
    'st.code("FraudShield v2.0\\n├── ML Engine (XGBoost, 406 features)\\n├── DL Engine (Autoencoder PyTorch) ← NEW\\n├── CV Engine (DeepFace/FaceNet)\\n├── OCR Engine (EasyOCR CRNN + ELA)\\n├── FastAPI Backend\\n└── n8n Orchestration (Email + WhatsApp)", language=None)'
)

# Add autoencoder page before incidents page
incidents_page_marker = """# ══════════════════════════════════════════════════════════════════════════════
elif page == "📋 Incidents":"""

autoencoder_page = """# ══════════════════════════════════════════════════════════════════════════════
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
            st.markdown(\"\"\"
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
\"\"\")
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
elif page == "📋 Incidents":"""

app_content = app_content.replace(incidents_page_marker, autoencoder_page)

with open('dashboard/app.py', 'w', encoding='utf-8') as f:
    f.write(app_content)

print("app.py updated!")
print("\nDone! Restart API + Dashboard to see changes.")