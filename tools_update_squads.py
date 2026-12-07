#!/usr/bin/env python3
"""
Generate upgraded squads98.json and src/squads.js for STRIKER '98:
- Replaces Saudi Arabia (ksa) with Egypt (egy) — 1998 Africa Cup of Nations Champions
  (Coach Mahmoud El-Gohary, Final XI vs South Africa 2-0 on 28 Feb 1998 in Ouagadougou:
   1 Nader El-Sayed, 5 Samir Kamouna, 4 Hany Ramzy, 2 Abdel-Zaher El-Saqqa, 6 Medhat Abdel-Hady,
   8 Yasser Radwan, 14 Hazem Emam, 17 Ahmed Hassan, 3 Mohamed Emara, 20 Tarek Mostafa, 9 Hossam Hassan (c)).
- Adds away kits (`awayShirt`, `awayShorts`, `awaySocks`, `gk2`) for every team (IFAB Law 4 kit clash fix).
- Adds per-player `eye` colour (0..5), `cap` flag, and realistic per-player ratings (`spd`, `pow`, `tec`, `def`, `gk` 60..97)
  plus authentic iconic looks (Ronaldo buzz/bald, Roberto Carlos bald, Barthez bald, Davids dreads, Valderrama/Batistuta long,
  Baggio ponytail, Hossam Hassan short dark, Hazem Emam curly/wavy, Taribo West braids, etc.).
- Exports `egypt_1998_names.tsv` for commentary manifest.
"""
import hashlib
import json
import os
import re

WORK = "/home/antigravity/striker98_work"

with open(os.path.join(WORK, "src/squads.js"), "r", encoding="utf-8") as f:
    raw_js = f.read()

m = re.search(r"g\.WE_SQUADS\s*=\s*(\[.*\])\s*;", raw_js, re.S)
teams = json.loads(m.group(1))

with open(os.path.join(WORK, "squads98.json"), "r", encoding="utf-8") as f:
    sq98 = json.load(f)

