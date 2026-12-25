"""Generate Signova AI cost and API brief as Word and PDF."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    ListFlowable,
    ListItem,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

OUT = Path(__file__).resolve().parent
DOCX = OUT / "Signova-AI-Cost-and-API-Brief.docx"
PDF = OUT / "Signova-AI-Cost-and-API-Brief.pdf"

NAVY = RGBColor(0x0D, 0x16, 0x40)
BRAND = RGBColor(0x56, 0x31, 0xD9)


def set_run(run, *, size=11, bold=False, color=None, font="Calibri"):
    run.font.name = font
    run._element.rPr.rFonts.set(qn("w:eastAsia"), font)
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = color


def add_heading_styled(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    for run in p.runs:
        run.font.color.rgb = NAVY if level == 1 else BRAND
        run.font.name = "Calibri"
    return p


def add_para(doc, text, *, bold=False, size=11, space_after=8):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(0)
    run = p.add_run(text)
    set_run(run, size=size, bold=bold, color=NAVY if bold else None)
    return p


def shade_header(cell, hex_color="0D1640"):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = tcPr.makeelement(qn("w:shd"), {qn("w:fill"): hex_color, qn("w:val"): "clear"})
    tcPr.append(shd)


def add_table(doc, headers, rows):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = ""
        run = cell.paragraphs[0].add_run(h)
        set_run(run, size=10, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))
        shade_header(cell)
    for r, row in enumerate(rows, start=1):
        for c, value in enumerate(row):
            cell = table.rows[r].cells[c]
            cell.text = ""
            run = cell.paragraphs[0].add_run(value)
            set_run(run, size=9)
    doc.add_paragraph()
    return table


def build_docx():
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(0.8)
    section.bottom_margin = Inches(0.8)
    section.left_margin = Inches(0.85)
    section.right_margin = Inches(0.85)

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = title.add_run("Signova AI")
    set_run(run, size=28, bold=True, color=NAVY)

    sub = doc.add_paragraph()
    run = sub.add_run("Cost and API brief")
    set_run(run, size=18, bold=True, color=BRAND)

    add_para(doc, "Breaking barriers. Connecting everyone.", size=12)
    add_para(
        doc,
        "Prepared 25 December 2026. Prices are in US dollars, exclude tax, and were checked "
        "against vendor pages in December 2026. Vendors change prices often. Confirm the live "
        "price before you buy or enable billing.",
        size=10,
    )

    add_heading_styled(doc, "1. What this project is today")
    add_para(
        doc,
        "Signova AI is a working prototype that turns text and speech into sign language performed "
        "by a 3D avatar. It also has an experimental camera page that reads static fingerspelled "
        "letters and can speak the recognised text aloud. Every translation is labelled verified, "
        "unverified draft, fingerspelled, or unsupported. The system does not invent signs.",
    )
    add_para(doc, "Already built and running locally:", bold=True)
    for item in [
        "Text-to-sign translator with a 3D avatar (Alex, Maya, Sam).",
        "Voice-to-sign page. Speech recognition stays disabled until an API or local model is configured.",
        "Language library, admin review console, user accounts, and translation history.",
        "Experimental camera fingerspelling to text and speech. Video stays in the browser.",
        "ASL starter dictionary: 38 everyday signs plus the A–Z alphabet. All of these are unverified drafts.",
        "BSL, International Sign, Saudi, Jordanian, Egyptian, French and Spanish sign languages are registered with empty dictionaries.",
    ]:
        doc.add_paragraph(item, style="List Bullet")

    add_heading_styled(doc, "2. What already costs nothing")
    add_para(
        doc,
        "Local development currently costs $0. The stack is open source: Next.js, FastAPI, SQLite, "
        "Three.js, and MediaPipe. Camera tracking, avatar playback, and browser speech synthesis "
        "do not call a paid API. The MediaPipe hand model is downloaded once and served from the app.",
    )
    add_table(
        doc,
        ["Capability", "How it works now", "Paid API needed?"],
        [
            ["Text to sign", "Local dictionary + 3D avatar", "No"],
            ["Camera fingerspelling", "MediaPipe in the browser", "No"],
            ["Read text aloud", "Browser speech synthesis", "No"],
            ["Accounts and review", "Local FastAPI + SQLite", "No"],
            ["Voice to text", "Disabled until configured", "Yes, or a local Whisper model"],
            ["Arabic / French / Spanish text into ASL", "Disabled until configured", "Yes"],
        ],
    )

    add_heading_styled(doc, "3. APIs needed to continue")
    add_para(
        doc,
        "Two paid integrations are already wired in the backend. They are switched off by default, "
        "and the app says so instead of faking a result. A third storage option exists for production files.",
    )

    add_heading_styled(doc, "3.1 Speech to text — required for voice input", level=2)
    add_para(
        doc,
        "The voice translator records or uploads audio, then needs a transcript before it can sign. "
        "Set SPEECH_PROVIDER=openai and OPENAI_API_KEY, or SPEECH_PROVIDER=local with faster-whisper installed.",
    )
    add_table(
        doc,
        ["Option", "What to configure", "Unit price", "Notes"],
        [
            [
                "OpenAI gpt-transcribe",
                "OPENAI_API_KEY, WHISPER_MODEL=gpt-transcribe",
                "$0.0045 per minute",
                "Current file-transcription model. Recommended.",
            ],
            [
                "OpenAI whisper-1",
                "Current default in backend/.env.example",
                "$0.006 per minute",
                "Deprecated 26 Aug 2026. Removed from the API on 26 Feb 2027.",
            ],
            [
                "OpenAI live transcription",
                "Not used by the current app",
                "$0.017 per minute",
                "Only needed if you later want words while the person is still speaking.",
            ],
            [
                "Local faster-whisper",
                "pip install faster-whisper, SPEECH_PROVIDER=local",
                "$0 API cost",
                "Needs CPU/GPU on the server. Quality depends on the model size.",
            ],
            [
                "Google Cloud Speech-to-Text v2",
                "Would need a new provider adapter",
                "$0.016 per minute",
                "Alternative if you prefer Google Cloud. Not wired in yet.",
            ],
        ],
    )
    add_para(
        doc,
        "Action: change WHISPER_MODEL from whisper-1 to gpt-transcribe before February 2027. "
        "The current speech client already posts to an OpenAI-compatible /audio/transcriptions endpoint.",
        size=10,
    )

    add_heading_styled(doc, "3.2 Spoken-language translation — required for non-English input", level=2)
    add_para(
        doc,
        "ASL signs are indexed by English glosses. Saudi, Jordanian and Egyptian sign languages are "
        "indexed by Arabic. French and Spanish sign languages are indexed by French and Spanish. "
        "If a user types or speaks a different language, Signova needs machine translation first. "
        "Set MT_PROVIDER=openai and OPENAI_API_KEY.",
    )
    add_table(
        doc,
        ["Option", "What to configure", "Unit price", "Notes"],
        [
            [
                "OpenAI GPT-6 Luna",
                "MT_MODEL=gpt-6-luna",
                "$0.10 / 1M input tokens, $0.50 / 1M output tokens",
                "Current efficient model. Recommended replacement.",
            ],
            [
                "OpenAI GPT-4o mini",
                "Current default MT_MODEL",
                "$0.15 / 1M input, $0.60 / 1M output",
                "Deprecated. OpenAI lists 14 Jan 2027 as the deprecation date.",
            ],
            [
                "Google Cloud Translation NMT",
                "Would need a new provider adapter",
                "First 500,000 characters/month free, then $20 per million characters",
                "Good alternative. Not wired in yet.",
            ],
        ],
    )
    add_para(
        doc,
        "One OpenAI API key can cover both speech and translation. Store it only in backend/.env. "
        "Never put it in frontend code.",
        size=10,
    )

    add_heading_styled(doc, "3.3 Hosting, database, files, and a domain", level=2)
    add_table(
        doc,
        ["Need", "Recommended option", "Price checked Dec 2026", "When you need it"],
        [
            [
                "App server",
                "Hostinger VPS KVM 2 (2 vCPU, 8 GB RAM)",
                "Intro $8.79/mo on a 24-month term; renews at $14.99/mo",
                "When the site must be public. Shared hosting cannot run FastAPI well.",
            ],
            [
                "Smaller VPS",
                "Hostinger VPS KVM 1 (1 vCPU, 4 GB RAM)",
                "Intro $6.49/mo; renews at $11.99/mo",
                "Enough for a demo without local Whisper.",
            ],
            [
                "Database",
                "PostgreSQL on the same VPS, or Neon",
                "Neon Free: $0. Neon Launch: about $16/mo for a small app",
                "SQLite is fine for local work. Use PostgreSQL in production.",
            ],
            [
                "Animation files",
                "Amazon S3 Standard, or keep local disk",
                "$0.023 per GB-month in us-east-1",
                "Only if reviewers upload animation files and the server disk is not enough.",
            ],
            [
                "Domain",
                ".com at Hostinger",
                "$9.99 for 1 year, or $39.99 for 3 years; renews at $19.99/year",
                "When you want a public name. Plus $0.20/year ICANN fee.",
            ],
        ],
    )

    add_heading_styled(doc, "3.4 APIs you do not need yet", level=2)
    for item in [
        "No paid camera or hand-tracking API. MediaPipe runs in the browser.",
        "No paid text-to-speech API. The camera page uses the browser voice.",
        "No paid 3D engine. The avatar is built in the browser.",
        "Full sentence sign recognition is not available as a ready, verified commercial API. Continuing that work needs datasets, recording, and Deaf review, not a monthly API key.",
    ]:
        doc.add_paragraph(item, style="List Bullet")

    add_heading_styled(doc, "4. Worked monthly costs")
    add_para(
        doc,
        "These examples use the recommended models: gpt-transcribe at $0.0045/minute and GPT-6 Luna "
        "at $0.10 / $0.50 per million tokens. Token counts are planning estimates, not measured bills.",
    )

    add_heading_styled(doc, "4.1 Continue development on your computer", level=2)
    add_table(
        doc,
        ["Item", "Usage assumption", "Monthly cost"],
        [
            ["Hosting, database, camera, avatar", "localhost", "$0"],
            ["Speech to text", "200 clips × 20 seconds = 67 minutes", "$0.30"],
            ["Machine translation", "2,000 short sentences", "under $0.10"],
            ["Total", "", "about $0.40"],
        ],
    )

    add_heading_styled(doc, "4.2 Small public demo", level=2)
    add_para(
        doc,
        "Assumption: 100 people, 10 translations a day, 30 days = 30,000 translations. "
        "30% use voice, average 15 seconds. 40% of inputs need machine translation.",
        size=10,
    )
    add_table(
        doc,
        ["Item", "Usage assumption", "Monthly cost"],
        [
            ["Speech to text", "9,000 clips × 0.25 min = 2,250 min × $0.0045", "$10.13"],
            ["Machine translation", "12,000 sentences, roughly 1.4M input + 0.7M output tokens", "about $0.50"],
            ["VPS KVM 2", "Renewal price, not the intro deal", "$14.99"],
            ["PostgreSQL", "On the VPS, or Neon Free", "$0"],
            ["S3 files", "Under 5 GB", "under $0.15"],
            ["Domain", "$19.99/year renewal", "about $1.67"],
            ["Total", "", "about $27–$30"],
        ],
    )

    add_heading_styled(doc, "4.3 Busier public use", level=2)
    add_para(
        doc,
        "Assumption: 1,000 people, same daily use = 300,000 translations. Voice and translation "
        "scale with use. The VPS may need to move up to KVM 4.",
        size=10,
    )
    add_table(
        doc,
        ["Item", "Usage assumption", "Monthly cost"],
        [
            ["Speech to text", "22,500 minutes × $0.0045", "$101.25"],
            ["Machine translation", "about 10× the demo volume", "about $5"],
            ["VPS KVM 4", "Renewal $28.99/mo", "$28.99"],
            ["Database + files + domain", "Neon Launch or VPS Postgres, modest S3", "about $16–$20"],
            ["Total", "", "about $150–$160"],
        ],
    )
    add_para(
        doc,
        "API usage is cheap compared with people and data. A demo can run for tens of dollars a month. "
        "Making the signs trustworthy is the expensive part.",
        bold=True,
    )

    add_heading_styled(doc, "5. The real cost of continuing: people and sign data")
    add_para(
        doc,
        "The project cannot honestly present verified translations until qualified Deaf signers review "
        "the dictionary and grammar. That work is paid professional time, not an API subscription.",
    )
    add_table(
        doc,
        ["Work", "Why it is needed", "Planning range"],
        [
            [
                "ASL dictionary review",
                "64 draft items (38 signs + alphabet) must be checked, corrected, and approved",
                "Plan 20–40 hours. At published ASL interpreter rates of $75–$125/hour, about $1,500–$5,000 for a first pass.",
            ],
            [
                "Grammar profile review",
                "The bundled ASL grammar rules are marked unreviewed",
                "A linguist or Deaf reviewer, quoted per engagement.",
            ],
            [
                "Each extra sign language",
                "BSL, Arabic-region, French and Spanish dictionaries are empty",
                "A new reviewer team and licensed source material for that language.",
            ],
            [
                "Licensed lexicons",
                "ASL-LEX or national dictionaries need permission before reuse",
                "Licence fees vary. Ask the rights holder. Do not scrape dictionaries.",
            ],
            [
                "Better 3D avatar",
                "A Blender-rigged GLB with a hand skeleton and face shapes",
                "Artist time, typically a project quote, not a monthly API.",
            ],
            [
                "Full sign recognition later",
                "Whole signs, movement, and facial grammar",
                "Recording sessions, Deaf participants, and model training. Budget separately.",
            ],
        ],
    )
    add_para(
        doc,
        "Interpreter hourly rates are used here only as a published market reference. Dictionary review "
        "should be quoted directly with the Deaf reviewers you hire. Do not treat the range above as a bid.",
        size=10,
    )

    add_heading_styled(doc, "6. Recommended spend to continue")
    add_table(
        doc,
        ["Priority", "Buy or enable", "Expected cost", "What it unlocks"],
        [
            ["1", "OpenAI API key", "Pay as you go. A development month is usually under $5.", "Voice input and non-English text."],
            ["2", "Switch models in .env", "$0", "Avoid whisper-1 and gpt-4o-mini shutdowns in early 2027."],
            ["3", "Deaf ASL reviewer", "Quote required. Plan thousands, not tens, of dollars.", "Verified signs instead of drafts."],
            ["4", "VPS + domain + PostgreSQL", "About $15–$30/month at renewal prices.", "A public demo."],
            ["5", "S3 storage", "Usually under $1/month at this scale.", "Uploaded animation files in production."],
            ["6", "Reviewers for more languages", "Per language, quoted.", "BSL, Arabic-region, French, Spanish."],
        ],
    )

    add_heading_styled(doc, "7. How to turn the APIs on")
    add_para(doc, "In backend/.env:", bold=True)
    for line in [
        "SPEECH_PROVIDER=openai",
        "OPENAI_API_KEY=your_key_here",
        "WHISPER_MODEL=gpt-transcribe",
        "MT_PROVIDER=openai",
        "MT_MODEL=gpt-6-luna",
    ]:
        p = doc.add_paragraph()
        run = p.add_run(line)
        set_run(run, size=10, font="Consolas")
    add_para(
        doc,
        "Restart the backend, then open http://localhost:8000/api/v1/capabilities. "
        "speech_recognition.available and machine_translation.available should both be true. "
        "The voice page will then accept recordings. Keep the key out of git.",
    )

    add_heading_styled(doc, "8. Sources")
    for item in [
        "OpenAI API pricing: https://developers.openai.com/api/docs/pricing",
        "OpenAI GPT-6 Luna: https://developers.openai.com/api/docs/models/gpt-6-luna",
        "OpenAI Whisper model page (deprecated): https://developers.openai.com/api/docs/models/whisper-1",
        "Google Cloud Translation pricing: https://cloud.google.com/products/translate/pricing",
        "Google Cloud Speech-to-Text pricing: https://cloud.google.com/speech-to-text/pricing",
        "Amazon S3 pricing: https://aws.amazon.com/s3/pricing/",
        "Hostinger VPS: https://www.hostinger.com/vps-hosting",
        "Hostinger .com domain: https://www.hostinger.com/tld/com-domain",
        "Neon PostgreSQL: https://neon.com/pricing",
        "Project configuration: UniSign/README.md and backend/.env.example",
    ]:
        doc.add_paragraph(item, style="List Bullet")

    add_para(
        doc,
        "This brief is a planning document for Signova AI. It is not a vendor quote, a hosting order, "
        "or a commitment to buy any service.",
        size=10,
    )

    doc.save(DOCX)


def pdf_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="CoverTitle", fontName="Times-Bold", fontSize=26, leading=30, textColor=colors.HexColor("#0D1640"), spaceAfter=6))
    styles.add(ParagraphStyle(name="CoverSub", fontName="Times-Bold", fontSize=16, leading=20, textColor=colors.HexColor("#5631D9"), spaceAfter=10))
    styles.add(ParagraphStyle(name="H1", fontName="Times-Bold", fontSize=14, leading=18, textColor=colors.HexColor("#0D1640"), spaceBefore=14, spaceAfter=6))
    styles.add(ParagraphStyle(name="H2", fontName="Times-Bold", fontSize=12, leading=15, textColor=colors.HexColor("#5631D9"), spaceBefore=10, spaceAfter=4))
    styles.add(ParagraphStyle(name="Body", fontName="Times-Roman", fontSize=10, leading=13.5, alignment=TA_JUSTIFY, spaceAfter=7))
    styles.add(ParagraphStyle(name="Note", fontName="Times-Italic", fontSize=9, leading=12, textColor=colors.HexColor("#334155"), spaceAfter=8))
    styles.add(ParagraphStyle(name="Cell", fontName="Times-Roman", fontSize=8, leading=10.5, alignment=TA_LEFT))
    styles.add(ParagraphStyle(name="CellHead", fontName="Times-Bold", fontSize=8, leading=10.5, textColor=colors.white))
    styles.add(ParagraphStyle(name="BulletBody", fontName="Times-Roman", fontSize=10, leading=13, leftIndent=8))
    styles.add(ParagraphStyle(name="Footer", fontName="Times-Roman", fontSize=8, textColor=colors.HexColor("#64748B"), alignment=TA_CENTER))
    styles.add(ParagraphStyle(name="CodeLine", fontName="Courier", fontSize=9, leading=12, leftIndent=10, spaceAfter=1))
    return styles


def pdf_table(headers, rows, styles, col_widths):
    head = [Paragraph(h, styles["CellHead"]) for h in headers]
    data = [head]
    for row in rows:
        data.append([Paragraph(str(c), styles["Cell"]) for c in row])
    table = Table(data, colWidths=col_widths, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0D1640")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#F8FAFC")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F1F5F9")]),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return table


def bullets(items, styles):
    return ListFlowable(
        [ListItem(Paragraph(i, styles["BulletBody"]), leftIndent=12) for i in items],
        bulletType="bullet",
        start="•",
        leftIndent=16,
        spaceAfter=8,
    )


def add_page_number(canvas, doc):
    canvas.saveState()
    canvas.setFont("Times-Roman", 8)
    canvas.setFillColor(colors.HexColor("#64748B"))
    canvas.drawString(18 * mm, 10 * mm, "Signova AI  ·  Cost and API brief  ·  25 December 2026")
    canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {doc.page}")
    canvas.restoreState()


def build_pdf():
    styles = pdf_styles()
    story = []
    usable = A4[0] - 36 * mm

    story.append(Paragraph("Signova AI", styles["CoverTitle"]))
    story.append(Paragraph("Cost and API brief", styles["CoverSub"]))
    story.append(Paragraph("Breaking barriers. Connecting everyone.", styles["Body"]))
    story.append(
        Paragraph(
            "Prepared 25 December 2026. Prices are in US dollars, exclude tax, and were checked "
            "against vendor pages in December 2026. Vendors change prices often. Confirm the live "
            "price before you buy or enable billing.",
            styles["Note"],
        )
    )

    story.append(Paragraph("1. What this project is today", styles["H1"]))
    story.append(
        Paragraph(
            "Signova AI is a working prototype that turns text and speech into sign language performed "
            "by a 3D avatar. It also has an experimental camera page that reads static fingerspelled "
            "letters and can speak the recognised text aloud. Every translation is labelled verified, "
            "unverified draft, fingerspelled, or unsupported. The system does not invent signs.",
            styles["Body"],
        )
    )
    story.append(bullets([
        "Text-to-sign translator with a 3D avatar (Alex, Maya, Sam).",
        "Voice-to-sign page. Speech recognition stays disabled until an API or local model is configured.",
        "Language library, admin review console, user accounts, and translation history.",
        "Experimental camera fingerspelling to text and speech. Video stays in the browser.",
        "ASL starter dictionary: 38 everyday signs plus the A–Z alphabet. All of these are unverified drafts.",
        "BSL, International Sign, Saudi, Jordanian, Egyptian, French and Spanish sign languages are registered with empty dictionaries.",
    ], styles))

    story.append(Paragraph("2. What already costs nothing", styles["H1"]))
    story.append(
        Paragraph(
            "Local development currently costs $0. The stack is open source: Next.js, FastAPI, SQLite, "
            "Three.js, and MediaPipe. Camera tracking, avatar playback, and browser speech synthesis "
            "do not call a paid API. The MediaPipe hand model is downloaded once and served from the app.",
            styles["Body"],
        )
    )
    story.append(pdf_table(
        ["Capability", "How it works now", "Paid API needed?"],
        [
            ["Text to sign", "Local dictionary + 3D avatar", "No"],
            ["Camera fingerspelling", "MediaPipe in the browser", "No"],
            ["Read text aloud", "Browser speech synthesis", "No"],
            ["Accounts and review", "Local FastAPI + SQLite", "No"],
            ["Voice to text", "Disabled until configured", "Yes, or a local Whisper model"],
            ["Arabic / French / Spanish text into ASL", "Disabled until configured", "Yes"],
        ],
        styles,
        [usable * 0.32, usable * 0.40, usable * 0.28],
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("3. APIs needed to continue", styles["H1"]))
    story.append(
        Paragraph(
            "Two paid integrations are already wired in the backend. They are switched off by default, "
            "and the app says so instead of faking a result. A third storage option exists for production files.",
            styles["Body"],
        )
    )

    story.append(Paragraph("3.1 Speech to text — required for voice input", styles["H2"]))
    story.append(
        Paragraph(
            "The voice translator records or uploads audio, then needs a transcript before it can sign. "
            "Set SPEECH_PROVIDER=openai and OPENAI_API_KEY, or SPEECH_PROVIDER=local with faster-whisper installed.",
            styles["Body"],
        )
    )
    story.append(pdf_table(
        ["Option", "Configure", "Unit price", "Notes"],
        [
            ["OpenAI gpt-transcribe", "OPENAI_API_KEY, WHISPER_MODEL=gpt-transcribe", "$0.0045 / minute", "Recommended current model."],
            ["OpenAI whisper-1", "Current default in .env.example", "$0.006 / minute", "Deprecated. Removed 26 Feb 2027."],
            ["OpenAI live transcription", "Not used by the current app", "$0.017 / minute", "Only for live word-by-word captions."],
            ["Local faster-whisper", "SPEECH_PROVIDER=local", "$0 API cost", "Needs CPU/GPU on the server."],
            ["Google Speech-to-Text v2", "Would need a new adapter", "$0.016 / minute", "Alternative. Not wired in yet."],
        ],
        styles,
        [usable * 0.24, usable * 0.30, usable * 0.18, usable * 0.28],
    ))
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        "Action: change WHISPER_MODEL from whisper-1 to gpt-transcribe before February 2027.",
        styles["Note"],
    ))

    story.append(Paragraph("3.2 Spoken-language translation — required for non-English input", styles["H2"]))
    story.append(
        Paragraph(
            "ASL signs are indexed by English glosses. Saudi, Jordanian and Egyptian sign languages are "
            "indexed by Arabic. French and Spanish sign languages are indexed by French and Spanish. "
            "If a user types or speaks a different language, Signova needs machine translation first. "
            "Set MT_PROVIDER=openai and OPENAI_API_KEY. One OpenAI key can cover both speech and translation.",
            styles["Body"],
        )
    )
    story.append(pdf_table(
        ["Option", "Configure", "Unit price", "Notes"],
        [
            ["OpenAI GPT-6 Luna", "MT_MODEL=gpt-6-luna", "$0.10 / $0.50 per 1M tokens", "Recommended replacement."],
            ["OpenAI GPT-4o mini", "Current default MT_MODEL", "$0.15 / $0.60 per 1M tokens", "Deprecated. Date listed: 14 Jan 2027."],
            ["Google Cloud Translation", "Would need a new adapter", "500k chars/month free, then $20 / million", "Not wired in yet."],
        ],
        styles,
        [usable * 0.24, usable * 0.26, usable * 0.28, usable * 0.22],
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("3.3 Hosting, database, files, and a domain", styles["H2"]))
    story.append(pdf_table(
        ["Need", "Option", "Price checked Dec 2026", "When"],
        [
            ["App server", "Hostinger VPS KVM 2", "Intro $8.79/mo; renews $14.99/mo", "Public site"],
            ["Smaller VPS", "Hostinger VPS KVM 1", "Intro $6.49/mo; renews $11.99/mo", "Demo without local Whisper"],
            ["Database", "Postgres on VPS, or Neon", "Neon Free $0; Launch about $16/mo", "Production"],
            ["Animation files", "Amazon S3 Standard", "$0.023 / GB-month", "If uploads outgrow disk"],
            ["Domain", ".com at Hostinger", "$9.99 / year, renews $19.99", "Public name"],
        ],
        styles,
        [usable * 0.18, usable * 0.28, usable * 0.32, usable * 0.22],
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("3.4 APIs you do not need yet", styles["H2"]))
    story.append(bullets([
        "No paid camera or hand-tracking API. MediaPipe runs in the browser.",
        "No paid text-to-speech API. The camera page uses the browser voice.",
        "No paid 3D engine. The avatar is built in the browser.",
        "Full sentence sign recognition is not a ready verified commercial API. That work needs datasets, recording, and Deaf review.",
    ], styles))

    story.append(Paragraph("4. Worked monthly costs", styles["H1"]))
    story.append(Paragraph(
        "These examples use gpt-transcribe at $0.0045/minute and GPT-6 Luna at $0.10 / $0.50 per million tokens. "
        "Token counts are planning estimates, not measured bills.",
        styles["Body"],
    ))

    story.append(Paragraph("4.1 Continue development on your computer", styles["H2"]))
    story.append(pdf_table(
        ["Item", "Usage assumption", "Monthly cost"],
        [
            ["Hosting, database, camera, avatar", "localhost", "$0"],
            ["Speech to text", "200 clips × 20 seconds = 67 minutes", "$0.30"],
            ["Machine translation", "2,000 short sentences", "under $0.10"],
            ["Total", "", "about $0.40"],
        ],
        styles,
        [usable * 0.38, usable * 0.42, usable * 0.20],
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("4.2 Small public demo", styles["H2"]))
    story.append(Paragraph(
        "Assumption: 100 people, 10 translations a day, 30 days = 30,000 translations. "
        "30% use voice, average 15 seconds. 40% of inputs need machine translation.",
        styles["Note"],
    ))
    story.append(pdf_table(
        ["Item", "Usage assumption", "Monthly cost"],
        [
            ["Speech to text", "2,250 minutes × $0.0045", "$10.13"],
            ["Machine translation", "12,000 sentences", "about $0.50"],
            ["VPS KVM 2", "Renewal price", "$14.99"],
            ["PostgreSQL", "On the VPS, or Neon Free", "$0"],
            ["S3 files", "Under 5 GB", "under $0.15"],
            ["Domain", "$19.99/year renewal", "about $1.67"],
            ["Total", "", "about $27–$30"],
        ],
        styles,
        [usable * 0.28, usable * 0.50, usable * 0.22],
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("4.3 Busier public use", styles["H2"]))
    story.append(Paragraph(
        "Assumption: 1,000 people, same daily use = 300,000 translations. The VPS may need to move up to KVM 4.",
        styles["Note"],
    ))
    story.append(pdf_table(
        ["Item", "Usage assumption", "Monthly cost"],
        [
            ["Speech to text", "22,500 minutes × $0.0045", "$101.25"],
            ["Machine translation", "about 10× the demo volume", "about $5"],
            ["VPS KVM 4", "Renewal price", "$28.99"],
            ["Database + files + domain", "Neon Launch or VPS Postgres, modest S3", "about $16–$20"],
            ["Total", "", "about $150–$160"],
        ],
        styles,
        [usable * 0.30, usable * 0.48, usable * 0.22],
    ))
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        "API usage is cheap compared with people and data. A demo can run for tens of dollars a month. "
        "Making the signs trustworthy is the expensive part.",
        styles["Body"],
    ))

    story.append(Paragraph("5. The real cost of continuing: people and sign data", styles["H1"]))
    story.append(Paragraph(
        "The project cannot honestly present verified translations until qualified Deaf signers review "
        "the dictionary and grammar. That work is paid professional time, not an API subscription.",
        styles["Body"],
    ))
    story.append(pdf_table(
        ["Work", "Why it is needed", "Planning range"],
        [
            ["ASL dictionary review", "64 draft items must be checked and approved", "20–40 hours. At $75–$125/hour, about $1,500–$5,000 for a first pass."],
            ["Grammar profile review", "Bundled ASL grammar is unreviewed", "Quoted per engagement."],
            ["Each extra sign language", "Other dictionaries are empty", "A reviewer team and licensed sources per language."],
            ["Licensed lexicons", "ASL-LEX or national dictionaries need permission", "Ask the rights holder. Do not scrape."],
            ["Better 3D avatar", "Blender-rigged GLB with hands and face", "Artist project quote."],
            ["Full sign recognition later", "Whole signs, movement, facial grammar", "Recording, Deaf participants, training. Separate budget."],
        ],
        styles,
        [usable * 0.24, usable * 0.36, usable * 0.40],
    ))
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        "Interpreter hourly rates are a published market reference only. Dictionary review should be quoted "
        "directly with the Deaf reviewers you hire.",
        styles["Note"],
    ))

    story.append(Paragraph("6. Recommended spend to continue", styles["H1"]))
    story.append(pdf_table(
        ["Priority", "Buy or enable", "Expected cost", "What it unlocks"],
        [
            ["1", "OpenAI API key", "Usually under $5 in a development month", "Voice input and non-English text"],
            ["2", "Switch models in .env", "$0", "Avoid early-2027 model shutdowns"],
            ["3", "Deaf ASL reviewer", "Quote required. Plan thousands of dollars", "Verified signs instead of drafts"],
            ["4", "VPS + domain + PostgreSQL", "About $15–$30/month at renewal", "A public demo"],
            ["5", "S3 storage", "Usually under $1/month at this scale", "Uploaded animation files"],
            ["6", "Reviewers for more languages", "Quoted per language", "BSL, Arabic-region, French, Spanish"],
        ],
        styles,
        [usable * 0.12, usable * 0.28, usable * 0.32, usable * 0.28],
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("7. How to turn the APIs on", styles["H1"]))
    story.append(Paragraph("In backend/.env:", styles["Body"]))
    for line in [
        "SPEECH_PROVIDER=openai",
        "OPENAI_API_KEY=your_key_here",
        "WHISPER_MODEL=gpt-transcribe",
        "MT_PROVIDER=openai",
        "MT_MODEL=gpt-6-luna",
    ]:
        story.append(Paragraph(line, styles["CodeLine"]))
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        "Restart the backend, then open http://localhost:8000/api/v1/capabilities. "
        "speech_recognition.available and machine_translation.available should both be true. "
        "Keep the key out of git.",
        styles["Body"],
    ))

    story.append(Paragraph("8. Sources", styles["H1"]))
    story.append(bullets([
        "OpenAI API pricing: https://developers.openai.com/api/docs/pricing",
        "OpenAI GPT-6 Luna: https://developers.openai.com/api/docs/models/gpt-6-luna",
        "OpenAI Whisper model page: https://developers.openai.com/api/docs/models/whisper-1",
        "Google Cloud Translation: https://cloud.google.com/products/translate/pricing",
        "Google Cloud Speech-to-Text: https://cloud.google.com/speech-to-text/pricing",
        "Amazon S3: https://aws.amazon.com/s3/pricing/",
        "Hostinger VPS: https://www.hostinger.com/vps-hosting",
        "Hostinger .com domain: https://www.hostinger.com/tld/com-domain",
        "Neon PostgreSQL: https://neon.com/pricing",
        "Project configuration: UniSign/README.md and backend/.env.example",
    ], styles))
    story.append(Paragraph(
        "This brief is a planning document for Signova AI. It is not a vendor quote, a hosting order, "
        "or a commitment to buy any service.",
        styles["Note"],
    ))

    doc = SimpleDocTemplate(
        str(PDF),
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title="Signova AI — Cost and API brief",
        author="Signova AI",
    )
    doc.build(story, onFirstPage=add_page_number, onLaterPages=add_page_number)


if __name__ == "__main__":
    build_docx()
    build_pdf()
    print(DOCX)
    print(PDF)
