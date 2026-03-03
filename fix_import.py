with open('api/main.py', encoding='utf-8') as f:
    content = f.read()

# Fix: move autoencoder loading AFTER os/sys imports
# Remove the misplaced block
old_block = """from ocr_module import analyze_cheque_complete, extract_text_from_image, analyze_forgery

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

new_block = """from ocr_module import analyze_cheque_complete, extract_text_from_image, analyze_forgery"""

content = content.replace(old_block, new_block)

# Add autoencoder loading AFTER ML model loading
ml_loaded_marker = """except Exception as e:
    logger.error(f"Erreur chargement modèle: {e}")
    ml_model = None
    ML_FEATURES = []"""

ml_loaded_with_ae = """except Exception as e:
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
    logger.warning(f"Autoencoder non disponible: {e}")"""

content = content.replace(ml_loaded_marker, ml_loaded_with_ae)

with open('api/main.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("Fixed! Restart API now.")
