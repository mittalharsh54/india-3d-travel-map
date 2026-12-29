// Optional settings for your own copy of this site. Leave them empty to run without accounts or keys.
export const CONFIG = {
  // A URL that returns {"taj": 4210, "amber": 900, ...} (people on site now, by place id from js/places.js).
  // When set, those numbers replace the estimates and are labelled Live. Read every minute.
  LIVE_FEED_URL: '',
  // A Google Maps Embed API key shows real Street View inside the page. Without it, the app links out to Street View.
  GOOGLE_MAPS_EMBED_KEY: '',
  // A key of Esri's ArcGIS Location Platform (free account, with a free monthly allowance) for the Satellite layer. Without it the tiles come
  // from Esri's open address, which Esri does not offer for commercial use. Limit the key to your own web address: everyone can read it here.
  ESRI_API_KEY: '',
  // true asks Open-Meteo (open-meteo.com, free, no key) for the weather right now and a 3-day outlook when a place is opened.
  // It works only on your own copy of the site. The hosted page cannot call other sites, so it shows climate averages instead.
  LIVE_WEATHER: false
};
