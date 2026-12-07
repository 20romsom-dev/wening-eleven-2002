#!/usr/bin/env python3
"""
Generate complete, clean-room offline Arabic Broadcast Commentary Pack (.ogg) for STRIKER '98:
- Covers ALL match event cues (kickoff, pass, through, cross, header, slide, tackle, attack, counter,
  danger, shot, shot_save, shot_miss, post, save, catch, punch, goal, celebrate, foul, freekick,
  penalty, corner, goalkick, throwin, offside, handball, yellow, red, halftime, half2, ht_analysis,
  fulltime, ft_summary, motm, pre, lineup, tension, carrier, stat_poss, stat_shots).
- Covers ALL 16 1998 Teams (`team_<id>`, `teamgoal_<id>`) including Egypt (`egy`), Croatia (`cro`), Romania (`rou`).
- Covers ALL 22 Egypt 1998 AFCON Champions player names + top star names across the other 15 squads!
- Uses multi-process parallel espeak-ng Arabic synthesis + ffmpeg broadcast stadium EQ/compression/reverb
  and writes exact measured clip durations into `src/audio_manifest.js` so commentary NEVER overlaps!
"""
import concurrent.futures
import json
import os
import re
import subprocess
import tempfile

WORK = "/home/antigravity/striker98_work"
OUT_DIR = os.path.join(WORK, "dist/audio")
os.makedirs(OUT_DIR, exist_ok=True)

with open(os.path.join(WORK, "src/squads.js"), "r", encoding="utf-8") as f:
    raw = f.read()
teams = json.loads(re.search(r"g\.WE_SQUADS\s*=\s*(\[.*\])\s*;", raw, re.S).group(1))