# Historical 1998 AFCON Champions Egypt 22-man squad (Burkina Faso 1998, Coach: Mahmoud El-Gohary)
# Ordered so the starting 11 picked by buildTeams (GK + 4 DF + 4 MF + 2 FW) matches the Final XI!
EGYPT_SQUAD = [
    # Starting XI from 28 Feb 1998 Final: South Africa 0-2 Egypt (A. Hassan 5', T. Mostafa 13')
    {"n": 1,  "name": "Nader El-Sayed",        "disp": "El-Sayed",     "ar": "نادر السيد",      "pos": "GK", "h": 187, "b": 1, "sk": 2, "hr": 2, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 84},
    {"n": 4,  "name": "Hany Ramzy",            "disp": "Ramzy",        "ar": "هاني رمزي",       "pos": "DF", "h": 185, "b": 1, "sk": 2, "hr": 2, "hc": 1, "bd": 0, "eye": 1, "cap": False, "ovr": 85},
    {"n": 5,  "name": "Samir Kamouna",         "disp": "Kamouna",      "ar": "سمير كمونة",      "pos": "DF", "h": 184, "b": 1, "sk": 3, "hr": 2, "hc": 0, "bd": 1, "eye": 0, "cap": False, "ovr": 81},
    {"n": 2,  "name": "Abdel-Zaher El-Saqqa",  "disp": "El-Saqqa",     "ar": "عبد الظاهر السقا", "pos": "DF", "h": 182, "b": 1, "sk": 2, "hr": 1, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 82},
    {"n": 6,  "name": "Medhat Abdel-Hady",     "disp": "Abdel-Hady",   "ar": "مدحت عبد الهادي",  "pos": "DF", "h": 183, "b": 2, "sk": 3, "hr": 1, "hc": 0, "bd": 1, "eye": 0, "cap": False, "ovr": 81},
    {"n": 8,  "name": "Yasser Radwan",         "disp": "Radwan",       "ar": "ياسر رضوان",      "pos": "MF", "h": 177, "b": 1, "sk": 3, "hr": 2, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 82},
    {"n": 14, "name": "Hazem Emam",            "disp": "Hazem Emam",   "ar": "حازم إمام",       "pos": "MF", "h": 178, "b": 0, "sk": 2, "hr": 3, "hc": 1, "bd": 0, "eye": 1, "cap": False, "ovr": 87},
    {"n": 17, "name": "Ahmed Hassan",          "disp": "Ahmed Hassan", "ar": "أحمد حسن",        "pos": "MF", "h": 175, "b": 1, "sk": 3, "hr": 2, "hc": 0, "bd": 1, "eye": 0, "cap": False, "ovr": 86},
    {"n": 3,  "name": "Mohamed Emara",         "disp": "Emara",        "ar": "محمد عمارة",      "pos": "MF", "h": 178, "b": 1, "sk": 2, "hr": 2, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 81},
    {"n": 20, "name": "Tarek Mostafa",         "disp": "Mostafa",      "ar": "طارق مصطفى",      "pos": "FW", "h": 176, "b": 1, "sk": 2, "hr": 2, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 83},
    {"n": 9,  "name": "Hossam Hassan",         "disp": "Hossam Hassan","ar": "حسام حسن",        "pos": "FW", "h": 178, "b": 1, "sk": 3, "hr": 1, "hc": 0, "bd": 0, "eye": 0, "cap": True,  "ovr": 89},
    # Remaining 11 tournament squad members (AFCON 1998 official 22-man roster)
    {"n": 16, "name": "Essam El-Hadary",       "disp": "El-Hadary",    "ar": "عصام الحضري",     "pos": "GK", "h": 188, "b": 2, "sk": 2, "hr": 2, "hc": 0, "bd": 1, "eye": 0, "cap": False, "ovr": 85},
    {"n": 7,  "name": "Mohamed Youssef",       "disp": "Youssef",      "ar": "محمد يوسف",       "pos": "DF", "h": 181, "b": 1, "sk": 3, "hr": 1, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 78},
    {"n": 19, "name": "Sami El-Sheshini",      "disp": "El-Sheshini",  "ar": "سامي الشيشيني",    "pos": "DF", "h": 182, "b": 1, "sk": 2, "hr": 2, "hc": 1, "bd": 0, "eye": 0, "cap": False, "ovr": 78},
    {"n": 15, "name": "Amr Fahim",             "disp": "Fahim",        "ar": "عمرو فهيم",       "pos": "DF", "h": 184, "b": 2, "sk": 3, "hr": 1, "hc": 0, "bd": 1, "eye": 0, "cap": False, "ovr": 77},
    {"n": 10, "name": "Abdel Sattar Sabry",    "disp": "Sabry",        "ar": "عبد الستار صبري",  "pos": "MF", "h": 173, "b": 0, "sk": 3, "hr": 3, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 84},
    {"n": 11, "name": "Yasser Rayyan",         "disp": "Rayyan",       "ar": "ياسر ريان",       "pos": "MF", "h": 174, "b": 0, "sk": 2, "hr": 2, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 80},
    {"n": 12, "name": "Hady Khashaba",         "disp": "Khashaba",     "ar": "هادي خشبة",       "pos": "MF", "h": 180, "b": 1, "sk": 2, "hr": 2, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 81},
    {"n": 13, "name": "Walid Salah El-Din",    "disp": "Walid Salah",  "ar": "وليد صلاح الدين",  "pos": "FW", "h": 175, "b": 0, "sk": 2, "hr": 2, "hc": 0, "bd": 0, "eye": 1, "cap": False, "ovr": 81},
    {"n": 18, "name": "Mohamed Abdelnasser",   "disp": "Abdelnasser",  "ar": "محمد عبد الناصر",  "pos": "FW", "h": 179, "b": 1, "sk": 3, "hr": 1, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 76},
    {"n": 21, "name": "Osama Nabih",           "disp": "Nabih",        "ar": "أسامة نبيه",      "pos": "FW", "h": 180, "b": 1, "sk": 2, "hr": 2, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 78},
    {"n": 22, "name": "Ahmed Saber",           "disp": "Saber",        "ar": "أحمد صابر",       "pos": "GK", "h": 186, "b": 1, "sk": 3, "hr": 1, "hc": 0, "bd": 0, "eye": 0, "cap": False, "ovr": 76},
]

