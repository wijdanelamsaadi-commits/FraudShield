"""
FraudShield — Autoencoder Anomaly Detection (PyTorch)
=====================================================
Architecture:
  Encoder: 406 → 128 → 64 → 32 → 16 (latent space)
  Decoder: 16 → 32 → 64 → 128 → 406

Principe:
  - Entraine sur transactions NORMALES uniquement
  - Reconstruction error basse = transaction normale
  - Reconstruction error haute = ANOMALIE (fraude potentielle)

Usage:
  python autoencoder_model.py          # Train + Save
  python autoencoder_model.py --test   # Test avec exemples
"""

import os
import sys
import json
import numpy as np
import pandas as pd
import logging
from datetime import datetime

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, TensorDataset
from sklearn.preprocessing import StandardScaler
import joblib

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("fraudshield.autoencoder")

# ══════════════════════════════════════════════════════════════════════════════
# ARCHITECTURE DU MODELE
# ══════════════════════════════════════════════════════════════════════════════

class FraudAutoencoder(nn.Module):
    """
    Autoencoder pour detection d'anomalies.
    
    Architecture:
      Encoder: input(406) → 128 → 64 → 32 → latent(16)
      Decoder: latent(16) → 32 → 64 → 128 → output(406)
    
    Activation: LeakyReLU (evite dying ReLU)
    Regularisation: BatchNorm + Dropout
    """
    
    def __init__(self, input_dim=406, latent_dim=16):
        super(FraudAutoencoder, self).__init__()
        self.input_dim = input_dim
        self.latent_dim = latent_dim
        
        # Encoder: compresse les donnees vers l'espace latent
        self.encoder = nn.Sequential(
            nn.Linear(input_dim, 128),
            nn.BatchNorm1d(128),
            nn.LeakyReLU(0.2),
            nn.Dropout(0.2),
            
            nn.Linear(128, 64),
            nn.BatchNorm1d(64),
            nn.LeakyReLU(0.2),
            nn.Dropout(0.1),
            
            nn.Linear(64, 32),
            nn.BatchNorm1d(32),
            nn.LeakyReLU(0.2),
            
            nn.Linear(32, latent_dim),
        )
        
        # Decoder: reconstruit les donnees depuis l'espace latent
        self.decoder = nn.Sequential(
            nn.Linear(latent_dim, 32),
            nn.BatchNorm1d(32),
            nn.LeakyReLU(0.2),
            
            nn.Linear(32, 64),
            nn.BatchNorm1d(64),
            nn.LeakyReLU(0.2),
            nn.Dropout(0.1),
            
            nn.Linear(64, 128),
            nn.BatchNorm1d(128),
            nn.LeakyReLU(0.2),
            nn.Dropout(0.2),
            
            nn.Linear(128, input_dim),
        )
    
    def encode(self, x):
        """Encode input vers espace latent"""
        return self.encoder(x)
    
    def decode(self, z):
        """Decode depuis espace latent"""
        return self.decoder(z)
    
    def forward(self, x):
        """Forward pass complet: encode → decode"""
        z = self.encode(x)
        reconstructed = self.decode(z)
        return reconstructed, z


# ══════════════════════════════════════════════════════════════════════════════
# GENERATION DE DONNEES D'ENTRAINEMENT
# ══════════════════════════════════════════════════════════════════════════════