# Rich Egyptian/Arabic football broadcast phrases! (cue -> list of (text, speed_wpm, pitch))
EVENT_CUES = {
    "pre": [
        ("أهلاً بكم أعزائي المشاهدين في سهرة كروية عالمية ممتعة!", 158, 56),
        ("أجواء حماسية رائعة في المدرجات قبل انطلاق هذه القمة الكروية!", 158, 55),
        ("قمة كبيرة منتظرة اليوم بين المنتخبين وسط حضور جماهيري غفير!", 158, 56),
    ],
    "lineup": [
        ("الفريقان في كامل الجاهزية الفنية والبدنية لخوض هذه المواجهة!", 158, 54),
        ("تشكيلة قوية على أرض الملعب والكل يبحث عن الفوز اليوم!", 158, 55),
    ],
    "kickoff": [
        ("صافرة الحكم وتنطلق المباراة!", 165, 58),
        ("ركلة البداية وتنطلق الإثارة على أرض الملعب!", 165, 58),
        ("بسم الله نبدأ أحداث هذا اللقاء الكبير!", 162, 57),
    ],
    "carrier": [
        ("الكرة مع", 172, 55),
        ("تصل إلى", 172, 55),
        ("استلام رائع من", 170, 56),
        ("يتقدم بالكرة", 170, 56),
        ("لمسة جميلة من", 170, 55),
    ],
    "pass": [
        ("تمريرة متقنة في وسط الملعب!", 168, 55),
        ("نقلة سريعة وتبادل رائع للكرات!", 168, 56),
        ("باص أرضي ذكي يفتح المساحة!", 168, 55),
        ("بناء هجومي منظم وتمريرات قصيرة جميلة!", 166, 55),
        ("تحرك ممتاز واستلام في المساحة الخالية!", 168, 56),
    ],
    "through": [
        ("تمريرة بينية خطيرة في ظهر الدفاع!", 172, 62),
        ("يا سلام على البينية القاتلة!", 172, 63),
        ("كرة ساحرة تضرب خط الدفاع بالكامل!", 172, 62),
    ],
    "cross": [
        ("عرضية خطيرة داخل منطقة الجزاء!", 172, 62),
        ("يرفع كرة عكسية بالمقاس داخل الصندوق!", 170, 61),
        ("كرة عرضية عالية والبحث عن ضربة رأس!", 170, 62),
    ],
    "header": [
        ("يرتقي عالياً ويلعب ضربة رأس قوية!", 172, 64),
        ("رأسية خطيرة جداً نحو المرمى!", 174, 65),
        ("ارتقاء رائع وضربة رأس متقنة!", 172, 63),
    ],
    "attack": [
        ("انطلاقة هجومية سريعة الآن!", 168, 58),
        ("تقدم خطير نحو الثلث الأخير من الملعب!", 168, 58),
        ("محاولة لبناء هجمة منظمة من الجبهة!", 166, 57),
        ("ضغط هجومي متواصل بحثاً عن الهدف!", 168, 59),
    ],
    "counter": [
        ("هجمة مرتدة سريعة وخطيرة جداً!", 174, 63),
        ("مرتدة خاطفة والمساحات مفتوحة في الخلف!", 174, 64),
        ("انطلاقة صاروخية في الهجمة المرتدة!", 174, 63),
    ],
    "danger": [
        ("فرصة خطيرة داخل منطقة الجزاء!", 175, 65),
        ("خطورة كبيرة أمام المرمى الآن!", 175, 66),
        ("انفراد خطير ومواجهة مباشرة مع الحارس!", 175, 66),
        ("الحذر واجب هنا، كرة في منتهى الخطورة!", 174, 65),
    ],
    "shot": [
        ("تسديدة قوية على المرمى!", 176, 66),
        ("يصوب قذيفة صاروخية!", 176, 67),
        ("شوتة قوية جداً باتجاه الشباك!", 176, 66),
        ("تسديدة مباغتة من مسافة خطيرة!", 176, 65),
    ],
    "shot_save": [
        ("تسديدة قوية وتألق كبير من حارس المرمى!", 172, 64),
        ("الحارس يتصدى ببراعة وينقذ مرماه!", 172, 64),
    ],
    "shot_miss": [
        ("تعلو العارضة وتضيع فرصة محققة!", 168, 60),
        ("تمر بجوار القائم بقليل إلى خارج الملعب!", 168, 60),
        ("تسديدة بعيدة تذهب إلى ركلة مرمى!", 166, 58),
    ],
    "post": [
        ("يا إلهي! الكرة ترتطم بالقائم!", 176, 68),
        ("في العارضة! الحظ يعاندهم في هذه اللقطة!", 176, 68),
    ],
    "save": [
        ("تصدي أسطوري من حارس المرمى!", 174, 66),
        ("إنقاذ خرافي على خط المرمى!", 174, 66),
        ("الحارس يطير ويتعملق في التصدي للكرة!", 174, 65),
    ],
    "catch": [
        ("الحارس يمسك الكرة بثبات وأمان!", 166, 56),
        ("خروج موفق من الحارس ويمسك الكرة على دفعة واحدة!", 166, 56),
    ],
    "punch": [
        ("قبضة يد قوية من الحارس يبعد بها الخطر!", 170, 62),
        ("الحارس يشتت الكرة بقبضة يده بعيداً عن المرمى!", 170, 62),
    ],
    "tackle": [
        ("تدخل دفاعي نظيف واستخلاص رائع للكرة!", 168, 58),
        ("افتكاك ممتاز للكرة بدون خطأ!", 168, 58),
    ],
    "slide": [
        ("زحلقة فدائية رائعة يقطع بها الكرة!", 172, 61),
        ("تدخل أرضي حاسم في اللحظة الأخيرة!", 172, 61),
    ],
    "press": [
        ("ضغط عالي قوي لاستعادة الكرة!", 168, 58),
        ("محاصرة دفاعية قوية على حامل الكرة!", 168, 58),
    ],
    "goal": [
        ("جوووول! جوووول! هدف عالمي يهز الشباك!", 166, 70),
        ("جوووول! الله الله الله! كرة في المقص لا تصد ولا ترد!", 166, 70),
        ("هدف رائع! المدرجات تشتعل فرحاً بهذا الهدف الجميل!", 168, 69),
        ("جوووول! إنهاء مثالي في الشباك وفرحة جنونية!", 166, 70),
        ("هدف ولا أروع! تسديدة متقنة تعانق الشباك!", 168, 69),
    ],
    "celebrate": [
        ("فرحة عارمة من اللاعبين والجماهير في المدرجات!", 164, 63),
        ("احتفال مستحق بعد هذه اللعبة الفنية الرائعة!", 164, 62),
    ],
    "foul": [
        ("صافرة الحكم! خطأ واضح وضربة حرة!", 166, 58),
        ("تدخل خشن والحكم يحتسب مخالفة فورية!", 166, 58),
        ("مخالفة صريحة يوقف بها الحكم اللعب!", 166, 57),
    ],
    "freekick": [
        ("ضربة حرة مباشرة في مكان خطير والحائط البشري يترقب!", 164, 60),
        ("ركلة حرة ثابتة، هل نشاهد تسديدة مقوسة من فوق الحائط؟", 164, 60),
    ],
    "penalty": [
        ("ضربة جزاء! الحكم يشير إلى نقطة الجزاء بدون تردد!", 172, 68),
        ("ركلة جزاء حاسمة! مواجهة أعصاب بين المسدد والحارس!", 170, 67),
    ],
    "corner": [
        ("ركلة ركنية خطيرة وتقدم أصحاب القامات الطويلة!", 166, 60),
        ("ضربة ركنية جديدة، ترقب كبير داخل منطقة الجزاء!", 166, 60),
    ],
    "goalkick": [
        ("ركلة مرمى، الحارس يستعد لبناء الهجمة من الخلف!", 162, 54),
        ("ضربة مرمى لإعادة ترتيب الصفوف والانطلاق من جديد!", 162, 54),
    ],
    "throwin": [
        ("رمية تماس من على خط الجانب!", 164, 54),
        ("الكرة تخرج إلى رمية تماس سريعة!", 164, 54),
    ],
    "offside": [
        ("راية مرفوعة من المساعد وتسلل واضح!", 166, 58),
        ("تسلل يحتسبه الحكم المساعد في توقيت سليم!", 166, 58),
    ],
    "handball": [
        ("لمسة يد واضحة وصافرة فورية من حكم اللقاء!", 168, 60),
        ("الحكم يحتسب لمسة يد في هذه الكرة!", 168, 60),
    ],
    "yellow": [
        ("بطاقة صفراء يشهرها الحكم بعد هذا التدخل القوي!", 164, 61),
        ("إنذار مستحق وكارت أصفر للاعب!", 164, 61),
    ],
    "red": [
        ("بطاقة حمراء مباشرة وطرد من أرض الملعب!", 168, 67),
        ("كارت أحمر! الفريق سيكمل المباراة بنقص عددي!", 168, 66),
    ],
    "tension": [
        ("الدقائق الأخيرة الحاسمة والأعصاب مشدودة في الملعب!", 168, 63),
        ("إثارة كبيرة في اللحظات الأخيرة والكل يبحث عن الحسم!", 168, 63),
    ],
    "halftime": [
        ("صافرة نهاية الشوط الأول بعد أداء قوي ومثير من الفريقين!", 160, 56),
        ("الحكم يعلن نهاية أحداث الشوط الأول، استراحة قصيرة ونعود!", 160, 56),
    ],
    "ht_analysis": [
        ("شوط أول حافل بالفرص والتكتيك العالي بين المنتخبين!", 158, 54),
    ],
    "half2": [
        ("ينطلق الشوط الثاني الآن وسط حماس جماهيري كبير!", 164, 59),
        ("صافرة بداية الشوط الثاني، خمس وأربعون دقيقة من الإثارة!", 164, 59),
    ],
    "fulltime": [
        ("صافرة النهاية! وتنتهي هذه الملحمة الكروية الرائعة!", 162, 62),
        ("الحكم يطلق صافرة الختام معلناً نهاية المباراة!", 162, 61),
    ],
    "ft_summary": [
        ("مباراة كبيرة استحقت المتابعة حتى اللحظة الأخيرة، شكراً لطيب المتابعة!", 158, 55),
    ],
    "motm": [
        ("تألق لافت ومجهود فردي وجماعي كبير حسم نتيجة اللقاء!", 158, 56),
    ],
    "stat_poss": [
        ("صراع قوي على الاستحواذ والسيطرة في منطقة المناورات!", 162, 55),
    ],
    "stat_shots": [
        ("محاولات هجومية عديدة وتسديدات خطيرة على المرميين!", 162, 56),
    ],
}

