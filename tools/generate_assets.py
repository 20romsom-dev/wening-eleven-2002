#!/usr/bin/env python3
"""
Deterministic clean-room asset generator for Touchline '98 | خط التماس 98.
Generates:
  - data/teams_default.json (18 fictional teams x 23 players = 414 players)
  - data/pronunciation_lexicon.json (ja kana + ar_eg phonetics)
  - assets/textures/* (64-256px retro pitch, ball, crowd, adboards, flags, zone maps)
  - icon.png + assets/textures/ui/android_icon_*.png
  - assets/audio/sfx/*.wav (procedural synthesis)
  - assets/audio/crowd/*.ogg & assets/audio/music/*.ogg (procedural synthesis)
  - assets/audio/commentary/{ja,ar_eg}/* (offline espeak-ng + broadcast EQ/reverb)
"""

import json
import math
import os
import random
import struct
import subprocess
import tempfile
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
TEX_DIR = ROOT / "assets" / "textures"
AUDIO_DIR = ROOT / "assets" / "audio"

# ---------------------------------------------------------------------------
# 1. Fictional Surnames Pool (120 distinct surnames with EN, AR, JA + Phonetics)
# ---------------------------------------------------------------------------
SURNAME_POOLS = {
    "EURO_WEST": [
        ("Delacroix", "ديلاكروا", "デラクロワ", "ディラクロワ", "dɪlakruˈwa", "ديلاكروا"),
        ("Bellerose", "بيلروز", "ベルローズ", "ベルローズ", "belroːz", "بيلروز"),
        ("Marchand", "مارشان", "マルシャン", "マルシャン", "maruɕaɴ", "مارشان"),
        ("Valmont", "فالمون", "ヴァルモン", "バルモン", "barumoɴ", "فالمون"),
        ("Rocher", "روشيه", "ロシェ", "ロシェ", "roɕe", "روشيه"),
        ("Moretti", "موريتي", "モレッティ", "モレッティ", "moretti", "موريتّي"),
        ("Bellini", "بيليني", "ベリーニ", "ベリーニ", "beriːni", "بيليني"),
        ("Conti", "كونتي", "コンティ", "コンティ", "konti", "كونتي"),
        ("Ferraro", "فيرارو", "フェラーロ", "フェラーロ", "feraːro", "فيرارو"),
        ("Rinaldi", "رينالدي", "リナルディ", "リナルディ", "rinarudi", "رينالدي"),
        ("Brenner", "برينر", "ブレンナー", "ブレンナー", "burennaː", "برينر"),
        ("Keller", "كيلر", "ケラー", "ケラー", "keraː", "كيلر"),
        ("Vogler", "فوغلر", "フォーグラー", "フォーグラー", "foːguraː", "فوجلر"),
        ("Hartmann", "هارتمان", "ハルトマン", "ハルトマン", "harutomaɴ", "هارتمان"),
        ("Bauer", "باور", "バウアー", "バウアー", "bauaː", "باور"),
        ("Ashford", "أشفورد", "アシュフォード", "アシュフォード", "aɕuɸoːdo", "آشفورد"),
        ("Hawkins", "هوكينز", "ホーキンス", "ホーキンス", "hoːkiɴsu", "هوكينز"),
        ("Mercer", "ميرسر", "マーサー", "マーサー", "maːsaː", "ميرسر"),
        ("Bramwell", "برامويل", "ブラムウェル", "ブラムウェル", "buramuweru", "برامويل"),
        ("Sterling", "ستيرلينغ", "スターリング", "スターリング", "sutaːriɴgu", "ستيرلينج"),
        ("Vermeer", "فيرمير", "フェルメール", "フェルメール", "ferumeːru", "فيرمير"),
        ("DeVries", "دي فريس", "デ・フリース", "デフリース", "deɸuriːsu", "دي فريس"),
        ("Janssen", "يانسن", "ヤンセン", "ヤンセン", "jaɴseɴ", "يانسن"),
        ("Bakker", "باكر", "バッカー", "バッカー", "bakkaː", "باكر"),
        ("Lindqvist", "ليندكفيست", "リンドクヴィスト", "リンドクビスト", "riɴdokubisuto", "ليندكفيست"),
        ("Solberg", "سولبيرغ", "ソルベルグ", "ソルベルグ", "soruberugu", "سولبيرج"),
        ("Novak", "نوفاك", "ノヴァク", "ノバク", "nobaku", "نوفاك"),
        ("Kovac", "كوفاتش", "コヴァチ", "コバチ", "kobachi", "كوفاتش"),
        ("Radovic", "رادوفيتش", "ラドヴィッチ", "ラドビッチ", "radobicchi", "رادوفيتش"),
        ("Petrescu", "بيتريسكو", "ペトレスク", "ペトレスク", "petoresuku", "بيتريسكو"),
    ],
    "LATAM": [
        ("Santana", "سانتانا", "サンタナ", "サンタナ", "saɴtana", "سانتانا"),
        ("Ribeiro", "ريبيرو", "リベイロ", "リベイロ", "ribeiro", "ريبيرو"),
        ("Cardoso", "كاردوسو", "カルドーゾ", "カルドーゾ", "karudoːzo", "كاردوزو"),
        ("Teixeira", "تيشيرا", "テイシェイラ", "テイシェイラ", "teiɕeira", "تيشيرا"),
        ("Mendes", "مينديز", "メンデス", "メンデス", "meɴdesu", "مينديز"),
        ("Nogueira", "نوغيرا", "ノゲイラ", "ノゲイラ", "nogeira", "نوجيرا"),
        ("Batista", "باتيستا", "バティスタ", "バティスタ", "batisuta", "باتيستا"),
        ("Mendoza", "ميندوزا", "メンドーサ", "メンドーサ", "meɴdoːsa", "ميندوزا"),
        ("Valdez", "فالديز", "バルデス", "バルデス", "barudesu", "فالديز"),
        ("Cabrera", "كابريرا", "カブレラ", "カブレラ", "kaburera", "كابريرا"),
        ("Paredes", "باريديس", "パレデス", "パレデス", "paredesu", "باريديس"),
        ("Salazar", "سالازار", "サラザール", "サラザール", "sarazaːru", "سالازار"),
        ("Rojas", "روخاس", "ロハス", "ロハス", "rohasu", "روخاس"),
        ("Ibarra", "إيبارا", "イバーラ", "イバーラ", "ibaːra", "إيبارا"),
        ("Vargas", "فارغاس", "バルガス", "バルガス", "barugasu", "فارجاس"),
        ("Quintero", "كينتيرو", "キンテロ", "キンテロ", "kiɴtero", "كينتيرو"),
        ("Montoya", "مونتويا", "モントージャ", "モントーヤ", "moɴtoːja", "مونتويا"),
        ("Guerrero", "غيريرو", "ゲレーロ", "ゲレーロ", "gereːro", "جيريرو"),
        ("Fuentes", "فوينتيس", "フエンテス", "フエンテス", "ɸueɴtesu", "فوينتيس"),
        ("Zavala", "زافالا", "サバラ", "サバラ", "sabara", "زافالا"),
        ("Almeida", "ألميدا", "アルメイダ", "アルメイダ", "arumeida", "ألميدا"),
        ("Bastos", "باستوس", "バストス", "バストス", "basutosu", "باستوس"),
        ("Cavalcanti", "كافالكانتي", "カヴァルカンティ", "カバルカンティ", "kabarukaɴti", "كافالكانتي"),
        ("Ferreira", "فيريرا", "フェレイラ", "フェレイラ", "fereira", "فيريرا"),
        ("Lagos", "لاغوس", "ラゴス", "ラゴス", "ragosu", "لاجوس"),
    ],
    "AFRICA_MENA": [
        ("Mansour", "منصور", "マンスール", "マンスール", "maɴsuːru", "مَنصور"),
        ("El-Sayed", "السيد", "エルサイード", "エルサイード", "erusaiːdo", "السَيّد"),
        ("Haddad", "حداد", "ハダド", "ハダド", "hadado", "حَدّاد"),
        ("Tarek", "طارق", "タレク", "タレク", "tareku", "طارِق"),
        ("Gaber", "جابر", "ガーベル", "ガーベル", "gaːberu", "جابِر"),
        ("Nabil", "نبيل", "ナビル", "ナビル", "nabiru", "نَبيل"),
        ("Zaki", "زكي", "ザキ", "ザキ", "zaki", "زَكي"),
        ("Bennani", "بناني", "ベナニ", "ベナニ", "benani", "بَناني"),
        ("Chakir", "شاكر", "シャキル", "シャキル", "ɕakiru", "شاكِر"),
        ("Idrissi", "إدريسي", "イドリシ", "イドリシ", "idorisi", "إدريسي"),
        ("Amrani", "عمراني", "アムラニ", "アムラニ", "amurani", "عَمراني"),
        ("Mensah", "منساه", "メンサー", "メンサー", "meɴsaː", "مينساه"),
        ("Diallo", "ديالو", "ディアロ", "ディアロ", "diaro", "ديالو"),
        ("Kone", "كونيه", "コネ", "コネ", "kone", "كونيه"),
        ("Traore", "تراوري", "トラオレ", "トラオレ", "toraore", "تراوري"),
        ("Bamba", "بامبا", "バンバ", "バンバ", "baɴba", "بامبا"),
        ("Kamara", "كامارا", "カマラ", "カマラ", "kamara", "كامارا"),
        ("Osei", "أوسي", "オセイ", "オセイ", "osei", "أوسي"),
        ("Khoury", "خوري", "フーリ", "フーリ", "huːri", "خوري"),
        ("Haddou", "حدو", "ハドゥ", "ハドゥ", "hadu", "حَدّو"),
        ("Moussa", "موسى", "ムーサ", "ムーサ", "muːsa", "موسى"),
        ("Ndiaye", "ندياي", "ンジャイ", "ンジャイ", "ɴjai", "ندياي"),
        ("Sall", "سال", "サル", "サル", "saru", "سال"),
        ("Farouk", "فاروق", "ファルーク", "ファルーク", "ɸaruːku", "فاروق"),
        ("Soliman", "سليمان", "ソリマン", "ソリマン", "sorimaɴ", "سليمان"),
    ],
    "ASIA_NA": [
        ("Takahashi", "تاكاهاشي", "高橋", "タカハシ", "takahasi", "تاكاهاشي"),
        ("Nakamura", "ناكامورا", "中村", "ナカムラ", "nakamura", "ناكامورا"),
        ("Fujimoto", "فوجيموتو", "藤本", "フジモト", "ɸujimoto", "فوجيموتو"),
        ("Kobayashi", "كوباياشي", "小林", "コバヤシ", "kobajaɕi", "كوباياشي"),
        ("Sato", "ساتو", "佐藤", "サトウ", "satoː", "ساتو"),
        ("Tanaka", "تاناكا", "田中", "タナカ", "tanaka", "تاناكا"),
        ("Watanabe", "واتانابي", "渡辺", "ワタナベ", "watanabe", "واتانابي"),
        ("Morita", "موريتا", "森田", "モリタ", "morita", "موريتا"),
        ("Kuroda", "كورودا", "黒田", "クロダ", "kuroda", "كورودا"),
        ("Hayashi", "هاياشي", "林", "ハヤシ", "hajaɕi", "هاياشي"),
        ("Park", "بارك", "パク", "パク", "paku", "بارك"),
        ("Kim", "كيم", "キム", "キム", "kimu", "كيم"),
        ("Jung", "جونغ", "チョン", "チョン", "choɴ", "جونج"),
        ("Kang", "كانغ", "カン", "カン", "kaɴ", "كانج"),
        ("Yoon", "يون", "ユン", "ユン", "juɴ", "يون"),
        ("Cho", "تشو", "チョ", "チョ", "cho", "تشو"),
        ("Han", "هان", "ハン", "ハン", "haɴ", "هان"),
        ("Shin", "شين", "シン", "シン", "ɕiɴ", "شين"),
        ("Donovan", "دونوفان", "ドノヴァン", "ドノバン", "donobaɴ", "دونوفان"),
        ("Sullivan", "سوليفان", "サリヴァン", "サリバン", "saribaɴ", "سوليفان"),
        ("Brooks", "بروكس", "ブルックス", "ブルックス", "burukkusu", "بروكس"),
        ("Hayes", "هايز", "ヘイズ", "ヘイズ", "heizu", "هايز"),
        ("Caldwell", "كولدويل", "コールドウェル", "コールドウェル", "koːrudoweru", "كولدويل"),
        ("Ramos", "راموس", "ラモス", "ラモス", "ramosu", "راموس"),
        ("Vega", "فيغا", "ベガ", "ベガ", "bega", "فيجا"),
    ],
}