def generate_training_data(n_normal=5000, n_fraud=200, n_features=406):
    """
    Genere des donnees synthetiques pour l'entrainement.
    
    Transactions normales: distribution gaussienne centree
    Transactions fraude: valeurs extremes sur certaines features
    """
    logger.info(f"Generation de {n_normal} transactions normales + {n_fraud} fraudes...")
    
    np.random.seed(42)
    
    # === Transactions NORMALES ===
    normal = np.random.randn(n_normal, n_features) * 0.5
    
    # Features specifiques realistes
    normal[:, 1] = np.random.exponential(1000, n_normal)
    normal[:, 1] = np.clip(normal[:, 1], 50, 10000)
    
    # heure: heures normales 8h-22h
    normal[:, -5] = np.random.choice(range(8, 23), n_normal)
    normal[:, -4] = 0  # heure_suspecte = 0
    normal[:, -3] = np.random.choice([0, 0, 0, 0, 0, 0, 0, 0, 0, 1], n_normal)
    normal[:, -2] = normal[:, 1]
    normal[:, -1] = (normal[:, 1] > 50000).astype(float)
    
    # === Transactions FRAUDE ===
    fraud = np.random.randn(n_fraud, n_features) * 1.5
    
    fraud[:, 1] = np.random.exponential(50000, n_fraud)
    fraud[:, 1] = np.clip(fraud[:, 1], 20000, 500000)
    
    fraud[:, -5] = np.random.choice([0, 1, 2, 3, 4, 5], n_fraud)
    fraud[:, -4] = 1
    fraud[:, -3] = np.random.choice([0, 1, 1, 1], n_fraud)
    fraud[:, -2] = fraud[:, 1]
    fraud[:, -1] = 1
    
    for i in range(2, min(50, n_features)):
        fraud[:, i] = np.random.randn(n_fraud) * 5 + np.random.choice([-3, 3], n_fraud)
    
    labels_normal = np.zeros(n_normal)
    labels_fraud = np.ones(n_fraud)
    
    X = np.vstack([normal, fraud])
    y = np.concatenate([labels_normal, labels_fraud])
    
    logger.info(f"Dataset: {X.shape[0]} transactions ({n_normal} normales, {n_fraud} fraudes)")
    
    return X, y


# ══════════════════════════════════════════════════════════════════════════════
# ENTRAINEMENT
# ══════════════════════════════════════════════════════════════════════════════

def train_autoencoder(X_normal, epochs=100, batch_size=64, lr=0.001, latent_dim=16):
    """
    Entraine l'autoencoder sur les transactions NORMALES uniquement.
    """
    input_dim = X_normal.shape[1]
    
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X_normal)
    
    X_tensor = torch.FloatTensor(X_scaled)
    dataset = TensorDataset(X_tensor, X_tensor)
    dataloader = DataLoader(dataset, batch_size=batch_size, shuffle=True)
    
    model = FraudAutoencoder(input_dim=input_dim, latent_dim=latent_dim)
    criterion = nn.MSELoss()
    optimizer = optim.Adam(model.parameters(), lr=lr, weight_decay=1e-5)
    scheduler = optim.lr_scheduler.ReduceLROnPlateau(optimizer, patience=10, factor=0.5)
    
    logger.info(f"Architecture: {input_dim} → 128 → 64 → 32 → {latent_dim} → 32 → 64 → 128 → {input_dim}")
    logger.info(f"Parametres: {sum(p.numel() for p in model.parameters()):,}")
    logger.info(f"Training: {epochs} epochs, batch_size={batch_size}, lr={lr}")
    
    history = {"loss": []}
    model.train()
    
    for epoch in range(epochs):
        epoch_loss = 0
        n_batches = 0
        
        for batch_x, batch_target in dataloader:
            optimizer.zero_grad()
            reconstructed, latent = model(batch_x)
            loss = criterion(reconstructed, batch_target)
            loss.backward()
            optimizer.step()
            epoch_loss += loss.item()
            n_batches += 1
        
        avg_loss = epoch_loss / n_batches
        history["loss"].append(avg_loss)
        scheduler.step(avg_loss)
        
        if (epoch + 1) % 10 == 0 or epoch == 0:
            logger.info(f"Epoch {epoch+1:3d}/{epochs} | Loss: {avg_loss:.6f} | LR: {optimizer.param_groups[0]['lr']:.6f}")
    
    # Calculer le seuil
    model.eval()
    with torch.no_grad():
        reconstructed, _ = model(X_tensor)
        mse_per_sample = torch.mean((X_tensor - reconstructed) ** 2, dim=1).numpy()
    
    threshold = float(np.mean(mse_per_sample) + 2 * np.std(mse_per_sample))
    
    logger.info(f"\nResultats sur donnees normales:")
    logger.info(f"  MSE moyenne: {np.mean(mse_per_sample):.6f}")
    logger.info(f"  MSE std:     {np.std(mse_per_sample):.6f}")
    logger.info(f"  Seuil:       {threshold:.6f}")
    
    return model, scaler, threshold, history


