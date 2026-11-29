export interface ResearchReference {
  id: string;
  title: string;
  authorsOrInstitution: string;
  publicationDate: string;
  source: string;
  documentType: 'Dataset Documentation' | 'Peer-Reviewed Paper' | 'Methodology Reference' | 'Assessment Report';
  relevanceToLimen: string;
  url: string;
  doi?: string;
}

export const RESEARCH_LIBRARY_ENTRIES: ResearchReference[] = [
  {
    id: 'gmw-v41',
    title: 'Global Mangrove Watch: Timeseries of Mangrove Extent (Version 4.1.12)',
    authorsOrInstitution: 'Bunting, P., Hilarides, L., Rosenqvist, A., Oakes, G., Worthington, T., Tadono, T., et al.',
    publicationDate: '2026',
    source: 'Zenodo / JAXA / Global Mangrove Watch',
    documentType: 'Dataset Documentation',
    relevanceToLimen:
      'Primary source for annual 1985–2025 bias-corrected mangrove extent and 95% confidence bounds used in LIMEN Mangrove Extent tracking.',
    url: 'https://doi.org/10.5281/zenodo.21346456',
    doi: '10.5281/zenodo.21346456',
  },
  {
    id: 'gmw-v30',
    title: 'Global Mangrove Watch (1996–2020) Version 3.0 Dataset',
    authorsOrInstitution: 'Bunting, P., Rosenqvist, A., Hilarides, L., Lucas, R. M., Thomas, N., Tadono, T., et al.',
    publicationDate: '2022',
    source: 'Remote Sensing / Zenodo',
    documentType: 'Peer-Reviewed Paper',
    relevanceToLimen:
      'Documented fallback reference for L-band SAR mangrove baseline mapping methodology (1996–2020) and change detection uncertainty.',
    url: 'https://doi.org/10.5281/zenodo.6894273',
    doi: '10.5281/zenodo.6894273',
  },
  {
    id: 'mod13q1-v61',
    title: 'MODIS/Terra Vegetation Indices 16-Day L3 Global 250m SIN Grid V061 (MOD13Q1)',
    authorsOrInstitution: 'Didan, K. — NASA EOSDIS Land Processes Distributed Active Archive Center (LP DAAC)',
    publicationDate: '2021',
    source: 'USGS / NASA LP DAAC & ORNL DAAC',
    documentType: 'Dataset Documentation',
    relevanceToLimen:
      'Governs 250 m 16-day NDVI and EVI scaling (0.0001), fill values (-3000), and MODLAND VI_Quality bitmask filtering in LIMEN.',
    url: 'https://doi.org/10.5067/MODIS/MOD13Q1.061',
    doi: '10.5067/MOD13Q1.061',
  },
  {
    id: 'chirps-funk',
    title: 'The climate hazards infrared precipitation with stations—a new environmental record for monitoring extremes',
    authorsOrInstitution: 'Funk, C., Peterson, P., Landsfeld, M., Pedreros, D., Verdin, J., Shukla, S., et al.',
    publicationDate: '2015',
    source: 'Scientific Data, 2, 150066',
    documentType: 'Peer-Reviewed Paper',
    relevanceToLimen:
      'Foundational methodology for 0.05° CHIRPS satellite-gauge blended precipitation series used to analyze monsoon anomalies in the Sundarbans.',
    url: 'https://doi.org/10.1038/sdata.2015.66',
    doi: '10.1038/sdata.2015.66',
  },
  {
    id: 'era5-land',
    title: 'ERA5-Land: A state-of-the-art global reanalysis dataset for land applications',
    authorsOrInstitution: 'Muñoz-Sabater, J., Dutra, E., Agustí-Panareda, A., Albergel, C., Arduini, G., et al.',
    publicationDate: '2021',
    source: 'Earth System Science Data, 13, 4349–4383',
    documentType: 'Peer-Reviewed Paper',
    relevanceToLimen:
      'Defines the ~9 km Copernicus ECMWF land reanalysis model physics, temperature, and volumetric soil moisture variables and scale caveats.',
    url: 'https://doi.org/10.5194/essd-13-4349-2021',
    doi: '10.5194/essd-13-4349-2021',
  },
  {
    id: 'scheffer-2009',
    title: 'Early-warning signals for critical transitions',
    authorsOrInstitution: 'Scheffer, M., Bascompte, J., Brock, W. A., Brovkin, V., Carpenter, S. R., Dakos, V., et al.',
    publicationDate: '2009',
    source: 'Nature, 461, 53–59',
    documentType: 'Peer-Reviewed Paper',
    relevanceToLimen:
      'Theoretical basis for investigating rolling variance and lag-1 autocorrelation (AR1) as statistical variance/recovery indicators—without treating them as deterministic collapse predictors.',
    url: 'https://doi.org/10.1038/nature08227',
    doi: '10.1038/nature08227',
  },
  {
    id: 'pettitt-1979',
    title: 'A Non-parametric Approach to the Change-point Problem',
    authorsOrInstitution: 'Pettitt, A. N.',
    publicationDate: '1979',
    source: 'Journal of the Royal Statistical Society: Series C (Applied Statistics), 28(2), 126–135',
    documentType: 'Methodology Reference',
    relevanceToLimen:
      'Mathematical specification of the non-parametric Pettitt change-point test implemented in LIMEN Temporal Analysis.',
    url: 'https://doi.org/10.2307/2346729',
    doi: '10.2307/2346729',
  },
  {
    id: 'moran-1950',
    title: 'Notes on Continuous Stochastic Phenomena',
    authorsOrInstitution: 'Moran, P. A. P.',
    publicationDate: '1950',
    source: 'Biometrika, 37(1/2), 17–23',
    documentType: 'Methodology Reference',
    relevanceToLimen:
      'Defines Global Moran’s I spatial autocorrelation statistic used on 250 m MODIS NDVI grids in the LIMEN Spatial Analysis module.',
    url: 'https://doi.org/10.1093/biomet/37.1-2.17',
    doi: '10.1093/biomet/37.1-2.17',
  },
  {
    id: 'nasa-gibs',
    title: 'NASA Global Imagery Browse Services (GIBS) WMTS Technical Documentation',
    authorsOrInstitution: 'NASA Earth Science Data and Information System (ESDIS)',
    publicationDate: '2024',
    source: 'NASA Earthdata',
    documentType: 'Dataset Documentation',
    relevanceToLimen:
      'Documents WMTS projection, tile matrix sets, and visual browse characteristics for Terra, Aqua, and Suomi NPP imagery in the Satellite Archive.',
    url: 'https://nasa-gibs.github.io/gibs-api-docs/',
  },
  {
    id: 'unesco-sundarbans',
    title: 'Sundarbans National Park — World Heritage Conservation Outlook',
    authorsOrInstitution: 'IUCN / UNESCO World Heritage Centre',
    publicationDate: '2020',
    source: 'IUCN World Heritage Outlook',
    documentType: 'Assessment Report',
    relevanceToLimen:
      'Contextualizes ecological significance, cyclonic disturbance regimes, salinity dynamics, and SDG 13/14/15 conservation challenges in the Indian Sundarbans.',
    url: 'https://worldheritageoutlook.iucn.org/explore-sites/wdpaid/12202',
  },
];