AWAY_KITS = {
    "bra": ("#1b4fa0", "#ffffff", "#ffffff", "#1b4fa0", "#2e7d32"),
    "arg": ("#16264c", "#7fb3e8", "#ffffff", "#16264c", "#f9a825"),
    "fra": ("#ffffff", "#1c3f94", "#1c3f94", "#ffffff", "#fdd835"),
    "ita": ("#ffffff", "#1a4fa0", "#1a4fa0", "#ffffff", "#455a64"),
    "ger": ("#1b6e44", "#ffffff", "#ffffff", "#1b6e44", "#c62828"),
    "eng": ("#c62828", "#ffffff", "#ffffff", "#c62828", "#283593"),
    "ned": ("#ffffff", "#f26a1b", "#1c3f94", "#ffffff", "#2e7d32"),
    "esp": ("#ffffff", "#1c3f94", "#ffffff", "#ffffff", "#f9a825"),
    "jpn": ("#ffffff", "#1a3f9e", "#1a3f9e", "#ffffff", "#2e7d32"),
    "kor": ("#ffffff", "#1a237e", "#ffffff", "#1a237e", "#2e7d32"),
    "mex": ("#ffffff", "#1b5e20", "#c62828", "#ffffff", "#1e88e5"),
    "nga": ("#ffffff", "#1b5e20", "#ffffff", "#1b5e20", "#6a1b9a"),
    "cmr": ("#fdd835", "#1b5e20", "#1b5e20", "#c62828", "#37474f"),
    "egy": ("#ffffff", "#1b5e20", "#111111", "#ffffff", "#f9a825"),
    "cro": ("#1a3f9e", "#d42020", "#ffffff", "#1a3f9e", "#f9a825"),
    "rou": ("#c62828", "#f9d616", "#1a3f9e", "#c62828", "#2e7d32"),
}

TEAM_BASE_OVR = {
    "bra": 91, "fra": 90, "ita": 88, "arg": 88, "ned": 88, "ger": 86,
    "eng": 85, "cro": 85, "esp": 84, "nga": 83, "egy": 82, "rou": 82,
    "mex": 80, "cmr": 79, "jpn": 76, "kor": 76,
}

