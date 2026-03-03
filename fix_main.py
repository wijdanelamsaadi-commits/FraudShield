with open('api/main.py', encoding='utf-8') as f:
    content = f.read()

old = 'anomalies = result.get("etape_4_coherence", {}).get("anomalies", [])'
new = 'coherence = result.get("etape_4_coherence") or {}\n        anomalies = coherence.get("anomalies", [])'

content = content.replace(old, new)

with open('api/main.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("Fixed!")
