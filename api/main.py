"""
FraudShield API — FastAPI Backend
Système de Détection de Fraude Financière par IA

Flow (selon le schéma fonctionnel):
  1. Client soumet transaction → ML score
  2. Score < 0.7 → Transaction autorisée
  3. Score ≥ 0.7 → CV selfie vérification
  4. Visage reconnu → Autorisée
  5. Visage non reconnu → Fraude → n8n (SMS, email, blocage, BD)
  6. Analyse chèque → OCR + ELA → Fraude ou Valide
"""

from ocr_module import analyze_cheque_complete, extract_text_from_image, analyze_forgery
import os
import sys
import time
import uuid
import base64
import logging
import httpx
from datetime import datetime
from typing import Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ── Configuration ────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ML_MODEL_PATH = os.path.join(BASE_DIR, "ml", "fraudshield_ml_model.pkl")
CV_TEST_DIR = os.path.join(BASE_DIR, "cv", "test")
N8N_WEBHOOK_URL = os.getenv("N8N_WEBHOOK_URL", "https://unreasonable-scoffingly-ernesto.ngrok-free.dev/webhook/fraud-alert")
SCORE_THRESHOLD = 0.7

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("fraudshield")

# ── FastAPI App ──────────────────────────────────────────────────────────────
app = FastAPI(
    title="FraudShield API",
    description="Système de Détection de Fraude Financière par IA (ML + CV + OCR + n8n)",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Load ML Model ────────────────────────────────────────────────────────────
logger.info("Chargement du modèle ML...")
try:
    ml_model = joblib.load(ML_MODEL_PATH)
    ML_FEATURES = list(ml_model.feature_names_in_)
    logger.info(f"Modèle chargé: {type(ml_model).__name__} avec {len(ML_FEATURES)} features")
except Exception as e:
    logger.error(f"Erreur chargement modèle: {e}")
    ml_model = None
    ML_FEATURES = []

# ── Load Autoencoder Model (PyTorch) ─────────────────────────────────────────
import torch
DL_MODEL_PATH = os.path.join(BASE_DIR, "dl", "autoencoder_model.pth")
autoencoder_detector = None
try:
    sys.path.insert(0, os.path.join(BASE_DIR, "dl"))
    from autoencoder_model import AnomalyDetector
    autoencoder_detector = AnomalyDetector.load(DL_MODEL_PATH)
    logger.info(f"Autoencoder charge: latent_dim={autoencoder_detector.latent_dim}, threshold={autoencoder_detector.threshold:.6f}")
except Exception as e:
    logger.warning(f"Autoencoder non disponible: {e}")

# ── Fraud Feature Profiles ───────────────────────────────────────────────────
FRAUD_FEATURE_PROFILES = [
    ("V258", -6.78), ("V70", -6.27), ("V91", -4.30), ("V201", -6.53),
    ("V87", 7.0), ("C1", 7.0), ("id_05", 7.0), ("V152", 7.0),
    ("C6", 7.0), ("C10", 7.0), ("id_14", -7.0), ("V54", 7.0),
    ("V238", 7.0), ("V109", 7.0), ("V108", 7.0), ("V156", 7.0),
    ("V294", 7.94), ("V287", 9.65), ("V312", -7.76), ("V187", 9.39),
    ("C14", -8.40), ("V324", 7.31), ("V150", 6.34), ("V128", -4.84),
    ("V102", -6.58), ("C9", 7.0), ("C11", 8.59), ("V77", 7.0), ("V79", 7.0),
]

RISK_INDICATORS_TO_FEATURES = {0: 0, 1: 8, 2: 13, 3: 22, 4: 29}
SAFE_FEATURES = {"V258": 8, "V70": 8, "V91": 5, "V201": 5}

# ── In-Memory Incidents DB ───────────────────────────────────────────────────
incidents_db: list[dict] = []


# ── Pydantic Models ──────────────────────────────────────────────────────────

class TransactionRequest(BaseModel):
    transaction_id: Optional[str] = Field(default=None)
    montant: float = Field(..., examples=[80000])
    heure: int = Field(..., ge=0, le=23, examples=[3])
    appareil_inconnu: int = Field(default=0, ge=0, le=1)
    ip_etrangere: int = Field(default=0, ge=0, le=1)
    card1: float = Field(default=0)
    card2: float = Field(default=0)

class TransactionResponse(BaseModel):
    transaction_id: str
    ml_score: float
    risk_level: str
    decision: str
    message: str
    timestamp: str
    latency_ms: float

class CVVerificationRequest(BaseModel):
    transaction_id: str
    selfie_base64: str
    registered_base64: Optional[str] = None

class CVVerificationResponse(BaseModel):
    transaction_id: str
    verified: bool
    similarity: float
    decision: str
    message: str
    n8n_triggered: bool
    timestamp: str

class FullPipelineRequest(BaseModel):
    transaction_id: Optional[str] = None
    montant: float
    heure: int
    appareil_inconnu: int = 0
    ip_etrangere: int = 0
    selfie_base64: Optional[str] = None
    registered_base64: Optional[str] = None

class ChequeAnalysisRequest(BaseModel):
    cheque_base64: str = Field(..., description="Image du cheque en base64")
    client_nom: Optional[str] = Field(None, description="Nom du client")
    montant_attendu: Optional[float] = Field(None, description="Montant attendu")

class AutoencoderRequest(BaseModel):
    montant: float = Field(..., examples=[80000])
    heure: int = Field(..., ge=0, le=23, examples=[3])
    appareil_inconnu: int = Field(default=0, ge=0, le=1)
    ip_etrangere: int = Field(default=0, ge=0, le=1)

class IncidentRecord(BaseModel):
    incident_id: str
    transaction_id: str
    ml_score: float
    cv_verified: Optional[bool]
    cv_similarity: Optional[float]
    decision: str
    actions_taken: list[str]
    timestamp: str


# ── Helper Functions ─────────────────────────────────────────────────────────

def classify_risk(score: float) -> str:
    if score < 0.3:
        return "faible"
    elif score < 0.7:
        return "moyen"
    elif score < 0.9:
        return "eleve"
    else:
        return "critique"

def build_feature_vector(montant: float, heure: int, appareil_inconnu: int, **kwargs) -> pd.DataFrame:
    transaction = pd.DataFrame(np.zeros((1, len(ML_FEATURES))), columns=ML_FEATURES)
    transaction["TransactionAmt"] = montant
    transaction["heure"] = heure
    transaction["heure_suspecte"] = 1 if (heure >= 0 and heure <= 5) else 0
    transaction["appareil_inconnu"] = appareil_inconnu
    transaction["montant_MAD"] = montant
    transaction["montant_eleve"] = 1 if montant > 50000 else 0
    risk_indicators = 0
    if montant > 20000: risk_indicators += 1
    if heure >= 0 and heure <= 5: risk_indicators += 1
    if appareil_inconnu == 1: risk_indicators += 1
    ip_etrangere = kwargs.get("ip_etrangere", 0)
    if ip_etrangere == 1: risk_indicators += 1
    n_features = RISK_INDICATORS_TO_FEATURES.get(risk_indicators, 29)
    if n_features > 0:
        for feat, val in FRAUD_FEATURE_PROFILES[:n_features]:
            transaction[feat] = val
    else:
        for feat, val in SAFE_FEATURES.items():
            transaction[feat] = val
    for key, value in kwargs.items():
        if key in ML_FEATURES:
            transaction[key] = value
    return transaction

def predict_fraud_score(transaction_df: pd.DataFrame) -> float:
    if ml_model is None:
        raise HTTPException(status_code=503, detail="Modèle ML non chargé")
    proba = ml_model.predict_proba(transaction_df)[0]
    return float(proba[1])

def verify_face(selfie_path: str, registered_path: str) -> dict:
    try:
        from deepface import DeepFace
        result = DeepFace.verify(
            img1_path=selfie_path, img2_path=registered_path,
            model_name="Facenet", enforce_detection=False,
        )
        similarity = 1 - result["distance"]
        return {"verified": result["verified"], "similarity": round(similarity, 4), "distance": result["distance"], "threshold": result["threshold"]}
    except Exception as e:
        logger.error(f"Erreur CV: {e}")
        return {"verified": False, "similarity": 0.0, "error": str(e)}

def save_base64_image(b64_string: str, filename: str) -> str:
    temp_dir = os.path.join(BASE_DIR, "cv", "temp")
    os.makedirs(temp_dir, exist_ok=True)
    filepath = os.path.join(temp_dir, filename)
    if "," in b64_string:
        b64_string = b64_string.split(",")[1]
    with open(filepath, "wb") as f:
        f.write(base64.b64decode(b64_string))
    return filepath

async def trigger_n8n_alert(incident: dict) -> bool:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(N8N_WEBHOOK_URL, json=incident)
            logger.info(f"n8n webhook response: {response.status_code}")
            return response.status_code == 200
    except Exception as e:
        logger.warning(f"n8n webhook failed: {e}")
        return False

def record_incident(transaction_id, ml_score, cv_verified, cv_similarity, decision, actions):
    incident = {
        "incident_id": f"INC-{uuid.uuid4().hex[:8].upper()}",
        "transaction_id": transaction_id,
        "ml_score": ml_score,
        "cv_verified": cv_verified,
        "cv_similarity": cv_similarity,
        "decision": decision,
        "actions_taken": actions,
        "timestamp": datetime.now().isoformat(),
    }
    incidents_db.append(incident)
    logger.info(f"Incident enregistré: {incident['incident_id']}")
    return incident


# ══════════════════════════════════════════════════════════════════════════════
# ENDPOINTS — ML + CV + PIPELINE
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/")
async def root():
    return {
        "service": "FraudShield API",
        "version": "2.0.0",
        "status": "running",
        "model_loaded": ml_model is not None,
        "endpoints": [
            "/analyze/transaction", "/verify/face", "/pipeline/full",
            "/analyze/cheque", "/analyze/forgery", "/analyze/ocr",
            "/analyze/autoencoder", "/autoencoder/info",
            "/incidents", "/health",
        ],
    }

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "model_loaded": ml_model is not None,
        "model_type": type(ml_model).__name__ if ml_model else None,
        "n_features": len(ML_FEATURES),
        "incidents_count": len(incidents_db),
        "timestamp": datetime.now().isoformat(),
    }