# Iconic 1998 player overrides: (height_cm, build, skin 0..6, hairStyle 0..7, hairCol 0..6, beard 0..1, eye 0..5, ovr)
# Hair styles: 0=bald, 1=buzz, 2=short, 3=wavy/curly, 4=afro, 5=long, 6=ponytail, 7=dreads/braids
# Hair colors: 0=jet black, 1=dark brown, 2=chestnut, 3=light brown, 4=blonde, 5=bleached/silver, 6=auburn/red
ICONIC = {
    "Ronaldo": (183, 1, 3, 0, 0, 0, 0, 96),
    "Roberto Carlos": (168, 2, 4, 0, 0, 0, 0, 92),
    "Rivaldo": (186, 1, 3, 2, 1, 0, 0, 93),
    "Cafu": (176, 1, 4, 1, 0, 0, 0, 90),
    "Dunga": (177, 1, 2, 2, 2, 0, 1, 88),
    "Cláudio Taffarel": (182, 1, 1, 1, 2, 0, 2, 88),
    "Denílson": (177, 0, 4, 1, 0, 0, 0, 87),
    "Bebeto": (178, 0, 2, 2, 1, 0, 0, 88),
    "Gabriel Batistuta": (185, 2, 1, 5, 3, 1, 1, 94),
    "Ariel Ortega": (170, 0, 2, 3, 0, 0, 0, 89),
    "Juan Sebastián Verón": (186, 1, 1, 0, 1, 1, 0, 89),
    "Javier Zanetti": (178, 1, 1, 2, 0, 0, 0, 90),
    "Diego Simeone": (180, 1, 2, 2, 0, 0, 0, 88),
    "Claudio López": (178, 0, 1, 2, 2, 0, 2, 87),
    "Hernán Crespo": (184, 1, 1, 5, 1, 0, 0, 88),
    "Zinedine Zidane": (185, 1, 1, 1, 0, 0, 1, 95),
    "Fabien Barthez": (180, 1, 0, 0, 1, 1, 2, 89),
    "Thierry Henry": (188, 0, 5, 1, 0, 0, 0, 89),
    "Lilian Thuram": (182, 2, 6, 1, 0, 0, 0, 91),
    "Marcel Desailly": (185, 2, 6, 1, 0, 0, 0, 91),
    "Laurent Blanc": (192, 1, 0, 2, 2, 0, 2, 90),
    "Didier Deschamps": (174, 1, 0, 2, 3, 0, 2, 88),
    "Emmanuel Petit": (185, 1, 0, 6, 4, 0, 2, 88),
    "Patrick Vieira": (192, 1, 6, 1, 0, 0, 0, 89),
    "Roberto Baggio": (174, 0, 1, 6, 0, 1, 1, 92),
    "Alessandro Del Piero": (174, 1, 1, 3, 1, 0, 1, 91),
    "Paolo Maldini": (186, 1, 1, 5, 1, 0, 2, 94),
    "Fabio Cannavaro": (176, 2, 1, 2, 0, 0, 1, 90),
    "Alessandro Nesta": (187, 1, 1, 5, 0, 0, 0, 90),
    "Christian Vieri": (185, 2, 1, 2, 1, 0, 0, 91),
    "Gianluigi Buffon": (192, 1, 0, 2, 1, 0, 2, 89),
    "Jürgen Klinsmann": (181, 1, 0, 3, 4, 0, 2, 90),
    "Oliver Bierhoff": (191, 2, 0, 2, 1, 0, 1, 89),
    "Lothar Matthäus": (174, 1, 0, 2, 1, 0, 1, 89),
    "Oliver Kahn": (188, 2, 0, 3, 4, 0, 2, 91),
    "Alan Shearer": (183, 2, 0, 1, 3, 0, 2, 91),
    "Michael Owen": (173, 0, 0, 2, 1, 0, 1, 89),
    "David Beckham": (183, 1, 0, 5, 4, 0, 2, 89),
    "David Seaman": (193, 2, 0, 6, 1, 1, 1, 88),
    "Paul Scholes": (168, 1, 0, 2, 6, 0, 2, 88),
    "Sol Campbell": (188, 2, 5, 1, 0, 0, 0, 88),
    "Dennis Bergkamp": (183, 1, 0, 2, 4, 0, 2, 93),
    "Edgar Davids": (169, 1, 5, 7, 0, 0, 0, 90),
    "Patrick Kluivert": (188, 1, 5, 1, 0, 0, 0, 89),
    "Clarence Seedorf": (176, 2, 5, 7, 0, 0, 0, 89),
    "Jaap Stam": (191, 2, 0, 0, 1, 0, 2, 91),
    "Edwin van der Sar": (197, 0, 0, 2, 3, 0, 2, 90),
    "Marc Overmars": (173, 0, 0, 2, 3, 0, 2, 89),
    "Raúl": (180, 0, 1, 2, 0, 0, 0, 90),
    "Fernando Hierro": (187, 2, 1, 2, 1, 0, 0, 89),
    "Luis Enrique": (180, 1, 2, 2, 0, 0, 0, 88),
    "Hidetoshi Nakata": (175, 1, 1, 2, 6, 0, 0, 85),
    "Yoshikatsu Kawaguchi": (180, 1, 1, 3, 0, 0, 0, 80),
    "Hong Myung-bo": (181, 1, 1, 2, 0, 0, 0, 82),
    "Jorge Campos": (170, 1, 2, 3, 0, 0, 0, 84),
    "Luis Hernández": (175, 0, 2, 5, 4, 0, 0, 85),
    "Cuauhtémoc Blanco": (177, 1, 2, 1, 0, 0, 0, 85),
    "Jay-Jay Okocha": (173, 1, 5, 1, 0, 0, 0, 89),
    "Nwankwo Kanu": (197, 0, 6, 7, 0, 0, 0, 87),
    "Taribo West": (186, 2, 6, 7, 5, 0, 0, 85),
    "Tijani Babangida": (169, 0, 6, 1, 0, 0, 0, 85),
    "Sunday Oliseh": (183, 1, 6, 1, 0, 0, 0, 85),
    "Patrick Mboma": (185, 2, 6, 1, 0, 0, 0, 85),
    "Rigobert Song": (183, 2, 6, 7, 4, 1, 0, 85),
    "Samuel Eto'o": (180, 0, 6, 1, 0, 0, 0, 83),
    "Davor Šuker": (183, 1, 0, 2, 1, 0, 1, 91),
    "Zvonimir Boban": (183, 1, 0, 2, 1, 1, 1, 89),
    "Robert Prosinečki": (182, 1, 0, 3, 4, 1, 2, 88),
    "Robert Jarni": (181, 0, 0, 2, 1, 0, 1, 86),
    "Slaven Bilić": (189, 2, 0, 2, 1, 1, 1, 86),
    "Gheorghe Hagi": (172, 1, 0, 5, 5, 0, 1, 91),
    "Gheorghe Popescu": (188, 1, 0, 5, 5, 0, 1, 87),
    "Dan Petrescu": (177, 1, 0, 5, 5, 0, 1, 85),
    "Adrian Ilie": (179, 0, 0, 5, 5, 0, 0, 86),
    "Viorel Moldovan": (182, 2, 0, 5, 5, 0, 0, 84),
}

