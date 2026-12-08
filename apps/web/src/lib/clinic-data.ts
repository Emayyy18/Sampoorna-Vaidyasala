import { CLINIC_CONFIG, type Locale } from "@/config/clinic";

export interface TreatmentTranslationDTO {
  title: string;
  subtitle: string;
  overview: string;
  symptoms: string[];
  causes: string[];
  options: string[];
  duration: string;
  faqs: { question: string; answer: string }[];
}

export interface TreatmentDTO {
  id: string;
  slug: string;
  category: "white_patch_vitiligo" | "chronic_skin" | "hair_scalp" | "pigmentation_acne";
  icon_key: string;
  image_url: string;
  is_featured: boolean;
  display_order: number;
  translations: Record<string, TreatmentTranslationDTO>;
}

export interface DoctorDTO {
  id: string;
  location_id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  credentials: string;
  registration_no?: string | null;
  specialty_en: string;
  specialty_ta: string;
  bio_en: string;
  bio_ta: string;
  experience_years: number;
  languages: string[];
  expertise?: string[];
  timings_label?: string;
  photo_url: string;
  consultation_fee_inr: number;
}

export interface LocationDTO {
  id: string;
  slug: string;
  name_en: string;
  name_ta: string;
  address_en: string;
  address_ta: string;
  phone: string;
  email: string;
  hours_en: string;
  hours_ta: string;
  maps_url: string;
  maps_embed_url: string;
}

