# Prompt Studio → finished video worker: claims queued prompt_videos and produces each one end to end.
#  1. character reference sheet (OpenAI image API, from the project's sheet prompt)
#  2. one first-frame image per clip, drawn with the sheet attached so the characters stay the same (image edits)
#  3. each image is animated by xAI Grok Imagine with the clip's Grok prompt (dialogue, shots, sound), in parallel
#  4. montage: clips butted together, silences longer than 0.2 s at the joins cut, 0.5 s kept after the last word
#  5. the video goes to the customer's library (and the cover, when the project has one, next to it); any failure refunds
# Keys: the image and video keys are read from the `prompt-videos` Edge Function (worker_keys, RENDER_WORKER_TOKEN),
# so they live only in the Edge Function secrets. Other secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
import base64, difflib, hashlib, json, os, re, shutil, subprocess, tempfile, time, traceback, urllib.error, urllib.parse, urllib.request, unicodedata, uuid
from concurrent.futures import ThreadPoolExecutor

SB = os.environ["SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
WORKER = os.environ.get("MODAL_TASK_ID", "pv-" + uuid.uuid4().hex[:6])
W, H, FPS = 1080, 1920, 30
MAX_BYTES = 45 * 1024 * 1024   # Supabase storage refuses uploads above 50 MB
IMG_W, IMG_H = 1024, 1536          # the OpenAI portrait size; cropped to 9:16 (864x1536) before animation
GAP_KEEP, END_KEEP = 0.1, 0.5      # silence kept at each join / after the very last word
VIDEO_TIMEOUT = 25 * 60            # one Grok clip may take this long at most
OPENAI = "https://api.openai.com/v1"
XAI = "https://api.x.ai/v1"


class UserError(Exception):
    pass


def log(job, *a):
    print(f"[pv {job[:8]}]", *a, flush=True)


def http(method, url, body=None, headers=None, timeout=120, raw=False):
    data = None
    h = dict(headers or {})
    if body is not None and not isinstance(body, (bytes, bytearray)):
        data = json.dumps(body).encode(); h.setdefault("Content-Type", "application/json")
    elif body is not None:
        data = body
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            out = r.read()
            return out if raw else (json.loads(out) if out else None)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {url.split('?')[0]} -> {e.code}: {e.read()[:600].decode(errors='replace')}")


def retry(fn, tries=3, wait=8):
    for k in range(tries):
        try:
            return fn()
        except Exception as e:  # network hiccups and 429/5xx: try again a little later
            msg = str(e)
            if k == tries - 1 or re.search(r"-> 4(00|01|03|04|22)\b", msg): raise
            time.sleep(wait * (k + 1))


def sb(method, path, body=None, prefer=None, raw=False, headers=None, timeout=120):
    h = {"apikey": KEY, "Authorization": f"Bearer {KEY}", **(headers or {})}
    if prefer: h["Prefer"] = prefer
    return http(method, f"{SB}{path}", body, h, raw=raw, timeout=timeout)


def setjob(jid, **fields):
    sb("PATCH", f"/rest/v1/prompt_videos?id=eq.{jid}", fields, prefer="return=minimal")


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def upload(bucket, path, data, mime):
    sb("POST", f"/storage/v1/object/{bucket}/{path}", data, headers={"Content-Type": mime, "x-upsert": "true"}, timeout=600)


def key_of(*parts):
    """stable key for a generated asset: same inputs -> same image or clip (lets a relaunch reuse what was already paid for)"""
    return hashlib.sha256("\x1f".join(str(p) for p in parts).encode()).hexdigest()[:32]


def cached(uid, key, ext):
    """bytes of an image/clip generated earlier for this customer with exactly the same inputs, or None"""
    try:
        return sb("GET", f"/storage/v1/object/renders/{uid}/pvcache/{key}.{ext}", raw=True, timeout=120)
    except Exception:
        return None


def keep(uid, key, ext, data, mime):
    try:
        upload("renders", f"{uid}/pvcache/{key}.{ext}", data, mime)
    except Exception as e:  # the cache is a saving, never a reason to fail
        print("cache write skipped", e, flush=True)


def remove(bucket, paths):
    """deletes storage files (best effort: storage space is a saving, never a reason to fail)"""
    paths = [p for p in paths if p]
    for i in range(0, len(paths), 100):
        try:
            sb("DELETE", f"/storage/v1/object/{bucket}", {"prefixes": paths[i:i + 100]})
        except Exception as e:
            print("cleanup skipped", e, flush=True)


def signed(bucket, path, seconds=3 * 3600):
    out = sb("POST", f"/storage/v1/object/sign/{bucket}/{path}", {"expiresIn": seconds})
    return SB + "/storage/v1" + out["signedURL"]


def run(*cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def keys():
    out = http("POST", f"{SB}/functions/v1/prompt-videos", {"action": "worker_keys"},
               {"Authorization": f"Bearer {os.environ['RENDER_WORKER_TOKEN']}", "apikey": KEY}, timeout=30)
    if not out.get("openai") or not out.get("xai"): raise RuntimeError("image or video key missing in the Edge Function secrets")
    return out["openai"], out["xai"]


# ---------------------------------------------------------------- images (OpenAI)
def multipart(fields, files):
    boundary = uuid.uuid4().hex
    parts = []
    for k, v in fields.items():
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    for k, (name, data, mime) in files:
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"; filename="{name}"\r\nContent-Type: {mime}\r\n\r\n'.encode() + data + b"\r\n")
    parts.append(f"--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def mime_of(b):
    return "image/png" if b[:4] == b"\x89PNG" else "image/webp" if b[8:12] == b"WEBP" else "image/jpeg"


SAFE = (" Family-friendly image for all audiences: no blood, no gore, no wounds, no corpses, no weapons, no children in danger;"
        " tension shown only through expressions, light and atmosphere.")
# words that make the image safety check refuse a scene; replaced by milder equivalents on the 2nd and 3rd attempts
SOFTEN = [(r"\b(childlike|child|children|kid|kids|little girl|little boy|toddler|baby)\b", "young adult"),
          (r"\b(blood|bloody|bleeding|gore|gory)\b", "red light"), (r"\b(corpse|dead body|cadaver|body bag)\b", "silhouette"),
          (r"\b(dead|death|dying|killed|kill|murder|murdered)\b", "frozen"), (r"\b(knife|gun|pistol|weapon|axe|blade)\b", "flashlight"),
          (r"\b(grave|buried|burial|coffin)\b", "old garden"), (r"\b(wound|wounds|scar|scars|injury|injured|bruise|bruises)\b", "shadow"),
          (r"\b(dirt|soil|mud|muddy|smudges?)\b", "dust"), (r"\b(apparition|ghost|ghostly|demon|possessed)\b", "mysterious figure"),
          (r"\b(naked|nude|underwear|lingerie)\b", "dressed")]


def soften(prompt):
    out = prompt
    for pat, rep in SOFTEN:
        out = re.sub(pat, rep, out, flags=re.I)
    return out + SAFE


def draw(okey, plan, prompt, ref=None, quality=None):
    """one portrait PNG; with `ref` (the sheet PNG, or a list of reference images) the characters are drawn from it.
    A scene refused by the safety check is softened automatically and drawn again: the customer never has to edit it."""
    def call(p):
        if ref is None:
            out = http("POST", f"{OPENAI}/images/generations", {"model": plan["image_model"], "prompt": p, "size": f"{IMG_W}x{IMG_H}",
                                                               "quality": quality or plan["image_quality"], "n": 1, "moderation": "low"},
                       {"Authorization": f"Bearer {okey}"}, timeout=360)
        else:
            body, ctype = multipart({"model": plan["image_model"], "prompt": p, "size": f"{IMG_W}x{IMG_H}", "quality": quality or plan["image_quality"], "n": "1", "moderation": "low"},
                                    [("image[]", (f"ref{k}.{mime_of(r).split('/')[1]}", r, mime_of(r))) for k, r in enumerate(ref if isinstance(ref, list) else [ref])])
            out = http("POST", f"{OPENAI}/images/edits", body, {"Authorization": f"Bearer {okey}", "Content-Type": ctype}, timeout=360)
        return base64.b64decode(out["data"][0]["b64_json"])
    # 1st: as written; 2nd: same + "family-friendly"; 3rd and 4th: risky words replaced (the check is also partly random)
    tries = [prompt, prompt + SAFE, soften(prompt), soften(prompt)]
    for attempt, p in enumerate(tries):
        try:
            return retry(lambda: call(p))
        except RuntimeError as e:
            if "moderation" not in str(e).lower() and "safety" not in str(e).lower():
                raise
            print(f"[draw] safety refusal, attempt {attempt + 1}/{len(tries)}", flush=True)
            if attempt == len(tries) - 1:
                raise UserError("Une scène n'a pas pu être dessinée. Vos crédits ont été rendus : relancez la vidéo.")
            time.sleep(3)


def to_916(png, dst):
    """center-crop the 2:3 portrait to 9:16 (what Grok animates and what the final video is)"""
    src = dst + ".src.png"
    open(src, "wb").write(png)
    run("ffmpeg", "-v", "error", "-y", "-i", src, "-vf", "crop=trunc(ih*9/16/2)*2:ih", dst)
    return open(dst, "rb").read()


# ---------------------------------------------------------------- animation (xAI Grok Imagine)
def animate(xkey, plan, clip, image_url, dst, label):
    body = {"model": plan["video_model"], "prompt": clip["grok_prompt"], "image": {"url": image_url},
            "duration": int(clip["seconds"]), "resolution": plan["resolution"], "aspect_ratio": "9:16"}
    hdr = {"Authorization": f"Bearer {xkey}"}
    # retried only when Grok clearly refused the order (429/5xx): after a timeout the first order may already be running
    # and billed, so sending it again would pay for the same clip twice
    sub = None
    for k in range(3):
        try:
            sub = http("POST", f"{XAI}/videos/generations", body, hdr, timeout=180); break
        except RuntimeError as e:
            if k == 2 or not re.search(r"-> (429|5\d\d)\b", str(e)): raise
            time.sleep(10 * (k + 1))
    rid = sub.get("request_id") or sub.get("id")
    if not rid: raise RuntimeError(f"no request id from the video API: {json.dumps(sub)[:300]}")
    t0 = time.time()
    while True:
        time.sleep(6)
        st = retry(lambda: http("GET", f"{XAI}/videos/{rid}", None, hdr, timeout=60))
        status = (st.get("status") or "").lower()
        url = (st.get("video") or {}).get("url") or st.get("url")
        if url and status in ("", "done", "completed", "succeeded"):
            open(dst, "wb").write(retry(lambda: http("GET", url, None, None, timeout=300, raw=True)))
            return
        if status in ("failed", "expired", "error", "cancelled"):
            reason = json.dumps(st)[:400]
            if re.search(r"moderat|safety|policy", reason, re.I):
                raise UserError(f"Le clip {label} a été refusé par le filtre de sécurité de l’animation. Modifiez-le puis relancez.")
            raise RuntimeError(f"clip {label} {status}: {reason}")
        if time.time() - t0 > VIDEO_TIMEOUT: raise RuntimeError(f"clip {label} still not ready after {VIDEO_TIMEOUT // 60} min")


# ---------------------------------------------------------------- montage
def duration(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path]).strip())


def has_audio(path):
    return bool(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", path]).strip())


def speech_bounds(path, dur):
    """first and last moment with sound (silence = below -38 dB for 0.2 s or more)"""
    if not has_audio(path): return 0.0, dur
    err = subprocess.run(["ffmpeg", "-v", "info", "-i", path, "-af", "silencedetect=noise=-38dB:d=0.2", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    first = ends[0] if starts and starts[0] <= 0.05 and ends else 0.0
    last = dur
    if starts and (len(ends) < len(starts) or ends[-1] >= dur - 0.05): last = starts[-1]
    if last - first < 0.5: return 0.0, dur
    return first, last


def montage(clips, out, tmp):
    """joins the clips (silences trimmed); returns, per clip, (start kept in the clip, its length in the final video)"""
    parts, kept = [], []
    for i, src in enumerate(clips):
        dur = duration(src)
        a, b = speech_bounds(src, dur)
        start = max(0.0, a - GAP_KEEP) if i > 0 else 0.0                   # the hook keeps its very first frame
        end = min(dur, b + (END_KEEP if i == len(clips) - 1 else GAP_KEEP))
        kept.append((start, end - start))
        part = os.path.join(tmp, f"part{i}.mp4")
        audio = [] if has_audio(src) else ["-f", "lavfi", "-t", f"{dur}", "-i", "anullsrc=r=48000:cl=stereo"]
        amap = "0:a:0" if not audio else "1:a:0"   # Grok clips also carry a cover picture: take the first video stream only
        run("ffmpeg", "-v", "error", "-y", "-i", src, *audio, "-ss", f"{start:.3f}", "-to", f"{end:.3f}",
            "-vf", f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},setsar=1",
            "-map", "0:v:0", "-map", amap, "-af", "aresample=48000", "-ac", "2",
            # bitrate cap keeps a ~80 s film well under the 50 MB storage upload limit
            "-c:v", "libx264", "-crf", "20", "-maxrate", "3500k", "-bufsize", "7000k", "-preset", "medium",
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", part)
        parts.append(part)
    lst = os.path.join(tmp, "list.txt")
    open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
    run("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", "-movflags", "+faststart", out)
    if os.path.getsize(out) > MAX_BYTES:   # safety net: re-encode to a size that fits
        kbps = max(800, int(MAX_BYTES * 8 / 1000 / max(1.0, duration(out))) - 200)
        big = out + ".big.mp4"
        os.replace(out, big)
        run("ffmpeg", "-v", "error", "-y", "-i", big, "-c:v", "libx264", "-b:v", f"{kbps}k", "-maxrate", f"{kbps}k",
            "-bufsize", f"{kbps * 2}k", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
            "-movflags", "+faststart", out)
    return kept


# ---------------------------------------------------------------- subtitles + music (wizard options)
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "fonts")
SITE = os.environ.get("STORYIT_SITE", "https://www.storyit.fun")


def ass_time(t):
    t = max(0.0, t); h = int(t // 3600); m = int(t % 3600 // 60); sec = t % 60
    return f"{h}:{m:02d}:{sec:05.2f}"


def ass_escape(t):
    return t.replace("\\", "").replace("{", "(").replace("}", ")").replace("\n", " ")


def norm_word(w):
    w = unicodedata.normalize("NFD", w.lower())
    return "".join(ch for ch in w if ch.isalnum() and not unicodedata.combining(ch))


def spoken_words(src, tmp, okey):
    """every word really spoken in the finished video, with its own start/end (OpenAI Whisper), or None"""
    if not okey or not has_audio(src): return None
    try:
        audio = os.path.join(tmp, "voice.mp3")
        run("ffmpeg", "-v", "error", "-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "libmp3lame", "-b:a", "64k", audio)
        fields = {"model": "whisper-1", "response_format": "verbose_json", "timestamp_granularities[]": "word"}
        body, ctype = multipart(fields, [("file", ("voice.mp3", open(audio, "rb").read(), "audio/mpeg"))])
        out = retry(lambda: http("POST", f"{OPENAI}/audio/transcriptions", body, {"Authorization": f"Bearer {okey}", "Content-Type": ctype}, timeout=180))
        words = [{"w": str(x.get("word", "")).strip(), "s": float(x["start"]), "e": float(x["end"])} for x in (out or {}).get("words") or []]
        words = [x for x in words if x["w"] and x["e"] >= x["s"]]
        return words or None
    except Exception as e:  # the subtitles fall back on the script's timings
        print("subtitle timing skipped", e, flush=True)
        return None


def timed_script_words(plan, kept, spoken):
    """The script's words (right spelling) on the timings of the words really spoken. Script and transcript are
    matched word by word; a script word with no match gets its time from its neighbours. When the voices said
    something else (less than 40 % matched), the transcript itself is shown, so the text always follows the voice."""
    script, offset = [], 0.0
    for c, (start, length) in zip(plan["clips"], kept):
        for li, ln in enumerate(c.get("lines") or []):
            for w in ass_escape(ln.get("text", "")).split():
                script.append({"w": w, "line": (id(c), li), "s0": offset + max(0.0, float(ln["start"]) - start)})
        offset += length
    if not spoken:
        return None
    a, b = [norm_word(x["w"]) for x in script], [norm_word(x["w"]) for x in spoken]
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    match = {}
    for blk in sm.get_matching_blocks():
        for k in range(blk.size): match[blk.a + k] = blk.b + k
    if not script or len(match) < 0.4 * len(script):
        return [{"w": x["w"], "s": x["s"], "e": x["e"], "line": None} for x in spoken]
    out = []
    for i, x in enumerate(script):
        if i in match:
            sw = spoken[match[i]]; out.append({"w": x["w"], "s": sw["s"], "e": sw["e"], "line": x["line"]})
        else:
            out.append({"w": x["w"], "s": None, "e": None, "line": x["line"]})
    # unmatched words: share the time between the matched neighbours
    i = 0
    while i < len(out):
        if out[i]["s"] is not None: i += 1; continue
        j = i
        while j < len(out) and out[j]["s"] is None: j += 1
        lo = out[i - 1]["e"] if i > 0 else (out[j]["s"] - 0.3 * (j - i) if j < len(out) else 0.0)
        hi = out[j]["s"] if j < len(out) else lo + 0.3 * (j - i)
        lo = max(0.0, lo); hi = max(hi, lo + 0.05 * (j - i)); step = (hi - lo) / (j - i)
        for k in range(i, j): out[k]["s"], out[k]["e"] = lo + step * (k - i), lo + step * (k - i + 1)
        i = j
    return out


def ass_color(hexc, alpha="00"):
    h = (hexc or "#FFFFFF").lstrip("#")
    return f"&H{alpha}{h[4:6]}{h[2:4]}{h[0:2]}".upper()


def look_of(plan, style):
    """the subtitle look of the order (wizard options); older orders only have a style name"""
    lk = plan.get("subtitle_look")
    if lk: return lk
    old = {"karaoke": dict(active="#FFE500", anim="karaoke", upper=True, outline="thick", italic=False),
           "italique": dict(active=None, anim="none", upper=False, outline="shadow", italic=True)}
    base = dict(font="Inter Display", color="#FFFFFF", active=None, size=96, position="bottom", words=4, upper=True, anim="none", outline="thick", italic=False)
    base.update(old.get(style, {}))
    return base


def subtitles_ass(plan, kept, style, spoken=None):
    """ASS file: chunks of a few words shown one after the other (TikTok style), timed on the voices really spoken
    (spoken_words) when available, otherwise on the script's line timings. The look (font, colours, size, position,
    words at a time, capitals, animation, outline) comes from the wizard (plan["subtitle_look"])."""
    lk = look_of(plan, style)
    col, act = lk.get("color") or "#FFFFFF", lk.get("active")
    anim, outline = lk.get("anim") or "none", lk.get("outline") or "thick"
    if anim in ("highlight", "box", "karaoke") and not act: act = "#FFE500"
    size = int(lk.get("size") or 96); per_chunk = max(1, min(4, int(lk.get("words") or 3)))
    font = str(lk.get("font") or "Inter Display").replace(",", " ")
    bold = -1 if font == "Inter Display" else 0
    if font == "Inter Display": font = "Inter Display ExtraBold"
    # karaoke: the words switch from Secondary (not yet said) to Primary (said)
    primary, secondary = (ass_color(act), ass_color(col)) if anim == "karaoke" else (ass_color(col), ass_color(col))
    border, ol, sh, olc, back = 1, 7, 2, "&H00000000", "&H96000000"
    if outline == "thin": ol, sh = 3, 1
    elif outline == "shadow": ol, sh, back = 1, 6, "&H64000000"
    elif outline == "glow": ol, sh, olc = 5, 0, ass_color(col, "40")
    elif outline == "box": border, ol, sh, olc, back = 3, 16, 0, "&H50000000", "&H50000000"
    align, margin = {"top": (8, 330), "middle": (5, 0)}.get(lk.get("position"), (2, 560))
    head = ("[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n"
            "[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, "
            "ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
            f"Style: Sub,{font},{size},{primary},{secondary},{olc},{back},{bold},{-1 if lk.get('italic') else 0},0,0,100,100,0,0,{border},{ol},{sh},{align},90,90,{margin},1\n"
            "\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
    glow = "\\blur6" if outline == "glow" else ""
    intro = {"pop": "\\fscx70\\fscy70\\t(0,110,\\fscx110\\fscy110)\\t(110,190,\\fscx100\\fscy100)",
             "bounce": "\\fscy55\\t(0,90,\\fscy120)\\t(90,170,\\fscy92)\\t(170,240,\\fscy100)",
             "fade": "\\fad(140,60)"}.get(anim, "")
    up = (lambda t: t.upper()) if lk.get("upper", True) else (lambda t: t)

    # the timed words: the voices really spoken, or the script's line timings shared evenly between the words
    timed = timed_script_words(plan, kept, spoken)
    if not timed:
        timed, offset = [], 0.0
        for c, (start, length) in zip(plan["clips"], kept):
            for li, ln in enumerate(c.get("lines") or []):
                words = ass_escape(ln.get("text", "")).split()
                a, b = max(0.0, float(ln["start"]) - start), min(length, float(ln["end"]) - start)
                if not words or b <= a: continue
                per = (b - a) / len(words)
                for k, w in enumerate(words):
                    timed.append({"w": w, "s": offset + a + per * k, "e": offset + a + per * (k + 1), "line": (id(c), li)})
            offset += length
    chunks, cur = [], []
    for w in timed:
        if cur and (len(cur) >= per_chunk or w["line"] != cur[-1]["line"] or w["s"] - cur[-1]["e"] > 0.35): chunks.append(cur); cur = []
        cur.append(w)
        if re.search(r"[.!?,;:…]$", w["w"]): chunks.append(cur); cur = []
    if cur: chunks.append(cur)
    events = []
    for k, ch in enumerate(chunks):
        a, b = ch[0]["s"], ch[-1]["e"]
        nxt = chunks[k + 1][0]["s"] if k + 1 < len(chunks) else None
        if nxt is not None and (nxt < b or nxt - b < 0.3): b = nxt   # never overlap, no flicker between two chunks
        b = max(b, a + 0.1)
        if anim == "karaoke":
            text = " ".join(f"{{\\k{max(1, round((w['e'] - w['s'] if i == len(ch) - 1 else ch[i + 1]['s'] - w['s']) * 100))}}}{up(w['w'])}" for i, w in enumerate(ch))
            events.append(f"Dialogue: 0,{ass_time(a)},{ass_time(b)},Sub,,0,0,0,,{{{glow}}}{text}")
        elif anim in ("highlight", "box") and len(ch) > 0:
            # one event per word said: that word is coloured (and bigger, or in a coloured block), the others stay
            for i, w in enumerate(ch):
                s0 = a if i == 0 else w["s"]; e0 = ch[i + 1]["s"] if i + 1 < len(ch) else b
                if e0 <= s0: continue
                on = (f"{{\\c{ass_color(act)}\\fscx112\\fscy112}}" if anim == "highlight"
                      else f"{{\\3c{ass_color(act)}\\c&H00FFFFFF&\\bord18\\blur0\\shad0}}")
                parts = [f"{on}{up(x['w'])}{{\\r}}" if j == i else up(x["w"]) for j, x in enumerate(ch)]
                pre = f"{{{glow}{intro if i == 0 else ''}}}" if (glow or (intro and i == 0)) else ""
                events.append(f"Dialogue: 0,{ass_time(s0)},{ass_time(e0)},Sub,,0,0,0,,{pre}{' '.join(parts)}")
        else:
            pre = f"{{{intro}{glow}}}" if (intro or glow) else ""
            events.append(f"Dialogue: 0,{ass_time(a)},{ass_time(b)},Sub,,0,0,0,,{pre}{' '.join(up(w['w']) for w in ch)}")
    return head + "\n".join(events) + "\n"


WATERMARK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "watermark.png")  # source: render-engine/scripts/watermark.html


def finish(src, out, tmp, plan, kept, okey=None):
    """burns the subtitles and the Storyit banner, mixes the music under the voices (ducked while someone speaks); no option: plain copy"""
    style, music, mark = plan.get("subtitles") or "none", plan.get("music"), bool(plan.get("watermark"))
    if style == "none" and not music and not mark:
        os.replace(src, out); return
    inputs, graph, vout, amap = ["-i", src], [], "0:v:0", ["-map", "0:a:0", "-c:a", "copy"]
    if music:
        track = os.path.join(tmp, "music.mp3")
        url = plan.get("music_url") or f"{SITE}/music/{music}.mp3"   # the customer's own track, or one of the library
        open(track, "wb").write(retry(lambda: http("GET", url, timeout=90, raw=True)))
        dur = duration(src)
        inputs += ["-stream_loop", "-1", "-i", track]
        graph.append(f"[0:a]asplit=2[v][key];[1:a]atrim=0:{dur:.2f},loudnorm=I=-27:TP=-4:LRA=11,afade=t=out:st={max(0, dur - 1.5):.2f}:d=1.5[m0];"
                     "[m0][key]sidechaincompress=threshold=0.03:ratio=10:attack=15:release=350[m];"
                     "[v][m]amix=inputs=2:duration=first:normalize=0[a]")
        amap = ["-map", "[a]", "-c:a", "aac", "-b:a", "160k"]
    video = "[0:v]"
    if style != "none":
        ass = os.path.join(tmp, "subs.ass"); open(ass, "w", encoding="utf-8").write(subtitles_ass(plan, kept, style, spoken_words(src, tmp, okey)))
        graph.append(f"{video}ass={ass}:fontsdir={FONTS}[vs]"); video = "[vs]"
    if mark:   # "Fait avec Storyit.fun" banner, top left: clear of TikTok's buttons (right) and caption (bottom), the whole video
        inputs += ["-i", WATERMARK]
        graph.append(f"[{inputs.count('-i') - 1}:v]format=rgba[wm];{video}[wm]overlay=32:174:format=auto[vw]"); video = "[vw]"
    if video != "[0:v]":
        vout = video
    run("ffmpeg", "-v", "error", "-y", *inputs, *(["-filter_complex", ";".join(graph)] if graph else []), "-map", vout, *amap,
        "-c:v", "libx264", "-crf", "21", "-maxrate", "3500k", "-bufsize", "7000k", "-preset", "medium", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", out)


# ---------------------------------------------------------------- one job
def produce(job):
    jid, uid, plan = job["id"], job["user_id"], job["plan"]
    tmp = tempfile.mkdtemp(prefix="pv-")
    base = f"{uid}/pv/{jid}"
    t0 = time.time()

    def step(name, pct):
        setjob(jid, step=name, progress=pct)
        log(jid, name, pct)

    try:
        if job.get("attempts", 1) > 1:
            raise UserError("La génération a été interrompue. Vos crédits ont été rendus : relancez la vidéo.")
        okey, xkey = keys()
        n = len(plan["clips"])

        step("sheet", 5)
        img_q = (plan.get("image_model"), plan.get("image_quality"))
        sheet_key = key_of("sheet", *img_q, plan["sheet_prompt"], *(plan.get("sheet_refs") or []))
        sheet = cached(uid, sheet_key, "png")
        if sheet is None:
            # characters picked by the customer: their own sheets are attached, so the group sheet copies them exactly
            refs = [retry(lambda u=u: http("GET", u, timeout=60, raw=True)) for u in (plan.get("sheet_ref_urls") or [])]
            sheet = draw(okey, plan, plan["sheet_prompt"], ref=refs or None); keep(uid, sheet_key, "png", sheet, "image/png")
        else:
            log(jid, "sheet reused")
        upload("renders", f"{base}/sheet.png", sheet, "image/png")
        frame_keys = [key_of("frame", *img_q, plan.get("frame_quality"), sheet_key, c["image_prompt"]) for c in plan["clips"]]

        step("images", 10)
        done = [0]

        def frame(i):
            png = cached(uid, frame_keys[i], "png")
            if png is None:
                png = to_916(draw(okey, plan, plan["clips"][i]["image_prompt"], ref=sheet, quality=plan.get("frame_quality")), os.path.join(tmp, f"img{i}.png"))
                keep(uid, frame_keys[i], "png", png, "image/png")
            upload("renders", f"{base}/img{i}.png", png, "image/png")
            done[0] += 1
            setjob(jid, progress=10 + round(25 * done[0] / n))
            return signed("renders", f"{base}/img{i}.png")

        with ThreadPoolExecutor(4) as ex:
            urls = list(ex.map(frame, range(n)))
        cover = None
        if plan.get("cover_prompt"):
            try:
                cover = draw(okey, plan, plan["cover_prompt"], ref=sheet)
                upload("renders", f"{base}/cover.png", cover, "image/png")
            except Exception as e:  # the cover is a bonus: never fail the video for it
                log(jid, "cover skipped", e); cover = None

        step("animation", 36)
        done[0] = 0
        files = [os.path.join(tmp, f"clip{i}.mp4") for i in range(n)]

        def clip(i):
            c = plan["clips"][i]
            ck = key_of("clip", plan["video_model"], plan["resolution"], int(c["seconds"]), c["grok_prompt"], frame_keys[i])
            old = cached(uid, ck, "mp4")
            if old is not None:  # already paid for in an earlier attempt: no new Grok order
                open(files[i], "wb").write(old); log(jid, f"clip {i + 1} reused")
            else:
                animate(xkey, plan, c, urls[i], files[i], i + 1)
                keep(uid, ck, "mp4", open(files[i], "rb").read(), "video/mp4")
            upload("renders", f"{base}/clip{i}.mp4", open(files[i], "rb").read(), "video/mp4")
            done[0] += 1
            setjob(jid, progress=36 + round(50 * done[0] / n))

        with ThreadPoolExecutor(min(n, 9)) as ex:
            list(ex.map(clip, range(n)))

        step("montage", 88)
        joined, out = os.path.join(tmp, "joined.mp4"), os.path.join(tmp, "final.mp4")
        kept = montage(files, joined, tmp)
        finish(joined, out, tmp, plan, kept, okey)

        step("library", 96)
        aid = str(uuid.uuid4()); path = f"{uid}/{aid}.mp4"; data = open(out, "rb").read()
        upload("library", path, data, "video/mp4")
        # every animated clip on its own (no subtitles, no music): the customer can watch, download and re-edit each scene
        clip_paths = []
        for i in range(n):
            try:
                cp = f"{uid}/{aid}-clips/scene{i + 1}.mp4"
                upload("library", cp, open(files[i], "rb").read(), "video/mp4")
                clip_paths.append(cp)
            except Exception as e:  # a bonus: never fail the finished video for it
                log(jid, f"clip {i + 1} not kept", e); clip_paths = []; break
        sb("POST", "/rest/v1/media_assets", {"id": aid, "user_id": uid, "title": (plan.get("title") or "Vidéo Creative Studio")[:200],
                                             "notes": "Créée avec le Creative Studio Storyit", "tags": ["prompt-studio", plan["quality"]],
                                             "storage_path": path, "mime": "video/mp4", "size_bytes": len(data),
                                             "duration_seconds": round(duration(out), 2), "width": W, "height": H, "status": "available"},
           prefer="return=minimal")
        setjob(jid, status="done", step="done", progress=100, video_path=path, asset_id=aid,
               cover_path=f"{base}/cover.png" if cover else None, clip_paths=clip_paths or None, finished_at=now())
        log(jid, f"done in {(time.time() - t0) / 60:.1f} min")
        # the video is in the library: its frames and clips (and their cache copies, only useful for a relaunch after a
        # failure) are no longer needed. The character sheet stays cached: the next video of the same cast reuses it.
        clip_keys = [key_of("clip", plan["video_model"], plan["resolution"], int(c["seconds"]), c["grok_prompt"], frame_keys[i])
                     for i, c in enumerate(plan["clips"])]
        remove("renders", [f"{uid}/pvcache/{k}.png" for k in frame_keys] + [f"{uid}/pvcache/{k}.mp4" for k in clip_keys])
    except Exception as e:
        detail = (traceback.format_exc() + (getattr(e, "stderr", b"") or b"").decode(errors="replace")[-1500:])[-4000:]
        log(jid, "FAILED", detail)
        msg = str(e) if isinstance(e, UserError) else "La vidéo n'a pas pu être créée. Vos crédits ont été rendus."
        setjob(jid, status="failed", error=msg, error_detail=detail, finished_at=now())
        if job.get("credits_charged", 0) > 0:
            try:
                sb("POST", "/rest/v1/rpc/grant_credits", {"p_user_id": uid, "p_amount": job["credits_charged"], "p_type": "refund",
                                                         "p_description": "Vidéo Creative Studio — remboursement (non produite)"})
                setjob(jid, credits_charged=0)
            except Exception as e2:
                log(jid, "REFUND FAILED", e2)
    finally:
        remove("renders", [f"{base}/sheet.png"] + [f"{base}/img{i}.png" for i in range(len(plan.get("clips") or []))]
               + [f"{base}/clip{i}.mp4" for i in range(len(plan.get("clips") or []))])
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    while True:
        job = sb("POST", "/rest/v1/rpc/claim_prompt_video", {"p_worker": WORKER})
        if not job or not job.get("id"): break
        produce(job)


if __name__ == "__main__":
    main()
