import sys, os
sys.path.insert(0, 'dl')
from autoencoder_model import AnomalyDetector
import numpy as np
import pandas as pd
import joblib

detector = AnomalyDetector.load('dl/autoencoder_model.pth')
ml_model = joblib.load('ml/fraudshield_ml_model.pkl')
features = list(ml_model.feature_names_in_)

# Test 1: transaction normale (500 MAD, 14h)
tx = pd.DataFrame(np.zeros((1, 406)), columns=features)
tx['TransactionAmt'] = 500
tx['heure'] = 14
tx['montant_MAD'] = 500
r = detector.predict(tx.values)
print("=== Transaction Normale (500 MAD, 14h) ===")
print(f"  Reconstruction Error: {r['reconstruction_error']:.4f}")
print(f"  Threshold:            {r['threshold']:.4f}")
print(f"  Score:                {r['anomaly_score']:.4f}")
print(f"  Verdict:              {r['verdict']}")

# Test 2: transaction suspecte (80000 MAD, 3h)
tx2 = pd.DataFrame(np.zeros((1, 406)), columns=features)
tx2['TransactionAmt'] = 80000
tx2['heure'] = 3
tx2['heure_suspecte'] = 1
tx2['appareil_inconnu'] = 1
tx2['montant_MAD'] = 80000
tx2['montant_eleve'] = 1
r2 = detector.predict(tx2.values)
print("\n=== Transaction Suspecte (80K MAD, 3h) ===")
print(f"  Reconstruction Error: {r2['reconstruction_error']:.4f}")
print(f"  Threshold:            {r2['threshold']:.4f}")
print(f"  Score:                {r2['anomaly_score']:.4f}")
print(f"  Verdict:              {r2['verdict']}")
