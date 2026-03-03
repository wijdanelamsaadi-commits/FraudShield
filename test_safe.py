import sys
sys.path.insert(0, 'dl')
from autoencoder_model import AnomalyDetector
import numpy as np, pandas as pd, joblib

detector = AnomalyDetector.load('dl/autoencoder_model.pth')
ml_model = joblib.load('ml/fraudshield_ml_model.pkl')
features = list(ml_model.feature_names_in_)

# AVEC SAFE_FEATURES (ce que l'API fait)
tx = pd.DataFrame(np.zeros((1, 406)), columns=features)
tx['TransactionAmt'] = 40
tx['heure'] = 16
tx['heure_suspecte'] = 0
tx['appareil_inconnu'] = 0
tx['montant_MAD'] = 40
tx['montant_eleve'] = 0
tx['V258'] = 8
tx['V70'] = 8
tx['V91'] = 5
tx['V201'] = 5
r = detector.predict(tx.values)
print("AVEC SAFE_FEATURES:")
print(f"  Error={r['reconstruction_error']:.4f} Score={r['anomaly_score']:.4f} {r['verdict']}")

# SANS SAFE_FEATURES
tx2 = pd.DataFrame(np.zeros((1, 406)), columns=features)
tx2['TransactionAmt'] = 40
tx2['heure'] = 16
tx2['montant_MAD'] = 40
r2 = detector.predict(tx2.values)
print("SANS SAFE_FEATURES:")
print(f"  Error={r2['reconstruction_error']:.4f} Score={r2['anomaly_score']:.4f} {r2['verdict']}")