TEAMS_DEF = [
    # id, zone, en, ar, ja, form, style, ratings(pow,spd,tec,off,def), home_kit, away_kit, gk_kit, flag_spec, pool
    ("GAL", "europe", "Gallia", "غاليا", "ガリア", "4-3-3", "high_press", (7, 8, 8, 8, 7),
     ("#183E9E", "#F5F7FA", "#CC2434", "collar"), ("#F4F6FA", "#183E9E", "#183E9E", "plain"), ("#20242A", "#F0D030", "#20242A", "plain"),
     ("vtri", ["#183E9E", "#F5F7FA", "#CC2434"]), "EURO_WEST"),
    ("ALV", "europe", "Alveria", "ألفيريا", "アルヴェリア", "4-4-2", "direct_power", (8, 7, 7, 7, 8),
     ("#F2F3F5", "#1C1E24", "#F2F3F5", "shoulder"), ("#1E5E3E", "#F2F3F5", "#1E5E3E", "plain"), ("#E6B824", "#1C1E24", "#1C1E24", "plain"),
     ("htri", ["#1A1C22", "#CC2424", "#E6B824"]), "EURO_WEST"),
    ("AZR", "europe", "Azzuria", "أزوريا", "アズーリア", "3-5-2", "counter_block", (7, 7, 8, 7, 8),
     ("#1C64D8", "#F5F7FA", "#1C64D8", "trim"), ("#F5F7FA", "#1C64D8", "#F5F7FA", "band_h"), ("#6E248C", "#1C1E24", "#6E248C", "plain"),
     ("vtri", ["#1E8A44", "#F5F7FA", "#D02828"]), "EURO_WEST"),
    ("ALN", "europe", "Albion Crown", "ألبيون", "アルビオン", "4-4-2", "wing_cross", (8, 7, 6, 7, 7),
     ("#C82032", "#F5F7FA", "#C82032", "collar"), ("#F5F7FA", "#182850", "#182850", "trim"), ("#2E8B57", "#1C1E24", "#2E8B57", "plain"),
     ("cross", ["#F5F7FA", "#C82032"]), "EURO_WEST"),
    ("ORN", "europe", "Orania", "أورانيا", "オラニア", "4-3-3", "total_wing", (7, 8, 8, 8, 6),
     ("#F07418", "#181C24", "#F07418", "trim"), ("#F4F6FA", "#F07418", "#181C24", "sash"), ("#207A9E", "#181C24", "#207A9E", "plain"),
     ("htri", ["#C82028", "#F5F7FA", "#1C48A8"]), "EURO_WEST"),

    ("AUR", "south_america", "Auriverde", "أوريفيردي", "アウリヴェルデ", "4-2-3-1", "samba_short", (7, 8, 8, 8, 6),
     ("#F0CC18", "#1C44A8", "#F5F7FA", "collar"), ("#1C44A8", "#F5F7FA", "#1C44A8", "trim"), ("#1E2630", "#30C878", "#1E2630", "plain"),
     ("diamond", ["#1E8A3E", "#F0CC18", "#1C44A8"]), "LATAM"),
    ("PLT", "south_america", "Rio Plata", "ريو بلاتا", "リオプラタ", "4-3-3", "through_ball", (7, 7, 8, 8, 7),
     ("#68B4F2", "#1A2236", "#F5F7FA", "vstripe"), ("#1A2858", "#F5F7FA", "#1A2858", "plain"), ("#D84820", "#1A2236", "#D84820", "plain"),
     ("htri", ["#68B4F2", "#F5F7FA", "#68B4F2"]), "LATAM"),
    ("SLV", "south_america", "Selva Verde", "سيلفا فيردي", "セルヴァ", "4-4-2", "fast_break", (7, 8, 7, 7, 6),
     ("#18783A", "#F2CE24", "#18783A", "trim"), ("#F2CE24", "#18783A", "#F2CE24", "plain"), ("#303848", "#E65020", "#303848", "plain"),
     ("diag_cross", ["#18783A", "#F2CE24"]), "LATAM"),
    ("AND", "south_america", "Cordillera", "كوردييرا", "コルディエラ", "4-4-2", "mid_press", (7, 7, 7, 7, 7),
     ("#E6B81E", "#1A327A", "#CC2430", "band_h"), ("#1A327A", "#F5F7FA", "#CC2430", "trim"), ("#208A5A", "#1A1E24", "#208A5A", "plain"),
     ("htri", ["#E6B81E", "#1A327A", "#CC2430"]), "LATAM"),

    ("PHR", "africa_mena", "Pharaon", "الفراعنة", "ファラオン", "4-2-3-1", "patient_short", (7, 7, 7, 7, 7),
     ("#C81E2C", "#F5F7FA", "#1A1C20", "trim"), ("#F5F7FA", "#1E7A3E", "#F5F7FA", "band_h"), ("#1C64A8", "#1A1C20", "#1C64A8", "plain"),
     ("htri", ["#C81E2C", "#F5F7FA", "#1A1C20"]), "AFRICA_MENA"),
    ("ATL", "africa_mena", "Atlas Lions", "أسود الأطلس", "アトラス", "4-3-3", "wing_pace", (7, 8, 7, 7, 7),
     ("#1A8042", "#C82230", "#1A8042", "collar"), ("#F5F7FA", "#1A8042", "#C82230", "trim"), ("#E69020", "#1A1C20", "#E69020", "plain"),
     ("star_band", ["#C82230", "#1A8042"]), "AFRICA_MENA"),
    ("SAV", "africa_mena", "Savanna", "سافانا", "サバンナ", "4-4-2", "sprint_power", (8, 8, 6, 7, 6),
     ("#22A448", "#F5F7FA", "#22A448", "trim"), ("#F5F7FA", "#22A448", "#F5F7FA", "plain"), ("#222834", "#F2CE24", "#222834", "plain"),
     ("vtri", ["#22A448", "#F5F7FA", "#22A448"]), "AFRICA_MENA"),
    ("CED", "africa_mena", "Cedaria", "سيداريا", "セダリア", "3-5-2", "compact_wall", (7, 7, 7, 6, 8),
     ("#F5F7FA", "#C82230", "#1A7A3A", "band_h"), ("#C82230", "#F5F7FA", "#C82230", "plain"), ("#1A68A0", "#1A1C20", "#1A68A0", "plain"),
     ("htri", ["#C82230", "#F5F7FA", "#1A7A3A"]), "AFRICA_MENA"),

    ("YMT", "asia_americas", "Yamato Blue", "ياماتو", "ヤマト", "3-5-2", "first_touch", (6, 8, 8, 7, 7),
     ("#14429E", "#F5F7FA", "#14429E", "shoulder"), ("#F5F7FA", "#14429E", "#F5F7FA", "trim"), ("#28303E", "#F06020", "#28303E", "plain"),
     ("circle", ["#F5F7FA", "#CC2030"]), "ASIA_NA"),
    ("TYG", "asia_americas", "Taeguk Red", "تايغوك", "テグク", "4-4-2", "relentless_press", (7, 8, 6, 7, 7),
     ("#D42038", "#182C6E", "#D42038", "trim"), ("#F5F7FA", "#182C6E", "#D42038", "plain"), ("#208868", "#1A1C20", "#208868", "plain"),
     ("circle_split", ["#F5F7FA", "#D42038", "#182C6E"]), "ASIA_NA"),
    ("STR", "asia_americas", "Liberty Stars", "نجوم الحرية", "リバティ", "4-4-2", "direct_counter", (8, 7, 6, 7, 7),
     ("#F5F7FA", "#183068", "#C82434", "sash"), ("#183068", "#F5F7FA", "#C82434", "trim"), ("#242830", "#48C868", "#242830", "plain"),
     ("stripes_canton", ["#183068", "#C82434", "#F5F7FA"]), "ASIA_NA"),
    ("WAS", "asia_americas", "World Stars XI", "نجوم العالم", "ワールドA.S.", "4-3-3", "all_star_attack", (8, 8, 8, 8, 7),
     ("#F2DC18", "#181A1E", "#181A1E", "sash"), ("#181A1E", "#F2DC18", "#F2DC18", "sash"), ("#C82838", "#181A1E", "#C82838", "plain"),
     ("sash", ["#F2DC18", "#181A1E"]), "LATAM"),
    ("EAS", "asia_americas", "Euro Stars XI", "نجوم أوروبا", "ユーロA.S.", "4-2-3-1", "all_star_control", (8, 7, 8, 8, 8),
     ("#1854D0", "#F5F7FA", "#1854D0", "sash"), ("#F5F7FA", "#1854D0", "#F5F7FA", "sash"), ("#242830", "#F2DC18", "#242830", "plain"),
     ("sash", ["#1854D0", "#F5F7FA"]), "EURO_WEST"),
]

