export type Locale = "en" | "ta";

export interface ClinicLocationConfig {
  slug: "gudiyattam" | "chennai-tele" | "vellore-outreach";
  name: Record<Locale, string>;
  area: Record<Locale, string>;
  address: Record<Locale, string>;
  phone: string;
  hours: Record<Locale, string>;
  mapsUrl: string;
  mapsEmbedUrl: string;
  travelNotes?: Record<Locale, string>;
}

export interface ClinicPhoneLine {
  label: Record<Locale, string>;
  display: string;
  raw: string;
}

export interface AccreditationBadge {
  id: string;
  label: Record<Locale, string>;
  sublabel: Record<Locale, string>;
}

export interface ClinicAward {
  id: string;
  title: Record<Locale, string>;
  year: string;
  recipient: string;
  presenter: Record<Locale, string>;
  description: Record<Locale, string>;
  image: string;
}

/**
 * Single source of truth for Clinic Brand, Locations, Contact, Awards & Disclaimers.
 * Change `name` or env `NEXT_PUBLIC_CLINIC_NAME` to rebrand the entire platform.
 */
export const CLINIC_CONFIG = {
  name: process.env.NEXT_PUBLIC_CLINIC_NAME || "Sampoorna Vaidyasala",
  shortName: "Sampoorna",
  subtitle: {
    en: "Ayurvedic White Patch & Chronic Skin Care",
    ta: "ஆயுர்வேத வெண்புள்ளி மற்றும் தோல் நோய் சிறப்பு சிகிச்சை"
  },
  tamilName: "சம்பூர்ண வைத்தியசாலை",
  foundedYear: "1992",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:3000",
  apiBaseUrl: process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1",
  internalApiBaseUrl:
    process.env.INTERNAL_API_URL ||
    (process.env.NEXT_PUBLIC_API_URL?.startsWith("http")
      ? process.env.NEXT_PUBLIC_API_URL
      : "http://127.0.0.1:8000/api/v1"),
  supportEmail: "Sampoornavaidyasalai@gmail.com",
  supportPhone: "+91 90259 57054",
  landline: "04171-229016",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919025957054",
  whatsappDefaultMessage: {
    en: "Hello Sampoorna Vaidyasala, I would like to book a consultation for white patch / skin care.",
    ta: "வணக்கம் சம்பூர்ண வைத்தியசாலை, வெண்புள்ளி / தோல் நோய் ஆலோசனை பதிவு செய்ய விரும்புகிறேன்."
  },
  logoSlotPath: "/images/brand/sampoorna-logo.png",
  tagline: {
    en: "Certified Ayurvedic White Patch Care · Since 1992",
    ta: "சான்றளிக்கப்பட்ட ஆயுர்வேத வெண்புள்ளி சிகிச்சை · 1992 முதல்"
  },
  phoneLines: [
    {
      label: { en: "Dr. R. Mohan, BAMS (Helpline)", ta: "மரு. ஆர். மோகன், BAMS (உதவி எண்)" },
      display: "90259 57054",
      raw: "+919025957054"
    },
    {
      label: { en: "Vaidyar N. Ramesh Naidu", ta: "வைத்தியர் என். ரமேஷ் நாயுடு" },
      display: "98654 15652",
      raw: "+919865415652"
    },
    {
      label: { en: "Booking Desk 4", ta: "முன்பதிவு மையம் 4" },
      display: "99944 86669",
      raw: "+919994486669"
    },
    {
      label: { en: "Clinic Landline", ta: "மருத்துவமனை தொலைபேசி" },
      display: "04171-229016",
      raw: "04171229016"
    }
  ] satisfies ClinicPhoneLine[],
  medicalDisclaimer: {
    en: "Content on this website is informational and educational only and is not a substitute for an in-person clinical Ayurvedic or dermatological diagnosis. Individual results vary depending on condition duration, severity, and adherence to prescribed Pathya diet.",
    ta: "இந்த இணையதளத்தில் உள்ள தகவல்கள் பொது விழிப்புணர்வுக்காக மட்டுமே; இது நேரடி மருத்துவப் பரிசோதனைக்கு மாற்றாகாது. நோயின் காலம் மற்றும் பத்திய உணவுப் பழக்கத்தைப் பொறுத்து பலன்கள் மாறுபடும்."
  },
  emergencyNotice: {
    en: "For acute medical emergencies or severe allergic reactions, call 108 / 112 or visit the nearest hospital emergency department immediately.",
    ta: "அவசர மருத்துவ நிலைகளுக்கு உடனடியாக 108 / 112 ஐ அழைக்கவும் அல்லது அருகிலுள்ள அவசர சிகிச்சைப் பிரிவை அணுகவும்."
  },
  locations: [
    {
      slug: "gudiyattam",
      name: {
        en: "Gudiyattam — Pakkam (Main Heritage Centre)",
        ta: "குடியாத்தம் — பாக்கம் (முதன்மை மையம்)"
      },
      area: {
        en: "Near Vaideeshwaran Temple, Pakkam",
        ta: "வைதீஸ்வரன் கோவில் அருகில், பாக்கம்"
      },
      address: {
        en: "P.O. Pakkam, Gudiyattam, Vellore District, Tamil Nadu 632601, India (Near Vaideeshwaran Temple)",
        ta: "அஞ்சல்: பாக்கம், குடியாத்தம், வேலூர் மாவட்டம், தமிழ்நாடு 632601 (வைதீஸ்வரன் கோவில் அருகில்)"
      },
      phone: "+91 90259 57054 / 04171-229016",
      hours: {
        en: "Monday – Sunday: 9:00 AM – 8:00 PM",
        ta: "திங்கள் – ஞாயிறு: காலை 9:00 – இரவு 8:00"
      },
      mapsUrl: "https://maps.app.goo.gl/ghxVsELNq4m5whyD6?g_st=ac",
      mapsEmbedUrl: "https://www.google.com/maps?q=Sampoorna+Vaidyasala,+Pakkam,+Gudiyattam,+Tamil+Nadu+632601&output=embed",
      travelNotes: {
        en: "Bus: Frequent daily buses from Gudiyattam Bus Stand to Pakkam. Train: Gudiyattam (GYM) & Katpadi Junction (KPD).",
        ta: "பேருந்து: குடியாத்தம் பேருந்து நிலையத்திலிருந்து பாக்கத்திற்கு தொடர் பேருந்துகள். ரயில்: குடியாத்தம் (GYM) & காட்பாடி சந்திப்பு (KPD)."
      }
    },
    {
      slug: "chennai-tele",
      name: {
        en: "Tamil Nadu & Pan-India — Video / Audio Care",
        ta: "தமிழ்நாடு & இந்தியா முழுவதும் — வீடியோ / ஆடியோ ஆலோசனை"
      },
      area: {
        en: "Online Specialist Consultations & Herbal Courier",
        ta: "ஆன்லைன் மருத்துவ ஆலோசனை மற்றும் மருந்து கூரியர் சேவை"
      },
      address: {
        en: "Direct Video/Audio Consultation with Vaidyar N. Ramesh Naidu & Dr. R. Mohan, BAMS + Herbal Medicine Courier Support",
        ta: "வைத்தியர் என். ரமேஷ் நாயுடு மற்றும் மரு. ஆர். மோகன் உடன் நேரடி வீடியோ/ஆடியோ ஆலோசனை & மருந்து கூரியர்"
      },
      phone: "+91 99944 86669",
      hours: {
        en: "Monday – Saturday: 9:00 AM – 6:00 PM (IST)",
        ta: "திங்கள் – சனி: காலை 9:00 – மாலை 6:00"
      },
      mapsUrl: "https://maps.app.goo.gl/ghxVsELNq4m5whyD6?g_st=ac",
      mapsEmbedUrl: "https://www.google.com/maps?q=Sampoorna+Vaidyasala,+Pakkam,+Gudiyattam,+Tamil+Nadu+632601&output=embed"
    },
    {
      slug: "vellore-outreach",
      name: {
        en: "Vellore & Tirupattur — Patient Support Desk",
        ta: "வேலூர் & திருப்பத்தூர் — நோயாளி உதவி மையம்"
      },
      area: {
        en: "Katpadi Junction & Gudiyattam Corridor",
        ta: "காட்பாடி சந்திப்பு மற்றும் குடியாத்தம் வழித்தடம்"
      },
      address: {
        en: "Coordinated OPD & Follow-up Pickup Support via Katpadi (KPD) & Pakkam Centre, Tamil Nadu 632601",
        ta: "காட்பாடி சந்திப்பு (KPD) மற்றும் பாக்கம் மையம் வழியான தொடர் சிகிச்சை மற்றும் மருந்து வழிகாட்டுதல்"
      },
      phone: "+91 98654 15652",
      hours: {
        en: "Monday – Sunday: 9:00 AM – 8:00 PM",
        ta: "திங்கள் – ஞாயிறு: காலை 9:00 – இரவு 8:00"
      },
      mapsUrl: "https://maps.app.goo.gl/ghxVsELNq4m5whyD6?g_st=ac",
      mapsEmbedUrl: "https://www.google.com/maps?q=Katpadi,Vellore,Tamil+Nadu&output=embed"
    }
  ] satisfies ClinicLocationConfig[],
  accreditations: [
    {
      id: "ayush",
      label: { en: "Registered Ayurvedic Care", ta: "பதிவு பெற்ற ஆயுர்வேத மருத்துவம்" },
      sublabel: { en: "Reg. No. 2364/A · Dr. M.G.R. Medical Univ.", ta: "பதிவு எண்: 2364/A · தமிழ்நாடு டாக்டர் எம்.ஜி.ஆர் பல்கலை." }
    },
    {
      id: "mayan",
      label: { en: "3x Mayan Award Recipient", ta: "3 முறை மயன் விருது பெற்ற மையம்" },
      sublabel: { en: "2011 · 2016 · 2017 State & Int'l Honours", ta: "2011 · 2016 · 2017 மாநில & சர்வதேச விருதுகள்" }
    },
    {
      id: "dpdp",
      label: { en: "DPDP Health Privacy", ta: "DPDP சுகாதாரத் தரவுப் பாதுகாப்பு" },
      sublabel: { en: "Encrypted Patient Records", ta: "மறைகுறியாக்கப்பட்ட நோயாளி ஆவணங்கள்" }
    }
  ] satisfies AccreditationBadge[],
  awards: [
    {
      id: "award-2011",
      title: { en: "Mayan Award", ta: "மயன் விருது" },
      year: "2011",
      recipient: "Vaidyar N. Ramesh Naidu",
      presenter: {
        en: "Presented by Hon. Governor of Tamil Nadu, Dr. K. Rosaiah (Chennai)",
        ta: "தமிழக ஆளுநர் டாக்டர் கே. ரோசய்யா அவர்களால் வழங்கப்பட்டது (சென்னை)"
      },
      description: {
        en: "Recognizing Vaidyar N. Ramesh Naidu's outstanding contributions to Ayurvedic healthcare and dedicated patient service.",
        ta: "ஆயுர்வேத மருத்துவச் சேவை மற்றும் நோயாளிகள் நலனில் ஆற்றிய சிறந்த பங்களிப்பைப் பாராட்டி வழங்கப்பட்டது."
      },
      image: "/images/awards/mayan-2011.jpg"
    },
    {
      id: "award-2016",
      title: { en: "Mayan Awards Recognition", ta: "மயன் சிறப்பு விருது" },
      year: "2016",
      recipient: "Vaidyar N. Ramesh Naidu",
      presenter: {
        en: "Presented by Dr. Kiran Bedi, Former Lt. Governor of Puducherry",
        ta: "புதுச்சேரி முன்னாள் துணைநிலை ஆளுநர் டாக்டர் கிரண் பேடி அவர்களால் வழங்கப்பட்டது"
      },
      description: {
        en: "In recognition of continued excellence in Ayurvedic white-patch treatment and holistic patient care.",
        ta: "ஆயுர்வேத வெண்புள்ளி சிகிச்சையில் தொடர் சிறப்பையும் முழுமையான நோயாளி பராமரிப்பையும் பாராட்டி வழங்கப்பட்டது."
      },
      image: "/images/awards/mayan-2016.jpg"
    },
    {
      id: "award-2017",
      title: { en: "Mayan Awards International Recognition", ta: "மயன் சர்வதேச விருது" },
      year: "2017",
      recipient: "Vaidyar N. Ramesh Naidu",
      presenter: {
        en: "Presented by S. K. Devamany, Former MP of Malaysia",
        ta: "மலேசிய முன்னாள் நாடாளுமன்ற உறுப்பினர் எஸ். கே. தேவமணி அவர்களால் வழங்கப்பட்டது"
      },
      description: {
        en: "Honouring dedicated vitiligo care and the international promotion of traditional Indian medicine.",
        ta: "வெண்புள்ளி சிகிச்சை மற்றும் பாரம்பரிய இந்திய மருத்துவத்தை உலகளவில் கொண்டு சென்றமைக்காக வழங்கப்பட்டது."
      },
      image: "/images/awards/mayan-2017.jpg"
    }
  ] satisfies ClinicAward[],
  social: {
    instagram: "https://instagram.com",
    youtube: "https://youtube.com",
    linkedin: "https://linkedin.com"
  }
} as const;

export function getWhatsAppUrl(locale: Locale = "en", customMessage?: string): string {
  const text = encodeURIComponent(customMessage || CLINIC_CONFIG.whatsappDefaultMessage[locale]);
  return `https://wa.me/${CLINIC_CONFIG.whatsappNumber}?text=${text}`;
}
