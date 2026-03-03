"""Retrain autoencoder - includes SAFE_FEATURES in normal data"""
import sys, os
sys.path.insert(0, 'dl')
import numpy as np
import pandas as pd
import joblib
from autoencoder_model import FraudAutoencoder, AnomalyDetector, train_autoencoder, evaluate_model

ml_model = joblib.load('ml/fraudshield_ml_model.pkl')
features = list(ml_model.feature_names_in_)
n_features = len(features)

FRAUD_PROFILES = [
    ("V258", -6.78), ("V70", -6.27), ("V91", -4.30), ("V201", -6.53),
    ("V87", 7.0), ("C1", 7.0), ("id_05", 7.0), ("V152", 7.0),
    ("C6", 7.0), ("C10", 7.0), ("id_14", -7.0), ("V54", 7.0),
    ("V238", 7.0), ("V109", 7.0), ("V108", 7.0), ("V156", 7.0),
    ("V294", 7.94), ("V287", 9.65), ("V312", -7.76), ("V187", 9.39),
    ("C14", -8.40), ("V324", 7.31), ("V150", 6.34), ("V128", -4.84),
    ("V102", -6.58), ("C9", 7.0), ("C11", 8.59), ("V77", 7.0), ("V79", 7.0),
]
SAFE_FEATURES = {"V258": 8, "V70": 8, "V91": 5, "V201": 5}

np.random.seed(42)
n_normal = 5000
n_fraud = 300

# === NORMAL transactions ===
X_normal = np.zeros((n_normal, n_features))
for i in range(n_normal):
    tx = pd.DataFrame(np.zeros((1, n_features)), columns=features)
    montant = np.random.exponential(2000)
    montant = np.clip(montant, 1, 20000)
    tx['TransactionAmt'] = montant
    tx['montant_MAD'] = montant
    tx['montant_eleve'] = 0
    heure = np.random.choice(range(6, 24))
    tx['heure'] = heure
    tx['heure_suspecte'] = 0
    tx['appareil_inconnu'] = 0
    
    # IMPORTANT: Add SAFE_FEATURES (like build_feature_vector does for 0 risk)
    for feat, val in SAFE_FEATURES.items():
        if feat in features:
            tx[feat] = val
    
    # Small noise on some features
    for col in features[:50]:
        if col not in ['TransactionAmt', 'heure', 'heure_suspecte', 'appareil_inconnu', 'montant_MAD', 'montant_eleve', 'V258', 'V70', 'V91', 'V201']:
            tx[col] = np.random.randn() * 0.3
    X_normal[i] = tx.values[0]

# === FRAUD transactions ===
X_fraud = np.zeros((n_fraud, n_features))
for i in range(n_fraud):
    tx = pd.DataFrame(np.zeros((1, n_features)), columns=features)
    montant = np.random.exponential(50000)
    montant = np.clip(montant, 20000, 500000)
    tx['TransactionAmt'] = montant
    tx['montant_MAD'] = montant
    tx['montant_eleve'] = 1
    heure = np.random.choice([0, 1, 2, 3, 4, 5])
    tx['heure'] = heure
    tx['heure_suspecte'] = 1
    tx['appareil_inconnu'] = np.random.choice([0, 1, 1, 1])
    n_profiles = np.random.choice([8, 13, 22, 29])
    for feat, val in FRAUD_PROFILES[:n_profiles]:
        if feat in features:
            tx[feat] = val + np.random.randn() * 0.5
    X_fraud[i] = tx.values[0]

print(f"Normal: {X_normal.shape}, Fraud: {X_fraud.shape}")

# Train
print("\nTraining...")
model, scaler, threshold, history = train_autoencoder(
    X_normal, epochs=150, batch_size=64, lr=0.001, latent_dim=16
)

detector = AnomalyDetector(model, scaler, threshold, input_dim=n_features, latent_dim=16)
metrics = evaluate_model(detector, X_normal[:500], X_fraud)

# Test API-like vectors
print("\n" + "="*60)
print("TEST AVEC VECTEURS API (build_feature_vector)")
print("="*60)

tests = [
    ("40 MAD, 16h, Connu, Locale", 40, 16, 0, 0),
    ("500 MAD, 14h, Connu, Locale", 500, 14, 0, 0),
    ("5000 MAD, 10h, Connu, Locale", 5000, 10, 0, 0),
    ("15000 MAD, 20h, Connu, Locale", 15000, 20, 0, 0),
    ("80000 MAD, 3h, Inconnu, Etrangere", 80000, 3, 1, 1),
    ("50000 MAD, 2h, Inconnu, Locale", 50000, 2, 1, 0),
]

for name, montant, heure, appareil, ip in tests:
    tx = pd.DataFrame(np.zeros((1, n_features)), columns=features)
    tx['TransactionAmt'] = montant
    tx['heure'] = heure
    tx['heure_suspecte'] = 1 if heure <= 5 else 0
    tx['appareil_inconnu'] = appareil
    tx['montant_MAD'] = montant
    tx['montant_eleve'] = 1 if montant > 50000 else 0
    
    risk = 0
    if montant > 20000: risk += 1
    if heure <= 5: risk += 1
    if appareil == 1: risk += 1
    if ip == 1: risk += 1
    
    feat_map = {0: 0, 1: 8, 2: 13, 3: 22, 4: 29}
    n_feat = feat_map.get(risk, 29)
    if n_feat > 0:
        for feat, val in FRAUD_PROFILES[:n_feat]:
            if feat in features:
                tx[feat] = val
    else:
        for feat, val in SAFE_FEATURES.items():
            if feat in features:
                tx[feat] = val
    
    r = detector.predict(tx.values)
    expected = "ANOMALIE" if risk >= 2 else "NORMAL"
    match = "✓" if r['verdict'] == expected else "✗"
    print(f"\n{match} {name}")
    print(f"  Error: {r['reconstruction_error']:.4f} | Score: {r['anomaly_score']:.4f} | {r['verdict']} (expected: {expected})")

detector.save('dl/autoencoder_model.pth')
print("\nModele sauvegarde!")