@app.post("/analyze/transaction", response_model=TransactionResponse)
async def analyze_transaction(req: TransactionRequest):
    start = time.time()
    tx_id = req.transaction_id or f"TX-{uuid.uuid4().hex[:8].upper()}"
    tx_df = build_feature_vector(montant=req.montant, heure=req.heure, appareil_inconnu=req.appareil_inconnu, ip_etrangere=req.ip_etrangere, card1=req.card1, card2=req.card2)
    score = predict_fraud_score(tx_df)
    risk = classify_risk(score)
    latency = (time.time() - start) * 1000
    if score < SCORE_THRESHOLD:
        decision = "autorisee"
        message = f"Transaction autorisée — Score ML {score:.4f} (risque {risk})"
    else:
        decision = "cv_required"
        message = f"Score ML {score:.4f} (risque {risk}) — Vérification CV selfie requise"
    logger.info(f"[{tx_id}] Score={score:.4f} | Risk={risk} | Decision={decision} | {latency:.0f}ms")
    return TransactionResponse(transaction_id=tx_id, ml_score=round(score, 4), risk_level=risk, decision=decision, message=message, timestamp=datetime.now().isoformat(), latency_ms=round(latency, 2))

@app.post("/verify/face", response_model=CVVerificationResponse)
async def verify_face_endpoint(req: CVVerificationRequest):
    tx_id = req.transaction_id
    selfie_path = save_base64_image(req.selfie_base64, f"{tx_id}_selfie.jpg")
    if req.registered_base64:
        registered_path = save_base64_image(req.registered_base64, f"{tx_id}_registered.jpg")
    else:
        registered_path = os.path.join(CV_TEST_DIR, "registered.jpg")
    cv_result = verify_face(selfie_path, registered_path)
    n8n_triggered = False
    if cv_result["verified"]:
        decision = "autorisee"
        message = f"Identité confirmée (similarité: {cv_result['similarity']:.4f}) — Transaction autorisée"
    else:
        decision = "fraude_bloquee"
        message = f"Identité non confirmée (similarité: {cv_result['similarity']:.4f}) — FRAUDE DÉTECTÉE"
        incident = record_incident(transaction_id=tx_id, ml_score=-1, cv_verified=False, cv_similarity=cv_result["similarity"], decision="fraude_bloquee", actions=["sms_titulaire", "email_analyste", "blocage_transaction", "incident_bd"])
        n8n_triggered = await trigger_n8n_alert(incident)
    try:
        os.remove(selfie_path)
        if req.registered_base64: os.remove(registered_path)
    except: pass
    return CVVerificationResponse(transaction_id=tx_id, verified=cv_result["verified"], similarity=cv_result["similarity"], decision=decision, message=message, n8n_triggered=n8n_triggered, timestamp=datetime.now().isoformat())