TEAM_AR = {
    "bra": "منتخب البرازيل",
    "arg": "منتخب الأرجنتين",
    "fra": "منتخب فرنسا",
    "ita": "منتخب إيطاليا",
    "ger": "منتخب ألمانيا",
    "eng": "منتخب إنجلترا",
    "ned": "منتخب هولندا",
    "esp": "منتخب إسبانيا",
    "jpn": "منتخب اليابان",
    "kor": "منتخب كوريا الجنوبية",
    "mex": "منتخب المكسيك",
    "nga": "منتخب نيجيريا",
    "cmr": "منتخب الكاميرون",
    "egy": "منتخب مصر الفراعنة",
    "cro": "منتخب كرواتيا",
    "rou": "منتخب رومانيا",
}

STAR_AR = {
    # Brazil
    "taffarel": "تافاريل", "cafu": "كافو", "aldair": "ألدايير", "roberto_carlos": "روبرتو كارلوس",
    "dunga": "دونجا", "ronaldo": "رونالدو الظاهرة", "rivaldo": "ريفالدو", "bebeto": "بيبيتو", "denilson": "دينيلسون",
    # Argentina
    "roa": "كارلوس روا", "ayala": "أيالا", "zanetti": "خافيير زانيتي", "simeone": "سيميوني",
    "veron": "خوان فيرون", "ortega": "أورتيجا", "batistuta": "باتيستوتا", "lopez": "كلاوديو لوبيز", "crespo": "هرنان كريسبو",
    # France
    "barthez": "فابيان بارتيز", "lama": "برنار لاما", "thuram": "تورام", "desailly": "ديسايي",
    "blanc": "لوران بلان", "lizarazu": "ليزارازو", "zidane": "زين الدين زيدان", "deschamps": "ديشامب",
    "petit": "إيمانويل بيتي", "vieira": "باتريك فييرا", "djorkaeff": "جوركاييف", "henry": "تييري هنري", "trezeguet": "تريزيجيه",
    # Italy
    "pagliuca": "باليوكا", "buffon": "بوفون", "maldini": "باولو مالديني", "cannavaro": "كانافارو",
    "nesta": "أليساندرو نيستا", "albertini": "ألبرتيني", "piero": "دل بييرو", "roberto_baggio": "روبرتو باجيو",
    "vieri": "كريستيان فييري", "inzaghi": "إنزاجي",
    # Germany
    "kopke": "أندرياس كوبكه", "kahn": "أوليفر كان", "matthaus": "لوثر ماتيوس", "kohler": "يورجن كولر",
    "moller": "أندرياس مولر", "klinsmann": "يورجن كلينسمان", "bierhoff": "أوليفر بيرهوف",
    # England
    "seaman": "ديفيد سيمان", "campbell": "سول كامبل", "adams": "توني آدامز", "beckham": "ديفيد بيكهام",
    "scholes": "بول سكولز", "ince": "بول إينس", "shearer": "آلان شيرر", "owen": "مايكل أوين",
    # Netherlands
    "van_der_sar": "فان دير سار", "stam": "ياب ستام", "frank_de_boer": "فرانك دي بور", "davids": "إدجار ديفيدز",
    "seedorf": "كلارنس سيدورف", "overmars": "أوفرمارس", "bergkamp": "دينيس بيركامب", "kluivert": "باتريك كلويفرت",
    # Spain
    "zubizarreta": "زوبيزاريتا", "hierro": "فرناندو هييرو", "raul": "راؤول جونزاليس", "morientes": "موريينتيس", "enrique": "لويس إنريكي",
    # Others
    "nakata": "ناكامورا ناكاتا", "kawaguchi": "كاواجوتشي", "campos": "خورخي كامبوس", "hernandez": "لويس هرنانديز",
    "blanco": "بلانكو", "okocha": "أوكوتشا", "kanu": "نوانكو كانو", "west": "تاريبو ويست", "babangida": "بابانجيدا",
    "mboma": "باتريك مبوما", "song": "ريجوبير سونج", "eto_o": "صامويل إيتو",
    "suker": "دافور شوكر", "boban": "زفونيمير بوبان", "prosinecki": "بروسينتشكي", "jarni": "يارني",
    "hagi": "جورجي هاجي", "gheorghe_popescu": "بوبيسكو", "ilie": "أدريان إيلي", "moldovan": "مولدوفان",
}