/** Static SSR-safe fallback matching seeded MongoDB records so `next build` succeeds even offline */
export const FALLBACK_TREATMENTS: TreatmentDTO[] = [
  {
    id: "t-vitiligo",
    slug: "vitiligo-repigmentation",
    category: "white_patch_vitiligo",
    icon_key: "vitiligo",
    image_url: "/images/clinic/ayurvedic-herbs.jpg",
    is_featured: true,
    display_order: 1,
    translations: {
      en: {
        title: "Vitiligo / Leucoderma (Shwitra) Care",
        subtitle: "Internal herbal immunity modulators & external melanocyte stimulation",
        overview:
          "Classified as Shwitra in classical Ayurveda, vitiligo stems from Bhrajaka Pitta and Rakta Dhatu imbalances. We pair pure Western Ghats herbal extracts with external Bakuchi Lepa and strict Pathya dietary guidance.",
        symptoms: [
          "White or pale depigmented patches on face, hands, lips, or feet",
          "Gradual expansion of pigment-free borders",
          "Post-injury or post-burn white lines (Leucoderma)"
        ],
        causes: [
          "Bhrajaka Pitta aggravation",
          "Autoimmune melanocyte suppression",
          "Incompatible food combinations (Viruddha Aahara)"
        ],
        options: [
          "Internal Rakta Shodhana & Rasayana decoctions",
          "External herbal Lepa & Bakuchi oil with guided morning sunlight",
          "Customized Pathya diet chart"
        ],
        duration: "3–6 months for early patches; 12–24 months for widespread chronic cases",
        faqs: [
          {
            question: "Is vitiligo called Shwitra in Ayurveda?",
            answer:
              "Yes. Classical Ayurvedic texts classify vitiligo and leucoderma under Shwitra or Kilas, linked to Bhrajaka Pitta and Rakta, Mamsa, and Medas tissues."
          }
        ]
      },
      ta: {
        title: "வெண்புள்ளி / லுகோடெர்மா (ஸ்வித்ரா) சிறப்பு சிகிச்சை",
        subtitle: "உள்ளுறுப்பு மூலிகை மருந்துகள் மற்றும் மெலனோசைட் தூண்டுதல் சிகிச்சை",
        overview:
          "ஆயுர்வேதத்தில் வெண்புள்ளி 'ஸ்வித்ரா' எனப்படுகிறது. பிராஜக பித்தம் மற்றும் ரத்த தாது சமநிலையைச் சீராக்கி இயற்கையான நிறமி வளர்ச்சியைத் தூண்டுகிறோம்.",
        symptoms: ["தோலில் வெள்ளை அல்லது வெளிர் நிறப் புள்ளிகள்", "நிறமற்ற எல்லைகள் விரிவடைதல்"],
        causes: ["பிராஜக பித்த சமநிலையின்மை", "விருத்த ஆகாரம் (பொருந்தாத உணவுப் பழக்கம்)"],
        options: ["ரத்த சுத்திகரிப்பு மூலிகை கஷாயம்", "பாக்குச்சி லேபம் & காலை இளவெயில் சிகிச்சை", "பத்திய உணவு அட்டவணை"],
        duration: "ஆரம்ப நிலை: 3–6 மாதங்கள்; நாள்பட்ட நிலை: 12–24 மாதங்கள்",
        faqs: [
          {
            question: "சிகிச்சை எவ்வளவு காலம் எடுக்கும்?",
            answer: "ஆரம்ப நிலை புள்ளிகள் 3–6 மாதங்களிலும், நாள்பட்ட நிலைகள் 1–2 ஆண்டுகளிலும் முன்னேற்றம் காணும்."
          }
        ]
      }
    }
  },
  {
    id: "t-consult",
    slug: "white-patch-consultation",
    category: "white_patch_vitiligo",
    icon_key: "vitiligo",
    image_url: "/images/clinic/clinic-banner.jpg",
    is_featured: true,
    display_order: 2,
    translations: {
      en: {
        title: "White Patch & Dosha Diagnostic Evaluation",
        subtitle: "Personalized pulse reading, patch mapping & Agni assessment",
        overview:
          "In-depth evaluation assessing duration, pigmentation boundaries, digestive fire (Agni), and systemic Dosha imbalances before framing custom medicine.",
        symptoms: ["Newly noticed pale spots", "Uncertain diagnosis between fungal vs vitiligo"],
        causes: ["Digestive Ama accumulation", "Pitta aggravation"],
        options: ["In-person OPD pulse examination", "Video / Audio tele-consultation"],
        duration: "30-minute comprehensive assessment",
        faqs: []
      },
      ta: {
        title: "வெண்புள்ளி & நாடி பரிசோதனை ஆலோசனை",
        subtitle: "நாடிப் பரிசோதனை மற்றும் ஜீரண சக்தி ஆய்வு",
        overview: "நோயாளியின் நாடி, உணவுப் பழக்கம் மற்றும் புள்ளிகளின் தன்மை ஆகியவற்றை முழுமையாகப் பரிசோதித்து தனிப்பயன் மருந்துகள் வழங்கப்படும்.",
        symptoms: ["புதிதாகத் தோன்றிய வெளிர் புள்ளிகள்"],
        causes: ["உடல் நச்சுத் தேக்கம் (ஆமம்)", "பித்த மாறுபாடு"],
        options: ["நேரடி நாடி பரிசோதனை", "வீடியோ / ஆடியோ ஆலோசனை"],
        duration: "30 நிமிட முழுமையான பரிசோதனை",
        faqs: []
      }
    }
  },
  {
    id: "t-psoriasis",
    slug: "chronic-psoriasis-care",
    category: "chronic_skin",
    icon_key: "psoriasis",
    image_url: "/images/clinic/ayurvedic-herbs.jpg",
    is_featured: true,
    display_order: 3,
    translations: {
      en: {
        title: "Chronic Psoriasis (Kitibha) Management",
        subtitle: "Steroid-free immune balance & plaque remission care",
        overview:
          "Comprehensive Ayurvedic care for plaque, guttate, and scalp psoriasis combining Takradhara, soothing herbal oils, and Rakta Shodhana formulations.",
        symptoms: ["Silvery scaly plaques on elbows, knees, or scalp", "Persistent itching and redness"],
        causes: ["Vata-Kapha aggravation", "Stress and immune dysregulation"],
        options: ["Internal Kashayam & Guggulu", "Herbal soothing taila & scalp packs"],
        duration: "3–9 months for sustained remission",
        faqs: []
      },
      ta: {
        title: "நாள்பட்ட சொரியாசிஸ் (கிட்டிபம்) சிகிச்சை",
        subtitle: "ஸ்டீராய்டு இல்லாத நோய் எதிர்ப்பு சமநிலை சிகிச்சை",
        overview: "தக்ரதாரா, மூலிகை எண்ணெய்கள் மற்றும் ரத்த சுத்திகரிப்பு மூலம் சொரியாசிஸ் செதில் உதிர்தலுக்கு நிரந்தர நிவாரணம்.",
        symptoms: ["வெள்ளி நிறச் செதில்கள்", "தொடர் அரிப்பு"],
        causes: ["வாத-கப சமநிலையின்மை"],
        options: ["உள்மருந்து கஷாயம்", "மூலிகை தைலம்"],
        duration: "3–9 மாதங்கள்",
        faqs: []
      }
    }
  },
  {
    id: "t-eczema",
    slug: "atopic-eczema-therapy",
    category: "chronic_skin",
    icon_key: "eczema",
    image_url: "/images/clinic/ayurvedic-herbs.jpg",
    is_featured: true,
    display_order: 4,
    translations: {
      en: {
        title: "Atopic Eczema (Vicharchika) Therapy",
        subtitle: "Barrier repair & itch-cycle relief for adults and children",
        overview:
          "Gentle, non-steroidal barrier restoration for dry, cracked, or oozing eczema across pediatric and adult patients.",
        symptoms: ["Intense itching and thickened dry skin", "Cracked flexural folds"],
        causes: ["Allergic sensitivity", "Damaged lipid skin barrier"],
        options: ["Cooling herbal taila applications", "Internal anti-inflammatory herbs"],
        duration: "6–16 weeks stabilization",
        faqs: []
      },
      ta: {
        title: "அடோபிக் எக்ஸிமா (விசார்ச்சிகா) சிகிச்சை",
        subtitle: "சருமப் பாதுகாப்பு சீரமைப்பு மற்றும் அரிப்பு நிவாரணம்",
        overview: "குழந்தைகளுக்கும் பெரியவர்களுக்கும் பாதுகாப்பான ஸ்டீராய்டு-இல்லாத மூலிகை சிகிச்சை.",
        symptoms: ["கடுமையான அரிப்பு மற்றும் தோல் வறட்சி"],
        causes: ["அலர்ஜி உணர்திறன்"],
        options: ["குளிர்ச்சியான மூலிகை தைலம்"],
        duration: "6–16 வாரங்கள்",
        faqs: []
      }
    }
  },
  {
    id: "t-acne",
    slug: "severe-acne-scar-revision",
    category: "pigmentation_acne",
    icon_key: "acne",
    image_url: "/images/clinic/clinic-banner.jpg",
    is_featured: true,
    display_order: 5,
    translations: {
      en: {
        title: "Severe Acne & Scar Revision",
        subtitle: "Mukhadushika blood-cooling therapy & herbal scar smoothing",
        overview:
          "Addresses deep cystic acne and post-acne marks by balancing sebum, cooling Pitta inflammation, and applying classical herbal face packs.",
        symptoms: ["Painful cystic acne", "Post-acne dark marks and scars"],
        causes: ["Excess sebum & Pitta heat", "Hormonal shifts"],
        options: ["Kumkumadi & herbal Lepa packs", "Internal Pitta-balancing herbs"],
        duration: "8–16 weeks",
        faqs: []
      },
      ta: {
        title: "கடுமையான முகப்பரு & தழும்பு சீரமைப்பு",
        subtitle: "முகப்பரு அழற்சி மற்றும் தழும்புகளைக் குறைக்கும் ஆயுர்வேத சிகிச்சை",
        overview: "பித்த அழற்சியைக் குறைத்து முகப்பரு மற்றும் தழும்புகளைச் சீராக்கும் மூலிகை முகப்பூச்சு சிகிச்சை.",
        symptoms: ["வலியுடன் கூடிய முகப்பரு", "கரும்புள்ளி தழும்புகள்"],
        causes: ["பித்த உஷ்ணம்"],
        options: ["குங்குமாதி மூலிகை லேபம்"],
        duration: "8–16 வாரங்கள்",
        faqs: []
      }
    }
  },
  {
    id: "t-hair",
    slug: "alopecia-hair-restoration",
    category: "hair_scalp",
    icon_key: "hair",
    image_url: "/images/clinic/ayurvedic-herbs.jpg",
    is_featured: true,
    display_order: 6,
    translations: {
      en: {
        title: "Alopecia & Hair Scalp Care (Indralupta)",
        subtitle: "Follicle nourishment for patchy hair loss & dandruff",
        overview:
          "Targeted Ayurvedic protocols for Alopecia Areata (patchy hair loss), chronic dandruff, and scalp seborrhea.",
        symptoms: ["Coin-sized bald patches", "Excessive shedding & flaky scalp"],
        causes: ["Local follicular inflammation", "Stress and nutritional depletion"],
        options: ["Bhringraj herbal oils", "Panchakarma Nasya & Shiroabhyanga"],
        duration: "3–6 months regrowth cycle",
        faqs: []
      },
      ta: {
        title: "முடி உதிர்வு & புழுவெட்டு (இந்திரலுப்தம்) சிகிச்சை",
        subtitle: "வேர்க்கால் ஊட்டம் மற்றும் பொடுகு சிகிச்சை",
        overview: "புழுவெட்டு, நாள்பட்ட பொடுகு மற்றும் முடி உதிர்வுக்கு வேர்க்கால்களை வலுப்படுத்தும் மூலிகை எண்ணெய்கள்.",
        symptoms: ["வட்ட வடிவ முடி இழப்பு", "அதிக பொடுகு"],
        causes: ["வேர்க்கால் அழற்சி"],
        options: ["கரிசலாங்கண்ணி மூலிகை தைலம்"],
        duration: "3–6 மாதங்கள்",
        faqs: []
      }
    }
  }
];