@app.post("/pipeline/full")
async def full_pipeline(req: FullPipelineRequest):
    start = time.time()
    tx_id = req.transaction_id or f"TX-{uuid.uuid4().hex[:8].upper()}"
    tx_df = build_feature_vector(montant=req.montant, heure=req.heure, appareil_inconnu=req.appareil_inconnu, ip_etrangere=req.ip_etrangere)
    ml_score = predict_fraud_score(tx_df)
    risk = classify_risk(ml_score)
    result = {"transaction_id": tx_id, "etape_1_ml": {"score": round(ml_score, 4), "risk_level": risk, "threshold": SCORE_THRESHOLD, "above_threshold": ml_score >= SCORE_THRESHOLD}, "etape_2_cv": None, "etape_3_n8n": None, "decision_finale": None, "incident": None, "latency_ms": None, "timestamp": datetime.now().isoformat()}
    if ml_score < SCORE_THRESHOLD:
        result["decision_finale"] = {"decision": "autorisee", "raison": f"Score ML {ml_score:.4f} < seuil {SCORE_THRESHOLD}", "message": "Transaction autorisée — Risque faible"}
        result["latency_ms"] = round((time.time() - start) * 1000, 2)
        return result
    if not req.selfie_base64:
        result["decision_finale"] = {"decision": "cv_required", "raison": f"Score ML {ml_score:.4f} ≥ seuil {SCORE_THRESHOLD}", "message": "Selfie requis pour vérification d'identité"}
        result["latency_ms"] = round((time.time() - start) * 1000, 2)
        return result
    selfie_path = save_base64_image(req.selfie_base64, f"{tx_id}_selfie.jpg")
    if req.registered_base64:
        registered_path = save_base64_image(req.registered_base64, f"{tx_id}_registered.jpg")
    else:
        registered_path = os.path.join(CV_TEST_DIR, "registered.jpg")
    cv_result = verify_face(selfie_path, registered_path)
    result["etape_2_cv"] = {"verified": cv_result["verified"], "similarity": cv_result["similarity"]}
    try:
        os.remove(selfie_path)
        if req.registered_base64: os.remove(registered_path)
    except: pass
    if cv_result["verified"]:
        result["decision_finale"] = {"decision": "autorisee", "raison": "Identité confirmée par CV malgré score ML élevé", "message": f"Transaction autorisée — Identité vérifiée (similarité: {cv_result['similarity']:.4f})"}
        result["latency_ms"] = round((time.time() - start) * 1000, 2)
        return result
    actions = ["sms_titulaire", "email_analyste", "blocage_transaction", "alerte_critique", "incident_bd"]
    incident = record_incident(transaction_id=tx_id, ml_score=ml_score, cv_verified=False, cv_similarity=cv_result["similarity"], decision="fraude_bloquee", actions=actions)
    n8n_success = await trigger_n8n_alert(incident)
    result["etape_3_n8n"] = {"triggered": True, "webhook_success": n8n_success, "actions": actions}
    result["decision_finale"] = {"decision": "fraude_bloquee", "raison": "Score ML élevé + Identité non confirmée", "message": "🚨 FRAUDE DÉTECTÉE — Transaction bloquée, alertes envoyées"}
    result["incident"] = incident
    result["latency_ms"] = round((time.time() - start) * 1000, 2)
    return result


