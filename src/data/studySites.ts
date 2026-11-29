import type { GibsLayerSpec, StudySite } from '../engine/types';

/**
 * Explicit approximate research bounding polygon for the Indian Sundarbans Delta.
 * NOT an official administrative or reserve boundary.
 */
export const APPROXIMATE_SUNDARBANS_BOUNDARY: {
  label: string;
  disclaimer: string;
  coordinates: [number, number][]; // [lat, lon]
} = {
  label: 'Approximate Research Area — Indian Sundarbans Delta',
  disclaimer:
    'Approximate polygonal bounding envelope (~21.50°N–22.35°N, 88.05°E–89.15°E) used for geospatial querying. Not an authoritative Forest Department or administrative boundary.',
  coordinates: [
    [22.32, 88.12],
    [22.34, 88.95],
    [22.12, 89.10],
    [21.62, 89.08],
    [21.52, 88.62],
    [21.55, 88.14],
    [21.95, 88.06],
    [22.32, 88.12],
  ],
};

export const STUDY_SITES: StudySite[] = [
  {
    id: 'sajnekhali',
    name: 'Sajnekhali Mangrove Core',
    sector: 'Sundarbans Tiger Reserve (Central-East)',
    latitude: 22.123,
    longitude: 88.828,
    elevationM: 4,
    description:
      'Protected estuarine mangrove forest island at the confluence of the Bidya and Gomor tidal channels.',
    ecologicalZone: 'Core Mangrove Reserve',
  },
  {
    id: 'lothian',
    name: 'Lothian Island Sanctuary',
    sector: 'Saptamukhi Estuary (West)',
    latitude: 21.668,
    longitude: 88.321,
    elevationM: 3,
    description:
      'Tidally inundated wildlife sanctuary island characterized by Avicennia marina and Phoenix paludosa assemblages.',
    ecologicalZone: 'Western Estuarine Sanctuary',
  },
  {
    id: 'bonnie',
    name: 'Bonnie Camp (Matla-Thakuran)',
    sector: 'Central Estuarine Confluence',
    latitude: 21.832,
    longitude: 88.625,
    elevationM: 4,
    description:
      'Central saline-estuarine mangrove monitoring sector exposed to Bay of Bengal cyclone trajectories.',
    ecologicalZone: 'Central Tidal Delta',
  },
  {
    id: 'henrys',
    name: "Henry's Island Coastal Fringe",
    sector: 'Bakkhali-Fraserganj Littoral Zone',
    latitude: 21.576,
    longitude: 88.292,
    elevationM: 2,
    description:
      'Sea-facing coastal margin exhibiting dynamic shoreline accretion/erosion and salinity fluctuations.',
    ecologicalZone: 'Sea-Facing Littoral Fringe',
  },
  {
    id: 'gosaba',
    name: 'Gosaba Embankment Interface',
    sector: 'Northern Reclaimed Delta',
    latitude: 22.165,
    longitude: 88.804,
    elevationM: 5,
    description:
      'Human-estuarine interface bordering agricultural polders, earthen embankments, and tidal creeks.',
    ecologicalZone: 'Embankment-Mangrove Interface',
  },
];

export const NASA_GIBS_LAYERS: GibsLayerSpec[] = [
  {
    id: 'modis-terra-tc',
    title: 'MODIS Terra True Color',
    layerId: 'MODIS_Terra_CorrectedReflectance_TrueColor',
    satellite: 'Terra (EOS AM-1)',
    product: 'MODIS Corrected Reflectance (Bands 1-4-3)',
    resolution: '250 m',
    format: 'jpg',
    tileMatrixSet: 'GoogleMapsCompatible_Level9',
    startDate: '2000-02-24',
    endDate: '2026-11-26',
    isQuantitative: false,
    note: 'Daily visual reflectance browse imagery from NASA GIBS. Suitable for cloud/cyclone/sediment plume inspection; not atmospherically corrected surface reflectance.',
  },
  {
    id: 'modis-terra-721',
    title: 'MODIS Terra False Color (7-2-1)',
    layerId: 'MODIS_Terra_CorrectedReflectance_Bands721',
    satellite: 'Terra (EOS AM-1)',
    product: 'MODIS Corrected Reflectance (SWIR-NIR-Red)',
    resolution: '250 m',
    format: 'jpg',
    tileMatrixSet: 'GoogleMapsCompatible_Level9',
    startDate: '2000-02-24',
    endDate: '2026-11-26',
    isQuantitative: false,
    note: 'SWIR/NIR false-color composite highlighting vegetated mangrove islands (bright green) against turbid estuarine waters and burn/inundation scars.',
  },
  {
    id: 'viirs-snpp-tc',
    title: 'VIIRS Suomi NPP True Color',
    layerId: 'VIIRS_SNPP_CorrectedReflectance_TrueColor',
    satellite: 'Suomi NPP',
    product: 'VIIRS Corrected Reflectance',
    resolution: '250 m',
    format: 'jpg',
    tileMatrixSet: 'GoogleMapsCompatible_Level9',
    startDate: '2015-11-24',
    endDate: '2026-11-26',
    isQuantitative: false,
    note: 'High-swath daily true-color observation from Suomi NPP VIIRS.',
  },
  {
    id: 'modis-terra-ndvi',
    title: 'MODIS Terra 8-Day NDVI Visual',
    layerId: 'MODIS_Terra_NDVI_8Day',
    satellite: 'Terra (EOS AM-1)',
    product: 'MODIS L3 8-Day NDVI Browse Layer',
    resolution: '250 m',
    format: 'png',
    tileMatrixSet: 'GoogleMapsCompatible_Level9',
    startDate: '2000-02-26',
    endDate: '2026-11-17',
    isQuantitative: false,
    note: 'Color-mapped NDVI browse overlay for visual spatial comparison. Quantitative NDVI calculations in LIMEN use raw MOD13Q1 v6.1 integers from ORNL DAAC.',
  },
];

export const NOTABLE_CYCLONE_EPOCHS = [
  { name: 'Cyclone Aila', date: '2009-05-25', note: 'Category 1 storm surge causing widespread embankment breaches and salinity intrusion.' },
  { name: 'Cyclone Bulbul', date: '2019-11-09', note: 'Severe cyclonic storm making landfall near Sagar Island.' },
  { name: 'Super Cyclone Amphan', date: '2020-05-20', note: 'Super cyclonic storm traversing West Bengal & Sundarbans delta.' },
  { name: 'Cyclone Yaas', date: '2021-05-26', note: 'Very severe cyclonic storm coinciding with spring high tide.' },
  { name: 'Cyclone Remal', date: '2024-05-26', note: 'Severe cyclonic storm making landfall along the Sagar-Khepupara coast.' },
];