def slug_of(s):
    s = s.lower()
    # Normalize common diacritics matching main.js slugOf
    subs = str.maketrans("áàâäãåéèêëíìîïóòôöõúùûüçñšžćđăîșț", "aaaaaaeeeeiiiiooooouuuucnszcdaist")
    s = s.translate(subs)
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")

# Add all 22 Egypt players from squads.js!
for t in teams:
    if t["id"] == "egy":
        for p in t["squad"]:
            STAR_AR[slug_of(p["disp"])] = p.get("ar") or p["disp"]
            STAR_AR[slug_of(p["name"])] = p.get("ar") or p["name"]

tasks = []
for cue, items in EVENT_CUES.items():
    n = len(items)
    for idx, (txt, wpm, pitch) in enumerate(items, 1):
        fname = f"{cue}.ogg" if n == 1 else f"{cue}_{idx:02d}.ogg"
        tasks.append((cue, idx, n, fname, txt, wpm, pitch))

for tid, ar_name in TEAM_AR.items():
    tasks.append((f"team_{tid}", 1, 1, f"team_{tid}.ogg", ar_name, 162, 56))
    tasks.append((f"teamgoal_{tid}", 1, 1, f"teamgoal_{tid}.ogg", f"هدف لصالح {ar_name}!", 166, 66))