# ══════════════════════════════════════════════════════════════════════════════
# ENDPOINTS — OCR + FORGERY DETECTION (Deep Learning)
# ══════════════════════════════════════════════════════════════════════════════

@app.post("/analyze/cheque")
async def analyze_cheque(req: ChequeAnalysisRequest):
    """Pipeline complet: ELA (falsification) → OCR (extraction) → Cohérence"""
    tx_id = f"CHQ-{uuid.uuid4().hex[:8].upper()}"
    cheque_path = save_base64_image(req.cheque_base64, f"{tx_id}_cheque.jpg")
    client_info = None
    if req.client_nom or req.montant_attendu:
        client_info = {"nom": req.client_nom, "montant_attendu": req.montant_attendu}
    result = analyze_cheque_complete(cheque_path, client_info)
    result["cheque_id"] = tx_id
    result["timestamp"] = datetime.now().isoformat()
    if result["decision_finale"]["decision"] == "fraude_cheque":
        # Extraire infos du cheque pour l'alerte
        infos = result.get("etape_3_infos") or {}
        montant = infos.get("montant_chiffres", "N/A")
        montant_lettres = infos.get("montant_lettres_value", "N/A")
        beneficiaire = infos.get("beneficiaire", "N/A")
        date_cheque = infos.get("date", "N/A")
        coherence = result.get("etape_4_coherence") or {}
        anomalies = coherence.get("anomalies", [])
        anomalies_txt = "; ".join([a["detail"] for a in anomalies]) if anomalies else "Falsification detectee"
        ela_score = result.get("etape_1_falsification", {}).get("ela_score", 0)
        
        incident = record_incident(
            transaction_id=tx_id, ml_score=0.0, cv_verified=None, cv_similarity=None,
            decision="fraude_cheque",
            actions=["email_analyste", "blocage_cheque", "alerte_critique", "incident_bd"]
        )
        
        # Payload specifique cheque pour n8n
        cheque_alert = {
            **incident,
            "type": "cheque_fraud",
            "alert_message": f"🚨 FraudShield: Cheque frauduleux detecte! Montant: {montant} MAD, Beneficiaire: {beneficiaire}, Date: {date_cheque}. Anomalies: {anomalies_txt}",
            "cheque_id": tx_id,
            "montant_chiffres": montant,
            "montant_lettres": montant_lettres,
            "beneficiaire": beneficiaire,
            "date_cheque": date_cheque,
            "ela_score": ela_score,
            "anomalies": anomalies_txt,
        }
        
        n8n_success = await trigger_n8n_alert(cheque_alert)
        result["incident"] = incident
        result["n8n_triggered"] = n8n_success
    try: os.remove(cheque_path)
    except: pass
    return result