export const FALLBACK_DOCTORS: DoctorDTO[] = [
  {
    id: "doc-ramesh",
    location_id: "loc-gudiyattam",
    slug: "vaidyar-ramesh-naidu",
    name_en: "Vaidyar N. Ramesh Naidu, Dip. in Ayurveda",
    name_ta: "வைத்தியர் என். ரமேஷ் நாயுடு, Dip. in Ayurveda",
    credentials: "Dip. in Ayurveda - Traditional White Patch & Leucoderma Expert",
    registration_no: null,
    specialty_en: "Ayurvedic Dermatology · Since 1992",
    specialty_ta: "வெண்புள்ளி (Vitiligo / Shwitra) சிறப்பு நிபுணர் · 1992 முதல்",
    bio_en:
      "Vaidyar N. Ramesh Naidu has dedicated over three decades to treating white patches (Shwitra/Vitiligo) through traditional Ayurvedic methods. Since beginning his professional journey in 1989 under the guidance of esteemed gurus Vaidyar Sri Jollarprasath and Vaidyar Sri Shyam, he has helped thousands of patients across Tamil Nadu, Kerala, Andhra Pradesh, Karnataka, and other parts of India. Known for his individualized treatment approach, custom herbal formulations, and dietary guidance, he continues to provide holistic skin wellness solutions rooted in time-honoured healing traditions.",
    bio_ta:
      "1989-ல் குருமார்கள் வைத்தியர் ஸ்ரீ ஜொல்லார்பிரசாத் மற்றும் வைத்தியர் ஸ்ரீ ஷ்யாம் ஆகியோரின் வழிகாட்டுதலில் தொடங்கி, மூன்று தசாப்தங்களாக பாரம்பரிய ஆயுர்வேத முறையில் வெண்புள்ளி (ஸ்வித்ரா/விட்டிலிகோ) நோய்க்கு தனிப்பயன் மூலிகை மருந்துகள் மற்றும் பத்திய உணவு வழிகாட்டுதலுடன் சிகிச்சை அளித்து வருகிறார்.",
    experience_years: 34,
    languages: ["en", "ta", "te"],
    expertise: [
      "Shwitra (Vitiligo) Root Care",
      "Pancha-Karma detoxification",
      "Bhrajaka-Pitta restorations",
      "Leucoderma scar therapy"
    ],
    timings_label: "Available for clinic consultation · Mon - Sun · 9:00 AM – 8:00 PM",
    photo_url: "/images/doctors/vaidyar-ramesh.jpg",
    consultation_fee_inr: 400
  },
  {
    id: "doc-mohan",
    location_id: "loc-gudiyattam",
    slug: "dr-r-mohan-bams",
    name_en: "Dr. R. Mohan, BAMS",
    name_ta: "மரு. ஆர். மோகன், BAMS",
    credentials: "Bachelor of Ayurvedic Medicine and Surgery (BAMS)",
    registration_no: "Reg. No. 2364/A",
    specialty_en: "Ayurvedic Dermatology · Experienced",
    specialty_ta: "ஆயுர்வேத தோல் மருத்துவம் மற்றும் பஞ்சகர்மா நிபுணர்",
    bio_en:
      "Dr. R. Mohan is a qualified Ayurvedic physician (BAMS), registered under Registration No. 2364/A. He completed his education at Dharma Ayurveda Medical College under The Tamil Nadu Dr. M.G.R. Medical University and combines classical Ayurvedic principles with a modern understanding of dermatological health. With expertise in Panchakarma detoxification, herbal therapies, and Ayurvedic rejuvenation treatments, he focuses on supporting immune balance, healthy skin pigmentation, and overall wellness. Through personalized treatment plans, dietary guidance, and traditional Ayurvedic practices, Dr. Mohan provides holistic care tailored to each patient's individual needs.",
    bio_ta:
      "பதிவு எண் 2364/A பெற்ற BAMS ஆயுர்வேத மருத்துவர். தமிழ்நாடு டாக்டர் எம்.ஜி.ஆர் மருத்துவப் பல்கலைக்கழகத்தின் கீழ் தர்மா ஆயுர்வேத மருத்துவக் கல்லூரியில் பட்டம் பெற்றவர். பஞ்சகர்மா, மூலிகை சிகிச்சைகள் மற்றும் நோய் எதிர்ப்பு சமநிலை மூலம் முழுமையான தோல் நலப் பராமரிப்பை வழங்குகிறார்.",
    experience_years: 16,
    languages: ["en", "ta"],
    expertise: [
      "Shwitra (Vitiligo) Root Care",
      "Pancha-Karma detoxification",
      "Bhrajaka-Pitta restorations",
      "Leucoderma scar therapy"
    ],
    timings_label: "Available for clinic consultation · Mon - Sun · 9:00 AM – 8:00 PM",
    photo_url: "/images/doctors/dr-mohan.jpg",
    consultation_fee_inr: 400
  }
];

