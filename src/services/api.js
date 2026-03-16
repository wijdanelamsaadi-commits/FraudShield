const API_BASE = 'http://172.16.180.155:8000';
const TIMEOUT = 30000;

const fetchWithTimeout = async (url, options = {}, timeout = TIMEOUT) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
};

export const checkHealth = async () => {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/health`);
    return await res.json();
  } catch (e) { return null; }
};

export const analyzeTransaction = async (montant, heure, appareilInconnu, ipEtrangere) => {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/analyze/transaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ montant, heure, appareil_inconnu: appareilInconnu ? 1 : 0, ip_etrangere: ipEtrangere ? 1 : 0 }),
    });
    return await res.json();
  } catch (e) { return null; }
};

export const runFullPipeline = async (montant, heure, appareilInconnu, ipEtrangere, selfieBase64, registeredBase64) => {
  try {
    const payload = { montant, heure, appareil_inconnu: appareilInconnu ? 1 : 0, ip_etrangere: ipEtrangere ? 1 : 0 };
    if (selfieBase64) payload.selfie_base64 = selfieBase64;
    if (registeredBase64) payload.registered_base64 = registeredBase64;
    const res = await fetchWithTimeout(`${API_BASE}/pipeline/full`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, 60000);
    return await res.json();
  } catch (e) { return null; }
};

export const analyzeAutoencoder = async (montant, heure, appareilInconnu, ipEtrangere) => {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/analyze/autoencoder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ montant, heure, appareil_inconnu: appareilInconnu ? 1 : 0, ip_etrangere: ipEtrangere ? 1 : 0 }),
    });
    return await res.json();
  } catch (e) { return null; }
};

export const analyzeCheque = async (chequeBase64, clientNom = null) => {
  try {
    const payload = { cheque_base64: chequeBase64 };
    if (clientNom) payload.client_nom = clientNom;
    const res = await fetchWithTimeout(`${API_BASE}/analyze/cheque`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, 120000);
    return await res.json();
  } catch (e) { return null; }
};

export const verifyFace = async (transactionId, selfieBase64, registeredBase64 = null) => {
  try {
    const payload = { transaction_id: transactionId, selfie_base64: selfieBase64 };
    if (registeredBase64) payload.registered_base64 = registeredBase64;
    const res = await fetchWithTimeout(`${API_BASE}/verify/face`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, 60000);
    return await res.json();
  } catch (e) { return null; }
};

export const getIncidents = async () => {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/incidents`);
    return await res.json();
  } catch (e) { return { total: 0, incidents: [] }; }
};

export const getAutoencoderInfo = async () => {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/autoencoder/info`);
    return await res.json();
  } catch (e) { return null; }
};

export const imageToBase64 = async (uri) => {
  try {
    const { readAsStringAsync } = require('expo-file-system/legacy');
    const base64 = await readAsStringAsync(uri, { encoding: 'base64' });
    return base64;
  } catch (e) {
    console.log('Base64 conversion error:', e.message);
    return null;
  }
};

export default { API_BASE, checkHealth, analyzeTransaction, runFullPipeline, analyzeAutoencoder, analyzeCheque, verifyFace, getIncidents, getAutoencoderInfo, imageToBase64 };