def det_hash(s):
    return int(hashlib.md5(s.encode("utf-8")).hexdigest()[:8], 16)

def compute_stats(pos, ovr, h_str, build):
    hh = det_hash(h_str)
    j1 = (hh % 7) - 3
    j2 = ((hh >> 3) % 7) - 3
    j3 = ((hh >> 6) % 7) - 3
    j4 = ((hh >> 9) % 7) - 3
    clamp = lambda v: max(55, min(98, int(round(v))))
    if pos == "GK":
        return {
            "spd": clamp(ovr - 12 + j1),
            "pow": clamp(ovr - 2 + j2),
            "tec": clamp(ovr - 10 + j3),
            "def": clamp(ovr + 2 + j4),
            "gk":  clamp(ovr + 3),
        }
    elif pos == "DF":
        return {
            "spd": clamp(ovr - 2 + j1 - (2 if build == 2 else 0)),
            "pow": clamp(ovr + 1 + j2 + (3 if build == 2 else 0)),
            "tec": clamp(ovr - 5 + j3),
            "def": clamp(ovr + 4 + j4),
            "gk":  40,
        }
    elif pos == "MF":
        return {
            "spd": clamp(ovr + 1 + j1 + (2 if build == 0 else 0)),
            "pow": clamp(ovr - 2 + j2),
            "tec": clamp(ovr + 4 + j3),
            "def": clamp(ovr - 3 + j4),
            "gk":  40,
        }
    else:  # FW
        return {
            "spd": clamp(ovr + 3 + j1 + (3 if build == 0 else 0)),
            "pow": clamp(ovr + 3 + j2 + (3 if build == 2 else 0)),
            "tec": clamp(ovr + 2 + j3),
            "def": clamp(ovr - 18 + j4),
            "gk":  40,
        }

# Update squads98.json: replace Saudi Arabia with Egypt
new_sq98 = {}
for k, v in sq98.items():
    if k == "Saudi Arabia":
        new_sq98["Egypt"] = {
            "source": "1998 Africa Cup of Nations Champions (Burkina Faso, 28 Feb 1998 Final: South Africa 0-2 Egypt, Coach Mahmoud El-Gohary)",
            "players": [{"n": p["n"], "pos": p["pos"], "name": p["name"], "cap": p["cap"]} for p in EGYPT_SQUAD]
        }
    else:
        new_sq98[k] = v

with open(os.path.join(WORK, "squads98.json"), "w", encoding="utf-8") as f:
    json.dump(new_sq98, f, ensure_ascii=False, indent=2)