export async function fetchPublicTreatments(params?: {
  category?: string;
  search?: string;
}): Promise<TreatmentDTO[]> {
  const query = new URLSearchParams({ page: "1", page_size: "50" });
  if (params?.category && params.category !== "all") query.set("category", params.category);
  if (params?.search) query.set("search", params.search);

  try {
    const res = await fetch(`${CLINIC_CONFIG.internalApiBaseUrl}/treatments?${query.toString()}`, {
      cache: "no-store"
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.items) && json.items.length > 0) return json.items;
    }
  } catch {
    // Fall back gracefully during static offline build
  }

  let items = FALLBACK_TREATMENTS;
  if (params?.category && params.category !== "all") {
    items = items.filter((t) => t.category === params.category);
  }
  if (params?.search) {
    const q = params.search.toLowerCase();
    items = items.filter((t) =>
      Object.values(t.translations).some(
        (tr) => tr.title.toLowerCase().includes(q) || tr.overview.toLowerCase().includes(q)
      )
    );
  }
  return items;
}

export async function fetchTreatmentDetail(
  slug: string
): Promise<{ treatment: TreatmentDTO; related: TreatmentDTO[] } | null> {
  try {
    const res = await fetch(`${CLINIC_CONFIG.internalApiBaseUrl}/treatments/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 }
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Fallback below
  }
  const found = FALLBACK_TREATMENTS.find((t) => t.slug === slug);
  if (!found) return null;
  const related = FALLBACK_TREATMENTS.filter(
    (t) => t.category === found.category && t.slug !== found.slug
  ).slice(0, 3);
  return { treatment: found, related };
}

export async function fetchPublicDoctors(): Promise<DoctorDTO[]> {
  try {
    const res = await fetch(`${CLINIC_CONFIG.internalApiBaseUrl}/doctors?page=1&page_size=50`, {
      cache: "no-store"
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.items) && json.items.length > 0) return json.items;
    }
  } catch {
    // Fallback below
  }
  return FALLBACK_DOCTORS;
}

export async function fetchPublicLocations(): Promise<LocationDTO[]> {
  try {
    const res = await fetch(`${CLINIC_CONFIG.internalApiBaseUrl}/locations?page=1&page_size=20`, {
      cache: "no-store"
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.items) && json.items.length > 0) return json.items;
    }
  } catch {
    // Fallback below
  }
  return CLINIC_CONFIG.locations.map((loc, idx) => ({
    id: `loc-${idx}`,
    slug: loc.slug,
    name_en: loc.name.en,
    name_ta: loc.name.ta,
    address_en: loc.address.en,
    address_ta: loc.address.ta,
    phone: loc.phone,
    email: CLINIC_CONFIG.supportEmail,
    hours_en: loc.hours.en,
    hours_ta: loc.hours.ta,
    maps_url: loc.mapsUrl,
    maps_embed_url: loc.mapsEmbedUrl
  }));
}

export function getTreatmentTitle(t: TreatmentDTO, locale: Locale): string {
  return t.translations[locale]?.title || t.translations.en?.title || t.slug;
}

export const CLINIC_FAQS = [
  {
    id: "faq-1",
    q: {
      en: "What are white patches?",
      ta: "வெண்புள்ளி (White Patches) என்றால் என்ன?"
    },
    a: {
      en: "White patches, known medically as Vitiligo or Leucoderma, are characterized by the loss of skin pigment when melanocytes stop producing melanin due to autoimmune triggers, genetic predispositions, or toxin buildup.",
      ta: "மருத்துவ ரீதியாக விட்டிலிகோ அல்லது லுகோடெர்மா எனப்படும் வெண்புள்ளிகள், தோலில் மெலனின் நிறமியை உற்பத்தி செய்யும் செல்கள் (மெலனோசைட்டுகள்) செயல்படாதபோது ஏற்படுகின்றன."
    }
  },
  {
    id: "faq-2",
    q: {
      en: "Is vitiligo called Shwitra in Ayurveda?",
      ta: "ஆயுர்வேதத்தில் வெண்புள்ளி 'ஸ்வித்ரா' என அழைக்கப்படுகிறதா?"
    },
    a: {
      en: "Yes. In classical Ayurvedic texts, vitiligo and leucoderma are classified under Shwitra or Kilas, linked primarily to imbalances in Bhrajaka Pitta along with Rakta, Mamsa, and Medas tissues.",
      ta: "ஆம். பண்டைய ஆயுர்வேத நூல்களில் வெண்புள்ளி 'ஸ்வித்ரா' அல்லது 'கிலாஸ்' என வகைப்படுத்தப்பட்டுள்ளது. இது பிராஜக பித்தம் மற்றும் ரத்த, மாம்ச, மேதஸ் தாதுக்களின் சமநிலையின்மையால் ஏற்படுகிறது."
    }
  },
  {
    id: "faq-3",
    q: {
      en: "Is general consultation required before starting treatment?",
      ta: "சிகிச்சை தொடங்குவதற்கு முன் பொது மருத்துவ ஆலோசனை அவசியமா?"
    },
    a: {
      en: "Absolutely. A thorough pulse assessment and evaluation of your dietary habits, digestive fire (Agni), and patch history are essential so your herbal prescription is tailored specifically to you.",
      ta: "நிச்சயமாக. உங்கள் நாடிப் பரிசோதனை, உணவுப் பழக்கம், ஜீரண சக்தி (அக்னி) மற்றும் புள்ளிகளின் வரலாற்றை ஆராய்ந்த பின்னரே தனிப்பயன் மருந்துகள் வழங்கப்படும்."
    }
  },
  {
    id: "faq-4",
    q: {
      en: "Can I book medicines online?",
      ta: "ஆன்லைன் மூலம் மருந்துகளைப் பதிவு செய்ய முடியுமா?"
    },
    a: {
      en: "Yes, online medicine booking and courier delivery are available once your prescription is reviewed by our physicians.",
      ta: "ஆம். மருத்துவரின் பரிந்துரைக்குப் பிறகு ஆன்லைன் மூலம் மருந்துகளைப் பதிவு செய்து கூரியர் மூலம் பெறலாம்."
    }
  },
  {
    id: "faq-5",
    q: {
      en: "How long does the Ayurvedic treatment take?",
      ta: "ஆயுர்வேத சிகிச்சை பலன் தர எவ்வளவு காலம் ஆகும்?"
    },
    a: {
      en: "Results vary by patch duration, size, body location, and adherence to Pathya guidelines. Early-stage patches may show improvement within 3–6 months, while chronic or widespread cases may require 1–2 years.",
      ta: "புள்ளிகளின் காலம், அளவு மற்றும் பத்திய உணவுக் கட்டுப்பாட்டைப் பொறுத்து மாறுபடும். ஆரம்ப நிலை 3–6 மாதங்களிலும், நாள்பட்ட நிலைகள் 1–2 ஆண்டுகளிலும் முன்னேற்றம் தரும்."
    }
  },
  {
    id: "faq-6",
    q: {
      en: "Where is the clinic located in Gudiyattam?",
      ta: "குடியாத்தத்தில் மருத்துவமனை எங்கே அமைந்துள்ளது?"
    },
    a: {
      en: "Sampoorna Vaidyasala is located at P.O. Pakkam, Gudiyattam, Tamil Nadu 632601, right near the historic Vaideeshwaran Temple. Daily buses run from Gudiyattam Bus Stand, and Gudiyattam (GYM) / Katpadi (KPD) are the nearest railway stations.",
      ta: "சம்பூர்ண வைத்தியசாலை பாக்கம், குடியாத்தம், தமிழ்நாடு 632601 இல் வரலாற்றுச் சிறப்புமிக்க வைதீஸ்வரன் கோவில் அருகே அமைந்துள்ளது."
    }
  },
  {
    id: "faq-7",
    q: {
      en: "Is online, audio, or video consultation available?",
      ta: "ஆன்லைன் ஆடியோ அல்லது வீடியோ ஆலோசனை வசதி உள்ளதா?"
    },
    a: {
      en: "Yes. Patients unable to visit Pakkam in person can book secure video or audio consultations with Vaidyar N. Ramesh Naidu and Dr. R. Mohan, BAMS.",
      ta: "ஆம். நேரில் வர இயலாத நோயாளிகள் வைத்தியர் என். ரமேஷ் நாயுடு மற்றும் மரு. ஆர். மோகன், BAMS உடன் வீடியோ அல்லது ஆடியோ ஆலோசனை பதிவு செய்யலாம்."
    }
  }
];