# Role layouts for 23-man squad (indices 0..10 starters in default formation slots, 11..22 bench)
SQUAD_SLOTS = [
    ("GK", 1),
    ("RB", 2), ("CB", 4), ("CB", 5), ("LB", 3),
    ("DMF", 6), ("CMF", 8), ("LMF", 11), ("RMF", 7),
    ("AMF", 10), ("CF", 9),
    ("GK", 12), ("GK", 23),
    ("CB", 13), ("LB", 14), ("RB", 15), ("CB", 16),
    ("DMF", 17), ("CMF", 18), ("AMF", 19), ("RMF", 20),
    ("CF", 21), ("CF", 22),
]

FORMATION_ROLE_REMAP = {
    "4-4-2": ["GK", "RB", "CB", "CB", "LB", "DMF", "CMF", "LMF", "RMF", "CF", "CF"],
    "4-3-3": ["GK", "RB", "CB", "CB", "LB", "DMF", "CMF", "AMF", "LMF", "RMF", "CF"],
    "3-5-2": ["GK", "CB", "CB", "CB", "DMF", "CMF", "LMF", "RMF", "AMF", "CF", "CF"],
    "4-2-3-1": ["GK", "RB", "CB", "CB", "LB", "DMF", "DMF", "LMF", "RMF", "AMF", "CF"],
}

FIRST_INITIALS = list("ABCDEFGHJKLMNPRSTVYZ")

SKIN_TONES = {
    "EURO_WEST": ["#F0C4A0", "#E8B490", "#D69E78"],
    "LATAM": ["#D89C70", "#E5B488", "#9C6444", "#B87E56"],
    "AFRICA_MENA": ["#C88C64", "#8A5438", "#6A3E28", "#D9A47C"],
    "ASIA_NA": ["#ECC098", "#E0B088", "#9E6A48"],
}
HAIR_COLORS = {
    "EURO_WEST": ["#241C18", "#5A3E28", "#B89040", "#18181C"],
    "LATAM": ["#1C1816", "#382820", "#141418"],
    "AFRICA_MENA": ["#181414", "#28201E", "#121214"],
    "ASIA_NA": ["#141418", "#241E1C", "#3A2C22"],
}


def build_teams_and_lexicon():
    rng = random.Random(19980528)
    surnames_by_id = {}
    pool_keys = {}
    idx = 1
    for pool_name, items in SURNAME_POOLS.items():
        pool_keys[pool_name] = []
        for s_en, s_ar, s_ja, kana, ipa_ja, phon_ar in items:
            sid = f"sn_{idx:03d}"
            idx += 1
            surnames_by_id[sid] = {
                "id": sid,
                "en": s_en,
                "ar": s_ar,
                "ja": s_ja,
                "kana": kana,
                "espeak_ja": kana,
                "phonetic_ar": phon_ar,
            }
            pool_keys[pool_name].append(sid)

    all_sids = list(surnames_by_id.keys())
    teams = []
    for t_idx, spec in enumerate(TEAMS_DEF):
        tid, zone, n_en, n_ar, n_ja, form, style, ratings, hk, ak, gk, flag_spec, pool = spec
        # Select 23 unique surnames (mostly from team's regional pool + international variety)
        regional = list(pool_keys[pool])
        rng.shuffle(regional)
        extras = [s for s in all_sids if s not in regional]
        rng.shuffle(extras)
        chosen_sids = (regional + extras)[:23]
        rng.shuffle(chosen_sids)

        starters_roles = FORMATION_ROLE_REMAP[form]
        base_pwr, base_spd, base_tec, base_off, base_def = ratings
        players = []
        for p_idx, (def_role, shirt_no) in enumerate(SQUAD_SLOTS):
            role = starters_roles[p_idx] if p_idx < 11 else def_role
            sid = chosen_sids[p_idx]
            sdata = surnames_by_id[sid]
            init = FIRST_INITIALS[(t_idx * 7 + p_idx * 3) % len(FIRST_INITIALS)]
            is_gk = role == "GK"
            is_def = role in ("CB", "LB", "RB", "DMF")
            is_att = role in ("CF", "AMF", "LMF", "RMF")

            spd = int(np.clip(58 + base_spd * 4 + rng.randint(-6, 7) + (4 if role in ("LMF", "RMF", "CF") else -5 if is_gk else 0), 52, 97))
            pos = int(np.clip(56 + (base_off if is_att else base_def) * 4 + rng.randint(-5, 7), 55, 96))
            pas = int(np.clip(54 + base_tec * 4 + rng.randint(-5, 8) + (5 if role in ("CMF", "AMF", "DMF") else -10 if is_gk else 0), 48, 97))
            sht = int(np.clip(50 + base_off * 4 + rng.randint(-6, 9) + (8 if role == "CF" else -18 if is_gk else -6 if role == "CB" else 0), 38, 97))
            sta = int(np.clip(62 + base_pwr * 3 + rng.randint(-6, 8) + (4 if role in ("DMF", "CMF", "LB", "RB") else 0), 58, 96))
            gkp = int(np.clip(74 + base_def * 2 + rng.randint(-4, 6), 68, 95)) if is_gk else rng.randint(25, 42)
            ctl = int(np.clip(56 + base_tec * 4 + rng.randint(-5, 7) - (10 if is_gk else 0), 48, 97))
            tkl = int(np.clip(52 + base_def * 4 + rng.randint(-6, 7) + (7 if is_def else -14 if role == "CF" else 0), 36, 95))
            if p_idx >= 11:
                # Bench slightly lower on average for realistic squad rotation
                spd = max(50, spd - 3)
                pos = max(52, pos - 3)
                pas = max(46, pas - 3)
                sht = max(38, sht - 3)

            height = rng.randint(183, 195) if is_gk else (rng.randint(179, 191) if role == "CB" else rng.randint(169, 187))
            weight = int(height - 104 + rng.randint(-4, 5))
            age = rng.randint(20, 33)
            foot = "L" if (p_idx in (4, 7) and rng.random() < 0.72) or rng.random() < 0.2 else ("B" if rng.random() < 0.1 else "R")

            players.append({
                "id": f"{tid}_{p_idx:02d}",
                "name_en": f"{init}. {sdata['en']}",
                "surname_en": sdata["en"],
                "name_ar": sdata["ar"],
                "name_ja": sdata["ja"],
                "voice_id": sid,
                "number": shirt_no,
                "role": role,
                "age": age,
                "height_cm": height,
                "weight_kg": weight,
                "foot": foot,
                "skin": rng.choice(SKIN_TONES[pool]),
                "hair": rng.choice(HAIR_COLORS[pool]),
                "speed": spd,
                "positioning": pos,
                "passing": pas,
                "shooting": sht,
                "stamina": sta,
                "goalkeeping": gkp,
                "control": ctl,
                "tackle": tkl,
            })

        teams.append({
            "id": tid,
            "zone": zone,
            "name_en": n_en,
            "name_ar": n_ar,
            "name_ja": n_ja,
            "formation": form,
            "style": style,
            "ratings": {
                "power": base_pwr,
                "speed": base_spd,
                "technique": base_tec,
                "offence": base_off,
                "defence": base_def,
            },
            "kit_home": {"jersey": hk[0], "shorts": hk[1], "socks": hk[2], "pattern": hk[3]},
            "kit_away": {"jersey": ak[0], "shorts": ak[1], "socks": ak[2], "pattern": ak[3]},
            "kit_gk": {"jersey": gk[0], "shorts": gk[1], "socks": gk[2], "pattern": gk[3]},
            "flag_spec": flag_spec,
            "players": players,
        })

    # Write teams_default.json
    with open(DATA_DIR / "teams_default.json", "w", encoding="utf-8") as f:
        json.dump(teams, f, ensure_ascii=False, indent=2)

    return teams, surnames_by_id


