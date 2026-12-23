# 🛡️ TrustGuard – AI-Powered Financial Fraud Detection System

TrustGuard is a multi-layer financial fraud detection platform that combines Machine Learning, Deep Learning, Computer Vision, and automated alerting to detect suspicious banking activities in real time.

Developed as a Final Year Project at ENSA El Jadida (2025–2026).

## 👥 Team

* Wijdane Lamsadi
* Oumaima Baghadi
* Ikram Bouhadri

**Supervisor:** Prof. Chafik Baidada

---

## 📌 Project Overview

Financial fraud continues to cause billions of dollars in losses worldwide. Traditional rule-based systems struggle to detect evolving fraud patterns and often generate a high number of false positives.

TrustGuard addresses these challenges through a multi-layer AI architecture capable of:

* Detecting fraudulent transactions in real time
* Identifying anomalous behaviors
* Detecting forged checks
* Verifying customer identity using facial recognition
* Verifying handwritten signatures
* Triggering automatic fraud alerts

---

## 🏗️ System Architecture

The platform consists of five AI modules connected through a FastAPI backend:

### 1. XGBoost Fraud Detection

* Supervised Machine Learning
* 406 transaction features
* AUC-ROC: 98%

### 2. Autoencoder Anomaly Detection

* PyTorch Deep Learning model
* Unsupervised anomaly detection
* Accuracy: 98.5%
* Recall: 100%

### 3. Check Analysis (OCR + ELA)

* EasyOCR for text extraction
* Error Level Analysis (ELA) for forgery detection
* Amount consistency verification

### 4. Identity Verification

* DeepFace / FaceNet
* Facial recognition for high-risk transactions

### 5. Signature Verification

* Siamese Convolutional Neural Network
* Accuracy: 98.33%

---

## ⚙️ Technology Stack

### Backend

* FastAPI
* Python
* Firebase Firestore
* Firebase Authentication

### Artificial Intelligence

* XGBoost
* PyTorch
* DeepFace
* FaceNet
* EasyOCR
* Siamese CNN

### Frontend

* React Native (Expo)
* Streamlit Dashboard

### Automation

* n8n
* Email Alerts
* SMS Notifications
* WhatsApp Notifications

---

## 📱 Mobile Application

Features include:

* User authentication
* Transaction analysis
* Check verification
* Signature verification
* Fraud alert history
* Analytics dashboard
* AI Assistant Chatbot
* Dark/Light Mode

The mobile application contains **19 user interfaces** and supports both Android and iOS through Expo.

---

## 📊 Dashboard

The Streamlit dashboard provides:

* Fraud monitoring
* Transaction analysis
* Full AI pipeline execution
* Check analysis
* Signature verification
* Incident management
* Model performance tracking

---

## 🚨 Automated Fraud Alerts

TrustGuard integrates n8n workflows to automatically notify users and analysts via:

* Email
* SMS
* WhatsApp

Average workflow execution time: **825 ms**

---

## 📈 Performance

| Module       | Performance     |
| ------------ | --------------- |
| XGBoost      | AUC-ROC 98%     |
| Autoencoder  | Accuracy 98.5%  |
| Autoencoder  | Recall 100%     |
| Siamese CNN  | Accuracy 98.33% |
| Fraud Alerts | 825 ms          |

---

## 🔮 Future Improvements

* Integration of Large Language Models (LLMs)
* Graph Neural Networks for fraud ring detection
* Cloud deployment (AWS / GCP)
* Blockchain-based transaction traceability
* Advanced conversational AI assistant

---

## 📄 Academic Context

This project was developed as a Final Year Project (PFA) at:

**École Nationale des Sciences Appliquées d’El Jadida (ENSAJ)**
**Université Chouaib Doukkali**
Academic Year: 2025–2026

---

## 📚 Documentation

* Project Report (PDF)
* Presentation Slides (PPTX)
* Source Code Repository

For more information, please refer to the project documentation included in this repository.


## Run the API locally

From the repository root, use Python 3.11 in an activated virtual environment.

```sh
python -m pip install fastapi "pydantic>=2" uvicorn python-multipart httpx Pillow numpy pandas joblib xgboost scikit-learn torch
python -m uvicorn --app-dir api main:app --host 127.0.0.1 --port 8000
```

Open [API documentation](http://127.0.0.1:8000/docs) to see the request fields.
In a second terminal, check the API:

```sh
curl http://127.0.0.1:8000/health
```

The `status` field indicates that the API responded. Check `model_loaded`
separately to see whether the transaction model loaded successfully. The
application looks for the transaction model at `ml/fraudshield_ml_model.pkl`
and the autoencoder at `dl/autoencoder_model.pth`. The cheque OCR and face
verification routes also require EasyOCR and DeepFace, respectively.

From the repository root, run the upload, pipeline, and webhook tests:

```sh
python -m unittest discover -s tests -v
```

These tests use synthetic images and simulated HTTP responses.

## Transaction input

The transaction, autoencoder, and full pipeline endpoints accept hours from 0
to 23. The `appareil_inconnu` and `ip_etrangere` flags accept 0 or 1 and default
to 0. Inputs outside these ranges return HTTP 422 before model inference.

## Local uploads and webhook configuration

The image routes accept decodable images as base64 strings or base64 data URLs,
up to 8 MiB and 20 megapixels per image.
Invalid payloads return HTTP 400. Uploaded files are isolated per request and
removed when analysis completes, including when analysis raises an error.

Set `N8N_WEBHOOK_URL` to an endpoint you control to enable outbound alerts.
The application keeps recording incidents when no webhook is configured.
For a blocked transaction, `/pipeline/full` sets `etape_3_n8n.triggered`
when a webhook is configured and `webhook_success` when it replies with HTTP 2xx.
Check the n8n workflow execution to confirm any downstream SMS or email delivery.
If face verification cannot run, `/verify/face` and `/pipeline/full` return
HTTP 503 when they reach that step. No fraud incident or webhook alert is
created for the verification failure. A completed comparison can still report a mismatch.
Use synthetic images and transactions when running the demo.