# ══════════════════════════════════════════════════════════════════════════════
# PREDICTION / INFERENCE
# ══════════════════════════════════════════════════════════════════════════════

class AnomalyDetector:
    """
    Detecteur d'anomalies base sur l'Autoencoder.
    
    Usage:
        detector = AnomalyDetector.load("dl/autoencoder_model.pth")
        result = detector.predict(transaction_features)
    """
    
    def __init__(self, model, scaler, threshold, input_dim=406, latent_dim=16):
        self.model = model
        self.scaler = scaler
        self.threshold = threshold
        self.input_dim = input_dim
        self.latent_dim = latent_dim
    
    def predict(self, features):
        """
        Predit si une transaction est une anomalie.
        
        Args:
            features: numpy array (1, n_features) ou (n_features,) ou pd.DataFrame
        
        Returns:
            dict avec score, is_anomaly, reconstruction_error, latent_vector
        """
        if isinstance(features, pd.DataFrame):
            features = features.values
        
        if features.ndim == 1:
            features = features.reshape(1, -1)
        
        # Adapter la dimension si necessaire
        if features.shape[1] != self.input_dim:
            if features.shape[1] > self.input_dim:
                features = features[:, :self.input_dim]
            else:
                pad = np.zeros((features.shape[0], self.input_dim - features.shape[1]))
                features = np.hstack([features, pad])
        
        X_scaled = self.scaler.transform(features)
        X_tensor = torch.FloatTensor(X_scaled)
        
        self.model.eval()
        with torch.no_grad():
            reconstructed, latent = self.model(X_tensor)
            mse = torch.mean((X_tensor - reconstructed) ** 2, dim=1).item()
        
        anomaly_score = min(1.0, mse / (self.threshold * 3))
        is_anomaly = mse > self.threshold
        
        if anomaly_score < 0.3:
            risk = "faible"
        elif anomaly_score < 0.6:
            risk = "moyen"
        elif anomaly_score < 0.8:
            risk = "eleve"
        else:
            risk = "critique"
        
        return {
            "reconstruction_error": round(float(mse), 6),
            "threshold": round(self.threshold, 6),
            "anomaly_score": round(anomaly_score, 4),
            "is_anomaly": bool(is_anomaly),
            "risk_level": risk,
            "latent_vector": latent.numpy().tolist()[0],
            "verdict": "ANOMALIE" if is_anomaly else "NORMAL",
        }
    
    def save(self, path="dl/autoencoder_model.pth"):
        """Sauvegarde le modele complet"""
        os.makedirs(os.path.dirname(path), exist_ok=True)
        torch.save({
            "model_state_dict": self.model.state_dict(),
            "scaler": self.scaler,
            "threshold": self.threshold,
            "input_dim": self.input_dim,
            "latent_dim": self.latent_dim,
            "timestamp": datetime.now().isoformat(),
        }, path)
        logger.info(f"Modele sauvegarde: {path}")
    
    @staticmethod
    def load(path="dl/autoencoder_model.pth"):
        """Charge le modele"""
        checkpoint = torch.load(path, map_location="cpu", weights_only=False)
        model = FraudAutoencoder(
            input_dim=checkpoint["input_dim"],
            latent_dim=checkpoint["latent_dim"]
        )
        model.load_state_dict(checkpoint["model_state_dict"])
        model.eval()
        return AnomalyDetector(
            model=model,
            scaler=checkpoint["scaler"],
            threshold=checkpoint["threshold"],
            input_dim=checkpoint["input_dim"],
            latent_dim=checkpoint["latent_dim"],
        )


# ══════════════════════════════════════════════════════════════════════════════
# EVALUATION
# ══════════════════════════════════════════════════════════════════════════════