# ---------------------------------------------------------------------------
# 2. Commentary Script Definitions (ja + ar_eg)
# ---------------------------------------------------------------------------
PHRASE_TEMPLATES = {
    "KICKOFF": {
        "ja": [
            ("koff_01", "さあ、キックオフです！", "サア、キックオフデス"),
            ("koff_02", "注目の試合が始まりました！", "チュウモクノ シアイガ ハジマリマシタ"),
            ("koff_03", "主審の笛でスタートです！", "シュシンノ フエデ スタートデス"),
        ],
        "ar_eg": [
            ("koff_01", "على بركة الله ضربة البداية!", "عَلى بَرَكَةِ الله ضَربَةُ البِدايَة"),
            ("koff_02", "صافرة البداية وانطلقت المباراة!", "صافِرَةُ البِدايَةِ وانطَلَقَتِ المُباراة"),
            ("koff_03", "يلا بينا، الكورة اتلعبت في نص الملعب!", "يَلّا بينا، الكورَة اتلَعَبِت في نُصّ المَلعَب"),
        ],
    },
    "PASS_COMPLETED": {
        "ja": [
            ("pass_01", "つなぎます。", "ツナギマス"),
            ("pass_02", "横へパス。", "ヨコエ パス"),
            ("pass_03", "丁寧に回します。", "テイネイニ マワシマス"),
            ("pass_04", "リズム良くつなぐ。", "リズムヨク ツナグ"),
        ],
        "ar_eg": [
            ("pass_01", "بيوصلها لزميله!", "بيوَصَّلها لِزِميلُه"),
            ("pass_02", "تمريرة سريعة على الأرض.", "تَمريرَة سَريعَة عَلى الأَرض"),
            ("pass_03", "نقل حلو في نص الملعب.", "نَقل حِلو في نُصّ المَلعَب"),
            ("pass_04", "بيلعبها بلمسة واحدة.", "بيِلعَبها بِلَمسَة واحِدَة"),
        ],
    },
    "THROUGH_BALL": {
        "ja": [
            ("thru_01", "スルーパスが出た！", "スルーパスガ デタ"),
            ("thru_02", "裏のスペースへ！", "ウラノ スペースエ"),
            ("thru_03", "決定的な縦パス！", "ケッテイテキナ タテパス"),
            ("thru_04", "抜け出すか！", "ヌケダスカ"),
        ],
        "ar_eg": [
            ("thru_01", "بينية خطيرة في ضهر الدفاع!", "بَينِيّة خَطيرَة في ضَهرِ الدِفاع"),
            ("thru_02", "يا سلام على التمريرة الحرير!", "يا سَلام عَلى التَمريرَة الحَرير"),
            ("thru_03", "كورة في المساحة الفاضية!", "كورَة في المِساحَة الفاضِيَة"),
            ("thru_04", "انطلاقة خطيرة ورا المدافعين!", "انطِلاقَة خَطيرَة وَرا المُدافِعين"),
        ],
    },
    "BUILDUP": {
        "ja": [
            ("bup_01", "サイドから仕掛けます。", "サイドカラ シカケマス"),
            ("bup_02", "前線へ運んでいきます。", "ゼンセンエ ハコンデイキマス"),
            ("bup_03", "チャンスをうかがいます。", "チャンスオ ウカガイマス"),
        ],
        "ar_eg": [
            ("bup_01", "تقدم سريع من الجناح!", "تَقَدُّم سَريع مِن الجَناح"),
            ("bup_02", "تحضير هادي وبداية هجمة.", "تَحضير هادي وبِدايَة هَجمَة"),
            ("bup_03", "بيدور على ثغرة في الدفاع.", "بيِدَوَّر عَلى ثَغرَة في الدِفاع"),
        ],
    },
    "SHOT": {
        "ja": [
            ("shot_01", "シュート！", "シュートー"),
            ("shot_02", "思い切って打ってきた！", "オモイキッテ ウッテキタ"),
            ("shot_03", "狙っていった！", "ネラッテイッタ"),
            ("shot_04", "強烈な一撃！", "キョウレツナ イチゲキ"),
        ],
        "ar_eg": [
            ("shot_01", "تسديدة قوية!", "تَسديدَة قَوِيّة"),
            ("shot_02", "في وش المرمى وبيشوت!", "في وِش المَرمى وبيِشوت"),
            ("shot_03", "يا ولد! قذيفة باتجاه الجون!", "يا وَلَد! قَذيفَة بِاتِّجاهِ الجون"),
            ("shot_04", "بيسدد من مسافة خطيرة!", "بيِسَدِّد مِن مَسافَة خَطيرَة"),
        ],
    },
    "SAVE": {
        "ja": [
            ("save_01", "キーパーナイスセーブ！", "キーパー ナイスセーブ"),
            ("save_02", "よく止めました！", "ヨク トメマシタ"),
            ("save_03", "素晴らしい反応です！", "スバラシイ ハンノウデス"),
            ("save_04", "弾き出した！", "ハジキダシタ"),
        ],
        "ar_eg": [
            ("save_01", "والحارس يبعدها ببراعة!", "والحارِس يِبعِدها بِبَراعَة"),
            ("save_02", "يا نهار أبيض على التصدي!", "يا نَهار أَبيَض عَلى التَصَدّي"),
            ("save_03", "الحارس طار عليها وشالها!", "الحارِس طار عَليها وشالها"),
            ("save_04", "إنقاذ عالمي من حارس المرمى!", "إنقاذ عالَمي مِن حارِس المَرمى"),
        ],
    },
    "WOODWORK": {
        "ja": [
            ("wood_01", "ああっと！ポストだ！", "アアット ポストダ"),
            ("wood_02", "バーを直撃！惜しい！", "バーオ チョクゲキ オシイ"),
            ("wood_03", "枠に嫌われました！", "ワクニ キラワレマシタ"),
            ("wood_04", "ポストに弾かれた！", "ポストニ ハジカレタ"),
        ],
        "ar_eg": [
            ("wood_01", "يا خبر! خبطت في القائم!", "يا خَبَر! خَبَطِت في القائِم"),
            ("wood_02", "العارضة بتنقذ المرمى!", "العارِضَة بِتِنقِذ المَرمى"),
            ("wood_03", "مش ممكن! الكورة في الخشبات!", "مِش مُمكِن! الكورَة في الخَشَبات"),
            ("wood_04", "حظ وحش، الكورة ارتدت من القائم!", "حَظّ وِحِش، الكورَة ارتَدِّت مِن القائِم"),
        ],
    },
    "GOAL_CONFIRMED": {
        "ja": [
            ("goal_01", "ゴーーーール！決まった！", "ゴーーーール キマッタ"),
            ("goal_02", "入ったー！見事なゴール！", "ハイッター ミゴトナ ゴール"),
            ("goal_03", "ゴーーール！ネットを揺らした！", "ゴーーール ネットオ ユラシタ"),
            ("goal_04", "鮮やかに決めました！ゴール！", "アザヤカニ キメマシタ ゴール"),
            ("goal_05", "突き刺さった！素晴らしいシュート！", "ツキササッタ スバラシイ シュート"),
        ],
        "ar_eg": [
            ("goal_01", "جوووول! هدف رائع في الشباك!", "جوووول! هَدَف رائِع في الشِباك"),
            ("goal_02", "جووول! يا سلام على التسديدة!", "جووول! يا سَلام عَلى التَسديدَة"),
            ("goal_03", "في الجون! الكورة بتعانق الشباك!", "في الجون! الكورَة بِتِعانِق الشِباك"),
            ("goal_04", "جووول عالمي! المدرجات بتنفجر!", "جووول عالَمي! المُدَرَّجات بِتِنفَجِر"),
            ("goal_05", "خلصها بلمسة معلم! جووول!", "خَلَّصها بِلَمسَة مِعَلِّم! جووول"),
        ],
    },
    "GOAL_EQUALIZER": {
        "ja": [
            ("geq_01", "同点ゴーーール！追いつきました！", "ドウテン ゴーール オイツキマシタ"),
            ("geq_02", "ここで同点に追いついた！", "ココデ ドウテンニ オイツイタ"),
            ("geq_03", "振り出しに戻すゴール！", "フリダシニ モドス ゴール"),
        ],
        "ar_eg": [
            ("geq_01", "جووول! جاب التعادل للمنتخب!", "جووول! جاب التَعادُل لِلمُنتَخَب"),
            ("geq_02", "التعادل جه في وقته يا سلام!", "التَعادُل جِه في وَقتُه يا سَلام"),
            ("geq_03", "رجعوا في المباراة بهدف التعادل!", "رِجعوا في المُباراة بِهَدَف التَعادُل"),
        ],
    },
    "GOAL_WINNER": {
        "ja": [
            ("gwin_01", "勝ち越しゴーーール！劇的な一撃！", "カチコシ ゴーール ゲキテキナ イチゲキ"),
            ("gwin_02", "ついに逆転！スタジアムが大歓声！", "ツイニ ギャクテン スタジアムガ ダイカンセイ"),
            ("gwin_03", "試合を決めるゴールか！", "シアイオ キメル ゴールカ"),
        ],
        "ar_eg": [
            ("gwin_01", "جووول الحسم! هدف التقدم في الوقت القاتل!", "جووول الحَسم! هَدَف التَقَدُّم في الوَقت القاتِل"),
            ("gwin_02", "جووول التقدم! يا لها من إثارة!", "جووول التَقَدُّم! يا لَها مِن إثارَة"),
            ("gwin_03", "هدف الفوز الغالي يولّع الملعب!", "هَدَف الفَوز الغالي يِوَلَّع المَلعَب"),
        ],
    },
    "GOAL_OWN": {
        "ja": [
            ("gown_01", "ああっ！オウンゴールです！", "アアッ オウンゴールデス"),
            ("gown_02", "不運なクリアがゴールへ！", "フウンナ クリアガ ゴールエ"),
            ("gown_03", "これは痛いオウンゴール！", "コレワ イタイ オウンゴール"),
        ],
        "ar_eg": [
            ("gown_01", "يا ساتر! هدف عكسي بالخطأ في مرماه!", "يا ساتِر! هَدَف عَكسي بِالخَطَأ في مَرماه"),
            ("gown_02", "كورة غريبة دخلت بالخطأ في الشباك!", "كورَة غَريبَة دَخَلِت بِالخَطَأ في الشِباك"),
            ("gown_03", "هدف عكسي غير مقصود للمدافع!", "هَدَف عَكسي غَير مَقصود لِلمُدافِع"),
        ],
    },
    "GOAL_DISALLOWED": {
        "ja": [
            ("gdis_01", "おっと、オフサイドの判定！ノーゴール！", "オット オフサイドノ ハンテイ ノーゴール"),
            ("gdis_02", "副審のフラッグが上がっています！", "フクシンノ フラッグガ アガッテイマス"),
            ("gdis_03", "得点は認められません！", "トクテンワ ミトメラレマセン"),
            ("gdis_04", "オフサイドで取り消しです！", "オフサイドデ トリケシデス"),
        ],
        "ar_eg": [
            ("gdis_01", "الحكم أشار بالتسلل، الهدف مش محسوب!", "الحَكَم أشار بِالتَسَلُّل، الهَدَف مِش مَحسوب"),
            ("gdis_02", "راية التسلل مرفوعة، إلغاء الهدف!", "رايَة التَسَلُّل مَرفوعَة، إلغاء الهَدَف"),
            ("gdis_03", "لا، مش هدف! تسلل واضح على المهاجم.", "لا، مِش هَدَف! تَسَلُّل واضِح عَلى المُهاجِم"),
            ("gdis_04", "الفرحة ما كملتش، الحكم ألغى الهدف!", "الفَرحَة ما كِملِتش، الحَكَم أَلغى الهَدَف"),
        ],
    },
    "FOUL": {
        "ja": [
            ("foul_01", "ファウルです。", "ファウルデス"),
            ("foul_02", "笛が鳴りました、フリーキック。", "フエガ ナリマシタ フリーキック"),
            ("foul_03", "少し激しいタックルでした。", "スコシ ハゲシイ タックルデシタ"),
            ("foul_04", "これはファウルを取られました。", "コレワ ファウルオ トラレマシタ"),
        ],
        "ar_eg": [
            ("foul_01", "صافرة وخطأ على اللاعب.", "صافِرَة وخَطَأ عَلى اللاعِب"),
            ("foul_02", "تدخل جامد والحكم بيحسب فاول.", "تَدَخُّل جامِد والحَكَم بيِحسِب فاوِل"),
            ("foul_03", "خطأ واضح وضربة حرة.", "خَطَأ واضِح وضَربَة حُرّة"),
            ("foul_04", "إعاقة من غير كرة والحكم يوقف اللعب.", "إعاقَة مِن غَير كورَة والحَكَم يِوَقَّف اللِعب"),
        ],
    },
    "CARD_YELLOW": {
        "ja": [
            ("cyel_01", "イエローカードが出ました！", "イエローカードガ デマシタ"),
            ("cyel_02", "警告を受けます。", "ケイコクオ ウケマス"),
            ("cyel_03", "厳しい判定、イエローカード。", "キビシイ ハンテイ イエローカード"),
        ],
        "ar_eg": [
            ("cyel_01", "إنذار وكارت أصفر مستحق!", "إنذار وكارت أَصفَر مُستَحَق"),
            ("cyel_02", "الحكم يرفع البطاقة الصفراء.", "الحَكَم يَرفَع البِطاقَة الصَفراء"),
            ("cyel_03", "كارت أصفر بعد التدخل الأخير.", "كارت أَصفَر بَعد التَدَخُّل الأَخير"),
        ],
    },
    "CARD_RED": {
        "ja": [
            ("cred_01", "レッドカード！一発退場です！", "レッドカード イッパツ タイジョウデス"),
            ("cred_02", "ああっ、退場処分！", "アアッ タイジョウ ショブン"),
            ("cred_03", "赤いカードが提示されました！", "アカイ カードガ テイジサレマシタ"),
            ("cred_04", "一人少なくなってしまいます！", "ヒトリ スクナク ナッテシマイマス"),
        ],
        "ar_eg": [
            ("cred_01", "كارت أحمر وطرد مباشر من الملعب!", "كارت أَحمَر وطَرد مُباشِر مِن المَلعَب"),
            ("cred_02", "الحكم بيرفع البطاقة الحمراء! طرد!", "الحَكَم بيِرفَع البِطاقَة الحَمراء! طَرد"),
            ("cred_03", "الفريق هيكمل بعشر لاعبين بعد الطرد!", "الفَريق هَيكَمِّل بِعَشر لاعِبين بَعد الطَرد"),
            ("cred_04", "خروج بالكارت الأحمر، موقف صعب!", "خُروج بِالكارت الأَحمَر، مَوقِف صَعب"),
        ],
    },
    "SUBSTITUTION": {
        "ja": [
            ("sub_01", "ここで選手交代です。", "ココデ センシュ コウタイデス"),
            ("sub_02", "フレッシュな選手を投入します。", "フレッシュナ センシュオ トウニュウシマス"),
            ("sub_03", "ベンチが動きました。", "ベンチガ ウゴキマシタ"),
        ],
        "ar_eg": [
            ("sub_01", "تبديل تكتيكي لتنشيط الصفوف.", "تَبديل تَكتيكي لِتَنشيط الصُفوف"),
            ("sub_02", "دخول لاعب جديد من على الدكة.", "دُخول لاعِب جَديد مِن عَلى الدِكّة"),
            ("sub_03", "تغيير في التشكيل لتعزيز الأداء.", "تَغيير في التَشكيل لِتَعزيز الأَداء"),
        ],
    },
    "HALF_TIME": {
        "ja": [
            ("ht_01", "ここで前半終了のホイッスル！", "ココデ ゼンハン シュウリョウノ ホイッスル"),
            ("ht_02", "ハーフタイムに入ります。", "ハーフタイムニ ハイリマス"),
            ("ht_03", "白熱の前半が終わりました。", "ハクネツノ ゼンハンガ オワリマシタ"),
        ],
        "ar_eg": [
            ("ht_01", "صافرة نهاية الشوط الأول!", "صافِرَة نِهايَة الشَوط الأَوّل"),
            ("ht_02", "استراحة ما بين الشوطين.", "استِراحَة ما بَين الشَوطَين"),
            ("ht_03", "نهاية شوط أول قوي بين الفريقين!", "نِهايَة شَوط أَوّل قَوِيّ بَين الفَريقَين"),
        ],
    },
    "FULL_TIME": {
        "ja": [
            ("ft_01", "試合終了の長い笛！", "シアイ シュウリョウノ ナガイ フエ"),
            ("ft_02", "タイムアップ！全力を出し切りました！", "タイムアップ ゼンリョクオ ダシキリマシタ"),
            ("ft_03", "ここで試合終了です！", "ココデ シアイ シュウリョウデス"),
        ],
        "ar_eg": [
            ("ft_01", "صافرة النهاية وانتهاء المباراة!", "صافِرَة النِهايَة وانتِهاء المُباراة"),
            ("ft_02", "خلصت الحكاية! مباراة كبيرة النهاردة!", "خِلصِت الحِكايَة! مُباراة كَبيرَة النَهاردة"),
            ("ft_03", "الحكم يطلق صافرة نهاية اللقاء!", "الحَكَم يِطلِق صافِرَة نِهايَة اللِقاء"),
        ],
    },
}


