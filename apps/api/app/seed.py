from __future__ import annotations

import os
import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import db_session
from app.core.logging import logger
from app.models.sql import (
    Appointment,
    Doctor,
    DoctorSchedule,
    Location,
    MedicalRecord,
    Message,
    Patient,
    Treatment,
    TreatmentFAQ,
    TreatmentTranslation,
    User,
    new_uuid,
)
from app.security.auth import hash_password
from app.security.crypto import encrypt_text, hash_token
from app.services.storage import save_encrypted_system_bytes
from app.services.video import build_video_meeting_link


def _minimal_pdf_bytes(heading: str, body: str) -> bytes:
    """Create a valid minimal PDF binary for seeded medical records."""
    safe_head = heading.replace("(", "").replace(")", "")[:60]
    safe_body = body.replace("(", "").replace(")", "")[:90]
    stream = f"BT /F1 14 Tf 50 740 Td ({safe_head}) Tj /F1 11 Tf 0 -24 Td ({safe_body}) Tj ET"
    pdf = (
        "%PDF-1.4\n"
        "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
        "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
        "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n"
        f"4 0 obj << /Length {len(stream)} >> stream\n{stream}\nendstream endobj\n"
        "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n"
        "xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000400 00000 n \n"
        "trailer << /Size 6 /Root 1 0 R >>\nstartxref\n470\n%%EOF\n"
    )
    return pdf.encode("latin-1")


async def seed_database(print_credentials: bool = False) -> dict[str, str] | None:
    """Idempotently populate locations, doctors, schedules, 12 EN+TA treatments & demo users."""
    async with db_session() as db:
        return await _seed_with_session(db, print_credentials=print_credentials)


