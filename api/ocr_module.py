"""
FraudShield — Module OCR + Detection de Falsification (Deep Learning)
Architecture:
  1. ELA (Error Level Analysis) → Detection de manipulation d'image
  2. EasyOCR (CRNN: CNN + BiLSTM + CTC) → Extraction de texte
  3. Verification de coherence → Validation des donnees extraites
"""

import os, re, io, logging, numpy as np
from datetime import datetime
from typing import Optional, Tuple
from PIL import Image, ImageChops, ImageEnhance

logger = logging.getLogger("fraudshield.ocr")
_ocr_reader = None

def get_ocr_reader():
    global _ocr_reader
    if _ocr_reader is None:
        import easyocr
        logger.info("Chargement EasyOCR (CRNN Deep Learning)...")
        _ocr_reader = easyocr.Reader(['fr', 'en'], gpu=False)
        logger.info("EasyOCR charge")
    return _ocr_reader

# ══════════════════════════════════════════════════════════════════════════════
# ETAPE 1: DETECTION DE FALSIFICATION (ELA)
# ══════════════════════════════════════════════════════════════════════════════

def compute_ela(image_path, quality=90):
    original = Image.open(image_path).convert('RGB')
    buffer = io.BytesIO()
    original.save(buffer, 'JPEG', quality=quality)
    buffer.seek(0)
    recompressed = Image.open(buffer).convert('RGB')
    ela_image = ImageChops.difference(original, recompressed)
    extrema = ela_image.getextrema()
    max_diff = max([ex[1] for ex in extrema])
    if max_diff == 0: max_diff = 1
    scale = 255.0 / max_diff
    ela_image = ImageEnhance.Brightness(ela_image).enhance(scale)
    ela_array = np.array(ela_image)
    ela_score = float(np.mean(ela_array))
    return ela_array, ela_score