# Build updated WE_SQUADS
new_teams = []
for t in teams:
    if t["id"] == "ksa":
        t = {
            "id": "egy",
            "name": "EGYPT",
            "nameAr": "مصر",
            "abbr": "EGY",
            "shirt": "#c8102e",
            "shirt2": "#ffffff",
            "shorts": "#ffffff",
            "socks": "#111111",
            "gk": "#2e7d32",
            "crowd": "#8a1524",
            "squad": []
        }
        for i, ep in enumerate(EGYPT_SQUAD):
            st = compute_stats(ep["pos"], ep["ovr"], ep["name"], ep["b"])
            t["squad"].append({
                "n": ep["n"],
                "name": ep["name"],
                "disp": ep["disp"],
                "ar": ep["ar"],
                "pos": ep["pos"],
                "h": ep["h"],
                "b": ep["b"],
                "sk": ep["sk"],
                "hr": ep["hr"],
                "hc": ep["hc"],
                "bd": ep["bd"],
                "eye": ep["eye"],
                "f": i % 5,
                "cap": ep["cap"],
                "ovr": ep["ovr"],
                **st
            })
    else:
        tid = t["id"]
        base_ovr = TEAM_BASE_OVR.get(tid, 80)
        # Find captain from squads98.json if present
        cap_names = set()
        for country_data in new_sq98.values():
            for cp in country_data.get("players", []):
                if cp.get("cap"):
                    cap_names.add(cp["name"])
        has_cap = False
        for idx, p in enumerate(t["squad"]):
            hh = det_hash(tid + ":" + p["name"])
            # Diversify hair style across 0..7 and eye color across 0..5
            p["hr"] = (p.get("hr", 2) + (hh % 3)) % 8
            # Keep East Asian squads realistic on natural hair/eye unless overridden
            if tid in ("jpn", "kor"):
                p["sk"] = hh % 2
                p["hc"] = 0 if (hh % 5 != 0) else 1
                p["hr"] = [1, 2, 2, 3, 5][hh % 5]
                p["eye"] = 0 if (hh % 4 != 0) else 1
            elif tid in ("nga", "cmr"):
                p["sk"] = 5 + (hh % 2)
                p["hc"] = 0 if (hh % 6 != 0) else 1
                p["hr"] = [0, 1, 1, 2, 4, 7][hh % 6]
                p["eye"] = 0
            elif tid in ("ger", "eng", "ned", "cro", "rou"):
                p["eye"] = [1, 2, 3, 4, 0, 2][hh % 6]
                # Note: Romania 1998 squad famously bleached their hair blonde!
                if tid == "rou" and idx < 15:
                    p["hc"] = 4
            else:
                p["eye"] = [0, 1, 1, 2, 3, 0][hh % 6]

            ovr = base_ovr - (0 if idx < 11 else 3) + ((hh % 5) - 2)
            if p["name"] in ICONIC:
                ih, ib, isk, ihr, ihc, ibd, ieye, iovr = ICONIC[p["name"]]
                p["h"], p["b"], p["sk"], p["hr"], p["hc"], p["bd"], p["eye"], ovr = ih, ib, isk, ihr, ihc, ibd, ieye, iovr

            p["cap"] = p["name"] in cap_names
            if p["cap"]:
                has_cap = True
            p["ovr"] = max(68, min(97, ovr))
            p.update(compute_stats(p["pos"], p["ovr"], p["name"], p["b"]))
        if not has_cap and t["squad"]:
            t["squad"][0]["cap"] = True

    ak = AWAY_KITS[t["id"]]
    t["awayShirt"], t["awayShirt2"], t["awayShorts"], t["awaySocks"], t["gk2"] = ak
    new_teams.append(t)

out_js = (
    "/* STRIKER '98 squad data - 1998 World Cup + 1998 AFCON Champion Egypt, 16 nations.\n"
    "   Real player names from 1998; faces, kits, away kits, ratings, and crests are original designs. */\n"
    "(function(g){ g.WE_SQUADS = "
    + json.dumps(new_teams, ensure_ascii=False, separators=(",", ":"))
    + "; })(typeof window !== 'undefined' ? window : globalThis);\n"
)
with open(os.path.join(WORK, "src/squads.js"), "w", encoding="utf-8") as f:
    f.write(out_js)

# Write Egypt 1998 TSV for commentary recording/generation
with open(os.path.join(WORK, "egypt_1998_names.tsv"), "w", encoding="utf-8") as f:
    f.write("number\tslug\tenglish_name\tarabic_name\tposition\tfinal_xi\n")
    for idx, ep in enumerate(EGYPT_SQUAD):
        slug = re.sub(r"[^a-z0-9]+", "_", ep["disp"].lower()).strip("_")
        f.write(f"{ep['n']}\tname_{slug}\t{ep['name']}\t{ep['ar']}\t{ep['pos']}\t{'YES' if idx < 11 else 'SUB'}\n")

print("Updated squads98.json & src/squads.js:", len(new_teams), "teams,", sum(len(t["squad"]) for t in new_teams), "players")