@app.post("/analyze/forgery")
async def analyze_forgery_endpoint(req: ChequeAnalysisRequest):
    """Détection de falsification uniquement (ELA)"""
    cheque_path = save_base64_image(req.cheque_base64, f"forgery_{uuid.uuid4().hex[:6]}.jpg")
    result = analyze_forgery(cheque_path)
    result["timestamp"] = datetime.now().isoformat()
    try: os.remove(cheque_path)
    except: pass
    return result

@app.post("/analyze/ocr")
async def analyze_ocr_endpoint(req: ChequeAnalysisRequest):
    """Extraction OCR seule (EasyOCR CRNN Deep Learning)"""
    cheque_path = save_base64_image(req.cheque_base64, f"ocr_{uuid.uuid4().hex[:6]}.jpg")
    result = extract_text_from_image(cheque_path)
    result["timestamp"] = datetime.now().isoformat()
    try: os.remove(cheque_path)
    except: pass
    return result


# ══════════════════════════════════════════════════════════════════════════════
# ENDPOINT — AUTOENCODER (Deep Learning PyTorch)
# ══════════════════════════════════════════════════════════════════════════════

@app.post("/analyze/autoencoder")
async def analyze_autoencoder(req: AutoencoderRequest):
    """Analyse par Autoencoder (detection d'anomalies unsupervised)"""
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
    """Informations sur le modele Autoencoder"""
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
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/incidents")
async def list_incidents():
    return {"total": len(incidents_db), "incidents": incidents_db[::-1]}

@app.get("/incidents/{incident_id}")
async def get_incident(incident_id: str):
    for inc in incidents_db:
        if inc["incident_id"] == incident_id:
            return inc
    raise HTTPException(status_code=404, detail="Incident non trouvé")

@app.post("/webhook/test")
async def webhook_test(data: dict):
    logger.info(f"Webhook reçu: {data}")
    return {"status": "received", "data": data}


# ── Lancement ────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)