def detect_forgery_zones(ela_array, threshold=150):
    if len(ela_array.shape) == 3: gray = np.mean(ela_array, axis=2)
    else: gray = ela_array
    suspicious_pixels = gray > threshold
    total_pixels = gray.size
    suspicious_count = int(np.sum(suspicious_pixels))
    suspicious_percentage = (suspicious_count / total_pixels) * 100
    h, w = gray.shape
    zones = []
    zone_names = ["haut-gauche","haut-centre","haut-droite","milieu-gauche","centre","milieu-droite","bas-gauche","bas-centre","bas-droite"]
    for i in range(3):
        for j in range(3):
            zone = gray[i*h//3:(i+1)*h//3, j*w//3:(j+1)*w//3]
            zone_suspicious = float(np.mean(zone > threshold) * 100)
            if zone_suspicious > 5:
                zones.append({"zone": zone_names[i*3+j], "suspicious_percentage": round(zone_suspicious, 2)})
    return {"suspicious_pixels": suspicious_count, "total_pixels": total_pixels, "suspicious_percentage": round(suspicious_percentage, 2), "suspicious_zones": zones}

def detect_digital_forgery(image_path, ela_score):
    """
    Detecte les images generees digitalement (non-scan).
    Un vrai cheque scanne a du bruit naturel, des variations de couleur,
    et des imperfections. Une image digitale est trop "propre".
    
    Heuristiques:
    1. ELA tres bas (< 10) = pas de recompression = image originale ou generee
    2. Nombre de couleurs uniques tres faible = image digitale
    3. Ecart-type des pixels tres faible dans les zones de fond = trop uniforme
    4. Pas de bruit de scan (variance locale tres basse)
    """
    try:
        img = Image.open(image_path).convert('RGB')
        img_array = np.array(img)
        
        # Heuristique 1: Nombre de couleurs uniques (un scan a beaucoup plus de variation)
        # Reduire la resolution pour compter les couleurs
        small = img.resize((200, 100))
        small_array = np.array(small)
        # Quantifier les couleurs (par blocs de 8)
        quantized = (small_array // 8) * 8
        unique_colors = len(np.unique(quantized.reshape(-1, 3), axis=0))
        
        # Heuristique 2: Variance locale (bruit de scan)
        # Un scan a du bruit naturel, une image digitale est lisse
        gray = np.mean(img_array.astype(float), axis=2)
        # Calculer la variance locale avec une fenetre 5x5
        from scipy.ndimage import uniform_filter
        local_mean = uniform_filter(gray, size=5)
        local_sqr_mean = uniform_filter(gray**2, size=5)
        local_variance = local_sqr_mean - local_mean**2
        avg_local_var = float(np.mean(local_variance))
        
        # Heuristique 3: Histogramme — images digitales ont des pics nets
        hist_std = float(np.std(np.histogram(gray, bins=256)[0]))
        
        # Score de "digitalite"
        is_digital = False
        digital_reasons = []
        digital_score = 0.0
        
        # Critere 1: ELA tres bas + peu de couleurs = digital
        if ela_score < 10 and unique_colors < 500:
            digital_score += 0.4
            digital_reasons.append(f"Faible complexite chromatique ({unique_colors} couleurs)")
        
        # Critere 2: Variance locale tres basse = pas de bruit de scan
        if avg_local_var < 50:
            digital_score += 0.3
            digital_reasons.append(f"Absence de bruit de scan (variance={avg_local_var:.1f})")
        
        # Critere 3: ELA anormalement bas pour un document
        if ela_score < 5:
            digital_score += 0.2
            digital_reasons.append(f"ELA anormalement bas ({ela_score:.1f}) — image non-scannee")
        
        if digital_score >= 0.5:
            is_digital = True
        
        return {
            "is_digital": is_digital,
            "digital_score": round(digital_score, 2),
            "unique_colors": unique_colors,
            "avg_local_variance": round(avg_local_var, 2),
            "reasons": digital_reasons,
        }
    except ImportError:
        # scipy non disponible — fallback simple
        try:
            img = Image.open(image_path).convert('RGB')
            small = img.resize((200, 100))
            quantized = (np.array(small) // 8) * 8
            unique_colors = len(np.unique(quantized.reshape(-1, 3), axis=0))
            is_digital = ela_score < 10 and unique_colors < 500
            return {
                "is_digital": is_digital,
                "digital_score": 0.6 if is_digital else 0.1,
                "unique_colors": unique_colors,
                "avg_local_variance": None,
                "reasons": [f"Image digitale detectee ({unique_colors} couleurs, ELA={ela_score:.1f})"] if is_digital else [],
            }
        except:
            return {"is_digital": False, "digital_score": 0.0, "unique_colors": None, "avg_local_variance": None, "reasons": []}
    except:
        return {"is_digital": False, "digital_score": 0.0, "unique_colors": None, "avg_local_variance": None, "reasons": []}


def analyze_forgery(image_path):
    try:
        ela_array, ela_score = compute_ela(image_path)
        zones_info = detect_forgery_zones(ela_array)
        ela_image = Image.fromarray(ela_array.astype(np.uint8))
        ela_output_path = image_path.replace('.', '_ela.')
        ela_image.save(ela_output_path)
        is_forged = False; confidence = 0.0; raison = []
        
        # === Detection classique ELA ===
        if ela_score > 60:
            is_forged = True; confidence = min(0.95, 0.6 + (ela_score - 60) / 100)
            raison.append(f"Score ELA tres eleve ({ela_score:.1f})")
        elif ela_score > 30:
            confidence = 0.3 + (ela_score - 30) / 100
            if zones_info["suspicious_percentage"] > 10:
                is_forged = True; raison.append(f"Score ELA suspect ({ela_score:.1f}) + zones manipulees")
            else: raison.append(f"Score ELA modere ({ela_score:.1f})")
        else:
            confidence = max(0.1, ela_score / 100); raison.append(f"Score ELA normal ({ela_score:.1f})")
        if zones_info["suspicious_percentage"] > 15:
            is_forged = True; raison.append(f"{zones_info['suspicious_percentage']:.1f}% de pixels suspects")
        
        # === Detection image digitale (non-scan) ===
        digital_check = detect_digital_forgery(image_path, ela_score)
        if digital_check["is_digital"]:
            is_forged = True
            confidence = max(confidence, 0.7)
            raison.extend(digital_check["reasons"])
        
        return {
            "is_forged": is_forged,
            "confidence": round(confidence, 4),
            "ela_score": round(ela_score, 2),
            "zones": zones_info,
            "digital_analysis": digital_check,
            "raison": " | ".join(raison),
            "ela_image_path": ela_output_path,
            "verdict": "FALSIFIE" if is_forged else "AUTHENTIQUE",
        }
    except Exception as e:
        logger.error(f"Erreur analyse falsification: {e}")
        return {"is_forged": None, "confidence": 0.0, "ela_score": 0.0, "zones": {}, "raison": f"Erreur: {str(e)}", "verdict": "ERREUR"}

# ══════════════════════════════════════════════════════════════════════════════
# ETAPE 2: OCR — EXTRACTION DE TEXTE (EasyOCR CRNN)
# ══════════════════════════════════════════════════════════════════════════════

def extract_text_from_image(image_path):
    reader = get_ocr_reader()
    results = reader.readtext(image_path)
    full_text = " ".join([d[1] for d in results])
    detections = [{"text": t, "confidence": round(float(c), 4), "position": {"top_left": [int(b[0][0]), int(b[0][1])], "bottom_right": [int(b[2][0]), int(b[2][1])]}} for b, t, c in results]
    return {"full_text": full_text, "detections": detections, "n_detections": len(detections), "avg_confidence": round(np.mean([d["confidence"] for d in detections]), 4) if detections else 0}

# ══════════════════════════════════════════════════════════════════════════════
# ETAPE 3: EXTRACTION D'INFORMATIONS + CONVERSION LETTRES→NOMBRE
# ══════════════════════════════════════════════════════════════════════════════

# Valeurs de base
UNITES = {"zero":0,"un":1,"une":1,"deux":2,"trois":3,"quatre":4,"cinq":5,"six":6,"sept":7,"huit":8,"neuf":9}
DIZAINES_SIMPLES = {"dix":10,"onze":11,"douze":12,"treize":13,"quatorze":14,"quinze":15,"seize":16}
DIZAINES = {"vingt":20,"trente":30,"quarante":40,"cinquante":50,"soixante":60}
MULTIPLICATEURS = {"cent":100,"cents":100,"mille":1000,"million":1000000,"millions":1000000}
MOTS_IGNORER = {"dirhams","dirham","dhs","dh","mad","cts","centimes","et","de","la","le"}

# Tous les mots-nombres valides
TOUS_MOTS_NOMBRES = {}
TOUS_MOTS_NOMBRES.update(UNITES)
TOUS_MOTS_NOMBRES.update(DIZAINES_SIMPLES)
TOUS_MOTS_NOMBRES.update(DIZAINES)
TOUS_MOTS_NOMBRES.update(MULTIPLICATEURS)


def lettres_vers_nombre(texte):
    """
    Convertit montant en lettres francaises → nombre.
    Gere correctement:
      'quatre-vingt mille' → 80000 (4*20*1000)
      'quatre-vingts' → 80
      'soixante-dix' → 70
      'soixante-quinze' → 75
      'trois mille sept cent cinquante six' → 3756
      'huit mille' → 8000
      'cinq cents' → 500
    """
    if not texte:
        return None

    texte = texte.lower().strip()
    # Remplacer les tirets par des espaces
    texte = texte.replace("-", " ")
    texte = re.sub(r'\s+', ' ', texte).strip()
    mots = texte.split()

    if not mots:
        return None

    # Filtrer les mots a ignorer
    mots_filtres = [m for m in mots if m not in MOTS_IGNORER]

    if not mots_filtres:
        return None

    try:
        total = 0
        current = 0
        i = 0

        while i < len(mots_filtres):
            mot = mots_filtres[i]

            # Cas special: "soixante dix/onze/.../dix-neuf" = 70+
            if mot == "soixante" and i + 1 < len(mots_filtres):
                next_mot = mots_filtres[i + 1]
                if next_mot in DIZAINES_SIMPLES:
                    current += 60 + DIZAINES_SIMPLES[next_mot]
                    i += 2
                    continue

            # Cas special: "quatre vingt(s)" = 80
            if mot == "quatre" and i + 1 < len(mots_filtres):
                next_mot = mots_filtres[i + 1]
                if next_mot in ("vingt", "vingts"):
                    current += 80
                    i += 2
                    # Verifier si suivi d'un nombre < 20 (quatre-vingt-dix = 90)
                    if i < len(mots_filtres):
                        after = mots_filtres[i]
                        if after in DIZAINES_SIMPLES:
                            current += DIZAINES_SIMPLES[after]
                            i += 1
                        elif after in UNITES:
                            current += UNITES[after]
                            i += 1
                    continue

            # Unite (0-9)
            if mot in UNITES:
                current += UNITES[mot]
                i += 1
                continue

            # Dizaines simples (10-16)
            if mot in DIZAINES_SIMPLES:
                current += DIZAINES_SIMPLES[mot]
                i += 1
                continue

            # Dizaines (20,30,40,50,60)
            if mot in DIZAINES:
                current += DIZAINES[mot]
                i += 1
                continue

            # Cent(s)
            if mot in ("cent", "cents"):
                if current == 0:
                    current = 1
                current *= 100
                i += 1
                continue

            # Mille
            if mot == "mille":
                if current == 0:
                    current = 1
                current *= 1000
                total += current
                current = 0
                i += 1
                continue

            # Million(s)
            if mot in ("million", "millions"):
                if current == 0:
                    current = 1
                current *= 1000000
                total += current
                current = 0
                i += 1
                continue

            # Mot non reconnu → ignorer
            i += 1

        total += current
        return float(total) if total > 0 else None

    except Exception:
        return None


def extraire_montant_chiffres(texte):
    """Extrait montant numerique. Ex: '#8.000,00#' → 8000.0"""
    patterns = [
        r'#\s*([\d.,\s]+)\s*#',
        r'(\d{1,3}(?:[.\s]\d{3})+(?:,\d{2})?)',
        r'(\d{1,3}(?:,\d{3})+(?:\.\d{2})?)',
        r'(\d+[,.]\d{2})\b',
        r'(\d{4,})',
    ]
    for pattern in patterns:
        match = re.search(pattern, texte)
        if match:
            s = match.group(1).replace(' ', '').replace('#', '')
            if '.' in s and ',' in s:
                s = s.replace('.','').replace(',','.')
            elif ',' in s:
                parts = s.split(',')
                if len(parts[-1]) == 2: s = s.replace(',','.')
                else: s = s.replace(',','')
            elif '.' in s:
                parts = s.split('.')
                if len(parts[-1]) != 2: s = s.replace('.','')
            try: return float(s)
            except: continue
    return None


def extraire_montant_lettres(texte):
    """Extrait le montant en lettres depuis le texte OCR du cheque."""
    patterns = [
        r'(?:somme\s+de|contre\s+ce\s+ch[eè]que)[:\s]*#?\s*(.+?)(?:#|\d{1,2}[/-])',
        r'(?:somme\s+de|contre\s+ce\s+ch[eè]que)[:\s]*#?\s*(.+?)(?:Payez|payez|l\'ordre|lordre|Payable)',
        r'#\s*([A-Za-zÀ-ü\s\-]+(?:mille|cent|cents|million)[A-Za-zÀ-ü\s\-]*)\s*#',
    ]
    for pattern in patterns:
        match = re.search(pattern, texte, re.IGNORECASE)
        if match:
            raw = match.group(1).strip().rstrip('#').strip()
            raw = re.sub(r'\([^)]*\)', '', raw)
            raw = re.sub(r'\s+', ' ', raw).strip()
            return raw

    # Fallback: chercher sequence de mots-nombres
    nombre_mots = set(TOUS_MOTS_NOMBRES.keys()) | {"et","vingts"}
    mots = texte.split()
    sequences = []
    current_seq = []
    for mot in mots:
        mot_clean = mot.lower().strip().replace("-"," ").replace(",","").replace("#","")
        sub_mots = mot_clean.split()
        for sm in sub_mots:
            if sm in nombre_mots:
                current_seq.append(sm)
            else:
                if len(current_seq) >= 3:
                    sequences.append(" ".join(current_seq))
                current_seq = []
    if len(current_seq) >= 3:
        sequences.append(" ".join(current_seq))
    if sequences:
        return max(sequences, key=len)
    return None


def extraire_date(texte):
    patterns = [r'(\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4})', r'(\d{1,2}\s+(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+\d{4})']
    for p in patterns:
        m = re.search(p, texte, re.IGNORECASE)
        if m: return m.group(0)
    return None


def extraire_nom(texte):
    patterns = [
        r"[àa]\s+l[''']ordre\s+de\s*[:\s]*#?\s*([A-ZÀ-Ü][A-Za-zÀ-ü\s]+?)(?:\s*#|\s*$|\s*Payable|\s*\n)",
        r"(?:payez\s+[aà]|b[eé]n[eé]ficiaire)\s*[:\s]*([A-ZÀ-Ü][a-zà-ü]+(?:\s+[A-ZÀ-Ü][a-zà-ü]+)*)",
        r"(?:Mr?\.?|Mme\.?|Mlle\.?|M\.)\s+([A-ZÀ-Ü][a-zà-ü]+(?:\s+[A-ZÀ-Ü][a-zà-ü]+)*)",
    ]
    for p in patterns:
        m = re.search(p, texte, re.IGNORECASE)
        if m:
            nom = m.group(1).strip().rstrip('#').strip()
            nom = re.sub(r'(?:La\s+somme\s+de|la\s+somme\s+de).*', '', nom).strip()
            if len(nom) > 2: return nom
    return None


def extraire_infos_cheque(ocr_result):
    texte = ocr_result["full_text"]
    montant_lettres_raw = extraire_montant_lettres(texte)
    montant_lettres_value = lettres_vers_nombre(montant_lettres_raw) if montant_lettres_raw else None
    return {
        "montant_chiffres": extraire_montant_chiffres(texte),
        "montant_lettres_raw": montant_lettres_raw,
        "montant_lettres_value": montant_lettres_value,
        "date": extraire_date(texte),
        "beneficiaire": extraire_nom(texte),
        "texte_complet": texte,
    }

# ══════════════════════════════════════════════════════════════════════════════
# ETAPE 4: VERIFICATION DE COHERENCE
# ══════════════════════════════════════════════════════════════════════════════

def verifier_coherence(infos_cheque, client_info=None):
    anomalies = []; checks = {}; risk_score = 0.0
    montant_c = infos_cheque.get("montant_chiffres")
    montant_l = infos_cheque.get("montant_lettres_value")
    if montant_c and montant_l:
        if abs(montant_c - montant_l) > 1:
            anomalies.append({"type":"MONTANT_INCOHERENT","severity":"CRITIQUE","detail":f"Chiffres ({montant_c} MAD) != Lettres ({montant_l} MAD)"})
            risk_score += 0.4; checks["montant_match"] = False
        else: checks["montant_match"] = True
    else: checks["montant_match"] = None
    if client_info and client_info.get("nom"):
        nom_cheque = infos_cheque.get("beneficiaire","")
        nom_client = client_info["nom"]
        if nom_cheque and nom_client:
            match = nom_client.lower() in nom_cheque.lower() or nom_cheque.lower() in nom_client.lower()
            if not match:
                anomalies.append({"type":"NOM_INCOHERENT","severity":"ELEVEE","detail":f"Nom cheque ({nom_cheque}) != Nom client ({nom_client})"})
                risk_score += 0.3
            checks["nom_match"] = match
        else: checks["nom_match"] = None
    date_str = infos_cheque.get("date")
    if date_str:
        try:
            date_cheque = None
            for fmt in ("%d/%m/%Y","%d-%m-%Y","%d.%m.%Y"):
                try: date_cheque = datetime.strptime(date_str, fmt); break
                except: continue
            if date_cheque:
                if date_cheque > datetime.now():
                    anomalies.append({"type":"DATE_FUTURE","severity":"MOYENNE","detail":f"Date future: {date_str}"}); risk_score += 0.1; checks["date_valid"] = False
                elif (datetime.now() - date_cheque).days > 365:
                    anomalies.append({"type":"DATE_ANCIENNE","severity":"MOYENNE","detail":f"Plus d'un an: {date_str}"}); risk_score += 0.1; checks["date_valid"] = False
                else: checks["date_valid"] = True
        except: checks["date_valid"] = None
    montant = montant_c or montant_l
    if montant:
        if montant > 1000000:
            anomalies.append({"type":"MONTANT_ELEVE","severity":"ELEVEE","detail":f"Montant eleve: {montant} MAD"}); risk_score += 0.2
        checks["montant_raisonnable"] = montant <= 1000000
    risk_score = min(risk_score, 1.0)
    return {"anomalies": anomalies, "n_anomalies": len(anomalies), "checks": checks, "risk_score": round(risk_score, 4), "is_suspicious": risk_score >= 0.3, "verdict": "SUSPECT" if risk_score >= 0.3 else "COHERENT"}

# ══════════════════════════════════════════════════════════════════════════════
# PIPELINE COMPLET
# ══════════════════════════════════════════════════════════════════════════════

def analyze_cheque_complete(image_path, client_info=None):
    import time; start = time.time()
    result = {"etape_1_falsification": None, "etape_2_ocr": None, "etape_3_infos": None, "etape_4_coherence": None, "decision_finale": None, "latency_ms": None}
    logger.info(f"Analyse falsification: {image_path}")
    forgery = analyze_forgery(image_path)
    result["etape_1_falsification"] = forgery
    if forgery["is_forged"]:
        result["decision_finale"] = {"decision":"fraude_cheque","raison":f"Document falsifie - {forgery['raison']}","risk_level":"CRITIQUE","message":"CHEQUE FALSIFIE - Document manipule detecte par analyse ELA"}
        result["latency_ms"] = round((time.time() - start) * 1000, 2)
        return result
    logger.info("Extraction OCR (EasyOCR CRNN)...")
    ocr_result = extract_text_from_image(image_path)
    result["etape_2_ocr"] = {"n_detections": ocr_result["n_detections"], "avg_confidence": ocr_result["avg_confidence"], "full_text": ocr_result["full_text"]}
    infos = extraire_infos_cheque(ocr_result)
    result["etape_3_infos"] = infos
    coherence = verifier_coherence(infos, client_info)
    result["etape_4_coherence"] = coherence
    if coherence["is_suspicious"]:
        result["decision_finale"] = {"decision":"fraude_cheque","raison":f"Incoherences: {', '.join([a['detail'] for a in coherence['anomalies']])}","risk_level":"ELEVEE","message":f"CHEQUE SUSPECT - {coherence['n_anomalies']} anomalie(s)"}
    else:
        result["decision_finale"] = {"decision":"cheque_valide","raison":"Document authentique + donnees coherentes","risk_level":"FAIBLE","message":"CHEQUE VALIDE - Aucune anomalie detectee"}
    result["latency_ms"] = round((time.time() - start) * 1000, 2)
    return result