seen_slugs = set()
for slug, ar_txt in sorted(STAR_AR.items()):
    if not slug or slug in seen_slugs:
        continue
    seen_slugs.add(slug)
    cue = f"name_{slug}"
    tasks.append((cue, 1, 1, f"{cue}.ogg", ar_txt, 165, 58))

def render_one(item):
    cue, idx, total_n, fname, txt, wpm, pitch = item
    out_path = os.path.join(OUT_DIR, fname)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        wav_path = tf.name
    try:
        subprocess.run(
            ["espeak-ng", "-v", "ar", "-s", str(wpm), "-p", str(pitch), "-a", "190", "-w", wav_path, txt],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        # Stadium broadcast mic chain: highpass 110Hz, warm presence boost at 2.6kHz, gentle stadium slapback echo, dynaudnorm, Vorbis OGG 32kHz mono
        af = "highpass=f=115,lowpass=f=7200,equalizer=f=240:t=q:w=1.2:g=2.5,equalizer=f=2700:t=q:w=1.4:g=3.0,aecho=0.8:0.82:38:0.16,apad=pad_dur=0.06"
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", wav_path, "-af", af, "-ar", "32000", "-ac", "1", "-c:a", "libvorbis", "-q:a", "3", out_path],
            check=True
        )
        # Measure exact duration with ffprobe
        pr = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", out_path],
            capture_output=True, text=True, check=True
        )
        dur = round(float(pr.stdout.strip()), 3)
        return (cue, total_n, fname, dur)
    finally:
        if os.path.exists(wav_path):
            os.unlink(wav_path)

print(f"Generating {len(tasks)} Arabic commentary OGG clips across CPU cores...")
results = []
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    for r in ex.map(render_one, tasks):
        results.append(r)

cue_counts = {}
clip_durs = {}
cue_max_dur = {}
for cue, total_n, fname, dur in results:
    cue_counts[cue] = total_n
    clip_durs[fname[:-4]] = dur
    cue_max_dur[cue] = max(cue_max_dur.get(cue, 0.0), dur)

spec_str = ",".join(f"{k}:{v}" for k, v in sorted(cue_counts.items()))
manifest_js = (
    "/* Generated Arabic Broadcast Commentary Manifest & Exact Clip Durations */\n"
    "(function(g){\n"
    f"  g.WE_PACK_SPEC = '{spec_str}';\n"
    f"  g.WE_CLIP_DURS = {json.dumps(clip_durs, separators=(',', ':'))};\n"
    f"  g.WE_CUE_DURS = {json.dumps(cue_max_dur, separators=(',', ':'))};\n"
    "})(typeof window !== 'undefined' ? window : globalThis);\n"
)
with open(os.path.join(WORK, "src/audio_manifest.js"), "w", encoding="utf-8") as f:
    f.write(manifest_js)

tot_bytes = sum(os.path.getsize(os.path.join(OUT_DIR, fn)) for fn in os.listdir(OUT_DIR) if fn.endswith(".ogg"))
print(f"Done! {len(results)} clips generated ({tot_bytes / (1024*1024):.2f} MB), {len(cue_counts)} cue groups.")