# ---------------------------------------------------------------------------
# 3. Procedural Texture Generation (64-256px)
# ---------------------------------------------------------------------------
def hex_to_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def generate_textures(teams):
    (TEX_DIR / "pitch").mkdir(parents=True, exist_ok=True)
    (TEX_DIR / "flags").mkdir(parents=True, exist_ok=True)
    (TEX_DIR / "ui").mkdir(parents=True, exist_ok=True)

    # 3a. Pitch turf subtle grain tile (128x128)
    rng = np.random.default_rng(1998)
    noise = rng.integers(-9, 10, (128, 128, 1), dtype=np.int16)
    base = np.full((128, 128, 3), 240, dtype=np.int16)
    # Add fine mowing micro-lines every 8px
    for y in range(0, 128, 8):
        base[y:y+2, :, :] -= 6
    turf = np.clip(base + noise, 180, 255).astype(np.uint8)
    Image.fromarray(turf, "RGB").save(TEX_DIR / "pitch" / "turf_grain.png")

    # 3b. Ball 1998 Tricolor retro texture (128x64 equirectangular)
    ball = Image.new("RGB", (128, 64), (242, 242, 238))
    bd = ImageDraw.Draw(ball)
    for row in range(0, 64, 16):
        for col in range(0, 128, 24):
            off = 12 if (row // 16) % 2 else 0
            cx, cy = (col + off) % 128, row + 8
            bd.polygon([(cx, cy - 6), (cx + 6, cy - 2), (cx + 4, cy + 5), (cx - 4, cy + 5), (cx - 6, cy - 2)], fill=(26, 32, 48))
            bd.line([(cx - 6, cy - 2), (cx + 6, cy - 2)], fill=(28, 88, 180), width=1)
    ball.save(TEX_DIR / "pitch" / "ball_98.png")

    # 3c. Crowd low-poly stand strip (256x64)
    crowd = Image.new("RGB", (256, 64), (32, 38, 52))
    cd = ImageDraw.Draw(crowd)
    shirt_palette = [(230, 235, 240), (210, 48, 52), (40, 96, 210), (235, 195, 42), (38, 150, 74), (180, 185, 195)]
    crng = random.Random(98)
    for tier in range(8):
        y0 = tier * 8
        cd.rectangle([0, y0, 255, y0 + 2], fill=(22, 26, 36))
        for x in range(0, 256, 4):
            col = crng.choice(shirt_palette)
            cd.rectangle([x, y0 + 3, x + 2, y0 + 7], fill=col)
            cd.point((x + 1, y0 + 2), fill=(215, 175, 140))
    crowd.save(TEX_DIR / "pitch" / "crowd_tier.png")

    # 3d. Perimeter adboard texture (256x64)
    ad = Image.new("RGB", (256, 64), (20, 32, 68))
    add = ImageDraw.Draw(ad)
    panels = [
        (0, 64, (20, 46, 128), (242, 208, 48)),
        (64, 128, (186, 28, 40), (245, 245, 245)),
        (128, 192, (20, 118, 64), (245, 245, 245)),
        (192, 256, (28, 32, 42), (64, 210, 245)),
    ]
    for x0, x1, bg, fg in panels:
        add.rectangle([x0, 4, x1 - 2, 59], fill=bg, outline=(220, 224, 232))
        add.rectangle([x0 + 6, 14, x1 - 8, 22], fill=fg)
        add.rectangle([x0 + 10, 30, x1 - 12, 44], fill=fg)
        add.rectangle([x0 + 14, 34, x1 - 16, 40], fill=bg)
    ad.save(TEX_DIR / "pitch" / "adboard_strip.png")

    # 3e. Soft oval shadow (64x64 RGBA)
    yy, xx = np.mgrid[0:64, 0:64]
    dist = np.sqrt(((xx - 31.5) / 22.0) ** 2 + ((yy - 31.5) / 22.0) ** 2)
    alpha = np.clip((1.0 - dist) * 1.35, 0.0, 0.58)
    shadow = np.zeros((64, 64, 4), dtype=np.uint8)
    shadow[:, :, 3] = (alpha * 255).astype(np.uint8)
    Image.fromarray(shadow, "RGBA").save(TEX_DIR / "pitch" / "shadow_oval.png")

    # 3f. Team Flags (96x64)
    for t in teams:
        ftype, cols = t["flag_spec"]
        c = [hex_to_rgb(x) for x in cols]
        im = Image.new("RGB", (96, 64), c[0])
        d = ImageDraw.Draw(im)
        if ftype == "vtri":
            d.rectangle([0, 0, 31, 63], fill=c[0])
            d.rectangle([32, 0, 63, 63], fill=c[1])
            d.rectangle([64, 0, 95, 63], fill=c[2])
        elif ftype == "htri":
            d.rectangle([0, 0, 95, 20], fill=c[0])
            d.rectangle([0, 21, 95, 42], fill=c[1])
            d.rectangle([0, 43, 95, 63], fill=c[2])
        elif ftype == "cross":
            d.rectangle([0, 0, 95, 63], fill=c[0])
            d.rectangle([40, 0, 55, 63], fill=c[1])
            d.rectangle([0, 24, 95, 39], fill=c[1])
        elif ftype == "diamond":
            d.rectangle([0, 0, 95, 63], fill=c[0])
            d.polygon([(48, 8), (86, 32), (48, 56), (10, 32)], fill=c[1])
            d.ellipse([36, 20, 60, 44], fill=c[2])
        elif ftype == "diag_cross":
            d.rectangle([0, 0, 95, 63], fill=c[0])
            d.line([(0, 0), (95, 63)], fill=c[1], width=10)
            d.line([(0, 63), (95, 0)], fill=c[1], width=10)
        elif ftype == "star_band":
            d.rectangle([0, 0, 95, 63], fill=c[0])
            d.polygon([(48, 14), (54, 28), (68, 28), (56, 36), (60, 50), (48, 41), (36, 50), (40, 36), (28, 28), (42, 28)], fill=c[1])
        elif ftype == "circle":
            d.rectangle([0, 0, 95, 63], fill=c[0])
            d.ellipse([32, 16, 64, 48], fill=c[1])
        elif ftype == "circle_split":
            d.rectangle([0, 0, 95, 63], fill=c[0])
            d.pieslice([32, 16, 64, 48], 180, 360, fill=c[1])
            d.pieslice([32, 16, 64, 48], 0, 180, fill=c[2])
        elif ftype == "stripes_canton":
            for i in range(7):
                d.rectangle([0, i * 9, 95, (i + 1) * 9], fill=c[1] if i % 2 == 0 else c[2])
            d.rectangle([0, 0, 40, 33], fill=c[0])
            for sx in (10, 20, 30):
                for sy in (8, 16, 24):
                    d.rectangle([sx - 1, sy - 1, sx + 1, sy + 1], fill=c[2])
        elif ftype == "sash":
            d.rectangle([0, 0, 95, 63], fill=c[0])
            d.polygon([(0, 48), (68, 0), (95, 0), (95, 16), (24, 63), (0, 63)], fill=c[1])
            d.line([(0, 56), (82, 0)], fill=c[0], width=3)
        # Subtle PS1 sheen & crisp dark 1px border
        d.rectangle([0, 0, 95, 63], outline=(24, 28, 36), width=2)
        im.save(TEX_DIR / "flags" / f"{t['id']}.png")

    # 3g. Zone silhouette icons (128x96 RGBA) matching bright green continent style from 1000274121
    zone_polys = {
        "europe": [[(28, 60), (36, 36), (52, 24), (72, 18), (94, 24), (96, 52), (78, 68), (54, 72), (38, 70)]],
        "south_america": [[(36, 10), (58, 14), (82, 34), (72, 58), (54, 86), (44, 86), (38, 56), (28, 28)]],
        "africa_mena": [[(26, 22), (62, 16), (92, 26), (96, 46), (76, 64), (62, 86), (48, 82), (44, 56), (24, 44)]],
        "asia_americas": [[(18, 24), (56, 14), (104, 24), (108, 52), (82, 68), (56, 56), (36, 62), (16, 46)], [(84, 72), (106, 72), (102, 88), (82, 84)]],
    }
    for zname, polys in zone_polys.items():
        zim = Image.new("RGBA", (128, 96), (0, 0, 0, 0))
        zd = ImageDraw.Draw(zim)
        for p in polys:
            zd.polygon(p, fill=(76, 226, 68, 255), outline=(22, 92, 24, 255))
        zim.save(TEX_DIR / "ui" / f"zone_{zname}.png")

    # 3h. App Icon & Adaptive Icons (original retro '98 emblem)
    def draw_emblem(size, include_bg=True):
        bg_col = (14, 28, 68, 255) if include_bg else (0, 0, 0, 0)
        im = Image.new("RGBA", (size, size), bg_col)
        d = ImageDraw.Draw(im)
        cx, cy = size // 2, size // 2
        if include_bg:
            # Diagonal grass stripes behind badge
            for s in range(-size, size * 2, size // 6):
                d.polygon([(s, 0), (s + size // 12, 0), (s - size // 3 + size // 12, size), (s - size // 3, size)], fill=(20, 44, 96, 255))
        r = int(size * 0.30)
        # Shield / Gold ring
        d.ellipse([cx - r - 12, cy - r - 12, cx + r + 12, cy + r + 12], fill=(238, 196, 44, 255), outline=(255, 255, 255, 255), width=max(2, size // 80))
        # Classic pitch-green core
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(42, 128, 52, 255))
        # Crisp white Touchline + Penalty arc inside badge
        d.line([cx - r + 10, cy, cx + r - 10, cy], fill=(245, 248, 250, 255), width=max(3, size // 70))
        # White soccer ball center
        br = int(r * 0.48)
        d.ellipse([cx - br, cy - br, cx + br, cy + br], fill=(245, 246, 242, 255), outline=(24, 28, 36, 255), width=max(2, size // 96))
        pr = int(br * 0.42)
        d.polygon([
            (cx, cy - pr), (cx + pr, cy - pr // 3),
            (cx + int(pr * 0.65), cy + int(pr * 0.85)),
            (cx - int(pr * 0.65), cy + int(pr * 0.85)),
            (cx - pr, cy - pr // 3),
        ], fill=(28, 36, 52, 255))
        return im

    draw_emblem(512, True).save(ROOT / "icon.png")
    draw_emblem(432, False).save(TEX_DIR / "ui" / "android_fg.png")
    bg = Image.new("RGBA", (432, 432), (14, 28, 68, 255))
    bg.save(TEX_DIR / "ui" / "android_bg.png")


# ---------------------------------------------------------------------------
# 4. Procedural SFX, Crowd, and Menu Music Generation
# ---------------------------------------------------------------------------
def write_wav(path: Path, samples: np.ndarray, sr: int = 22050):
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.clip(samples * 32767.0, -32767, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def wav_to_ogg(wav_path: Path, ogg_path: Path, quality: str = "2"):
    ogg_path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(wav_path), "-c:a", "libvorbis", "-q:a", quality, str(ogg_path)],
        check=True,
    )


def generate_sfx_and_music():
    sr = 22050
    rng = np.random.default_rng(19980712)

    # Kick pass (punchy leather thump)
    t = np.linspace(0, 0.14, int(sr * 0.14), endpoint=False)
    f = 155 * np.exp(-t * 28.0) + 52
    thump = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * 24.0)
    click = rng.normal(0, 0.4, len(t)) * np.exp(-t * 65.0)
    write_wav(AUDIO_DIR / "sfx" / "kick_pass.wav", np.tanh((thump * 0.85 + click * 0.4) * 1.4) * 0.85, sr)

    # Kick shot (heavier cannon thump)
    t = np.linspace(0, 0.22, int(sr * 0.22), endpoint=False)
    f = 195 * np.exp(-t * 20.0) + 46
    thump = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * 16.0)
    snap = rng.normal(0, 0.65, len(t)) * np.exp(-t * 42.0)
    write_wav(AUDIO_DIR / "sfx" / "kick_shot.wav", np.tanh((thump + snap * 0.55) * 1.5) * 0.9, sr)

    # First-touch / trap soft tap
    t = np.linspace(0, 0.09, int(sr * 0.09), endpoint=False)
    tap = np.sin(2 * np.pi * 110 * t) * np.exp(-t * 42.0) * 0.55 + rng.normal(0, 0.2, len(t)) * np.exp(-t * 75.0)
    write_wav(AUDIO_DIR / "sfx" / "kick_trap.wav", tap * 0.75, sr)

    # Goalpost metallic clang
    t = np.linspace(0, 0.48, int(sr * 0.48), endpoint=False)
    clang = (
        np.sin(2 * np.pi * 340 * t) * 0.5
        + np.sin(2 * np.pi * 612 * t) * 0.35
        + np.sin(2 * np.pi * 1090 * t) * 0.22
    ) * np.exp(-t * 7.5)
    write_wav(AUDIO_DIR / "sfx" / "post_clang.wav", clang * 0.85, sr)

    # Net swish
    t = np.linspace(0, 0.32, int(sr * 0.32), endpoint=False)
    noise = rng.normal(0, 1.0, len(t))
    # Simple moving-average lowpass/bandpass feel
    kernel = np.ones(8) / 8.0
    swish = np.convolve(noise, kernel, mode="same") * (np.sin(np.pi * t / 0.32) ** 0.7) * np.exp(-t * 5.0)
    write_wav(AUDIO_DIR / "sfx" / "net_swish.wav", swish * 0.8, sr)

    # Pea-whistle helper
    def make_whistle(pulses, trill_hz=36.0):
        parts = []
        for dur, gap, amp in pulses:
            tt = np.linspace(0, dur, int(sr * dur), endpoint=False)
            lfo = 1.0 + 0.12 * np.sin(2 * np.pi * trill_hz * tt)
            carrier = np.sin(2 * np.pi * 2780 * tt + 0.4 * np.sin(2 * np.pi * 2650 * tt))
            env = np.minimum(1.0, tt / 0.015) * np.minimum(1.0, (dur - tt) / 0.025)
            parts.append(carrier * lfo * env * amp)
            if gap > 0:
                parts.append(np.zeros(int(sr * gap)))
        return np.concatenate(parts)

    write_wav(AUDIO_DIR / "sfx" / "whistle_start.wav", make_whistle([(0.42, 0.0, 0.72)]), sr)
    write_wav(AUDIO_DIR / "sfx" / "whistle_foul.wav", make_whistle([(0.16, 0.07, 0.7), (0.34, 0.0, 0.78)]), sr)
    write_wav(AUDIO_DIR / "sfx" / "whistle_end.wav", make_whistle([(0.22, 0.1, 0.7), (0.22, 0.1, 0.7), (0.68, 0.0, 0.82)]), sr)

    # Retro menu clicks & card whoosh
    t = np.linspace(0, 0.045, int(sr * 0.045), endpoint=False)
    write_wav(AUDIO_DIR / "sfx" / "menu_move.wav", np.sin(2 * np.pi * 780 * t) * np.exp(-t * 55) * 0.45, sr)
    t = np.linspace(0, 0.095, int(sr * 0.095), endpoint=False)
    write_wav(AUDIO_DIR / "sfx" / "menu_select.wav", (np.sin(2 * np.pi * 587 * t) + np.sin(2 * np.pi * 880 * t) * 0.7) * np.exp(-t * 28) * 0.45, sr)
    t = np.linspace(0, 0.18, int(sr * 0.18), endpoint=False)
    write_wav(AUDIO_DIR / "sfx" / "card_whoosh.wav", np.sin(2 * np.pi * np.linspace(480, 220, len(t)) * t / 1.0) * np.exp(-t * 14) * 0.45, sr)

    # Crowd loops & surges (converted to OGG)
    with tempfile.TemporaryDirectory() as tmpd:
        tmpd_p = Path(tmpd)

        def make_crowd_noise(dur_s, base_amp, swell_fn):
            n = int(sr * dur_s)
            raw = rng.normal(0, 1.0, n)
            # Multi-band stadium murmur filter via FFT
            spec = np.fft.rfft(raw)
            freqs = np.fft.rfftfreq(n, 1.0 / sr)
            shape = np.exp(-((freqs - 520.0) / 480.0) ** 2) + 0.45 * np.exp(-((freqs - 1350.0) / 650.0) ** 2)
            shape *= (freqs > 85.0)
            filtered = np.fft.irfft(spec * shape, n=n)
            filtered /= (np.max(np.abs(filtered)) + 1e-6)
            tt = np.linspace(0, dur_s, n, endpoint=False)
            env = swell_fn(tt, dur_s)
            # Make seamless loop edges if dur_s >= 4.0
            return filtered * base_amp * env

        amb = make_crowd_noise(6.0, 0.36, lambda tt, d: 0.88 + 0.12 * np.sin(2 * np.pi * tt / d))
        write_wav(tmpd_p / "amb.wav", amb, sr)
        wav_to_ogg(tmpd_p / "amb.wav", AUDIO_DIR / "crowd" / "crowd_ambient.ogg", "2")

        swell = make_crowd_noise(2.6, 0.70, lambda tt, d: np.sin(np.pi * tt / d) ** 0.7)
        write_wav(tmpd_p / "swell.wav", swell, sr)
        wav_to_ogg(tmpd_p / "swell.wav", AUDIO_DIR / "crowd" / "crowd_swell.ogg", "2")

        roar = make_crowd_noise(4.2, 0.90, lambda tt, d: np.minimum(1.0, tt / 0.18) * np.exp(-np.maximum(0.0, tt - 1.2) * 0.65))
        write_wav(tmpd_p / "roar.wav", roar, sr)
        wav_to_ogg(tmpd_p / "roar.wav", AUDIO_DIR / "crowd" / "crowd_goal.ogg", "3")

        groan = make_crowd_noise(2.0, 0.62, lambda tt, d: np.minimum(1.0, tt / 0.12) * np.exp(-tt * 1.1))
        write_wav(tmpd_p / "groan.wav", groan, sr)
        wav_to_ogg(tmpd_p / "groan.wav", AUDIO_DIR / "crowd" / "crowd_groan.ogg", "2")

        # Original 1998-style upbeat stadium rock/synth-brass menu loop (8 bars @ 126 BPM ~ 15.24s)
        bpm = 126.0
        step_s = 60.0 / bpm / 2.0  # eighth notes
        total_steps = 64
        dur_m = total_steps * step_s
        n_m = int(sr * dur_m)
        mix = np.zeros(n_m)

        def note_hz(midi):
            return 440.0 * (2.0 ** ((midi - 69) / 12.0))

        bass_prog = [45, 45, 52, 45, 41, 41, 48, 41, 48, 48, 55, 48, 43, 43, 50, 43] * 4
        lead_mel = [
            69, 0, 72, 74, 76, 0, 74, 72, 69, 0, 67, 69, 72, 0, 0, 0,
            65, 0, 69, 72, 74, 0, 72, 69, 67, 0, 64, 67, 69, 0, 72, 74,
            76, 0, 79, 76, 74, 0, 72, 74, 76, 0, 72, 69, 67, 0, 64, 0,
            69, 72, 74, 76, 79, 0, 76, 74, 72, 0, 74, 72, 69, 0, 0, 0,
        ]
        for s in range(total_steps):
            i0 = int(s * step_s * sr)
            i1 = min(n_m, int((s + 1) * step_s * sr))
            tt = np.linspace(0, (i1 - i0) / sr, i1 - i0, endpoint=False)
            # Punchy synth bass
            bhz = note_hz(bass_prog[s])
            bass = (np.sin(2 * np.pi * bhz * tt) + 0.35 * np.sin(4 * np.pi * bhz * tt)) * np.exp(-tt * 7.0) * 0.25
            mix[i0:i1] += bass
            # Drums on kick/snare/hat
            if s % 4 == 0:
                kick_f = 135 * np.exp(-tt * 35.0) + 48
                mix[i0:i1] += np.sin(2 * np.pi * np.cumsum(kick_f) / sr) * np.exp(-tt * 16.0) * 0.38
            if s % 4 == 2:
                sn = rng.normal(0, 0.25, len(tt)) * np.exp(-tt * 24.0)
                mix[i0:i1] += sn
            mix[i0:i1] += rng.normal(0, 0.04, len(tt)) * np.exp(-tt * 55.0)
            # Brass/FM lead
            lm = lead_mel[s]
            if lm > 0:
                lhz = note_hz(lm)
                brass = np.tanh(1.6 * (np.sin(2 * np.pi * lhz * tt) + 0.45 * np.sin(4 * np.pi * lhz * tt) + 0.25 * np.sin(6 * np.pi * lhz * tt)))
                env = np.minimum(1.0, tt / 0.015) * np.exp(-tt * 4.5)
                mix[i0:i1] += brass * env * 0.20

        mix /= (np.max(np.abs(mix)) + 1e-6)
        write_wav(tmpd_p / "menu.wav", mix * 0.72, sr)
        wav_to_ogg(tmpd_p / "menu.wav", AUDIO_DIR / "music" / "menu_theme_98.ogg", "3")


# ---------------------------------------------------------------------------
# 5. Offline Commentary Bank Synthesis (ja + ar_eg)
# ---------------------------------------------------------------------------
def synthesize_clip(voice: str, speed: int, pitch: int, text: str, out_ogg: Path):
    if out_ogg.exists():
        return
    out_ogg.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmpd:
        tmp_wav = Path(tmpd) / "raw.wav"
        subprocess.run(
            ["espeak-ng", "-v", voice, "-s", str(speed), "-p", str(pitch), "-a", "160", "-w", str(tmp_wav), text],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        # Broadcast booth EQ + gentle compression + subtle stadium slap + trim silence -> OGG
        af = "silenceremove=start_periods=1:start_threshold=-45dB,highpass=f=180,lowpass=f=4800,acompressor=threshold=-16dB:ratio=3:attack=5:release=60,aecho=0.8:0.75:28:0.12,loudnorm=I=-16:TP=-1.5:LRA=7"
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(tmp_wav), "-af", af, "-ar", "22050", "-ac", "1", "-c:a", "libvorbis", "-q:a", "2", str(out_ogg)],
            check=True,
        )


def generate_commentary(teams, surnames_by_id):
    tasks = []
    lexicon = {"phrases": {}, "surnames": surnames_by_id, "teams": {}, "numbers": {}}

    # Phrases
    for ev_key, langs in PHRASE_TEMPLATES.items():
        lexicon["phrases"][ev_key] = {}
        for lang, items in langs.items():
            voice = "ja" if lang == "ja" else "ar"
            base_speed = 178 if lang == "ja" else 166
            base_pitch = 56 if lang == "ja" else 48
            lexicon["phrases"][ev_key][lang] = []
            for pid, display_txt, speak_txt in items:
                rel = f"phrases/{pid}.ogg"
                out_p = AUDIO_DIR / "commentary" / lang / rel
                # Excitement boost for goals/saves/cards
                spd = base_speed + (14 if "GOAL" in ev_key or ev_key in ("SHOT", "CARD_RED") else 0)
                pit = base_pitch + (8 if "GOAL" in ev_key else 0)
                tasks.append((voice, spd, pit, speak_txt, out_p))
                lexicon["phrases"][ev_key][lang].append({
                    "id": pid,
                    "display": display_txt,
                    "phonetic": speak_txt,
                    "file": f"res://assets/audio/commentary/{lang}/{rel}",
                })

    # Surnames
    for sid, sdata in surnames_by_id.items():
        tasks.append(("ja", 174, 54, sdata["espeak_ja"], AUDIO_DIR / "commentary" / "ja" / "names" / f"{sid}.ogg"))
        tasks.append(("ar", 162, 48, sdata["phonetic_ar"], AUDIO_DIR / "commentary" / "ar_eg" / "names" / f"{sid}.ogg"))

    # Teams
    for t in teams:
        tid = t["id"]
        lexicon["teams"][tid] = {"ja": t["name_ja"], "ar_eg": t["name_ar"]}
        tasks.append(("ja", 174, 54, t["name_ja"], AUDIO_DIR / "commentary" / "ja" / "teams" / f"{tid}.ogg"))
        tasks.append(("ar", 162, 48, t["name_ar"], AUDIO_DIR / "commentary" / "ar_eg" / "teams" / f"{tid}.ogg"))

    # Numbers 1..99 (fallback when user edits player name without custom pronunciation)
    for num in range(1, 100):
        ja_num = f"ばんごう {num}"
        ar_num = f"رقم {num}"
        lexicon["numbers"][str(num)] = {"ja": ja_num, "ar_eg": ar_num}
        tasks.append(("ja", 175, 52, f"{num}ばん", AUDIO_DIR / "commentary" / "ja" / "numbers" / f"num_{num:02d}.ogg"))
        tasks.append(("ar", 164, 48, f"رقم {num}", AUDIO_DIR / "commentary" / "ar_eg" / "numbers" / f"num_{num:02d}.ogg"))

    with open(DATA_DIR / "pronunciation_lexicon.json", "w", encoding="utf-8") as f:
        json.dump(lexicon, f, ensure_ascii=False, indent=2)

    print(f"Synthesizing {len(tasks)} commentary audio clips (ja + ar_eg)...")
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(synthesize_clip, *t) for t in tasks]
        for fut in futures:
            fut.result()
    print("Commentary synthesis complete.")


def main():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    teams, surnames_by_id = build_teams_and_lexicon()
    print(f"Generated {len(teams)} teams x 23 players ({sum(len(t['players']) for t in teams)} players), {len(surnames_by_id)} surnames.")
    generate_textures(teams)
    print("Generated retro textures and Android icons.")
    generate_sfx_and_music()
    print("Generated SFX, crowd loops, and menu music.")
    generate_commentary(teams, surnames_by_id)


if __name__ == "__main__":
    main()