def evaluate_model(detector, X_normal, X_fraud):
    """Evalue les performances du modele"""
    
    logger.info("\n" + "="*60)
    logger.info("EVALUATION DU MODELE")
    logger.info("="*60)
    
    normal_results = [detector.predict(X_normal[i]) for i in range(len(X_normal))]
    fraud_results = [detector.predict(X_fraud[i]) for i in range(len(X_fraud))]
    
    normal_detected = sum(1 for r in normal_results if not r["is_anomaly"])
    fraud_detected = sum(1 for r in fraud_results if r["is_anomaly"])
    
    tn = normal_detected
    fp = len(normal_results) - normal_detected
    tp = fraud_detected
    fn = len(fraud_results) - fraud_detected
    
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0
    accuracy = (tp + tn) / (tp + tn + fp + fn)
    
    normal_scores = [r["anomaly_score"] for r in normal_results]
    fraud_scores = [r["anomaly_score"] for r in fraud_results]
    
    logger.info(f"\nTransactions Normales ({len(X_normal)}):")
    logger.info(f"  Correctement identifiees: {normal_detected}/{len(X_normal)} ({100*normal_detected/len(X_normal):.1f}%)")
    logger.info(f"  Score anomalie moyen: {np.mean(normal_scores):.4f}")
    
    logger.info(f"\nTransactions Fraude ({len(X_fraud)}):")
    logger.info(f"  Correctement detectees: {fraud_detected}/{len(X_fraud)} ({100*fraud_detected/len(X_fraud):.1f}%)")
    logger.info(f"  Score anomalie moyen: {np.mean(fraud_scores):.4f}")
    
    logger.info(f"\nMetriques:")
    logger.info(f"  Accuracy:  {accuracy:.4f}")
    logger.info(f"  Precision: {precision:.4f}")
    logger.info(f"  Recall:    {recall:.4f}")
    logger.info(f"  F1-Score:  {f1:.4f}")
    
    return {
        "accuracy": round(accuracy, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1_score": round(f1, 4),
        "tp": tp, "tn": tn, "fp": fp, "fn": fn,
        "normal_avg_score": round(float(np.mean(normal_scores)), 4),
        "fraud_avg_score": round(float(np.mean(fraud_scores)), 4),
    }


# ══════════════════════════════════════════════════════════════════════════════
# MAIN — TRAIN + EVALUATE + SAVE
# ══════════════════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    MODEL_PATH = os.path.join(BASE_DIR, "dl", "autoencoder_model.pth")
    METRICS_PATH = os.path.join(BASE_DIR, "dl", "autoencoder_metrics.json")
    
    logger.info("="*60)
    logger.info("FraudShield — Autoencoder Anomaly Detection")
    logger.info("="*60)
    
    # 1. Generer les donnees
    X, y = generate_training_data(n_normal=5000, n_fraud=300, n_features=406)
    X_normal = X[y == 0]
    X_fraud = X[y == 1]
    
    # 2. Entrainer (uniquement sur normales!)
    logger.info(f"\nEntrainement sur {len(X_normal)} transactions normales...")
    model, scaler, threshold, history = train_autoencoder(
        X_normal, epochs=100, batch_size=64, lr=0.001, latent_dim=16
    )
    
    # 3. Creer le detecteur
    detector = AnomalyDetector(model, scaler, threshold, input_dim=406, latent_dim=16)
    
    # 4. Evaluer
    metrics = evaluate_model(detector, X_normal[:500], X_fraud)
    
    # 5. Sauvegarder
    detector.save(MODEL_PATH)
    
    with open(METRICS_PATH, "w") as f:
        json.dump({
            "metrics": metrics,
            "architecture": {
                "type": "Autoencoder",
                "framework": "PyTorch",
                "input_dim": 406,
                "latent_dim": 16,
                "layers": "406→128→64→32→16→32→64→128→406",
                "activation": "LeakyReLU",
                "regularisation": "BatchNorm + Dropout",
                "optimizer": "Adam",
                "loss": "MSE",
            },
            "training": {
                "n_normal": len(X_normal),
                "n_fraud": len(X_fraud),
                "epochs": 100,
                "threshold": threshold,
                "final_loss": history["loss"][-1],
            },
            "timestamp": datetime.now().isoformat(),
        }, f, indent=2)
    
    logger.info(f"\nMetriques sauvegardees: {METRICS_PATH}")
    logger.info("\nTermine!")