/**
 * Delivery charges by postcode, from KFLORÉ's delivery-zone sheet.
 * Pure data and functions: the same lookup runs in the browser (to show the charge at checkout)
 * and on the server (which recalculates it, so a tampered request can't change the fee).
 *
 * To change a price or add an area, edit the list below.
 * - `postcodes`: exact 5-digit postcodes.
 * - `ranges`: inclusive postcode ranges (e.g. Klang 41000–41990). An exact postcode listed
 *   anywhere wins over a range, so specific areas inside a range keep their own price.
 * - The same postcode in two areas with different prices (e.g. 43300: Seri Kembangan vs Serdang)
 *   makes checkout ask the customer which area they are in.
 */
export interface DeliveryZone {
  id: string;
  region: string;
  area: string;
  fee: number;
  postcodes: string[];
  ranges?: [number, number][];
}

const z = (id: string, region: string, area: string, fee: number, postcodes: string, ranges?: [number, number][]): DeliveryZone => ({
  id,
  region,
  area,
  fee,
  postcodes: postcodes.split(/\s+/).filter(Boolean),
  ranges,
});

export const DELIVERY_ZONES: DeliveryZone[] = [
  // ---- PJS (Petaling Jaya Selatan) ----
  z("pj-old-town", "Petaling Jaya", "PJ Old Town", 20, "46000 46050 46100 46770"),
  z("pj-mid-town", "Petaling Jaya", "PJ Mid Town", 20, "46200 46100"),
  z("pj-seksyen", "Petaling Jaya", "PJ Seksyen 16, 17, 19, 22", 20, "46300 46400 47307 46150"),
  z("jalan-semangat", "Petaling Jaya", "Jalan Semangat", 20, "46960 46860 46962 46964 46966 46968 46970 46972 46974 46870 46976 46978"),
  z("ss1-ss10", "Petaling Jaya", "Seksyen SS1–SS3, SS8–SS10", 25, "47300 47301"),
  z("kelana-jaya", "Petaling Jaya", "Kelana Jaya (SS4–SS7, SS11, SS24, SS25, SS26)", 30, "46300 46780 46781 46782 46783 46784 46785 46786 46787 46788 46789 46790 46791 46792 46793 46794 46795"),
  // ---- PJU (Petaling Jaya Utara) ----
  z("damansara-intan", "Petaling Jaya", "Damansara Intan", 25, "47308 47400"),
  z("aman-suria", "Petaling Jaya", "Aman Suria Damansara, Ara Damansara", 25, "47301 47300"),
  z("bandar-utama", "Petaling Jaya", "Bandar Utama", 30, "47800"),
  z("damansara-indah", "Petaling Jaya", "Damansara Indah", 35, "47410 47820"),
  z("damansara-damai", "Petaling Jaya", "Damansara Damai, Impian, Perdana, Empire City Damansara", 40, "47830"),
  z("kota-damansara", "Petaling Jaya", "Kota Damansara, Mutiara Damansara, Pusat Bandar Sungai Buloh", 45, "47810"),
  // ---- Kuchai Lama, OUG, Old Klang Road, Bangsar ----
  z("kuchai-lama", "Kuchai Lama / OUG / Old Klang Road / Bangsar", "Kuchai Lama, OUG, Seksyen 18", 25, "58200 58000 58100 59200 59000 59100"),
  z("bandar-tasik-selatan", "Kuchai Lama / OUG / Old Klang Road / Bangsar", "Bandar Tasik Selatan, Bukit Jalil, Sri Petaling", 30, "57000 57100 50470 50490 50480 55188"),
  z("ttdi", "Kuchai Lama / OUG / Old Klang Road / Bangsar", "TTDI", 30, "60000"),
  // ---- Sungai Buloh / Rawang ----
  z("sungai-buloh", "Sungai Buloh / Rawang", "Sungai Buloh", 50, "47000"),
  z("bukit-nenas", "Sungai Buloh / Rawang", "Bukit Nenas", 45, "48050"),
  z("jeram", "Sungai Buloh / Rawang", "Jeram", 88, "45800"),
  z("batu-arang", "Sungai Buloh / Rawang", "Batu Arang", 40, "48100"),
  z("rawang", "Sungai Buloh / Rawang", "Jalan Bandar Rawang", 60, "48000 48010"),
  z("serendah", "Sungai Buloh / Rawang", "Bandar Baru Serendah", 60, "48200"),
  z("tasik-puteri", "Sungai Buloh / Rawang", "Bandar Tasik Puteri", 60, "48020"),
  z("bukit-beruntung", "Sungai Buloh / Rawang", "Bandar Bukit Beruntung", 75, "48300"),
  // ---- Bandar Sunway / Subang ----
  z("bandar-sunway", "Bandar Sunway / Subang", "Bandar Sunway", 30, "47500 47600"),
  z("usj", "Bandar Sunway / Subang", "USJ 9–11", 35, "47620 47630 47610 47640"),
  z("subang-airport", "Bandar Sunway / Subang", "Lapangan Terbang Sultan Abdul Aziz, Jalan Makmur", 40, "47200"),
  z("putra-heights", "Bandar Sunway / Subang", "Bandar Putra Heights", 45, "47650"),
  // ---- Cyberjaya / Putrajaya / KLIA ----
  z(
    "cyberjaya",
    "Cyberjaya / Putrajaya / KLIA",
    "Cyberjaya / Putrajaya",
    60,
    `63000 63100 63200 63300 62988 62662 62007 62602 62692 62502 62596 62551 62050 62670 62200 62675 62628
     62604 62504 62300 62592 62570 62530 62514 62582 62676 62518 62605 62510 62527 62542 62616 62512 62532 62624
     62506 62516 62630 62654 62536 62576 62150 62519 62000 62250 62100`
  ),
  z("salak-tinggi", "Cyberjaya / Putrajaya / KLIA", "Bandar Baru Salak Tinggi", 75, "43900 43800 43700"),
  // ---- Shah Alam ----
  z(
    "shah-alam",
    "Shah Alam",
    "Shah Alam",
    40,
    "40990 40100 40000 40200 40300 40400 40150 40470 40450 40460 40170 40594 40700 40550 40676 40500",
    [[40500, 40990]]
  ),
  z("elmina", "Shah Alam", "Elmina East, Ascot Hill, Denai Alam", 45, "40160"),
  // ---- Gombak ----
  z("batu-caves", "Gombak", "Batu Caves", 40, "68100"),
  z("gombak", "Gombak", "Jalan Anggerik, Gombak", 40, "53000"),
  // ---- Mont Kiara ----
  z("mont-kiara", "Mont Kiara", "Bukit Tunku, Federal Hill, Kenny Hills, Mont Kiara, Solaris Dutamas, Sri Hartamas, Taman Duta", 30, "50480 50500 50300"),
  z("segambut", "Mont Kiara", "Segambut", 30, "51200"),
  // ---- Klang ----
  z("bukit-kuda", "Klang", "Bukit Kuda", 40, "41300 41150"),
  z("bandar-botanic", "Klang", "Bandar Botanic, Bandar Bukit Tinggi, Bandar Putera, Bandar Puteri", 50, "41200 41100"),
  z("bukit-raja", "Klang", "Bandar Bukit Raja", 55, "41050 41250 42100 41586"),
  z("klang", "Klang", "Klang", 55, "", [[41000, 41990]]),
  z("pelabuhan-klang", "Klang", "Pelabuhan Klang", 55, "42000"),
  z("puncak-alam", "Klang", "Bandar Puncak Alam", 60, "42300 42200 42600 41400"),
  z("telok-panglima-garang", "Klang", "Telok Panglima Garang", 75, "42425 42700 42507 42509 42500"),
  // ---- Puchong ----
  z("puchong", "Puchong", "Puchong", 30, "47140 47170 47190 47180 47160"),
  z("puchong-puteri", "Puchong", "Pusat Bandar Puchong, Bandar Puteri", 30, "47100"),
  z("puchong-perdana", "Puchong", "Puchong Perdana", 35, "47150 47120"),
  z("puchong-south", "Puchong", "Bandar Puchong South", 40, "47110 47130"),
  // ---- KL City ----
  z("capital-square", "KL City", "Capital Square", 20, "50100"),
  z(
    "kl-city",
    "KL City",
    "KL City Centre (incl. Stadium Merdeka, Lorong Yap Kwan Seng)",
    35,
    "50200 50000 50050 50460 50250 50350 50088 50400 55000 50502 50504 50505 50506 55100 50150 50450"
  ),
  // ---- Ampang ----
  z("ampang-hilir", "Ampang", "Ampang Hilir, Desa Pandan, Pandan Indah, Pandan Jaya", 30, "55100 56000 50740"),
  z(
    "ampang-pandan",
    "Ampang",
    "Ampang / Pandan / Cheras North",
    35,
    `56100 55200 56010 56020 56030 56040 56050 56060 56070 56080 56090 56110 56120 56130
     56140 56150 56160 56170 56180 56190 56199 50600 50603`
  ),
  z("upm", "Ampang", "Universiti Putra Malaysia (UPM)", 40, "43400 43200 55300 43207"),
  z("ampang", "Ampang", "Ampang", 45, "68000"),
  // ---- Cheras ----
  z("seri-kembangan", "Cheras", "Seri Kembangan", 30, "43300"),
  z("kajang", "Cheras", "Kajang", 50, "43000 43310 43350 43370 42610"),
  z("serdang", "Cheras", "Serdang", 75, "43300 43558 43100 43500 43650 43600"),
  z("cheras-outer", "Cheras", "Other outer areas", 75, "45000 42906 45700"),
];