async def _seed_with_session(
    db: AsyncSession,
    print_credentials: bool = False,
) -> dict[str, str] | None:
    if (await db.scalar(select(func.count()).select_from(Location)) or 0) > 0:
        return None

    # 1. Locations (Sampoorna Vaidyasala Pakkam Gudiyattam + Tele-Care + Vellore/Katpadi)
    loc_gudiyattam = Location(
        id=new_uuid(),
        slug="gudiyattam",
        name_en="Gudiyattam — Pakkam (Main Heritage Centre)",
        name_ta="குடியாத்தம் — பாக்கம் (முதன்மை மையம்)",
        address_en="P.O. Pakkam, Gudiyattam, Vellore District, Tamil Nadu 632601 (Near Vaideeshwaran Temple)",
        address_ta="அஞ்சல்: பாக்கம், குடியாத்தம், வேலூர் மாவட்டம், தமிழ்நாடு 632601 (வைதீஸ்வரன் கோவில் அருகில்)",
        phone="+91 90259 57054 / 04171-229016",
        email="Sampoornavaidyasalai@gmail.com",
        hours_en="Mon–Sun: 9:00 AM – 8:00 PM",
        hours_ta="திங்கள்–ஞாயிறு: காலை 9:00 – இரவு 8:00",
        maps_url="https://maps.app.goo.gl/ghxVsELNq4m5whyD6?g_st=ac",
        maps_embed_url="https://www.google.com/maps?q=Sampoorna+Vaidyasala,+Pakkam,+Gudiyattam,+Tamil+Nadu+632601&output=embed",
    )
    loc_tele = Location(
        slug="chennai-tele",
        name_en="Tamil Nadu & Pan-India — Online Video / Audio Care",
        name_ta="தமிழ்நாடு & இந்தியா — வீடியோ / ஆடியோ ஆலோசனை",
        address_en="Online Consultation Desk & Herbal Medicine Courier Support across India",
        address_ta="வீடியோ/ஆடியோ மருத்துவ ஆலோசனை மற்றும் மூலிகை மருந்து கூரியர் சேவை",
        phone="+91 99944 86669",
        email="Sampoornavaidyasalai@gmail.com",
        hours_en="Mon–Sat: 9:00 AM – 6:00 PM (IST)",
        hours_ta="திங்கள்–சனி: காலை 9:00 – மாலை 6:00",
        maps_url="https://maps.app.goo.gl/ghxVsELNq4m5whyD6?g_st=ac",
        maps_embed_url="https://www.google.com/maps?q=Sampoorna+Vaidyasala,+Pakkam,+Gudiyattam,+Tamil+Nadu+632601&output=embed",
    )
    loc_vellore = Location(
        slug="vellore-outreach",
        name_en="Vellore & Katpadi — Patient Support Corridor",
        name_ta="வேலூர் & காட்பாடி — நோயாளி உதவி மையம்",
        address_en="Coordinated OPD & Follow-up Desk via Katpadi Junction (KPD) to Pakkam Centre",
        address_ta="காட்பாடி சந்திப்பு (KPD) வழியான தொடர் சிகிச்சை மற்றும் மருந்து வழிகாட்டுதல்",
        phone="+91 98654 15652",
        email="Sampoornavaidyasalai@gmail.com",
        hours_en="Mon–Sun: 9:00 AM – 8:00 PM",
        hours_ta="திங்கள்–ஞாயிறு: காலை 9:00 – இரவு 8:00",
        maps_url="https://maps.app.goo.gl/ghxVsELNq4m5whyD6?g_st=ac",
        maps_embed_url="https://www.google.com/maps?q=Katpadi,Vellore,Tamil+Nadu&output=embed",
    )
    for loc in (loc_gudiyattam, loc_tele, loc_vellore):
        db.add(loc)
    await db.flush()

    # 2. Demo Credentials (from env or generated once)
    demo_patient_pass = os.environ.get("SEED_PATIENT_PASSWORD") or f"Pat@{secrets.token_hex(4)}"
    demo_doctor_pass = os.environ.get("SEED_DOCTOR_PASSWORD") or f"Doc@{secrets.token_hex(4)}"
    demo_recep_pass = os.environ.get("SEED_RECEP_PASSWORD") or f"Rec@{secrets.token_hex(4)}"
    demo_admin_pass = os.environ.get("SEED_ADMIN_PASSWORD") or f"Adm@{secrets.token_hex(4)}"

    u_patient = User(
        id=new_uuid(),
        role="patient",
        name="Anand Krishnan",
        phone="+919840011223",
        email="anand.patient@example.com",
        password_hash=hash_password(demo_patient_pass),
    )
    u_doctor = User(
        id=new_uuid(),
        role="doctor",
        name="Dr. R. Mohan, BAMS",
        phone="+919025957054",
        email="drmohan@sampoornavaidyasala.in",
        password_hash=hash_password(demo_doctor_pass),
    )
    u_recep = User(
        id=new_uuid(),
        role="receptionist",
        name="Lakshmi Desk Coordinator",
        phone="+919994486669",
        email="desk@sampoornavaidyasala.in",
        password_hash=hash_password(demo_recep_pass),
    )
    u_admin = User(
        id=new_uuid(),
        role="admin",
        name="Sampoorna Admin",
        phone="+919865415652",
        email="admin@sampoornavaidyasala.in",
        password_hash=hash_password(demo_admin_pass),
    )
    for u in (u_patient, u_doctor, u_recep, u_admin):
        db.add(u)
    await db.flush()

    p_anand = Patient(
        id=new_uuid(),
        user_id=u_patient.id,
        patient_code="SV-983",
        gender="male",
        preferred_language="en",
        dob_enc=encrypt_text("1991-06-14"),
    )
    db.add(p_anand)
    await db.flush()

    # 3. Doctors (Only the 2 real Sampoorna Vaidyasala practitioners)
    doctors_data = [
        Doctor(
            id=new_uuid(),
            slug="vaidyar-ramesh-naidu",
            location_id=loc_gudiyattam.id,
            name_en="Vaidyar N. Ramesh Naidu, Dip. in Ayurveda",
            name_ta="வைத்தியர் என். ரமேஷ் நாயுடு, Dip. in Ayurveda",
            credentials="Dip. in Ayurveda - Traditional White Patch & Leucoderma Expert",
            specialty_en="Ayurvedic Dermatology · Since 1992",
            specialty_ta="வெண்புள்ளி (Vitiligo / Shwitra) சிறப்பு நிபுணர் · 1992 முதல்",
            bio_en="Vaidyar N. Ramesh Naidu has dedicated over three decades to treating white patches (Shwitra/Vitiligo) through traditional Ayurvedic methods. Since beginning his professional journey in 1989 under the guidance of esteemed gurus Vaidyar Sri Jollarprasath and Vaidyar Sri Shyam, he has helped thousands of patients across Tamil Nadu, Kerala, Andhra Pradesh, Karnataka, and other parts of India. Known for his individualized treatment approach, custom herbal formulations, and dietary guidance, he continues to provide holistic skin wellness solutions rooted in time-honoured healing traditions.",
            bio_ta="1989-ல் குருமார்கள் வைத்தியர் ஸ்ரீ ஜொல்லார்பிரசாத் மற்றும் வைத்தியர் ஸ்ரீ ஷ்யாம் ஆகியோரின் வழிகாட்டுதலில் தொடங்கி, மூன்று தசாப்தங்களாக பாரம்பரிய ஆயுர்வேத முறையில் வெண்புள்ளி (ஸ்வித்ரா/விட்டிலிகோ) நோய்க்கு தனிப்பயன் மூலிகை மருந்துகள் மற்றும் பத்திய உணவு வழிகாட்டுதலுடன் சிகிச்சை அளித்து வருகிறார்.",
            experience_years=34,
            languages=["en", "ta", "te"],
            expertise=[
                "Shwitra (Vitiligo) Root Care",
                "Pancha-Karma detoxification",
                "Bhrajaka-Pitta restorations",
                "Leucoderma scar therapy",
            ],
            timings_label="Available for clinic consultation · Mon - Sun · 9:00 AM – 8:00 PM",
            photo_url="/images/doctors/vaidyar-ramesh.jpg",
            consultation_fee_inr=400,
        ),
        Doctor(
            id=new_uuid(),
            user_id=u_doctor.id,
            location_id=loc_gudiyattam.id,
            slug="dr-r-mohan-bams",
            name_en="Dr. R. Mohan, BAMS",
            name_ta="மரு. ஆர். மோகன், BAMS",
            credentials="Bachelor of Ayurvedic Medicine and Surgery (BAMS)",
            registration_no="Reg. No. 2364/A",
            specialty_en="Ayurvedic Dermatology · Experienced",
            specialty_ta="ஆயுர்வேத தோல் மருத்துவம் மற்றும் பஞ்சகர்மா நிபுணர்",
            bio_en="Dr. R. Mohan is a qualified Ayurvedic physician (BAMS), registered under Registration No. 2364/A. He completed his education at Dharma Ayurveda Medical College under The Tamil Nadu Dr. M.G.R. Medical University and combines classical Ayurvedic principles with a modern understanding of dermatological health. With expertise in Panchakarma detoxification, herbal therapies, and Ayurvedic rejuvenation treatments, he focuses on supporting immune balance, healthy skin pigmentation, and overall wellness. Through personalized treatment plans, dietary guidance, and traditional Ayurvedic practices, Dr. Mohan provides holistic care tailored to each patient's individual needs.",
            bio_ta="பதிவு எண் 2364/A பெற்ற BAMS ஆயுர்வேத மருத்துவர். தமிழ்நாடு டாக்டர் எம்.ஜி.ஆர் மருத்துவப் பல்கலைக்கழகத்தின் கீழ் தர்மா ஆயுர்வேத மருத்துவக் கல்லூரியில் பட்டம் பெற்றவர். பஞ்சகர்மா, மூலிகை சிகிச்சைகள் மற்றும் நோய் எதிர்ப்பு சமநிலை மூலம் முழுமையான தோல் நலப் பராமரிப்பை வழங்குகிறார்.",
            experience_years=16,
            languages=["en", "ta"],
            expertise=[
                "Shwitra (Vitiligo) Root Care",
                "Pancha-Karma detoxification",
                "Bhrajaka-Pitta restorations",
                "Leucoderma scar therapy",
            ],
            timings_label="Available for clinic consultation · Mon - Sun · 9:00 AM – 8:00 PM",
            photo_url="/images/doctors/dr-mohan.jpg",
            consultation_fee_inr=400,
        ),
    ]

    for doc in doctors_data:
        db.add(doc)
        await db.flush()
        for day in range(7):
            # Tele-care desk Mon-Sat; Gudiyattam & Vellore Mon-Sun
            if doc.location_id == loc_tele.id and day == 6:
                continue
            db.add(
                DoctorSchedule(
                    doctor_id=doc.id,
                    location_id=doc.location_id,
                    day_of_week=day,
                    start_time="09:00",
                    end_time="18:00" if doc.location_id == loc_tele.id else "20:00",
                    slot_duration_mins=20,
                    supports_online=True,
                    supports_in_clinic=(doc.location_id != loc_tele.id),
                )
            )

    # 4. 12 Bilingual EN + TA Treatments (led by Sampoorna Vaidyasala's real specialties)
    treatment_specs = [
        (
            "vitiligo-repigmentation",
            "white_patch_vitiligo",
            "vitiligo",
            True,
            1,
            "Vitiligo / Leucoderma (Shwitra) Care",
            "வெண்புள்ளி / லுகோடெர்மா (ஸ்வித்ரா) சிறப்பு சிகிச்சை",
            "Internal herbal immunity modulators & external melanocyte stimulation",
            "உள்ளுறுப்பு மூலிகை மருந்துகள் மற்றும் மெலனோசைட் தூண்டுதல் சிகிச்சை",
            "In classical Ayurveda, vitiligo and leucoderma are known as Shwitra—triggered by imbalances in Bhrajaka Pitta alongside Rakta, Mamsa, and Medas tissues. Our proprietary Western Ghats single-herb extracts and Bakuchi-based external Lepa formulas support natural melanin regrowth safely.",
            "ஆயுர்வேதத்தில் வெண்புள்ளி 'ஸ்வித்ரா' என அழைக்கப்படுகிறது. பிராஜக பித்தம் மற்றும் ரத்த தாது சமநிலையைச் சீராக்கி, மேற்குத் தொடர்ச்சி மலை மூலிகை மருந்துகள் மற்றும் வெளிப்புற லேப சிகிச்சை மூலம் இயற்கையான நிறமி வளர்ச்சியைத் தூண்டுகிறோம்.",
            ["White or pale depigmented patches on face, hands, lips, or feet", "Gradual expansion of pigment-free borders", "Post-injury or post-burn white lines (Leucoderma)"],
            ["தோலில் வெள்ளை அல்லது வெளிர் நிறப் புள்ளிகள்", "நிறமற்ற திட்டுகளின் எல்லைகள் மெதுவாக விரிவடைதல்", "காயம் அல்லது தீக்காயத்திற்குப் பின் ஏற்படும் வெள்ளைக் கோடுகள்"],
            ["Bhrajaka Pitta aggravation", "Autoimmune melanocyte suppression", "Viruddha Aahara (incompatible food combinations)"],
            ["பிராஜக பித்த சமநிலையின்மை", "நோயெதிர்ப்பு மண்டல மாறுபாடு", "பொருந்தாத உணவுப் பழக்கம் (விருத்த ஆகாரம்)"],
            ["Internal Rakta Shodhana & Rasayana decoctions", "External herbal Lepa & Bakuchi oil with guided morning sunlight", "Customized Pathya diet chart eliminating sour/curd-fish triggers"],
            ["ரத்த சுத்திகரிப்பு மூலிகை கஷாயம் மற்றும் மாத்திரைகள்", "பாக்குச்சி மூலிகை எண்ணெய் & காலை இளவெயில் சிகிச்சை", "தனிப்பயனாக்கப்பட்ட பத்திய உணவு அட்டவணை"],
            "3–6 months for early patches; 12–24 months for widespread chronic cases",
            "ஆரம்ப நிலை: 3–6 மாதங்கள்; நாள்பட்ட நிலை: 12–24 மாதங்கள்",
        ),
        (
            "white-patch-consultation",
            "white_patch_vitiligo",
            "vitiligo",
            True,
            2,
            "White Patch & Dosha Diagnostic Evaluation",
            "வெண்புள்ளி & நாடி பரிசோதனை ஆலோசனை",
            "Personalized pulse reading, patch mapping & Agni assessment",
            "நாடிப் பரிசோதனை, வெண்புள்ளி மதிப்பீடு மற்றும் ஜீரண சக்தி ஆய்வு",
            "Every patient receives an individualized clinical evaluation assessing patch duration, pigmentation boundaries, digestive fire (Agni), and systemic Dosha aggravations before framing custom herbal remedies.",
            "சிகிச்சையைத் தொடங்கும் முன் நோயாளியின் நாடி, உணவுப் பழக்கம், ஜீரண சக்தி (அக்னி) மற்றும் புள்ளிகளின் தன்மை ஆகியவற்றை முழுமையாகப் பரிசோதித்து தனிப்பயன் மருந்துகள் வழங்கப்படும்.",
            ["Newly noticed hypopigmented spots", "Unsure whether patch is fungal, pityriasis, or vitiligo"],
            ["புதிதாகத் தோன்றிய வெளிர் புள்ளிகள்", "பூஞ்சை அல்லது வெண்புள்ளி எனத் தெளிவற்ற நிலை"],
            ["Digestive toxin buildup (Ama)", "Genetic or stress-induced Pitta imbalance"],
            ["உடலில் நச்சுத் தேக்கம் (ஆமம்)", "மரபியல் அல்லது மன அழுத்தத்தால் ஏற்படும் பித்த மாறுபாடு"],
            ["In-person OPD pulse & visual mapping", "Audio / Video tele-consultation with photo review"],
            ["நேரடி நாடி மற்றும் தோல் பரிசோதனை", "ஆடியோ / வீடியோ தொலைமருத்துவ ஆலோசனை"],
            "30-minute comprehensive evaluation + ongoing follow-up",
            "30 நிமிட முழுமையான பரிசோதனை + தொடர் கண்காணிப்பு",
        ),
        (
            "ayurvedic-shwitra-lepa",
            "white_patch_vitiligo",
            "pigmentation",
            False,
            3,
            "Ayurvedic Shwitra Lepa & Herbal Oil Therapy",
            "ஆயுர்வேத ஸ்வித்ரா லேபம் & மூலிகை எண்ணெய் சிகிச்சை",
            "Classical medicated pastes & micro-circulation stimulation",
            "பண்டைய மூலிகைப் பற்று மற்றும் இரத்த ஓட்டத் தூண்டுதல்",
            "Hand-ground classical Ayurvedic pastes (Lepa) and medicated herbal oils crafted in-house to activate dormant melanocytes, hydrate skin barriers, and clear localized stagnation.",
            "பாரம்பரிய உரலில் அரைக்கப்பட்ட மூலிகைப் பற்றுகள் மற்றும் எண்ணெய்கள் மூலம் சருமத்தின் மெலனோசைட் செல்கள் இயற்கையாகத் தூண்டப்படுகின்றன.",
            ["Stubborn stable white patches on extremities", "Dry depigmented plaques"],
            ["கை, கால்களில் நீண்டகால வெண்புள்ளிகள்", "வறண்ட நிறமற்ற தோல் பகுதிகள்"],
            ["Localized Rakta stagnation", "Dormant pigment follicles"],
            ["உள்ளூர் ரத்த ஓட்டத் தடை", "செயலற்ற மெலனின் செல்கள்"],
            ["Freshly prepared Lepa topical pastes", "Controlled early-morning sunlight protocol"],
            ["புதிய மூலிகை லேப பூச்சு", "கட்டுப்படுத்தப்பட்ட காலை சூரிய ஒளி சிகிச்சை"],
            "Ongoing cycle reviewed every 4–6 weeks",
            "4–6 வாரங்களுக்கு ஒருமுறை மதிப்பாய்வு",
        ),
        (
            "herbal-rakta-shodhana",
            "chronic_skin",
            "eczema",
            False,
            4,
            "Herbal Medicine & Rakta Shodhana Guidance",
            "மூலிகை மருந்து & ரத்த சுத்திகரிப்பு வழிகாட்டுதல்",
            "Classical Tikta Rasa decoctions, powders & courier support",
            "கசப்புச் சுவை மூலிகை கஷாயங்கள் மற்றும் கூரியர் மருந்து சேவை",
            "Customized prescriptions of classical decoctions, churnams, and rasayana tablets aimed at purifying blood (Rakta Shodhana) and supporting liver metabolism, with nationwide courier dispatch.",
            "ரத்தத்தைச் சுத்திகரித்து கல்லீரல் செயல்பாட்டைச் சீராக்கும் மூலிகை கஷாயங்கள் மற்றும் சூரணங்கள், கூரியர் வழியாகவும் அனுப்பி வைக்கப்படும்.",
            ["Recurrent inflammatory skin flare-ups", "Patients needing follow-up herbal refills via courier"],
            ["அடிக்கடி திரும்பும் தோல் அலர்ஜி", "வெளியூர் நோயாளிகளுக்கான கூரியர் மருந்து தேவை"],
            ["Accumulated metabolic toxins", "Hepatic Pitta overload"],
            ["உடல் நச்சுத் தேக்கம்", "கல்லீரல் பித்த அதிகரிப்பு"],
            ["In-house prepared classical herbal formulations", "Prescription-verified online medicine dispatch"],
            ["மருத்துவமனையில் தயாரிக்கப்படும் சுத்தமான மூலிகை மருந்துகள்", "ஆன்லைன் மருந்து பதிவு மற்றும் கூரியர்"],
            "4–12 week prescription cycles",
            "4–12 வார மருந்து சுழற்சிகள்",
        ),
        (
            "pathya-diet-lifestyle",
            "white_patch_vitiligo",
            "eczema",
            False,
            5,
            "Pathya Diet & Lifestyle (Aahara & Vihara)",
            "பத்திய உணவு & வாழ்வியல் வழிகாட்டுதல் (ஆஹார & விஹார)",
            "Viruddha Aahara elimination & gut-skin restoration",
            "பொருந்தாத உணவுத் தவிர்ப்பு மற்றும் குடல்-சரும நலத் திட்டம்",
            "Detailed consultation on Pathya (supportive foods like leafy greens, ghee, old rice, buttermilk) and Apathya (eliminating sour tamarind, excess salt, curd+fish combinations) to prevent autoimmune triggers.",
            "புளி, அதிக உப்பு, தயிர்-மீன் போன்ற பொருந்தாத உணவுகளைத் தவிர்த்து, பசுநெய், கீரை, மோர் போன்ற பத்திய உணவுகளைப் பின்பற்றும் வழிகாட்டுதல்.",
            ["Slow pigment recovery due to dietary triggers", "Acidity or digestive sluggishness alongside skin patches"],
            ["உணவுப் பழக்கத்தால் சிகிச்சை வேகம் குறைதல்", "அஜீரணம் மற்றும் அமிலத்தன்மையுடன் தோல் பிரச்சனை"],
            ["Viruddha Aahara (incompatible foods)", "Chronic stress & irregular sleep"],
            ["விருத்த ஆகாரம் (பொருந்தாத உணவுகள்)", "மன அழுத்தம் மற்றும் தூக்கமின்மை"],
            ["Personalized incompatible food chart", "Stress-balancing breathing & routine plan"],
            ["தனிப்பயனாக்கப்பட்ட பத்திய உணவு அட்டவணை", "மன அமைதி மற்றும் தினசரி ஒழுங்கு முறை"],
            "Integrated throughout the entire care program",
            "சிகிச்சைக் காலம் முழுவதும் தொடரும்",
        ),
        (
            "chronic-psoriasis-care",
            "chronic_skin",
            "psoriasis",
            True,
            6,
            "Chronic Psoriasis (Kitibha) Management",
            "நாள்பட்ட சொரியாசிஸ் (கிட்டிபம்) சிகிச்சை",
            "Non-steroidal immune balance, scalp & plaque remission care",
            "ஸ்டீராய்டு இல்லாத நோய் எதிர்ப்பு சமநிலை மற்றும் செதில் உதிர்தல் நிவாரணம்",
            "Comprehensive Ayurvedic dermatology care for plaque, guttate, and scalp psoriasis—combining Takradhara, herbal oils, and Rakta Shodhana protocols to calm scaling and itching without steroid dependency.",
            "உடலில் செதில்களாக உதிரும் சொரியாசிஸ் நோய்க்கு தக்ரதாரா, மூலிகை எண்ணெய்கள் மற்றும் ரத்த சுத்திகரிப்பு மூலம் ஸ்டீராய்டு இல்லாத நிரந்தர நிவாரணம்.",
            ["Silvery-white scaly plaques on elbows, knees, or scalp", "Persistent itching, redness, and winter flares"],
            ["முழங்கை, முழங்கால், தலையில் வெள்ளி நிறச் செதில்கள்", "தொடர் அரிப்பு மற்றும் சிவத்தல்"],
            ["Vata-Kapha aggravation", "Immune dysregulation and stress flares"],
            ["வாத-கப சமநிலையின்மை", "நோயெதிர்ப்பு மண்டல அழற்சி"],
            ["Internal Kashayam & Guggulu formulations", "Herbal soothing oils & scalp packs"],
            ["உள்மருந்து கஷாயம் மற்றும் குக்குலு", "தலை மற்றும் உடல் மூலிகை எண்ணெய்கள்"],
            "3–9 months for sustained plaque clearance",
            "3–9 மாதங்கள்",
        ),
        (
            "atopic-eczema-therapy",
            "chronic_skin",
            "eczema",
            True,
            7,
            "Atopic Eczema (Vicharchika) Therapy",
            "அடோபிக் எக்ஸிமா (விசார்ச்சிகா) சிகிச்சை",
            "Barrier repair & itch-cycle relief for adults and children",
            "சருமப் பாதுகாப்பு சீரமைப்பு மற்றும் அரிப்பு நிவாரணம்",
            "Gentle, steroid-free barrier restoration for oozing, cracked, or chronically dry eczema across all ages.",
            "அரிப்பு, நீர் வடிதல் மற்றும் வறண்ட எக்ஸிமா பிரச்சனைகளுக்கு குழந்தைகளுக்கும் பெரியவர்களுக்கும் பாதுகாப்பான மூலிகை சிகிச்சை.",
            ["Intense itching and dry leathery patches", "Cracked skin in flexural folds"],
            ["கடுமையான அரிப்பு மற்றும் தோல் தடித்தல்", "மடிப்புப் பகுதிகளில் வெடிப்பு"],
            ["Allergic hypersensitivity", "Damaged skin lipid barrier"],
            ["அலர்ஜி உணர்திறன்", "பாதிக்கப்பட்ட சருமப் பாதுகாப்புப் படலம்"],
            ["Soothing herbal taila applications", "Anti-inflammatory internal herbal care"],
            ["குளிர்ச்சியான மூலிகை தைலம்", "அழற்சி குறைக்கும் உள்மருந்துகள்"],
            "6–16 weeks stabilization",
            "6–16 வாரங்கள்",
        ),
        (
            "severe-acne-scar-revision",
            "pigmentation_acne",
            "acne",
            True,
            8,
            "Severe Acne & Scar Revision",
            "கடுமையான முகப்பரு & தழும்பு சீரமைப்பு",
            "Mukhadushika blood-cooling therapy & herbal scar smoothing",
            "முகப்பரு அழற்சி மற்றும் தழும்புகளைக் குறைக்கும் ஆயுர்வேத சிகிச்சை",
            "Addresses deep cystic acne and post-acne marks by balancing sebum, cooling Pitta inflammation, and applying classical herbal face packs.",
            "பித்த அழற்சியைக் குறைத்து முகப்பரு மற்றும் தழும்புகளைச் சீராக்கும் மூலிகை முகப்பூச்சு மற்றும் உள்மருந்து சிகிச்சை.",
            ["Painful nodular or cystic acne", "Post-inflammatory hyperpigmentation and scars"],
            ["வலியுடன் கூடிய கட்டிகள் மற்றும் முகப்பரு", "முகப்பருவுக்குப் பின் ஏற்படும் கரும்புள்ளி தழும்புகள்"],
            ["Excess sebum & Pitta-Rakta heat", "Hormonal and dietary triggers"],
            ["அதிக எண்ணெய் சுரப்பு & பித்த உஷ்ணம்", "ஹார்மோன் மற்றும் உணவுக் காரணிகள்"],
            ["Kumkumadi & herbal Lepa packs", "Internal Pitta-balancing formulations"],
            ["குங்குமாதி மற்றும் மூலிகை லேபம்", "பித்தம் தணிக்கும் உள்மருந்துகள்"],
            "8–16 weeks visible clearing",
            "8–16 வாரங்கள்",
        ),
        (
            "alopecia-hair-restoration",
            "hair_scalp",
            "hair",
            True,
            9,
            "Alopecia & Hair Scalp Care (Indralupta)",
            "முடி உதிர்வு & புழுவெட்டு (இந்திரலுப்தம்) சிகிச்சை",
            "Follicle nourishment for patchy hair loss & dandruff",
            "திட்டுத் திட்டாக முடி உதிர்வு மற்றும் பொடுகு சிகிச்சை",
            "Targeted Ayurvedic protocols for Alopecia Areata (patchy hair loss), chronic dandruff, and scalp seborrhea using medicated oils and internal Rasayana.",
            "புழுவெட்டு (Alopecia Areata), நாள்பட்ட பொடுகு மற்றும் முடி உதிர்வுக்கு வேர்க்கால்களை வலுப்படுத்தும் மூலிகை எண்ணெய்கள் மற்றும் ரசாயன மருந்துகள்.",
            ["Coin-sized bald patches on scalp or beard", "Excessive shedding & flaky scalp"],
            ["தலை அல்லது தாடியில் வட்ட வடிவ முடி இழப்பு", "அதிக முடி உதிர்வு மற்றும் பொடுகு"],
            ["Local follicular inflammation", "Nutritional & stress depletion"],
            ["வேர்க்கால் அழற்சி", "ஊட்டச்சத்துக் குறைபாடு மற்றும் மன அழுத்தம்"],
            ["Bhringraj & herbal scalp stimulants", "Panchakarma Nasya & Shiroabhyanga"],
            ["கரிசலாங்கண்ணி மூலிகை தைலப் பூச்சு", "நசியம் மற்றும் சிரோஅபியங்கம்"],
            "3–6 months regrowth cycle",
            "3–6 மாதங்கள்",
        ),
        (
            "melasma-pigmentation",
            "pigmentation_acne",
            "pigmentation",
            True,
            10,
            "Melasma & Facial Pigmentation (Vyanga)",
            "மெலஸ்மா & முகக் கரும்புள்ளி (வ்யங்கா) சிகிச்சை",
            "Safe brightening without harsh hydroquinone or steroids",
            "கடுமையான இரசாயனங்கள் இன்றி பாதுகாப்பான நிறமி சீரமைப்பு",
            "Balances Bhrajaka Pitta and clears stubborn cheek/forehead melasma safely for South Indian skin without rebound darkening.",
            "கன்னம் மற்றும் நெற்றியில் ஏற்படும் கரும்புள்ளிகளை ஸ்டீராய்டுகள் இன்றி இயற்கையாகக் குறைக்கும் சிகிச்சை.",
            ["Symmetrical brown-grey patches on cheeks or nose", "Sun-worsened uneven tone"],
            ["கன்னம் மற்றும் மூக்கில் பழுப்பு நிறத் திட்டுகள்", "வெயிலில் அதிகரிக்கும் கருமை"],
            ["UV exposure & hormonal shifts", "Harsh steroid cream rebound"],
            ["சூரிய ஒளி & ஹார்மோன் மாற்றங்கள்", "தவறான கிரீம் பயன்பாட்டின் பக்கவிளைவு"],
            ["Manjistha & Yashtimadhu herbal Lepa", "Internal antioxidant Rasayana"],
            ["மஞ்சிஷ்டா மற்றும் அதிமதுர மூலிகை லேபம்", "உள்மருந்து ரசாயன சிகிச்சை"],
            "8–14 weeks gradual fading",
            "8–14 வாரங்கள்",
        ),
        (
            "urticaria-chronic-allergies",
            "chronic_skin",
            "psoriasis",
            False,
            11,
            "Chronic Urticaria & Skin Allergies (Sheetapitta)",
            "நாள்பட்ட தோல் அரிப்பு & தடிப்பு (சீதபித்தம்)",
            "Long-term relief from recurring hives and histamine flares",
            "அடிக்கடி ஏற்படும் தோல் தடிப்பு மற்றும் அலர்ஜிக்கான முழுமையான தீர்வு",
            "Addresses recurring hives, itching welts, and cold/food-induced skin allergies from the digestive and immune root.",
            "உணவு மற்றும் தட்பவெப்ப மாற்றத்தால் ஏற்படும் தோல் தடிப்பு மற்றும் அரிப்புக்கு நிரந்தர ஆயுர்வேத நிவாரணம்.",
            ["Sudden raised itchy welts (hives)", "Evening or weather-triggered flushing"],
            ["திடீரெனத் தோன்றும் அரிப்புத் தடிப்புகள்", "மாலை நேரத்தில் அதிகரிக்கும் அலர்ஜி"],
            ["Vata-Kapha histamine reactivity", "Gut permeability & Ama"],
            ["வாத-கப அலர்ஜி எதிர்வினை", "குடல் நச்சுத் தேக்கம்"],
            ["Haridra Khanda & anti-allergic Kashayam", "Trigger-avoidance diet guidance"],
            ["ஹரித்ரா கண்டம் மற்றும் அலர்ஜி நிவாரண கஷாயம்", "உணவுப் பத்திய வழிகாட்டுதல்"],
            "6–12 weeks stabilization",
            "6–12 வாரங்கள்",
        ),
        (
            "long-term-skin-wellness",
            "white_patch_vitiligo",
            "vitiligo",
            False,
            12,
            "Long-Term Relapse Prevention & Wellness",
            "நிரந்தர தோல் ஆரோக்கியம் & நோய் மீள் தடுப்பு",
            "Maintenance screening & immunity balance after repigmentation",
            "நிறம் திரும்பிய பின்னரான தொடர் கண்காணிப்பு மற்றும் பராமரிப்பு",
            "Continued recovery checks and Rasayana maintenance support to keep melanin stable and prevent recurrence once patches repigment.",
            "வெண்புள்ளி குணமடைந்த பிறகும் நிறமி நிலைத்திருக்கவும், நோய் மீண்டும் வராமல் தடுக்கவும் வழங்கப்படும் தொடர் பராமரிப்புச் சேவை.",
            ["Recently repigmented areas needing stabilization", "Seasonal preventive check-ups"],
            ["நிறம் திரும்பிய பகுதிகளைப் பாதுகாத்தல்", "பருவகாலத் தடுப்புப் பரிசோதனை"],
            ["Seasonal Dosha fluctuations", "Post-recovery maintenance needs"],
            ["பருவகால பித்த மாறுபாடுகள்", "தொடர் பராமரிப்புத் தேவை"],
            ["Quarterly follow-up reviews", "Mild maintenance Rasayana & lifestyle check"],
            ["காலாண்டு மருத்துவ மறுஆய்வு", "மிதமான பராமரிப்பு மூலிகைகள்"],
            "Quarterly check-ins",
            "காலாண்டு மறுஆய்வு",
        ),
    ]

    first_treatment_id = None
    for slug, cat, icon_key, featured, order, en_t, ta_t, en_sub, ta_sub, en_ov, ta_ov, en_sym, ta_sym, en_cause, ta_cause, en_opt, ta_opt, en_dur, ta_dur in treatment_specs:
        tr = Treatment(
            slug=slug,
            category=cat,  # type: ignore[arg-type]
            icon_key=icon_key,
            image_url="/images/clinic/ayurvedic-herbs.jpg",
            is_featured=featured,
            display_order=order,
            translations={
                "en": TreatmentTranslation(
                    title=en_t,
                    subtitle=en_sub,
                    overview=en_ov,
                    symptoms=en_sym,
                    causes=en_cause,
                    options=en_opt,
                    duration=en_dur,
                    faqs=[
                        TreatmentFAQ(
                            question="Is a consultation required before starting medicines?",
                            answer="Yes. A pulse & skin assessment ensures your prescription matches your Dosha and patch history.",
                        ),
                        TreatmentFAQ(
                            question="Are online video consultations and herbal courier available?",
                            answer="Yes. Both video/audio consultations and courier medicine dispatch are supported.",
                        ),
                    ],
                ).model_dump(),
                "ta": TreatmentTranslation(
                    title=ta_t,
                    subtitle=ta_sub,
                    overview=ta_ov,
                    symptoms=ta_sym,
                    causes=ta_cause,
                    options=ta_opt,
                    duration=ta_dur,
                    faqs=[
                        TreatmentFAQ(
                            question="சிகிச்சைக்கு முன் மருத்துவ ஆலோசனை அவசியமா?",
                            answer="ஆம். உங்கள் நாடி மற்றும் தோல் நிலையைப் பரிசோதித்த பின்னரே தனிப்பயன் மருந்துகள் வழங்கப்படும்.",
                        ),
                        TreatmentFAQ(
                            question="வீடியோ ஆலோசனை மற்றும் கூரியர் மருந்து வசதி உள்ளதா?",
                            answer="ஆம். ஆன்லைன் வீடியோ ஆலோசனை மற்றும் கூரியர் மூலம் மருந்து அனுப்பும் வசதி உள்ளது.",
                        ),
                    ],
                ).model_dump(),
            },
        )
        db.add(tr)
        await db.flush()
        if first_treatment_id is None:
            first_treatment_id = tr.id

    # 5. Seed sample upcoming + past appointment, encrypted medical record PDF & message for Anand (SV-983)
    now = datetime.now(UTC)
    tomorrow_slot = (now + timedelta(days=1)).replace(hour=5, minute=0, second=0, microsecond=0)  # 10:30 AM IST
    dr_mohan = doctors_data[1]

    appt_id = new_uuid()
    upcoming_appt = Appointment(
        id=appt_id,
        reference_code="SV-2026-9830",
        patient_id=p_anand.id,
        doctor_id=dr_mohan.id,
        location_id=loc_gudiyattam.id,
        treatment_id=first_treatment_id,
        mode="online",
        slot_start=tomorrow_slot,
        slot_end=tomorrow_slot + timedelta(minutes=20),
        status="confirmed",
        patient_name=u_patient.name,
        patient_phone=u_patient.phone,
        patient_email=u_patient.email,
        notes_enc=encrypt_text("Follow-up review on Bakuchi Lepa response and Pathya chart."),
        meeting_link=build_video_meeting_link(appt_id, dr_mohan.slug),
        manage_token_hash=hash_token("seed-manage-token-sv983"),
    )
    db.add(upcoming_appt)
    await db.flush()

    # Encrypted medical records
    rx_bytes = _minimal_pdf_bytes(
        "Sampoorna Vaidyasala - Ayurvedic Prescription",
        "Patient: Anand Krishnan (SV-983) | Reg: 2364/A | Rakta Shodhana + Bakuchi Lepa",
    )
    rx_key, rx_size, rx_sha = save_encrypted_system_bytes(rx_bytes)
    db.add(
        MedicalRecord(
            patient_id=p_anand.id,
            doctor_id=dr_mohan.id,
            appointment_id=upcoming_appt.id,
            record_type="prescription",
            title="Shwitra Herbal Prescription & Pathya Diet Chart",
            summary_enc=encrypt_text("Continue morning Bakuchi Lepa with 10 min soft morning sun + avoid tamarind & curd-fish.") or "",
            file_key=rx_key,
            mime_type="application/pdf",
            file_size_bytes=rx_size,
            sha256_checksum=rx_sha,
            visit_date=now - timedelta(days=14),
        )
    )

    lab_bytes = _minimal_pdf_bytes(
        "Sampoorna Vaidyasala - Clinical Baseline Report",
        "Patient: Anand Krishnan (SV-983) | CBC & Liver Panel Normal | Ready for Rasayana",
    )
    lab_key, lab_size, lab_sha = save_encrypted_system_bytes(lab_bytes)
    db.add(
        MedicalRecord(
            patient_id=p_anand.id,
            doctor_id=dr_mohan.id,
            record_type="lab",
            title="Baseline Liver & Thyroid Wellness Panel",
            summary_enc=encrypt_text("All metabolic markers within reference range. Cleared for ongoing herbal regimen.") or "",
            file_key=lab_key,
            mime_type="application/pdf",
            file_size_bytes=lab_size,
            sha256_checksum=lab_sha,
            visit_date=now - timedelta(days=30),
        )
    )

    db.add(
        Message(
            patient_id=p_anand.id,
            sender_user_id=u_doctor.id,
            sender_role="doctor",
            doctor_id=dr_mohan.id,
            subject="Your Month-2 Pathya & Sunlight Schedule",
            body_enc=encrypt_text("Namaste Anand, please apply the Bakuchi Lepa strictly before 8:30 AM and follow the updated Pathya sheet.") or "",
        )
    )
    await db.commit()

    creds = {
        "patient_phone": u_patient.phone,
        "patient_password": demo_patient_pass,
        "patient_code": p_anand.patient_code,
        "doctor_email": u_doctor.email or "",
        "doctor_password": demo_doctor_pass,
        "receptionist_email": u_recep.email or "",
        "receptionist_password": demo_recep_pass,
        "admin_email": u_admin.email or "",
        "admin_password": demo_admin_pass,
    }
    if print_credentials:
        print("=== SEEDED DEMO CREDENTIALS (GENERATED ONCE) ===")
        for k, v in creds.items():
            print(f"  {k}: {v}")
    logger.info("database_seeded_successfully", locations=3, doctors=len(doctors_data), treatments=len(treatment_specs))
    return creds


async def _cli_bootstrap() -> None:
    from app.core.database import close_db, init_db
    from app.db.migrations import run_migrations

    await init_db()
    try:
        await run_migrations()
        await seed_database(print_credentials=True)
    finally:
        await close_db()


if __name__ == "__main__":
    import asyncio

    asyncio.run(_cli_bootstrap())