export interface DeliveryQuote {
  /** The postcode as 5 digits, or "" when it isn't one. */
  postcode: string;
  /** Every area this postcode belongs to. Empty: we don't deliver there (yet). */
  matches: DeliveryZone[];
  /** Set when the price is known: a single area, or several areas that all charge the same. */
  zone: DeliveryZone | null;
  /** True when the customer has to pick their area to settle the price. */
  needsArea: boolean;
}

export function normalizePostcode(input: string | null | undefined): string {
  const digits = (input ?? "").replace(/\D/g, "");
  return digits.length === 5 ? digits : "";
}

export function findZonesForPostcode(input: string): DeliveryZone[] {
  const pc = normalizePostcode(input);
  if (!pc) return [];
  const exact = DELIVERY_ZONES.filter((zone) => zone.postcodes.includes(pc));
  if (exact.length) return exact;
  const n = Number(pc);
  return DELIVERY_ZONES.filter((zone) => zone.ranges?.some(([lo, hi]) => n >= lo && n <= hi));
}

/** Works out the delivery charge for a postcode, using `areaId` when the postcode spans areas with different prices. */
export function quoteDelivery(postcodeInput: string, areaId?: string | null): DeliveryQuote {
  const postcode = normalizePostcode(postcodeInput);
  const matches = findZonesForPostcode(postcode);
  if (!matches.length) return { postcode, matches, zone: null, needsArea: false };

  const chosen = areaId ? matches.find((m) => m.id === areaId) : undefined;
  if (chosen) return { postcode, matches, zone: chosen, needsArea: false };

  const fees = new Set(matches.map((m) => m.fee));
  if (fees.size === 1) {
    // Same price everywhere this postcode reaches: name all the areas rather than guess one.
    const zone = matches.length === 1 ? matches[0] : { ...matches[0], area: [...new Set(matches.map((m) => m.area))].join(" / ") };
    return { postcode, matches, zone, needsArea: false };
  }
  return { postcode, matches, zone: null, needsArea: true };
}

/** What the order records as its delivery area, e.g. "Kajang (43000) · delivery RM 50.00". */
export function describeDelivery(zone: DeliveryZone, postcode: string): string {
  return `${zone.area} (${postcode}) · delivery RM ${zone.fee.toFixed(2)}`;
}
