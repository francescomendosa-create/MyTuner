const APP_VERSION = 'v732';
/* Allineata a android/app/build.gradle versionName (fallback se App.getInfo non risponde). */
const APP_NATIVE_VERSION = '3.20';
/* PROVA Classic 70/80: facciata gameplay live proiettata 3D sul cabinet (false = torna esatto a v446) */
const CLASSIC_LIVE_FACE_3D = true;

/* Skin radio: dichiarato subito (paintDial gira prima del blocco skin in fondo) */
const RADIO_SKIN_KEY = 'mytuner-radio-skin-v1';
const CLASSIC_TEXTURE_KEY = 'mytuner-classic-texture';
const RADIO_SKIN_IDS = new Set(['', 'vintage50', 'mini50', 'sonora']);
let radioSkinId = '';
let classicTexture = 'black';
let classicFinishExtra = () => {};
try { classicTexture = localStorage.getItem(CLASSIC_TEXTURE_KEY) === 'wood' ? 'wood' : 'black'; } catch (e) { /* ignore */ }

/* Hub remoto: in APK/offline gli asset sono locali (Capacitor), API/stream restano sul worker */
const HUB_ORIGIN = (() => {
  try {
    const h = String(location.hostname || '').toLowerCase();
    if (h === 'mytuner.mytunerfr.workers.dev' || h.endsWith('.mytunerfr.workers.dev')) {
      return location.origin;
    }
  } catch (e) { /* ignore */ }
  return 'https://mytuner.mytunerfr.workers.dev';
})();

function hubUrl(path) {
  const p = path.startsWith('/') ? path : `/${path}`;
  try {
    if (location.origin === HUB_ORIGIN) return p;
  } catch (e) { /* ignore */ }
  return HUB_ORIGIN + p;
}

const FM = { min: 87.5, max: 108, win: 0.34, turn: 6 };
const AM = { min: 520, max: 1620, win: 18, turn: 170 };

const SPEC = [
  { hz: 63, label: '63Hz' },
  { hz: 100, label: '100Hz' },
  { hz: 160, label: '160Hz' },
  { hz: 250, label: '250Hz' },
  { hz: 500, label: '500Hz' },
  { hz: 1000, label: '1kHz' },
  { hz: 2000, label: '2kHz' },
  { hz: 4000, label: '4kHz' },
  { hz: 8000, label: '8kHz' },
  { hz: 16000, label: '16kHz' }
];

/*
  Radiovisione = stesso segnale HLS (A+V) della rete principale.
  Spin-off (Rock 70, Hits, HipHop, RMC 80…) esclusi.
*/
const VIDEO_BY_NAME = [
  { re: /^(radio\s*)?105(\s+network)?$/i, video: 'https://live02-col.msr.cdn.mediaset.net/live/ch-ec/ec-clr.isml/index.m3u8' },
  { re: /^virgin\s*radio(\s+italia)?$/i, video: 'https://live02-col.msr.cdn.mediaset.net/live/ch-ew/ew-clr.isml/index.m3u8' },
  { re: /^(r\s*101|radio\s*101)(\s*(fm|radio))?$/i, video: 'https://live02-col.msr.cdn.mediaset.net/live/ch-er/er-clr.isml/index.m3u8' },
  { re: /^(rmc\s+)?radio\s*monte\s*carlo(\s+fm)?$|^rmc$/i, video: 'https://live02-col.msr.cdn.mediaset.net/live/ch-bb/bb-clr.isml/index.m3u8' },
  { re: /^radio\s*deejay$/i, video: 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S85984808/sMO0tz9Sr2Rk/playlist.m3u8' },
  { re: /^m\s*2\s*o(\s+radio)?$|^m2o$/i, video: 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S62628868/uhdWBlkC1AoO/playlist.m3u8' },
  { re: /^(gedi\s*[-–]\s*)?radio\s*capital$/i, video: 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S35394734/Z6U2wGoDYANk/playlist.m3u8' },
  { re: /^rtl\s*102\.?\s*5$/i, video: 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S97044836/tbbP8T1ZRPBL/playlist_video.m3u8' },
  { re: /^radio\s*freccia$/i, video: 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S3160845/0tuSetc8UFkF/playlist_video.m3u8' },
  { re: /^radio\s*zeta\b/i, video: 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S9346184/XEx1LqlYbNic/playlist_video.m3u8' },
  { re: /^rds(\s*100%?\s*grandi\s*successi)?(\s+social(\s+tv)?)?$|^rds\s*[-–]\s*radio\s*dimensione\s*suono$/i, video: 'https://stream.rdstv.radio/index.m3u8' },
  { re: /^radio\s*italia(\s+solo\s+musica\s+italiana)?$/i, video: 'https://radioitaliatv.akamaized.net/hls/live/2093117/RadioitaliaTV/master.m3u8' },
  { re: /^radio\s*kiss\s*kiss$/i, video: 'https://kk.fluid.stream/KKMulti/smil:KissKissTV.smil/playlist.m3u8' },
  { re: /^radio\s*ibiza$/i, video: 'https://5929b138b139d.streamlock.net/RadioIbizaTV/livestream/playlist.m3u8' },
  /* Visual Radio RaiPlay (stessa stazione / stessa MHz del flusso audio) */
  { re: /^rai\s*radio\s*2$/i, video: 'https://mediapolis.rai.it/relinker/relinkerServlet.htm?cont=5674080&output=16' }
];

const VIDEO_ZOO = 'https://live02-col.msr.cdn.mediaset.net/live/ch-r1/r1-clr.isml/index.m3u8';
/* rock '70/'80: \d{2} altrimenti \b dopo una cifra fallisce su "70" */
/* Music Star / Rockstar = canali tematici a loop (non FM reali) */
const VIDEO_SPINOFF_RE = /\b(classic|ballads?|hits?|hip\s*hop|r'?n'?b|rock\s*'?\d{2}|love\s*songs?|buddha|dance|italia\s*\d|relax|next|napoli|originals|funky|disco|miami|rap|anni\s*\d|sanremo|trend|history|latina|groove|news|best|music\s*star|rockstar)\b|\brmc\s+(?!radio\b)|\bradio\s*monte\s*carlo\s+(?!fm\b)\S|105\s*[-–]\s*(?!zoo)/i;
/* Emittenti locali vere che contengono una parola “spin-off” (es. FM Classic) */
const DIAL_KEEP_RE = /^(fm\s*classic|radio\s*amore(\s+dance|\s+i\s*migliori\s*anni)?)$/i;

function isSpinoffName(name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  if (!n) return true;
  if (DIAL_KEEP_RE.test(n)) return false;
  return VIDEO_SPINOFF_RE.test(n);
}

function videoForStation(name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  if (!n) return '';
  /* Lo Zoo: stream dedicato (non 105 TV videoclip) */
  if (/105/i.test(n) && /zoo/i.test(n)) return VIDEO_ZOO;
  if (isSpinoffName(n)) return '';
  for (const row of VIDEO_BY_NAME) {
    if (row.re.test(n)) return row.video;
  }
  return '';
}

/* Audio ufficiale rete principale (mai URL API/spin-off appiccicati al nome) */
const AUDIO_BY_NAME = [
  { re: /^(radio\s*)?105(\s+network)?$/i, url: 'https://icecast.unitedradio.it/Radio105.mp3' },
  { re: /^virgin\s*radio(\s+italia)?$/i, url: 'https://icecast.unitedradio.it/Virgin.mp3' },
  { re: /^(r\s*101|radio\s*101)(\s*(fm|radio))?$/i, url: 'https://icecast.unitedradio.it/r101' },
  { re: /^(rmc\s+)?radio\s*monte\s*carlo(\s+fm)?$|^rmc$/i, url: 'https://icecast.unitedradio.it/RMC.mp3' },
  { re: /^radio\s*kiss\s*kiss$/i, url: 'https://ice07.fluidstream.net/KissKiss.aac' },
  { re: /^radio\s*ibiza$/i, url: 'http://wma08.fluidstream.net:5010/;stream.aac' },
  /* RDS: AAC64 HLS (leggero) — l’Icecast 256k apriva troppo lento */
  { re: /^rds(\s*100%?\s*grandi\s*successi)?(\s+social(\s+tv)?)?$|^rds\s*[-–]\s*radio\s*dimensione\s*suono$/i, url: 'https://stream.rds.radio/audio/rds.stream_aac64/playlist.m3u8' },
  { re: /^rtl\s*102\.?\s*5$/i, url: 'https://streamingv2.shoutcast.com/rtl-1025' },
  { re: /^radio\s*freccia$/i, url: 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S3160845/0tuSetc8UFkF/playlist_audio.m3u8' },
  /* Zeta: HLS CDN (Shoutcast da worker spesso non apre) */
  { re: /^radio\s*zeta\b/i, url: 'https://streamcdnb1-dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S9346184/XEx1LqlYbNic/playlist_audio.m3u8' },
  { re: /^radio\s*marte$/i, url: 'https://stream1.xdevel.com/audio0s975753-313/stream/icecast.audio' },
  { re: /^fm\s*italia$/i, url: 'https://stream5.xdevel.com/audio1s975817-360/stream/icecast.audio' },
  { re: /^(rsc|r\.?\s*s\.?\s*c\.?|rts)(\s*[-–]\s*)?(radio\s*)?studio\s*centrale$/i, url: 'https://stream.studiocentrale.it/radio/8020/radio.mp3' },
  { re: /^radio\s*studio\s*centrale$/i, url: 'https://stream.studiocentrale.it/radio/8020/radio.mp3' },
  /* Armisa: HLS default AzuraCast — il mount MP3 Icecast resta spesso muto in WebView */
  { re: /^radio\s*armisa\b/i, url: 'https://onair.armisa.it/hls/armisa/live.m3u8' },
  { re: /^radio\s*etna\s*espresso\b/i, url: 'https://stream5.xdevel.com/audio0s976557-1317/stream/icecast.audio' },
  { re: /^radio\s*margherita\b/i, url: 'https://streaming.radiomargherita.com/stream/radiomargherita' },
  { re: /^fm\s*classic$/i, url: 'https://stream1.xdevel.com/audio0s975817-359/stream/icecast.audio' },
  { re: /^radio\s*cuore\b/i, url: 'https://stream10.xdevel.com/audio32s975552-1839/stream/icecast.audio' },
  { re: /^rai\s*radio\s*1$/i, url: 'http://icestreaming.rai.it/1.mp3' },
  { re: /^rai\s*radio\s*2$/i, url: 'http://icestreaming.rai.it/2.mp3' },
  { re: /^radio\s*sportiva$/i, url: 'https://sportiva.inmystream.it/stream/sportiva' },
  { re: /^radio\s*radicale$/i, url: 'http://live.radioradicale.it/live.mp3' },
  { re: /^rai\s*radio\s*3$/i, url: 'http://icestreaming.rai.it/3.mp3' },
  { re: /^radio\s*24$/i, url: 'http://shoutcast2.radio24.it:8000/;stream.mp3' },
  { re: /^(radio\s*)?power\s*station$/i, url: 'https://stream.laut.fm/radiopowerstation' },
  { re: /^radio\s*amore\s*dance$/i, url: 'https://stream10.xdevel.com/audio5s977886-2319/stream/icecast.audio' },
  { re: /^radio\s*amore\s*i\s*migliori\s*anni$/i, url: 'https://stream10.xdevel.com/audio7s977886-2321/stream/icecast.audio' },
  { re: /^radio\s*amore$/i, url: 'https://stream10.xdevel.com/audio8s977886-2322/stream/icecast.audio' },
  { re: /^radio\s*jukebox$/i, url: 'http://onair15.xdevel.com:9096/;stream.mp3' },
  { re: /^m\s*2\s*o(\s+radio)?$|^m2o$/i, url: 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/radiom2o/radiom2o/master_ma.m3u8' }
];

function audioForStation(name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  if (!n || isSpinoffName(n)) return '';
  if (/105/i.test(n) && /zoo/i.test(n)) return '';
  for (const row of AUDIO_BY_NAME) {
    if (row.re.test(n)) return row.url;
  }
  return '';
}

function withVideo(station) {
  if (!station) return station;
  const audio = audioForStation(station.name);
  const video = station.video || videoForStation(station.name);
  const next = audio ? { ...station, url: audio } : { ...station };
  return video ? { ...next, video } : next;
}

/* MHz locali: Siracusa/Augusta di default; Milano se GPS/zona lo dicono */
const ZONE_FREQ_ROWS = {
  /* Catasto / rilevamento città: una frequenza urbana per rete, non la griglia finta */
  siracusa: [
    { re: /^radio\s*amore\s*dance$/i, freq: 87.8 },
    { re: /^(radio\s*)?105(\s+network)?$/i, freq: 88.2 },
    /* Floridia / Siracusa, scheda RMB */
    { re: /^radio\s*cuore\b/i, freq: 88.5 },
    { re: /^rai\s*radio\s*1$/i, freq: 89.2 },
    { re: /^fm\s*classic$/i, freq: 90.0 },
    { re: /^radio\s*ibiza$/i, freq: 90.7 },
    /* Belvedere Siracusa (MF02 ufficiale) */
    { re: /^rai\s*radio\s*2$/i, freq: 91.3 },
    { re: /^radio\s*amore\s*i\s*migliori\s*anni$/i, freq: 91.6 },
    { re: /^(rmc\s+)?radio\s*monte\s*carlo(\s+fm)?$|^rmc$/i, freq: 92.0 },
    { re: /^(r\s*101|radio\s*101)(\s*(fm|radio))?$/i, freq: 92.8 },
    { re: /^rai\s*radio\s*3$/i, freq: 93.3 },
    { re: /^radio\s*marte$/i, freq: 93.6 },
    { re: /^radio\s*sportiva$/i, freq: 94.3 },
    { re: /^fm\s*italia$/i, freq: 95.2 },
    { re: /^radio\s*radicale$/i, freq: 95.9 },
    { re: /^radio\s*24$/i, freq: 97.3 },
    { re: /^radio\s*deejay$/i, freq: 97.7 },
    { re: /^(radio\s*)?power\s*station$/i, freq: 98.4 },
    { re: /^radio\s*amore$/i, freq: 99.0 },
    { re: /^radio\s*margherita\b/i, freq: 99.2 },
    { re: /^(rsc|r\.?\s*s\.?\s*c\.?|rts)(\s*[-–]\s*)?(radio\s*)?studio\s*centrale$/i, freq: 99.5 },
    { re: /^radio\s*studio\s*centrale$/i, freq: 99.5 },
    { re: /^(gedi\s*[-–]\s*)?radio\s*capital$/i, freq: 100.4 },
    { re: /^rds(\s*100%?\s*grandi\s*successi)?(\s+social(\s+tv)?)?$|^rds\s*[-–]\s*radio\s*dimensione\s*suono$/i, freq: 101.0 },
    { re: /^radio\s*zeta\b/i, freq: 101.3 },
    { re: /^radio\s*italia(\s+solo\s+musica\s+italiana)?$/i, freq: 101.5 },
    { re: /^rtl\s*102\.?\s*5$/i, freq: 102.7 },
    { re: /^virgin\s*radio(\s+italia)?$/i, freq: 103.0 },
    { re: /^m\s*2\s*o(\s+radio)?$|^m2o$/i, freq: 104.0 },
    { re: /^radio\s*jukebox$/i, freq: 104.9 },
    { re: /^radio\s*etna\s*espresso\b/i, freq: 105.7 },
    { re: /^radio\s*kiss\s*kiss$/i, freq: 106.0 },
    { re: /^radio\s*freccia$/i, freq: 106.8 }
  ],
  milano: [
    { re: /^(radio\s*)?105(\s+network)?$/i, freq: 98.1 },
    { re: /^virgin\s*radio(\s+italia)?$/i, freq: 104.5 },
    { re: /^(r\s*101|radio\s*101)(\s*(fm|radio))?$/i, freq: 101.0 },
    { re: /^(rmc\s+)?radio\s*monte\s*carlo(\s+fm)?$|^rmc$/i, freq: 105.3 },
    { re: /^radio\s*deejay$/i, freq: 99.7 },
    { re: /^rai\s*radio\s*3$/i, freq: 99.4 },
    { re: /^radio\s*24$/i, freq: 104.8 },
    { re: /^(gedi\s*[-–]\s*)?radio\s*capital$/i, freq: 90.1 },
    { re: /^m\s*2\s*o(\s+radio)?$|^m2o$/i, freq: 91.7 },
    { re: /^rtl\s*102\.?\s*5$/i, freq: 102.5 },
    { re: /^radio\s*freccia$/i, freq: 91.0 },
    { re: /^radio\s*zeta\b/i, freq: 103.0 },
    { re: /^rds(\s*100%?\s*grandi\s*successi)?(\s+social(\s+tv)?)?$|^rds\s*[-–]\s*radio\s*dimensione\s*suono$/i, freq: 94.4 },
    { re: /^radio\s*italia(\s+solo\s+musica\s+italiana)?$/i, freq: 106.5 },
    { re: /^radio\s*kiss\s*kiss$/i, freq: 97.6 },
    { re: /^radio\s*ibiza$/i, freq: 95.5 },
    { re: /^radio\s*margherita\b/i, freq: 107.9 },
    { re: /^rai\s*radio\s*1$/i, freq: 89.3 },
    { re: /^radio\s*sportiva$/i, freq: 92.4 },
    { re: /^radio\s*radicale$/i, freq: 90.7 }
  ]
};

const ZONE_CENTERS = [
  { id: 'siracusa', label: 'Siracusa', lat: 37.0755, lon: 15.2866 },
  { id: 'milano', label: 'Milano', lat: 45.4642, lon: 9.1900 }
];

const ZONE_KEY = 'radio-zone-v1';
const GEO_ASKED_KEY = 'radio-geo-asked-v1';
const RADIO_MARTE = {
  name: 'Radio Marte',
  url: 'https://stream1.xdevel.com/audio0s975753-313/stream/icecast.audio',
  bitrate: 128,
  codec: 'MP3'
};
const FM_ITALIA = {
  name: 'FM Italia',
  url: 'https://stream5.xdevel.com/audio1s975817-360/stream/icecast.audio',
  bitrate: 128,
  codec: 'MP3'
};
const RADIO_RSC = {
  name: 'RSC - Radio Studio Centrale',
  url: 'https://stream.studiocentrale.it/radio/8020/radio.mp3',
  bitrate: 192,
  codec: 'MP3'
};
const RADIO_ARMISA = {
  name: 'Radio Armisa',
  url: 'https://onair.armisa.it/hls/armisa/live.m3u8',
  bitrate: 128,
  codec: 'AAC'
};
const RADIO_ETNA_ESPRESSO = {
  name: 'Radio Etna Espresso',
  url: 'https://stream5.xdevel.com/audio0s976557-1317/stream/icecast.audio',
  bitrate: 128,
  codec: 'MP3'
};
const RADIO_MARGHERITA = {
  name: 'Radio Margherita',
  url: 'https://streaming.radiomargherita.com/stream/radiomargherita',
  bitrate: 320,
  codec: 'MP3'
};
const FM_CLASSIC = {
  name: 'FM Classic',
  url: 'https://stream1.xdevel.com/audio0s975817-359/stream/icecast.audio',
  bitrate: 128,
  codec: 'MP3'
};
const RADIO_CUORE = {
  name: 'Radio Cuore',
  url: 'https://stream10.xdevel.com/audio32s975552-1839/stream/icecast.audio',
  homepage: 'https://gruppormb.it/radio-cuore/',
  bitrate: 128,
  codec: 'MP3'
};
const RAI_RADIO_1 = {
  name: 'Rai Radio 1',
  url: 'http://icestreaming.rai.it/1.mp3',
  bitrate: 256,
  codec: 'MP3'
};
const RAI_RADIO_2 = {
  name: 'Rai Radio 2',
  url: 'http://icestreaming.rai.it/2.mp3',
  video: 'https://mediapolis.rai.it/relinker/relinkerServlet.htm?cont=5674080&output=16',
  bitrate: 256,
  codec: 'MP3'
};
const RADIO_SPORTIVA = {
  name: 'Radio Sportiva',
  url: 'https://sportiva.inmystream.it/stream/sportiva',
  bitrate: 36,
  codec: 'AAC'
};
const RADIO_RADICALE = {
  name: 'Radio Radicale',
  url: 'http://live.radioradicale.it/live.mp3',
  bitrate: 128,
  codec: 'MP3'
};
const RAI_RADIO_3 = {
  name: 'Rai Radio 3',
  url: 'http://icestreaming.rai.it/3.mp3',
  homepage: 'https://www.rai.it/',
  bitrate: 256,
  codec: 'MP3'
};
const RADIO_24 = {
  name: 'Radio 24',
  url: 'http://shoutcast2.radio24.it:8000/;stream.mp3',
  homepage: 'https://www.radio24.it/',
  bitrate: 64,
  codec: 'MP3'
};
const POWER_STATION = {
  name: 'Power Station',
  url: 'https://stream.laut.fm/radiopowerstation',
  homepage: 'https://radiopowerstation.altervista.org/',
  bitrate: 128,
  codec: 'MP3'
};
const RADIO_AMORE_DANCE = {
  name: 'Radio Amore Dance',
  url: 'https://stream10.xdevel.com/audio5s977886-2319/stream/icecast.audio',
  homepage: 'https://www.grupporadioamore.it/',
  bitrate: 128,
  codec: 'MP3'
};
const RADIO_AMORE_ANNI = {
  name: 'Radio Amore i Migliori Anni',
  url: 'https://stream10.xdevel.com/audio7s977886-2321/stream/icecast.audio',
  homepage: 'https://www.grupporadioamore.it/',
  bitrate: 128,
  codec: 'MP3'
};
const RADIO_AMORE = {
  name: 'Radio Amore',
  url: 'https://stream10.xdevel.com/audio8s977886-2322/stream/icecast.audio',
  homepage: 'https://www.grupporadioamore.it/',
  bitrate: 128,
  codec: 'MP3'
};
const RADIO_JUKEBOX = {
  name: 'Radio Jukebox',
  url: 'http://onair15.xdevel.com:9096/;stream.mp3',
  homepage: 'https://radiojukebox.info/',
  bitrate: 128,
  codec: 'MP3'
};
const RADIO_M2O = {
  name: 'm2o',
  url: 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/radiom2o/radiom2o/master_ma.m3u8',
  homepage: 'https://www.m2o.it/',
  bitrate: 122,
  codec: 'AAC'
};
function readSavedZone() {
  try {
    const id = localStorage.getItem(ZONE_KEY);
    if (id && ZONE_FREQ_ROWS[id]) return id;
  } catch (e) { /* ignore */ }
  return 'siracusa';
}

let activeZoneId = readSavedZone();

function zoneFreqRows() {
  return ZONE_FREQ_ROWS[activeZoneId] || ZONE_FREQ_ROWS.siracusa;
}

function brandFreq(name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  if (!n || isSpinoffName(n)) return null;
  if (/105/i.test(n) && /zoo/i.test(n)) return 99.0;
  for (const row of zoneFreqRows()) {
    if (row.re.test(n)) return row.freq;
  }
  return null;
}

/* Spin-off solo digitali (es. RDS Relax): non vanno sul dial FM */
function isDialSpinoff(name) {
  return isSpinoffName(name);
}

function applyBrandFreqs(list) {
  return (list || [])
    .filter((s) => !isDialSpinoff(s?.name))
    .map((s) => {
      const f = brandFreq(s.name);
      return f != null ? { ...s, freq: f } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.freq - b.freq);
}

function ensureNamedStation(list, station, re) {
  const nameOf = (s) => String(s?.name || '').replace(/\s+/g, ' ').trim();
  const idx = (list || []).findIndex((s) => re.test(nameOf(s)));
  if (idx >= 0) {
    const cur = list[idx];
    const next = list.slice();
    next[idx] = withVideo({ ...cur, url: station.url || cur.url, name: station.name || cur.name });
    return next;
  }
  return [...(list || []), withVideo({ ...station })];
}

function ensureLocalStations(list) {
  let next = ensureNamedStation(list, RADIO_MARTE, /^radio\s*marte$/i);
  next = ensureNamedStation(next, FM_ITALIA, /^fm\s*italia$/i);
  next = ensureNamedStation(next, RADIO_RSC, /studio\s*centrale|^rsc\b|^rts\b/i);
  next = ensureNamedStation(next, RADIO_ETNA_ESPRESSO, /^radio\s*etna\s*espresso\b/i);
  next = ensureNamedStation(next, RADIO_MARGHERITA, /^radio\s*margherita\b/i);
  next = ensureNamedStation(next, FM_CLASSIC, /^fm\s*classic$/i);
  next = ensureNamedStation(next, RADIO_CUORE, /^radio\s*cuore\b/i);
  next = ensureNamedStation(next, RAI_RADIO_1, /^rai\s*radio\s*1$/i);
  next = ensureNamedStation(next, RAI_RADIO_2, /^rai\s*radio\s*2$/i);
  next = ensureNamedStation(next, RADIO_SPORTIVA, /^radio\s*sportiva$/i);
  next = ensureNamedStation(next, RADIO_RADICALE, /^radio\s*radicale$/i);
  next = ensureNamedStation(next, RAI_RADIO_3, /^rai\s*radio\s*3$/i);
  next = ensureNamedStation(next, RADIO_24, /^radio\s*24$/i);
  next = ensureNamedStation(next, POWER_STATION, /^(radio\s*)?power\s*station$/i);
  next = ensureNamedStation(next, RADIO_AMORE_DANCE, /^radio\s*amore\s*dance$/i);
  next = ensureNamedStation(next, RADIO_AMORE_ANNI, /^radio\s*amore\s*i\s*migliori\s*anni$/i);
  next = ensureNamedStation(next, RADIO_AMORE, /^radio\s*amore$/i);
  next = ensureNamedStation(next, RADIO_JUKEBOX, /^radio\s*jukebox$/i);
  next = ensureNamedStation(next, RADIO_M2O, /^m\s*2\s*o(\s+radio)?$|^m2o$/i);
  return next;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function nearestZoneId(lat, lon) {
  let best = ZONE_CENTERS[0];
  let dist = Infinity;
  for (const z of ZONE_CENTERS) {
    const d = haversineKm(lat, lon, z.lat, z.lon);
    if (d < dist) {
      dist = d;
      best = z;
    }
  }
  return best;
}

function setZone(id, { announce } = {}) {
  if (!ZONE_FREQ_ROWS[id] || id === activeZoneId) return false;
  const prev = state.locked || nearest().station;
  activeZoneId = id;
  try { localStorage.setItem(ZONE_KEY, id); } catch (e) { /* ignore */ }
  catalog.fm = applyBrandFreqs(ensureLocalStations(catalog.fm.map((s) => withVideo({ ...s }))));
  rebuildDialForMode();
  const match = findDialMatch(prev) || stations.fm[0] || null;
  if (match) {
    state.band = 'fm';
    state.fm = match.freq;
    state.locked = state.power && !state.stopped ? match : null;
  } else {
    state.locked = null;
  }
  paintDial();
  showLockedName();
  if (state.power && !state.stopped && match && !isTvMode()) catchStation(match);
  else if (state.power && !state.stopped) settleTune();
  if (announce) {
    const label = ZONE_CENTERS.find((z) => z.id === id)?.label || id;
    flash(label, true);
  }
  return true;
}

function requestZoneFromGps() {
  if (!navigator.geolocation) {
    refreshLocaleFromZone();
    return;
  }
  let asked = false;
  try { asked = localStorage.getItem(GEO_ASKED_KEY) === '1'; } catch (e) { /* ignore */ }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      try { localStorage.setItem(GEO_ASKED_KEY, '1'); } catch (e) { /* ignore */ }
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const z = nearestZoneId(lat, lon);
      if (z?.id) setZone(z.id, { announce: true });
      /* Città meteo = GPS reale (Augusta), non etichetta zona dial “Siracusa” */
      refreshLocaleWeather(lat, lon);
    },
    () => {
      try { localStorage.setItem(GEO_ASKED_KEY, '1'); } catch (e) { /* ignore */ }
      refreshLocaleFromZone();
    },
    { enableHighAccuracy: true, maximumAge: 5 * 60 * 1000, timeout: asked ? 8000 : 12000 }
  );
}

const WX_SVG = {
  sun: '<svg viewBox="0 0 24 24" fill="none"><g class="wx-orb"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/></g></g></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="currentColor"><g class="wx-orb"><path d="M15.2 3.1a8.6 8.6 0 1 0 5.7 14.8A7.2 7.2 0 0 1 15.2 3.1z"/></g></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.2 18.4h9.1a4.1 4.1 0 0 0 .4-8.2 5.5 5.5 0 0 0-10.5 1.6A3.6 3.6 0 0 0 8.2 18.4z"/></svg>',
  'part-sun': '<svg viewBox="0 0 24 24" fill="none"><g class="wx-orb"><circle cx="9.2" cy="9" r="3.1" fill="currentColor"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M9.2 2.8v1.7M2.8 9h1.7M4.4 4.4l1.2 1.2M14 4.4l-1.2 1.2"/></g></g><path fill="currentColor" d="M9.4 19h8.4a3.7 3.7 0 0 0 .3-7.4 4.9 4.9 0 0 0-9.2 1.2A3.3 3.3 0 0 0 9.4 19z"/></svg>',
  'part-moon': '<svg viewBox="0 0 24 24" fill="currentColor"><g class="wx-orb"><path d="M13.6 3.4a6.4 6.4 0 0 0 4.4 11.1 5.4 5.4 0 1 1-4.4-11.1z"/></g><path d="M9.2 19h8.4a3.7 3.7 0 0 0 .3-7.4 4.6 4.6 0 0 0-2.8-4.1 6.6 6.6 0 0 1-1.4 7.2A3.3 3.3 0 0 0 9.2 19z"/></svg>',
  rain: '<svg viewBox="0 0 24 24" fill="none"><path fill="currentColor" d="M7.8 14.2h9a3.7 3.7 0 0 0 .3-7.4A5 5 0 0 0 7.6 8a3.3 3.3 0 0 0 .2 6.2z"/><g stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M9 16.4v2.4M12.2 16.8v2.6M15.4 16.4v2.4"/></g></svg>',
  storm: '<svg viewBox="0 0 24 24" fill="none"><path fill="currentColor" d="M7.8 13.6h9a3.7 3.7 0 0 0 .3-7.4A5 5 0 0 0 7.6 7.4a3.3 3.3 0 0 0 .2 6.2z"/><path fill="currentColor" d="M13.1 12.8 10 18.2h2.2l-1.1 3.6 4.1-5.8h-2.3z"/></svg>',
  snow: '<svg viewBox="0 0 24 24" fill="none"><path fill="currentColor" d="M7.8 14h9a3.7 3.7 0 0 0 .3-7.4A5 5 0 0 0 7.6 7.8a3.3 3.3 0 0 0 .2 6.2z"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M9.2 16.2v2.2M12.2 16.6v2.4M15.2 16.2v2.2M8.4 17.4h1.6M11.4 18h1.6M14.4 17.4h1.6"/></g></svg>',
  fog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 9.2h12.5M6.2 12h13M4.8 14.8h11.2M7.5 17.5h9"/></svg>'
};

function wxFromCode(code, isDay) {
  const c = Number(code);
  const day = Boolean(isDay);
  if (c === 0) return { icon: day ? 'sun' : 'moon', label: day ? 'Soleggiato' : 'Sereno' };
  if (c === 1) return { icon: day ? 'sun' : 'moon', label: day ? 'Preval. sereno' : 'Poco nuvoloso' };
  if (c === 2) return { icon: day ? 'part-sun' : 'part-moon', label: 'Parz. nuvoloso' };
  if (c === 3) return { icon: 'cloud', label: 'Nuvoloso' };
  if (c === 45 || c === 48) return { icon: 'fog', label: 'Nebbia' };
  if (c >= 51 && c <= 57) return { icon: 'rain', label: 'Pioviggine' };
  if (c >= 61 && c <= 67) return { icon: 'rain', label: 'Pioggia' };
  if (c >= 71 && c <= 77) return { icon: 'snow', label: 'Neve' };
  if (c >= 80 && c <= 82) return { icon: 'rain', label: 'Rovesci' };
  if (c >= 85 && c <= 86) return { icon: 'snow', label: 'Neve' };
  if (c >= 95 && c <= 99) return { icon: 'storm', label: 'Temporale' };
  return { icon: day ? 'part-sun' : 'part-moon', label: 'Variabile' };
}

let localeWxTimer = 0;
let localeWxCoords = null;
let localeWxTempC = null;
const v50WxState = { city: '', code: null, isDay: null };
let wxFlairTimer = 0;
let wxFlairClearTimer = 0;

function localeDateLabel(now = new Date()) {
  const days = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  return `${days[now.getDay()]} ${now.getDate()}`;
}

function stopWxFlair() {
  window.clearTimeout(wxFlairTimer);
  window.clearTimeout(wxFlairClearTimer);
  wxFlairTimer = 0;
  wxFlairClearTimer = 0;
  const glyph = document.getElementById('wxGlyph');
  const cityEl = document.getElementById('wxCity');
  glyph?.classList.remove('is-bob');
  cityEl?.classList.remove('is-drift');
}

function playWxFlair() {
  if (!state.power || document.hidden) return;
  const root = document.getElementById('localeWx');
  const glyph = document.getElementById('wxGlyph');
  const cityEl = document.getElementById('wxCity');
  if (!root || root.hidden) return;
  const hasOrb = Boolean(glyph?.querySelector('.wx-orb'));
  const doBob = hasOrb && Math.random() < 0.78;
  const doCity = Boolean(cityEl) && Math.random() < 0.72;
  if (!doBob && !doCity) return;
  if (doBob && glyph) {
    glyph.classList.remove('is-bob');
    void glyph.offsetWidth;
    glyph.classList.add('is-bob');
  }
  if (doCity && cityEl) {
    cityEl.classList.remove('is-drift');
    void cityEl.offsetWidth;
    cityEl.classList.add('is-drift');
  }
  window.clearTimeout(wxFlairClearTimer);
  wxFlairClearTimer = window.setTimeout(() => {
    glyph?.classList.remove('is-bob');
    cityEl?.classList.remove('is-drift');
  }, 1600);
}

function scheduleWxFlair(afterMs) {
  window.clearTimeout(wxFlairTimer);
  if (!state.power || isIOS) {
    wxFlairTimer = 0;
    return;
  }
  const wait = afterMs != null ? afterMs : (6000 + Math.random() * 12000);
  wxFlairTimer = window.setTimeout(() => {
    wxFlairTimer = 0;
    if (!state.power) return;
    playWxFlair();
    scheduleWxFlair();
  }, wait);
}

const CITY_ABBR = {
  siracusa: 'SR',
  augusta: 'AG',
  melilli: 'ME',
  'priolo gargallo': 'PG',
  priolo: 'PG',
  catania: 'CT',
  milano: 'MI'
};

function abbreviateCityName(name) {
  const n = String(name || '').trim();
  if (!n) return '';
  const key = n.toLowerCase().replace(/\s+/g, ' ');
  if (CITY_ABBR[key]) return CITY_ABBR[key];
  const parts = key.split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return n.slice(0, 2).toUpperCase();
}

function syncDigitalClockCity(name) {
  const el = document.getElementById('digitalClockCity');
  if (!el) return;
  const full = String(name || '').trim();
  const abbr = abbreviateCityName(full);
  /* Slot fisso: se manca la città resta il placeholder, non si compatta la riga */
  el.textContent = abbr || '——';
  el.title = full || '';
  el.hidden = false;
  el.classList.toggle('is-empty', !abbr);
}

function syncDigitalClockDate(now = new Date()) {
  const el = document.getElementById('digitalClockDate');
  if (!el) return;
  el.textContent = formatDigitalClockDate(now);
}

function paintLocaleWx(city, icon, label) {
  const root = document.getElementById('localeWx');
  const glyph = document.getElementById('wxGlyph');
  const cityEl = document.getElementById('wxCity');
  const condEl = document.getElementById('wxCond');
  const dateEl = document.getElementById('wxDate');
  if (!root || !glyph || !cityEl || !condEl) return;
  const name = String(city || '').trim();
  if (!name) {
    root.hidden = true;
    syncDigitalClockCity('');
    return;
  }
  cityEl.textContent = name;
  syncDigitalClockCity(name);
  condEl.textContent = String(label || '').trim();
  if (dateEl) dateEl.textContent = localeDateLabel();
  glyph.classList.remove('is-bob');
  cityEl.classList.remove('is-drift');
  glyph.innerHTML = WX_SVG[icon] || WX_SVG.cloud;
  root.hidden = false;
  try {
    const el = document.getElementById('digitalTemp');
    if (el && Number.isFinite(localeWxTempC)) {
      el.textContent = formatDigitalTemp(localeWxTempC);
    }
  } catch (e) { /* ignore */ }
}

/* Comuni locali: la zona dial “siracusa” serve alle MHz, non al nome meteo */
const LOCALE_TOWNS = [
  { name: 'Augusta', lat: 37.2308, lon: 15.2213 },
  { name: 'Siracusa', lat: 37.0755, lon: 15.2866 },
  { name: 'Melilli', lat: 37.179, lon: 15.123 },
  { name: 'Priolo Gargallo', lat: 37.158, lon: 15.183 },
  { name: 'Catania', lat: 37.5079, lon: 15.083 },
  { name: 'Milano', lat: 45.4642, lon: 9.19 }
];

function nearestTownName(lat, lon, maxKm = 24) {
  let best = null;
  let dist = Infinity;
  for (const t of LOCALE_TOWNS) {
    const d = haversineKm(lat, lon, t.lat, t.lon);
    if (d < dist) {
      dist = d;
      best = t;
    }
  }
  return best && dist <= maxKm ? best.name : '';
}

async function reverseCityName(lat, lon) {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=it`;
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) return '';
    const data = await res.json();
    const admins = data?.localityInfo?.administrative || [];
    const comune = [...admins].reverse().find((a) =>
      a?.adminLevel === 8 || /comune/i.test(String(a?.description || ''))
    );
    return String(
      comune?.name
      || data?.locality
      || data?.city
      || data?.principalSubdivision
      || ''
    ).trim();
  } catch (e) {
    return '';
  }
}

async function resolvePlaceName(lat, lon) {
  const near = nearestTownName(lat, lon);
  const remote = await reverseCityName(lat, lon);
  /* Preferisci il comune vicino (Augusta) se l’API dà solo la provincia Siracusa */
  if (near && (!remote || /^siracusa$/i.test(remote) && !/^siracusa$/i.test(near))) return near;
  return remote || near || '';
}

async function fetchOpenMeteo(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=weather_code,is_day,temperature_2m&timezone=auto`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  const data = await res.json();
  return {
    code: data?.current?.weather_code,
    isDay: data?.current?.is_day === 1,
    tempC: Number(data?.current?.temperature_2m)
  };
}

function localeFallbackPlace(lat, lon, cityHint) {
  const hint = String(cityHint || '').trim();
  if (hint) return hint;
  const near = nearestTownName(lat, lon, 80);
  if (near) return near;
  const z = ZONE_CENTERS.find((row) => row.id === activeZoneId) || ZONE_CENTERS[0];
  return String(z?.label || LOCALE_TOWNS[0]?.name || '').trim();
}

async function refreshLocaleWeather(lat, lon, cityHint) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
  localeWxCoords = { lat, lon };
  window.clearTimeout(localeWxTimer);
  localeWxTimer = window.setTimeout(() => {
    if (localeWxCoords) refreshLocaleWeather(localeWxCoords.lat, localeWxCoords.lon);
  }, 30 * 60 * 1000);
  /* Mostra subito un placeholder così non resta nascosto se l’API è lenta/fail */
  const early = localeFallbackPlace(lat, lon, cityHint);
  if (early) {
    v50WxState.city = early;
    paintLocaleWx(early, 'cloud', '…');
    try { paintV50DialWx(); } catch (e0) { /* ignore */ }
  }
  try {
    const [city, wx] = await Promise.all([
      cityHint ? Promise.resolve(cityHint) : resolvePlaceName(lat, lon),
      fetchOpenMeteo(lat, lon)
    ]);
    const mapped = wxFromCode(wx.code, wx.isDay);
    const place = localeFallbackPlace(lat, lon, city || cityHint);
    v50WxState.city = place;
    v50WxState.code = wx.code;
    v50WxState.isDay = wx.isDay;
    localeWxTempC = Number.isFinite(wx.tempC) ? wx.tempC : null;
    window.__mytunerWxTempC = localeWxTempC;
    paintLocaleWx(place, mapped.icon, mapped.label);
    try { paintV50DialWx(); } catch (e1) { /* ignore */ }
    try { tickRadioClock(); } catch (e2) { /* ignore */ }
  } catch (e) {
    const place = localeFallbackPlace(lat, lon, cityHint);
    if (place) {
      v50WxState.city = place;
      paintLocaleWx(place, 'cloud', '');
      try { paintV50DialWx(); } catch (e3) { /* ignore */ }
    }
  }
}

function refreshLocaleFromZone() {
  const z = ZONE_CENTERS.find((row) => row.id === activeZoneId) || ZONE_CENTERS[0];
  if (!z) return;
  /* Niente etichetta zona forzata: aspetta GPS o comune più vicino alle coord */
  refreshLocaleWeather(z.lat, z.lon, z.label);
}

const FALLBACK = {
  fm: applyBrandFreqs(ensureLocalStations([
    { name: 'Radio 105 Network', url: 'https://icecast.unitedradio.it/Radio105.mp3' },
    { name: 'Virgin Radio', url: 'https://icecast.unitedradio.it/Virgin.mp3' },
    { name: 'R101', url: 'https://icecast.unitedradio.it/r101' },
    { name: 'Radio Monte Carlo', url: 'https://icecast.unitedradio.it/RMC.mp3' },
    { name: 'Radio Kiss Kiss', url: 'https://ice07.fluidstream.net/KissKiss.aac' },
    { name: 'Radio Ibiza', url: 'http://wma08.fluidstream.net:5010/;stream.aac' },
    { name: 'RDS', url: 'https://stream.rds.radio/audio/rds.stream_aac64/playlist.m3u8' },
    { name: 'RTL 102.5', url: 'https://streamingv2.shoutcast.com/rtl-1025' },
    { name: 'Radio Freccia', url: 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S3160845/0tuSetc8UFkF/playlist_audio.m3u8' },
    { name: 'Radio Zeta', url: 'https://streamcdnb1-dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S9346184/XEx1LqlYbNic/playlist_audio.m3u8' },
    { ...RADIO_MARTE },
    { ...FM_ITALIA },
    { ...RADIO_RSC },
    { ...RADIO_ETNA_ESPRESSO },
    { ...RADIO_MARGHERITA },
    { ...FM_CLASSIC },
    { ...RADIO_CUORE },
    { ...RAI_RADIO_1 },
    { ...RAI_RADIO_2 },
    { ...RADIO_SPORTIVA },
    { ...RADIO_RADICALE },
    { ...RAI_RADIO_3 },
    { ...RADIO_24 },
    { ...POWER_STATION },
    { ...RADIO_AMORE_DANCE },
    { ...RADIO_AMORE_ANNI },
    { ...RADIO_AMORE },
    { ...RADIO_JUKEBOX },
    { ...RADIO_M2O }
  ].map(withVideo))),
  am: [
    { name: 'Rai Radio 1', url: 'http://icestreaming.rai.it/1.mp3', freq: 810 },
    { name: 'Radio 24', url: 'http://shoutcast2.radio24.it:8000/;', freq: 900 }
  ].map(withVideo)
};
/*
  Dial TV = stesse MHz del gemello radio nella zona attiva.
*/
const TV_CHANNEL_DEFS = [
  { name: 'Radio Capital TV', video: 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S35394734/Z6U2wGoDYANk/playlist.m3u8' },
  { name: 'Radio Freccia TV', video: 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S3160845/0tuSetc8UFkF/playlist_video.m3u8' },
  { name: 'm2o TV', video: 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S62628868/uhdWBlkC1AoO/playlist.m3u8' },
  { name: 'RDS Social TV', video: 'https://stream.rdstv.radio/index.m3u8' },
  { name: 'Radio Ibiza TV', video: 'https://5929b138b139d.streamlock.net/RadioIbizaTV/livestream/playlist.m3u8' },
  { name: 'Radio Kiss Kiss TV', video: 'https://kk.fluid.stream/KKMulti/smil:KissKissTV.smil/playlist.m3u8' },
  { name: 'Radio 105 TV', video: 'https://live02-col.msr.cdn.mediaset.net/live/ch-ec/ec-clr.isml/index.m3u8' },
  { name: '105 Zoo TV', video: VIDEO_ZOO },
  { name: 'Radio Deejay TV', video: 'https://4c4b867c89244861ac216426883d1ad0.msvdn.net/live/S85984808/sMO0tz9Sr2Rk/playlist.m3u8' },
  { name: 'R101 TV', video: 'https://live02-col.msr.cdn.mediaset.net/live/ch-er/er-clr.isml/index.m3u8' },
  { name: 'RTL 102.5 TV', video: 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S97044836/tbbP8T1ZRPBL/playlist_video.m3u8' },
  { name: 'Radio Zeta TV', video: 'https://dd782ed59e2a4e86aabf6fc508674b59.msvdn.net/live/S9346184/XEx1LqlYbNic/playlist_video.m3u8' },
  { name: 'Virgin Radio TV', video: 'https://live02-col.msr.cdn.mediaset.net/live/ch-ew/ew-clr.isml/index.m3u8' },
  { name: 'Radio Monte Carlo TV', video: 'https://live02-col.msr.cdn.mediaset.net/live/ch-bb/bb-clr.isml/index.m3u8' },
  { name: 'Radio Italia TV', video: 'https://radioitaliatv.akamaized.net/hls/live/2093117/RadioitaliaTV/master.m3u8' },
  { name: 'Rai Radio 2 TV', video: 'https://mediapolis.rai.it/relinker/relinkerServlet.htm?cont=5674080&output=16' }
];

function tvDial() {
  return TV_CHANNEL_DEFS.map((s) => {
    const base = String(s.name || '').replace(/\s+TV$/i, '').trim();
    const freq = brandFreq(base) ?? brandFreq(s.name) ?? 99.0;
    return { ...s, freq, url: s.video, codec: 'HLS', bitrate: 0 };
  }).sort((a, b) => a.freq - b.freq);
}

const radio = document.getElementById('radio');
const chassis = document.querySelector('.chassis');

/* Smartphone landscape: dimensione radio Standard (proporzioni tablet) / Full */
const PHONE_RADIO_SIZE_KEY = 'mytuner-phone-radio-size-v2';
const phoneLandscapeMq = window.matchMedia('(orientation: landscape) and (max-height: 520px)');
let stablePoseTimer = 0;
let phoneRadioSize = (() => {
  try {
    const v = localStorage.getItem(PHONE_RADIO_SIZE_KEY)
      || (localStorage.getItem('mytuner-classic-phone-size-v1') === 'big' ? 'full' : '');
    return v === 'full' ? 'full' : 'standard';
  } catch (e) { return 'standard'; }
})();
const dialEl = document.querySelector('.dial');
const glass = document.getElementById('glass');
const stationName = document.getElementById('stationName');
const nameMarquee = document.getElementById('nameMarquee');
const nameSegA = document.getElementById('nameSegA');
const nameSegB = document.getElementById('nameSegB');
const stationLogo = document.getElementById('stationLogo');
const trackLine = document.getElementById('trackLine');
const trackArtistRow = document.getElementById('trackArtistRow');
const artistMarquee = document.getElementById('artistMarquee');
const artistSegA = document.getElementById('artistSegA');
const artistSegB = document.getElementById('artistSegB');
const artistGapA = document.getElementById('artistGapA');
const trackMarquee = document.getElementById('trackMarquee');
const trackSegA = document.getElementById('trackSegA');
const trackSegB = document.getElementById('trackSegB');
const trackGapA = document.getElementById('trackGapA');
const albumArt = document.getElementById('albumArt');
const albumArtImg = document.getElementById('albumArtImg');
const modeTag = document.getElementById('modeTag');
const freqFm = document.getElementById('freqFm');
const freqAm = document.getElementById('freqAm');
const dialNeedle = document.getElementById('dialNeedle');
const vintageNeedle = document.getElementById('vintageNeedle');
const mini50Needle = document.getElementById('mini50Needle');
const mini50ToneSlider = document.getElementById('mini50ToneSlider');
const mini50ToneThumb = document.getElementById('mini50ToneThumb');
const mini50ToneKnob = document.getElementById('mini50ToneKnob');
const mini50ToneSpin = document.getElementById('mini50ToneSpin');
const mini50BtnFm = document.getElementById('mini50BtnFm');
const mini50BtnAm = document.getElementById('mini50BtnAm');
const bandFm = document.getElementById('bandFm');
const bandAm = document.getElementById('bandAm');
const v50LampFm = document.getElementById('v50LampFm');
const v50LampAm = document.getElementById('v50LampAm');
const v50CitySr = document.getElementById('v50CitySr');
const v50CityCt = document.getElementById('v50CityCt');
const v50CityAg = document.getElementById('v50CityAg');
const v50WxSun = document.getElementById('v50WxSun');
const v50WxMoon = document.getElementById('v50WxMoon');
const v50WxCloud = document.getElementById('v50WxCloud');
const v50WxRain = document.getElementById('v50WxRain');

function v50ResolveCityId() {
  const name = String(v50WxState.city || '').toLowerCase();
  if (/augusta/.test(name)) return 'ag';
  if (/catania/.test(name)) return 'ct';
  if (/siracusa/.test(name)) return 'sr';
  if (localeWxCoords && Number.isFinite(localeWxCoords.lat) && Number.isFinite(localeWxCoords.lon)) {
    const pts = [
      { id: 'sr', lat: 37.0755, lon: 15.2866 },
      { id: 'ct', lat: 37.5079, lon: 15.0830 },
      { id: 'ag', lat: 37.2308, lon: 15.2213 }
    ];
    let best = pts[0];
    let bestD = Infinity;
    for (const p of pts) {
      const d = haversineKm(localeWxCoords.lat, localeWxCoords.lon, p.lat, p.lon);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best.id;
  }
  return activeZoneId === 'catania' ? 'ct' : 'sr';
}

function paintV50DialWx() {
  const lit = Boolean(state.power);
  const cityId = v50ResolveCityId();
  if (v50CitySr) v50CitySr.classList.toggle('is-lit', lit && cityId === 'sr');
  if (v50CityCt) v50CityCt.classList.toggle('is-lit', lit && cityId === 'ct');
  if (v50CityAg) v50CityAg.classList.toggle('is-lit', lit && cityId === 'ag');
  const h = new Date().getHours();
  const isDay = v50WxState.isDay != null ? Boolean(v50WxState.isDay) : (h >= 6 && h < 19);
  const c = v50WxState.code != null ? Number(v50WxState.code) : NaN;
  const isRain = Number.isFinite(c) && c >= 51;
  const isCloud = Number.isFinite(c) && (c === 2 || c === 3 || c === 45 || c === 48);
  if (v50WxSun) v50WxSun.classList.toggle('is-lit', lit && isDay);
  if (v50WxMoon) v50WxMoon.classList.toggle('is-lit', lit && !isDay);
  if (v50WxCloud) v50WxCloud.classList.toggle('is-lit', lit && isCloud);
  if (v50WxRain) v50WxRain.classList.toggle('is-lit', lit && isRain);
}
const tuneKnob = document.getElementById('tuneKnob');
const tuneSpin = document.getElementById('tuneSpin');
const volKnob = document.getElementById('volKnob');
const volSpin = document.getElementById('volSpin');
const volNums = document.getElementById('volNums');
const barsHost = document.getElementById('bars');
const specLabels = document.getElementById('specLabels');
const specPause = document.getElementById('specPause');
const specPauseChars = specPause
  ? [...specPause.querySelectorAll('.spec-pause-ch')]
  : [];
const btnPower = document.getElementById('btnPower');
const btnStop = document.getElementById('btnStop');
const btnBand = document.getElementById('btnBand');
const btnMono = document.getElementById('btnMono');
const btnAuto = document.getElementById('btnAuto');
const btnPreset = document.getElementById('btnPreset');
const btnCast = document.getElementById('btnCast');
const btnViewMode = document.getElementById('btnViewMode');
const specPanel = document.getElementById('specPanel');
const videoPanel = document.getElementById('videoPanel');
const stationVideo = document.getElementById('stationVideo');
const crtStatic = document.getElementById('crtStatic');
const crtHud = document.getElementById('crtHud');
const videoWell = videoPanel?.querySelector('.video-well');
const crtFrame = videoWell?.querySelector('.crt');
let crtStaticRaf = 0;
let crtRevealTok = 0;

function syncCrtAspect() {
  if (!crtFrame || !stationVideo) return;
  const w = stationVideo.videoWidth;
  const h = stationVideo.videoHeight;
  /* Default = 16:9 come gli stream; aggiorna solo se diverso */
  if (!w || !h) {
    crtFrame.style.setProperty('--crt-ar', '16 / 9');
    return;
  }
  const next = `${w} / ${h}`;
  if (crtFrame.style.getPropertyValue('--crt-ar') !== next) {
    crtFrame.style.setProperty('--crt-ar', next);
  }
}

function startCrtStatic() {
  videoWell?.classList.remove('has-signal');
  if (!crtStatic) return;
  if (crtStaticRaf) return;
  const ctx = crtStatic.getContext('2d', { alpha: false });
  if (!ctx) return;
  let t = 0;
  const paint = () => {
    t += 1;
    const cw = Math.max(1, Math.floor((crtStatic.clientWidth || 160) * 0.55));
    const ch = Math.max(1, Math.floor((crtStatic.clientHeight || 90) * 0.55));
    if (crtStatic.width !== cw) crtStatic.width = cw;
    if (crtStatic.height !== ch) crtStatic.height = ch;
    const img = ctx.createImageData(cw, ch);
    const d = img.data;
    /* Sabbia CRT più spenta (leggibile sotto il testo) */
    for (let i = 0; i < d.length; i += 4) {
      const n = Math.random();
      const v = (n * n * 95 + 18) | 0;
      d[i] = v;
      d[i + 1] = Math.min(255, v + 2);
      d[i + 2] = Math.min(255, v + 10);
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.fillStyle = 'rgba(160,180,210,0.04)';
    const y1 = ((t * 3) % (ch + 20)) - 10;
    ctx.fillRect(0, y1, cw, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    const y2 = ((t * 5 + ch / 2) % (ch + 30)) - 15;
    ctx.fillRect(0, y2, cw, 9);
    if ((t % 41) === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, (Math.random() * ch) | 0, cw, 2);
    }
    crtStaticRaf = requestAnimationFrame(paint);
  };
  crtStaticRaf = requestAnimationFrame(paint);
}

function stopCrtStatic() {
  if (crtStaticRaf) {
    cancelAnimationFrame(crtStaticRaf);
    crtStaticRaf = 0;
  }
}

function showCrtSignal() {
  stopCrtStatic();
  videoWell?.classList.add('has-signal');
  videoWell?.classList.remove('no-signal', 'is-paused');
  setCrtHud('');
  syncCrtAspect();
}

function hideCrtSignal() {
  crtRevealTok += 1;
  videoWell?.classList.remove('has-signal');
  startCrtStatic();
}

/* Rivela il video solo dopo frame reali — evita il nero pre-immagine */
function armCrtReveal() {
  if (!stationVideo) return;
  const tok = ++crtRevealTok;
  const reveal = () => {
    if (tok !== crtRevealTok) return;
    if (state.viewMode !== 'video' || !state.power || state.stopped) return;
    if (stationVideo.paused || stationVideo.readyState < 2) return;
    showCrtSignal();
  };
  if (typeof stationVideo.requestVideoFrameCallback === 'function') {
    stationVideo.requestVideoFrameCallback(() => {
      if (tok !== crtRevealTok) return;
      stationVideo.requestVideoFrameCallback(reveal);
    });
    return;
  }
  const onTu = () => {
    if (tok !== crtRevealTok) {
      stationVideo.removeEventListener('timeupdate', onTu);
      return;
    }
    if (stationVideo.currentTime > 0.08 && stationVideo.readyState >= 2) {
      stationVideo.removeEventListener('timeupdate', onTu);
      reveal();
    }
  };
  stationVideo.addEventListener('timeupdate', onTu);
}
const lblBand = document.getElementById('lblBand');
const lblTune = document.getElementById('lblTune');
const tuneBridge = document.getElementById('tuneBridge');
const lblStereo = document.getElementById('lblStereo');
const lblAuto = document.getElementById('lblAuto');
const lblCast = document.getElementById('lblCast');
const controlsEl = document.querySelector('.controls');
const audio = document.getElementById('player');
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(navigator.userAgent);
if (isIOS) document.documentElement.classList.add('is-ios');
if (isAndroid) document.documentElement.classList.add('is-android');
try { audio.crossOrigin = 'anonymous'; } catch (e) { /* ignore */ }

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  /* APK: shell già in assets locali — niente SW che maschera il bundle */
  try {
    if (window.Capacitor?.isNativePlatform?.()) return;
  } catch (e) { /* ignore */ }
  navigator.serviceWorker.register(`/sw.js?v=${APP_VERSION}`, { scope: '/' }).catch(() => {});
}

const castUi = {
  ready: false,
  casting: false,
  pending: false,
  arming: false,
  loading: false,
  loadSeq: 0,
  contentUrl: '',
  pendingKey: '',
  native: false,
  pickerOpen: false,
  routes: [],
  focus: 0,
  remotePaused: false,
  suppressCarPauseUntil: 0,
  aired: null,
  endedAt: 0,
  toggleLockUntil: 0,
  allRoutes: [],
  listMode: 'main'
};

/* In cima all’elenco Cast: Tutta casa + Android (TV). Il resto sotto «Gruppi casse». */
const CAST_PRIMARY_MATCHERS = [
  { re: /tutta\s*casa/i, rank: 0, kind: 'speakers' },
  { re: /\bandroid\b/i, rank: 1, kind: 'tv' }
];

function castRoutePrimaryMatch(route) {
  const name = String(route?.name || '');
  const desc = String(route?.description || '');
  const blob = `${name} ${desc}`;
  for (let i = 0; i < CAST_PRIMARY_MATCHERS.length; i += 1) {
    const m = CAST_PRIMARY_MATCHERS[i];
    if (m.re.test(name) || (m.kind === 'tv' && m.re.test(blob))) return m;
  }
  return null;
}

function castRoutePrimaryRank(route) {
  return castRoutePrimaryMatch(route)?.rank ?? -1;
}

function castRouteIsTv(route) {
  if (route?.folder) return false;
  const m = castRoutePrimaryMatch(route);
  if (m?.kind === 'tv') return true;
  const blob = `${route?.name || ''} ${route?.description || ''}`.toLowerCase();
  return /\btv\b/.test(blob) || /android\s*tv/i.test(blob) || /chromecast\s*built/i.test(blob);
}

function splitCastRoutes(routes) {
  const list = Array.isArray(routes) ? routes : [];
  const primary = [];
  const rest = [];
  for (let i = 0; i < list.length; i += 1) {
    const route = list[i];
    const rank = castRoutePrimaryRank(route);
    if (rank >= 0) primary.push({ route, rank });
    else rest.push(route);
  }
  primary.sort((a, b) => a.rank - b.rank
    || String(a.route?.name || '').localeCompare(String(b.route?.name || ''), 'it', { sensitivity: 'base' }));
  rest.sort((a, b) => {
    const ga = a?.group ? 0 : 1;
    const gb = b?.group ? 0 : 1;
    if (ga !== gb) return ga - gb;
    return String(a?.name || '').localeCompare(String(b?.name || ''), 'it', { sensitivity: 'base' });
  });
  return { primary: primary.map((x) => x.route), rest };
}

function castVisibleItems() {
  const { primary, rest } = splitCastRoutes(castUi.allRoutes);
  if (castUi.listMode === 'more') {
    return [
      {
        id: '__cast_back__',
        name: 'Principali',
        description: 'Tutta casa · Android',
        folder: true,
        back: true
      },
      ...rest
    ];
  }
  const items = [];
  if (rest.length) {
    items.push({
      id: '__cast_more__',
      name: 'Gruppi casse',
      description: rest.length === 1 ? '1 altra cassa' : `${rest.length} altre casse`,
      folder: true,
      more: true
    });
  }
  items.push(...primary);
  return items;
}

function paintCastListTitle() {
  const title = document.querySelector('#monitorCast .monitor-cast-title');
  if (!title) return;
  title.textContent = castUi.listMode === 'more' ? 'GRUPPI CASSE' : 'CAST';
}

function rememberCastAir(station, streamUrl = '') {
  const url = String(streamUrl || station?.url || '').trim();
  if (!url) return;
  castUi.aired = {
    name: station?.name || '',
    url,
    freq: Number(station?.freq),
    band: station?.band || state.band,
    key: typeof stationKeyOf === 'function' ? (stationKeyOf(station) || '') : ''
  };
}

function resolveAiredStation() {
  const air = castUi.aired;
  if (!air?.url) return null;
  const lists = [...(catalog?.fm || []), ...(catalog?.am || [])];
  let hit = null;
  if (air.key) hit = lists.find((s) => stationKeyOf(s) === air.key) || null;
  if (!hit) hit = lists.find((s) => s?.url === air.url) || null;
  if (!hit && air.name) {
    const want = String(air.name).toLowerCase();
    hit = lists.find((s) => String(s?.name || '').toLowerCase() === want) || null;
  }
  if (hit) {
    return {
      ...hit,
      url: air.url,
      freq: Number.isFinite(Number(air.freq)) ? Number(air.freq) : hit.freq,
      band: air.band || state.band
    };
  }
  return {
    name: air.name || 'Cast',
    url: air.url,
    freq: Number(air.freq),
    band: air.band || state.band
  };
}

const CAST_SPEAKER_SVG = `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
  <path d="M18 26h10l12-10v32L28 38H18z" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="M44 24c3.2 3 3.2 13 0 16M50 18c6 6 6 22 0 28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const CAST_TV_SVG = `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
  <rect x="8" y="12" width="48" height="32" rx="4" fill="none" stroke="currentColor" stroke-width="3.2"/>
  <path d="M22 52h20M32 44v8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
</svg>`;

/* Cartella elenco: finestra con righe (non cassa). */
const CAST_LIST_SVG = `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
  <rect x="10" y="10" width="44" height="44" rx="6" fill="none" stroke="currentColor" stroke-width="3.2"/>
  <path d="M20 24h24M20 32h24M20 40h16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
</svg>`;

/* iOS: Web Audio muore in background. Keepalive muto su <audio> (avviato col gesto),
   poi in background solo unmute — senza nuovo play() bloccato dal sistema. */
let iosBgHandoff = false;
let iosBgUrl = '';

function armMediaPlaybackSession() {
  try {
    if ('audioSession' in navigator) navigator.audioSession.type = 'playback';
  } catch (e) { /* ignore */ }
}

/* iOS: i tasti del volante arrivano solo all’app «in riproduzione».
   Il suono vero resta sul percorso Web Audio; questo file è silenzio e serve solo a farsi vedere dall’auto. */
let iosCarRemote = null;
let iosSilentUrl = '';

function iosSilentWavUrl() {
  if (iosSilentUrl) return iosSilentUrl;
  const rate = 8000;
  const samples = 1600;
  const dataSize = samples * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);
  const ascii = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, dataSize, true);
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  iosSilentUrl = `data:audio/wav;base64,${btoa(bin)}`;
  return iosSilentUrl;
}

function ensureIosCarNowPlaying() {
  if (!isIOS || castUi.casting) return;
  if (!state.power || state.stopped) return;
  armMediaPlaybackSession();
  if (!iosCarRemote) {
    iosCarRemote = document.createElement('audio');
    iosCarRemote.setAttribute('playsinline', '');
    iosCarRemote.setAttribute('webkit-playsinline', '');
    iosCarRemote.loop = true;
    iosCarRemote.preload = 'auto';
    iosCarRemote.volume = 0;
    iosCarRemote.src = iosSilentWavUrl();
    document.body.appendChild(iosCarRemote);
  }
  iosCarRemote.volume = 0;
  try { bindCarMediaControls(); } catch (e) { /* ignore */ }
  if (iosCarRemote.paused) {
    const pending = iosCarRemote.play();
    if (pending) pending.catch(() => {});
  }
  updateMediaSession();
}

function pauseIosCarNowPlaying() {
  if (!iosCarRemote) return;
  try { iosCarRemote.pause(); } catch (e) { /* ignore */ }
}

function updateMediaSession() {
  if (!('mediaSession' in navigator)) return;
  try {
    const station = state.locked || null;
    const track = String(currentTrackTitle || '').trim();
    const artist = String(currentTrackArtist || '').trim();
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track || station?.name || 'MyTuner',
      artist: artist || (track ? (station?.name || 'MyTuner Radio') : 'MyTuner Radio'),
      album: state.band === 'am' ? 'AM' : 'FM'
    });
    navigator.mediaSession.playbackState =
      state.power && !state.stopped && !castUi.remotePaused ? 'playing' : 'paused';
    if (state.power && !state.stopped) {
      navigator.mediaSession.setPositionState({
        duration: 3600,
        playbackRate: 1,
        position: 0
      });
    }
  } catch (e) { /* ignore */ }
}

/* Domini brand → favicon (Google s2) se l’API non ha logo */
const LOGO_DOMAIN_BY_NAME = [
  { re: /^(radio\s*)?105(\s+network)?$/i, domain: '105.net' },
  { re: /^virgin\s*radio/i, domain: 'virginradio.it' },
  { re: /^(r\s*101|radio\s*101)/i, domain: 'r101.it' },
  { re: /radio\s*monte\s*carlo|^rmc$/i, domain: 'radiomontecarlo.net' },
  { re: /radio\s*kiss\s*kiss/i, domain: 'kisskiss.it' },
  { re: /radio\s*ibiza/i, domain: 'radioibiza.it' },
  { re: /^rds\b/i, domain: 'rds.it' },
  { re: /^rtl\s*102/i, domain: 'rtl.it' },
  { re: /radio\s*freccia/i, domain: 'radiofreccia.it' },
  { re: /radio\s*zeta/i, domain: 'radiozeta.it' },
  { re: /radio\s*marte/i, domain: 'radiomarte.it' },
  { re: /fm\s*italia/i, domain: 'fmitalia.it' },
  { re: /studio\s*centrale|^rsc\b/i, domain: 'studiocentrale.it' },
  { re: /radio\s*deejay/i, domain: 'deejay.it' },
  { re: /radio\s*capital/i, domain: 'radiocapital.it' },
  { re: /^m\s*2\s*o\b|^m2o/i, domain: 'm2o.it' },
  { re: /radio\s*italia/i, domain: 'radioitalia.it' },
  { re: /rai\s*radio/i, domain: 'rai.it' },
  { re: /radio\s*24/i, domain: 'radio24.it' },
  { re: /^(radio\s*)?power\s*station$/i, domain: 'radiopowerstation.altervista.org' }
];

const LOGO_FILE_BY_NAME = [
  { re: /^(radio\s*)?105(\s+network)?$/i, file: '/img/logos/radio-105.png' },
  { re: /^virgin\s*radio/i, file: '/img/logos/virgin.png' },
  { re: /^(r\s*101|radio\s*101)/i, file: '/img/logos/r101.png' },
  { re: /radio\s*monte\s*carlo|^rmc$/i, file: '/img/logos/rmc.png' },
  { re: /radio\s*kiss\s*kiss/i, file: '/img/logos/kisskiss.png' },
  { re: /radio\s*ibiza/i, file: '/img/logos/ibiza.png' },
  { re: /^rds\b/i, file: '/img/logos/rds.png' },
  { re: /^rtl\s*102/i, file: '/img/logos/rtl.png' },
  { re: /radio\s*freccia/i, file: '/img/logos/freccia.png' },
  { re: /radio\s*zeta/i, file: '/img/logos/zeta.png' },
  { re: /radio\s*marte/i, file: '/img/logos/marte.png' },
  { re: /studio\s*centrale|^rsc\b/i, file: '/img/logos/studio-centrale.png' },
  { re: /^radio\s*amore\s*dance$/i, file: '/img/logos/amore-dance.png' },
  { re: /^radio\s*amore\s*i\s*migliori\s*anni$/i, file: '/img/logos/amore-anni.png' },
  { re: /^radio\s*amore$/i, file: '/img/logos/amore.png' },
  { re: /^radio\s*jukebox$/i, file: '/img/logos/jukebox.png' },
  { re: /^fm\s*italia$/i, file: '/img/logos/fm-italia.png' },
  { re: /radio\s*deejay/i, file: '/img/logos/deejay.png' },
  { re: /radio\s*capital/i, file: '/img/logos/capital.png' },
  { re: /^m\s*2\s*o\b|^m2o/i, file: '/img/logos/m2o.png' },
  { re: /radio\s*italia/i, file: '/img/logos/radio-italia.png' },
  { re: /rai\s*radio|^rai\b/i, file: '/img/logos/rai.png' },
  { re: /radio\s*24/i, file: '/img/logos/radio24.png' },
  { re: /radio\s*sportiva/i, file: '/img/logos/sportiva.png' },
  { re: /radio\s*radicale/i, file: '/img/logos/radicale.png' },
  { re: /radio\s*cuore/i, file: '/img/logos/cuore.png' },
  { re: /radio\s*margherita/i, file: '/img/logos/margherita.png' },
  { re: /etna\s*espresso/i, file: '/img/logos/etna.png' },
  { re: /fm\s*classic/i, file: '/img/logos/fm-classic.png' },
  { re: /radio\s*armisa/i, file: '/img/logos/armisa.png' },
  { re: /^(radio\s*)?power\s*station$/i, file: '/img/logos/power-station.png' }
];

const LOGO_MEM_KEY = 'mytuner-logo-ok-v1';

function stationLogoKey(station) {
  return String(station?.name || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+TV$/i, '')
    .trim()
    .toLowerCase();
}

function readLogoMemory() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOGO_MEM_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (e) {
    return {};
  }
}

function rememberStationLogo(station, url) {
  const key = stationLogoKey(station);
  const src = String(url || '').trim();
  if (!key || !src) return;
  const map = readLogoMemory();
  if (map[key] === src) return;
  map[key] = src;
  try { localStorage.setItem(LOGO_MEM_KEY, JSON.stringify(map)); } catch (e) { /* ignore */ }
}

function domainForStation(station, name) {
  const home = String(station?.homepage || '').trim();
  if (home) {
    try {
      const host = new URL(home).hostname;
      if (host) return host;
    } catch (e) { /* ignore */ }
  }
  for (const row of LOGO_DOMAIN_BY_NAME) {
    if (row.re.test(name)) return row.domain;
  }
  return '';
}

function logoCandidatesForStation(station) {
  if (!station) return [];
  const n = String(station.name || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+TV$/i, '')
    .trim();
  const out = [];
  const add = (url) => {
    const u = String(url || '').trim();
    if (u && !out.includes(u)) out.push(u);
  };
  for (const row of LOGO_FILE_BY_NAME) {
    if (row.re.test(n)) add(`${row.file}?v=${APP_VERSION}`);
  }
  const raw = String(station.favicon || '').trim();
  if (/^https?:\/\//i.test(raw)) add(`/logo?u=${encodeURIComponent(raw)}`);
  const domain = domainForStation(station, n);
  if (domain) {
    add(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`);
    add(`https://icons.duckduckgo.com/ip3/${domain}.ico`);
  }
  return out;
}

function logoUrlForStation(station) {
  const list = logoCandidatesForStation(station);
  if (!list.length) return '';
  const bundled = list.find((url) => url.startsWith('/img/logos/'));
  if (bundled) return bundled;
  const mem = readLogoMemory()[stationLogoKey(station)];
  if (mem && (list.includes(mem) || /^https?:\/\//i.test(mem) || mem.startsWith('/'))) return mem;
  return list[0];
}

function bindStationLogo(img, host, station, label) {
  const queue = [];
  const first = logoUrlForStation(station);
  if (first) queue.push(first);
  for (const url of logoCandidatesForStation(station)) {
    if (!queue.includes(url)) queue.push(url);
  }
  const letter = () => {
    if (img.parentNode) img.remove();
    if (host) {
      host.classList.add('is-empty');
      host.textContent = (label || '?').slice(0, 1).toUpperCase();
    }
  };
  if (!queue.length) {
    letter();
    return;
  }
  let i = 0;
  const step = () => {
    if (i >= queue.length) {
      letter();
      return;
    }
    const url = queue[i++];
    img.onload = () => {
      if ((img.naturalWidth || 0) < 8 || (img.naturalHeight || 0) < 8) {
        step();
        return;
      }
      rememberStationLogo(station, url);
      host?.classList.remove('is-empty');
    };
    img.onerror = () => step();
    img.src = url;
  };
  step();
}

function prefetchStationLogos(list) {
  const jobs = (list || []).filter((st) => {
    const urls = logoCandidatesForStation(st);
    return urls.length && !urls.some((url) => url.startsWith('/img/logos/'));
  });
  if (!jobs.length) return;
  let cursor = 0;
  let left = jobs.length;
  const finish = () => {
    left -= 1;
    if (left <= 0) {
      try { sendStationsToRemote(); } catch (e) { /* ignore */ }
    }
  };
  const next = () => {
    if (cursor >= jobs.length) return;
    const st = jobs[cursor++];
    const urls = logoCandidatesForStation(st);
    const probe = (n) => {
      if (n >= urls.length) {
        finish();
        next();
        return;
      }
      const img = new Image();
      img.onload = () => {
        if ((img.naturalWidth || 0) >= 8 && (img.naturalHeight || 0) >= 8) rememberStationLogo(st, urls[n]);
        finish();
        next();
      };
      img.onerror = () => probe(n + 1);
      img.src = urls[n];
    };
    probe(0);
  };
  for (let i = 0; i < 3; i += 1) next();
}

let currentTrackArtist = '';
let currentTrackTitle = '';
let currentStationNameText = '';
let trackPollTimer = 0;
let trackPollSeq = 0;
let trackPollAbort = null;
let trackPollBusy = false;
let trackResizeObs = null;
let marqueeResizeTimer = 0;
let lastTrackShift = '';
let lastArtistShift = '';
let lastNameShift = '';
let nowPlayingSeq = 0;
let albumArtSeq = 0;
let albumArtAbort = null;

function restartMarquee(el) {
  if (!el) return;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

function syncTrackMarquee() {
  if (!trackLine || !trackMarquee || !trackSegA) return;
  const text = (trackSegA.textContent || '').trim();
  if (!text || trackLine.classList.contains('is-empty')) {
    trackLine.classList.remove('is-scroll');
    lastTrackShift = '';
    return;
  }
  const gapW = trackGapA ? trackGapA.offsetWidth : 0;
  const unit = trackSegA.offsetWidth + gapW;
  if (unit < 4) return;
  const shift = `${unit}px`;
  /* Più fluido: scorrimento più lento e continuo (~px/22) */
  const dur = `${Math.max(12, Math.min(28, unit / 22))}s`;
  const same = trackLine.classList.contains('is-scroll') && lastTrackShift === shift;
  trackMarquee.style.setProperty('--marquee-shift', shift);
  trackMarquee.style.setProperty('--marquee-dur', dur);
  trackLine.classList.add('is-scroll');
  if (!same) {
    lastTrackShift = shift;
    restartMarquee(trackMarquee);
  }
}

function syncArtistMarquee() {
  if (!trackArtistRow || !artistMarquee || !artistSegA) return;
  trackArtistRow.classList.remove('is-scroll');
  artistMarquee.style.removeProperty('--marquee-dur');
  artistMarquee.style.removeProperty('--marquee-shift');
  const text = (artistSegA.textContent || '').trim();
  if (!text || trackLine?.classList.contains('is-empty')) {
    lastArtistShift = '';
    return;
  }
  const need = artistSegA.scrollWidth > trackArtistRow.clientWidth + 2;
  if (!need) {
    lastArtistShift = '';
    return;
  }
  trackArtistRow.classList.add('is-scroll');
  requestAnimationFrame(() => {
    if (!trackArtistRow.classList.contains('is-scroll')) return;
    const gapW = artistGapA ? artistGapA.offsetWidth : 0;
    const unit = artistSegA.offsetWidth + gapW;
    if (unit < 4) {
      trackArtistRow.classList.remove('is-scroll');
      lastArtistShift = '';
      return;
    }
    const shift = `${unit}px`;
    const dur = `${Math.max(7, Math.min(16, unit / 38))}s`;
    artistMarquee.style.setProperty('--marquee-shift', shift);
    artistMarquee.style.setProperty('--marquee-dur', dur);
    if (lastArtistShift !== shift) {
      lastArtistShift = shift;
      restartMarquee(artistMarquee);
    }
  });
}

let albumFlipTimer = 0;
let albumFlipClearTimer = 0;

function stopAlbumArtFlip() {
  window.clearTimeout(albumFlipTimer);
  window.clearTimeout(albumFlipClearTimer);
  albumFlipTimer = 0;
  albumFlipClearTimer = 0;
  albumArt?.classList.remove('is-flip');
}

function playAlbumArtFlip() {
  if (!state.power || document.hidden || !albumArt || albumArt.hidden) return;
  if (!albumArtImg?.getAttribute('src')) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  albumArt.classList.remove('is-flip');
  void albumArt.offsetWidth;
  albumArt.classList.add('is-flip');
  window.clearTimeout(albumFlipClearTimer);
  albumFlipClearTimer = window.setTimeout(() => {
    albumArt?.classList.remove('is-flip');
  }, 1500);
}

function scheduleAlbumArtFlip(afterMs) {
  window.clearTimeout(albumFlipTimer);
  if (!state.power || isIOS) {
    albumFlipTimer = 0;
    return;
  }
  const wait = afterMs != null ? afterMs : (8000 + Math.random() * 18000);
  albumFlipTimer = window.setTimeout(() => {
    albumFlipTimer = 0;
    if (!state.power) return;
    playAlbumArtFlip();
    scheduleAlbumArtFlip();
  }, wait);
}

function clearAlbumArt() {
  albumArtSeq += 1;
  if (albumArtAbort) {
    try { albumArtAbort.abort(); } catch (e) { /* ignore */ }
    albumArtAbort = null;
  }
  stopAlbumArtFlip();
  if (albumArt) albumArt.hidden = true;
  if (albumArtImg) {
    albumArtImg.removeAttribute('src');
    albumArtImg.dataset.key = '';
  }
}

async function lookupArtworkUrl(query, signal) {
  const q = String(query || '').trim().slice(0, 100);
  if (!q) return '';
  try {
    const res = await fetch(hubUrl(`/api/artwork?q=${encodeURIComponent(q)}`), {
      signal,
      cache: 'default'
    });
    if (res.ok) {
      const data = await res.json();
      const art = String(data?.art || '').trim();
      if (art) return art;
    }
  } catch (e) { /* fallback */ }
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=3&country=IT`;
    const res = await fetch(url, { signal, cache: 'default' });
    if (!res.ok) return '';
    const data = await res.json();
    const hit = (data?.results || []).find((r) => r?.artworkUrl100 || r?.artworkUrl60);
    const raw = hit?.artworkUrl100 || hit?.artworkUrl60 || '';
    return String(raw || '').replace(/\/\d+x\d+bb(\.[a-z]+)$/i, '/200x200bb$1');
  } catch (e) {
    return '';
  }
}

function preloadArtImage(url, signal) {
  return new Promise((resolve) => {
    if (!url) {
      resolve('');
      return;
    }
    const direct = String(url);
    const src = direct.startsWith('http') ? `/logo?u=${encodeURIComponent(direct)}` : direct;
    const img = new Image();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      resolve(ok ? { src, direct } : '');
    };
    const timer = window.setTimeout(() => finish(true), 700);
    if (signal) {
      signal.addEventListener('abort', () => {
        window.clearTimeout(timer);
        finish(false);
      }, { once: true });
    }
    img.onload = () => {
      window.clearTimeout(timer);
      finish(true);
    };
    img.onerror = () => {
      /* prova diretto */
      const img2 = new Image();
      img2.onload = () => {
        window.clearTimeout(timer);
        resolve({ src: direct, direct });
      };
      img2.onerror = () => {
        window.clearTimeout(timer);
        finish(false);
      };
      img2.src = direct;
    };
    img.src = src;
  });
}

async function resolveAlbumArt(artist, title, signal) {
  const primary = [artist, title].filter(Boolean).join(' ');
  if (!primary) return '';
  let art = await lookupArtworkUrl(primary, signal);
  if (!art && artist && title) {
    art = await lookupArtworkUrl(title, signal);
  }
  if (!art && artist) art = await lookupArtworkUrl(artist, signal);
  return art;
}

function applyAlbumArt(packed, key) {
  if (!albumArt || !albumArtImg) return;
  if (!packed || !packed.src) {
    albumArt.hidden = true;
    albumArtImg.removeAttribute('src');
    albumArtImg.dataset.key = '';
    return;
  }
  albumArtImg.dataset.key = key;
  albumArtImg.src = packed.src;
  albumArt.hidden = false;
  if (state.power && !isIOS) scheduleAlbumArtFlip(10000 + Math.random() * 16000);
}

let metaEnterClearTimer = 0;

function playMetaEnter() {
  if (!trackLine) return;
  window.clearTimeout(metaEnterClearTimer);
  trackLine.classList.remove('is-scroll');
  trackArtistRow?.classList.remove('is-scroll');
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
    requestAnimationFrame(() => {
      syncTrackMarquee();
      syncArtistMarquee();
    });
    return;
  }
  trackLine.classList.remove('is-meta-enter');
  void trackLine.offsetWidth;
  trackLine.classList.add('is-meta-enter');
  metaEnterClearTimer = window.setTimeout(() => {
    trackLine?.classList.remove('is-meta-enter');
    syncTrackMarquee();
    syncArtistMarquee();
  }, 720);
}

async function setNowPlaying(artist, title) {
  let a = String(artist || '').replace(/\s+/g, ' ').trim();
  let t = String(title || '').replace(/\s+/g, ' ').trim();
  if (a.length > 80) a = `${a.slice(0, 77)}...`;
  if (t.length > 120) t = `${t.slice(0, 117)}...`;
  if (a === currentTrackArtist && t === currentTrackTitle && trackLine && !trackLine.classList.contains('is-empty')) {
    return;
  }
  currentTrackArtist = a;
  currentTrackTitle = t;
  updateMediaSession();

  if (!a && !t) {
    nowPlayingSeq += 1;
    clearAlbumArt();
    if (artistSegA) artistSegA.textContent = '';
    if (artistSegB) artistSegB.textContent = '';
    if (trackSegA) trackSegA.textContent = '';
    if (trackSegB) trackSegB.textContent = '';
    if (trackLine) trackLine.classList.add('is-empty');
    lastTrackShift = '';
    lastArtistShift = '';
    paintSonoraFace();
    return;
  }

  const seq = ++nowPlayingSeq;
  const key = `${a}\n${t}`.toLowerCase();

  if (albumArtAbort) {
    try { albumArtAbort.abort(); } catch (e) { /* ignore */ }
  }
  albumArtAbort = new AbortController();
  const signal = albumArtAbort.signal;
  albumArtSeq += 1;

  /* Testo + cover pronti insieme: il pezzo precedente resta finché non c’è il pacchetto */
  let packed = '';
  try {
    const artUrl = await Promise.race([
      resolveAlbumArt(a, t, signal),
      new Promise((resolve) => window.setTimeout(() => resolve(''), 850))
    ]);
    if (seq !== nowPlayingSeq) return;
    if (artUrl) packed = await preloadArtImage(artUrl, signal);
  } catch (e) {
    packed = '';
  }
  if (seq !== nowPlayingSeq) return;

  if (artistSegA) artistSegA.textContent = a;
  if (artistSegB) artistSegB.textContent = a;
  if (trackSegA) trackSegA.textContent = t;
  if (trackSegB) trackSegB.textContent = t;
  applyAlbumArt(packed, key);
  if (trackLine) trackLine.classList.remove('is-empty');
  lastTrackShift = '';
  lastArtistShift = '';
  playMetaEnter();
  paintSonoraFace();
}

function setTrackTitle(text) {
  setNowPlaying('', text);
}

function syncNameMarquee() {
  if (!stationName || !nameMarquee || !nameSegA) return;
  const text = (nameSegA.textContent || '').trim();
  if (!text) {
    stationName.classList.remove('is-scroll');
    lastNameShift = '';
    return;
  }
  const wasScroll = stationName.classList.contains('is-scroll');
  stationName.classList.remove('is-scroll');
  const avail = stationName.clientWidth;
  const need = avail > 0 && nameSegA.scrollWidth > avail + 1;
  if (!need) {
    lastNameShift = '';
    return;
  }
  stationName.classList.add('is-scroll');
  requestAnimationFrame(() => {
    if (!stationName.classList.contains('is-scroll')) return;
    const gap = nameMarquee.querySelector('.name-gap');
    const gapW = gap ? gap.offsetWidth : 0;
    const unit = nameSegA.offsetWidth + gapW;
    if (unit < 4) {
      stationName.classList.remove('is-scroll');
      lastNameShift = '';
      return;
    }
    const shift = `${unit}px`;
    const dur = `${Math.max(8, Math.min(26, unit / 26))}s`;
    nameMarquee.style.setProperty('--marquee-shift', shift);
    nameMarquee.style.setProperty('--marquee-dur', dur);
    if (!wasScroll || lastNameShift !== shift) {
      lastNameShift = shift;
      restartMarquee(nameMarquee);
    }
  });
}

let nameSweepTimer = 0;
let nameSweepClearTimer = 0;

function clearNameAnimClasses() {
  stationName?.classList.remove('is-name-sweep', 'is-sweep-right', 'is-name-enter', 'is-name-sweep-slow');
}

function stopNameSweepAnim() {
  window.clearTimeout(nameSweepClearTimer);
  nameSweepClearTimer = 0;
  clearNameAnimClasses();
}

function stopNameSweep() {
  window.clearTimeout(nameSweepTimer);
  nameSweepTimer = 0;
  stopNameSweepAnim();
}

function playNameEnterFromRight() {
  if (!state.power || document.hidden || !stationName || !nameMarquee) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  const text = (nameSegA?.textContent || '').trim();
  if (!text) return;
  stopNameSweepAnim();
  void stationName.offsetWidth;
  stationName.classList.add('is-name-enter');
  nameSweepClearTimer = window.setTimeout(() => {
    stationName?.classList.remove('is-name-enter');
    requestAnimationFrame(() => syncNameMarquee());
  }, 780);
}

function playNameSweep() {
  if (!state.power || document.hidden || !stationName || !nameMarquee) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  if (stationName.classList.contains('is-name-enter')) return;
  const text = (nameSegA?.textContent || '').trim();
  if (!text) return;
  stopNameSweepAnim();
  void stationName.offsetWidth;
  const toRight = Math.random() < 0.5;
  const slow = Math.random() < 0.4;
  stationName.classList.add('is-name-sweep');
  stationName.classList.toggle('is-sweep-right', toRight);
  stationName.classList.toggle('is-name-sweep-slow', slow);
  nameSweepClearTimer = window.setTimeout(() => {
    clearNameAnimClasses();
    requestAnimationFrame(() => syncNameMarquee());
  }, slow ? 5800 : 2700);
}

function scheduleNameSweep(afterMs) {
  window.clearTimeout(nameSweepTimer);
  if (!state.power) {
    nameSweepTimer = 0;
    return;
  }
  const wait = afterMs != null ? afterMs : (5000 + Math.random() * 10000);
  nameSweepTimer = window.setTimeout(() => {
    nameSweepTimer = 0;
    if (!state.power) return;
    playNameSweep();
    scheduleNameSweep();
  }, wait);
}

function setStationNameText(text, { gold = false } = {}) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const goldOn = Boolean(gold);
  if (stationName) stationName.classList.toggle('is-gold', goldOn);
  if (clean === currentStationNameText && nameSegA?.textContent === clean) {
    if (!goldOn) requestAnimationFrame(() => syncNameMarquee());
    return;
  }
  currentStationNameText = clean;
  stopNameSweepAnim();
  if (nameSegA) nameSegA.textContent = clean;
  if (nameSegB) nameSegB.textContent = clean;
  lastNameShift = '';
  requestAnimationFrame(() => {
    syncNameMarquee();
    if (clean && state.power && !goldOn) {
      playNameEnterFromRight();
      if (!nameSweepTimer) scheduleNameSweep(4000 + Math.random() * 7000);
    }
  });
}

function paintStationLogo(station) {
  if (!stationLogo) return;
  if (!state.power || !station) {
    stationLogo.hidden = true;
    stationLogo.removeAttribute('src');
    stationLogo.dataset.src = '';
    stationLogo.dataset.token = '';
    return;
  }
  const queue = [];
  const first = logoUrlForStation(station);
  if (first) queue.push(first);
  for (const url of logoCandidatesForStation(station)) {
    if (!queue.includes(url)) queue.push(url);
  }
  if (!queue.length) {
    stationLogo.hidden = true;
    stationLogo.removeAttribute('src');
    stationLogo.dataset.src = '';
    stationLogo.dataset.token = '';
    return;
  }
  const token = `${stationLogoKey(station)}|${queue.join('|')}`;
  if (stationLogo.dataset.token === token && !stationLogo.hidden) return;
  stationLogo.dataset.token = token;
  let i = 0;
  const step = () => {
    if (stationLogo.dataset.token !== token) return;
    if (i >= queue.length) {
      stationLogo.hidden = true;
      stationLogo.removeAttribute('src');
      stationLogo.dataset.src = '';
      return;
    }
    const url = queue[i++];
    stationLogo.onload = () => {
      if (stationLogo.dataset.token !== token) return;
      if ((stationLogo.naturalWidth || 0) < 8 || (stationLogo.naturalHeight || 0) < 8) {
        step();
        return;
      }
      rememberStationLogo(station, url);
      stationLogo.hidden = false;
      stationLogo.dataset.src = url;
    };
    stationLogo.onerror = () => step();
    stationLogo.src = url;
  };
  step();
}

function stopTrackPoll() {
  window.clearTimeout(trackPollTimer);
  trackPollTimer = 0;
  if (trackPollAbort) {
    try { trackPollAbort.abort(); } catch (e) { /* ignore */ }
    trackPollAbort = null;
  }
  trackPollBusy = false;
}

function trackPollInterval() {
  /* Su telefono più raro: lo sniff ICY non deve contendere lo stream audio */
  return window.matchMedia('(max-width: 700px)').matches ? 32000 : 18000;
}

function scheduleTrackPoll(delay) {
  stopTrackPoll();
  const ms = delay == null ? trackPollInterval() : delay;
  trackPollTimer = window.setTimeout(() => {
    pollNowPlaying();
  }, ms);
}

/* Prima lettura ICY dopo l’aggancio audio: evita 2° socket Icecast in gara con /stream (RDS 256k) */
function scheduleFirstTrackPoll() {
  stopTrackPoll();
  const url = state.locked?.url || '';
  if (!url) return;
  const seq = ++trackPollSeq;
  const kick = () => {
    if (seq !== trackPollSeq) return;
    if (!state.power || state.stopped) return;
    if (state.locked?.url !== url) return;
    if (trackPollBusy) return;
    stopTrackPoll();
    pollNowPlaying();
  };
  const onAudio = () => {
    if (seq !== trackPollSeq) return;
    window.clearTimeout(trackPollTimer);
    trackPollTimer = window.setTimeout(kick, 280);
  };
  audio.addEventListener('playing', onAudio, { once: true });
  audio.addEventListener('canplay', onAudio, { once: true });
  /* Fallback: iOS Web Audio non emette canplay sul percorso spettro */
  trackPollTimer = window.setTimeout(kick, isIOS ? 2400 : 1700);
}

function parseNowPlaying(raw, stationName) {
  let t = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!t) return { artist: '', title: '' };
  const sta = String(stationName || '').replace(/\s+/g, ' ').trim().toLowerCase();
  let artist = '';
  let title = '';

  if (t.includes('~')) {
    const rawParts = t.split('~').map((p) => p.trim());
    const parts = rawParts.filter(Boolean);
    /* Unitedradio/Mediaset: ARTIST~TITLE~~YEAR~ISRC~… (album vuoto) */
    const mediaset = rawParts.length >= 4
      && rawParts[0]
      && rawParts[1]
      && rawParts[2] === ''
      && /^\d{4}$/.test(rawParts[3] || '');
    if (mediaset) {
      artist = rawParts[0];
      title = rawParts[1];
    } else if (parts.length >= 3 && /^\d{4}$/.test(parts[2])) {
      /* TITLE~ARTIST~YEAR… */
      title = parts[0] || '';
      artist = parts[1] || '';
    } else {
      /* ARTIST~TITLE~ALBUM… */
      artist = parts[0] || '';
      title = parts[1] || '';
    }
  } else if (t.includes('*')) {
    const parts = t.split('*').map((p) => p.trim()).filter((p) => p && p !== '-1');
    const useful = parts.filter((p) => !/^(rds|radio\b)/i.test(p));
    const pair = useful.length ? useful : parts;
    artist = pair[0] || '';
    title = pair[1] || '';
  } else if (/\s[-–—]\s/.test(t)) {
    const parts = t.split(/\s[-–—]\s/).map((p) => p.trim()).filter(Boolean);
    artist = parts[0] || '';
    title = parts.slice(1).join(' - ');
  } else {
    title = t;
  }

  artist = artist.replace(/\s+/g, ' ').trim();
  title = title.replace(/\s+/g, ' ').trim();
  if (sta) {
    if (artist.toLowerCase() === sta) artist = '';
    if (title.toLowerCase() === sta) title = '';
  }
  if (!artist && !title) return { artist: '', title: '' };
  return { artist, title };
}

async function pollNowPlaying() {
  window.clearTimeout(trackPollTimer);
  trackPollTimer = 0;
  const station = state.locked;
  if (!state.power || state.stopped || !station?.url || isTvMode()) {
    setNowPlaying('', '');
    trackPollBusy = false;
    return;
  }
  if (isHlsAudioUrl(station.url)) {
    setNowPlaying('', '');
    scheduleTrackPoll(trackPollInterval());
    return;
  }
  if (trackPollBusy) {
    scheduleTrackPoll(trackPollInterval());
    return;
  }
  const seq = ++trackPollSeq;
  trackPollBusy = true;
  if (trackPollAbort) {
    try { trackPollAbort.abort(); } catch (e) { /* ignore */ }
  }
  trackPollAbort = new AbortController();
  const timer = window.setTimeout(() => {
    try { trackPollAbort.abort(); } catch (e) { /* ignore */ }
  }, 4500);
  try {
    const res = await fetch(hubUrl(`/api/nowplaying?u=${encodeURIComponent(station.url)}`), {
      cache: 'no-store',
      signal: trackPollAbort.signal
    });
    if (seq !== trackPollSeq) return;
    if (!res.ok) {
      scheduleTrackPoll(trackPollInterval() + 6000);
      return;
    }
    const data = await res.json();
    if (seq !== trackPollSeq) return;
    const parsed = parseNowPlaying(data?.title, station.name);
    setNowPlaying(parsed.artist, parsed.title);
  } catch (e) {
    if (seq === trackPollSeq) scheduleTrackPoll(trackPollInterval() + 8000);
    return;
  } finally {
    window.clearTimeout(timer);
    if (seq === trackPollSeq) {
      trackPollBusy = false;
      trackPollAbort = null;
    }
  }
  if (seq === trackPollSeq) scheduleTrackPoll(trackPollInterval());
}

function iosStreamSrc(url) {
  return hubUrl(`/stream?u=${encodeURIComponent(url)}`);
}

/* iOS ignora audio.volume: in standby il guadagno va nei byte MP3, come volToGain in primo piano. */
function iosBgStreamSrc(url) {
  if (!url || isHlsAudioUrl(url)) return iosStreamSrc(url);
  const g = volToGain(clamp(state.volume / 10, 0, 1));
  if (g <= 0.02 || g >= 0.97) return iosStreamSrc(url);
  return hubUrl(`/stream?u=${encodeURIComponent(url)}&g=${g.toFixed(3)}`);
}

function playIosLockedStream(url) {
  if (!url) return;
  armMediaPlaybackSession();
  const gain = volToGain(clamp(state.volume / 10, 0, 1));
  if (gain <= 0.001) {
    audio.muted = true;
    updateMediaSession();
    return;
  }
  const src = iosBgStreamSrc(url);
  audio.muted = false;
  audio.volume = 1;
  if (audio.getAttribute('src') !== src) audio.src = src;
  if (audio.paused) {
    const pending = audio.play();
    if (pending) pending.catch(() => {});
  }
  try { ensureIosCarNowPlaying(); } catch (e) { /* ignore */ }
  try { bindCarMediaControls(); } catch (e) { /* ignore */ }
  updateMediaSession();
}

function isHlsAudioUrl(url) {
  return /\.m3u8(\?|#|$)/i.test(String(url || ''));
}

function warmIosMediaKeepalive(url) {
  if (!isIOS || !url || castUi.casting) return;
  if (!state.power || state.stopped) return;
  armMediaPlaybackSession();
  iosBgUrl = url;
  const src = iosStreamSrc(url);
  const same = audio.getAttribute('src') === src;
  if (!same) audio.src = src;
  /* In primo piano resta muto: suona il percorso Web Audio */
  if (!iosBgHandoff) {
    audio.muted = true;
    audio.volume = 0;
    ensureIosCarNowPlaying();
  }
  if (audio.paused || !same) {
    const pending = audio.play();
    if (pending) pending.catch(() => {});
  }
}

function clearIosBackgroundAudio() {
  iosBgHandoff = false;
  iosBgUrl = '';
  pauseIosCarNowPlaying();
  /* Solo iOS: su Android non toccare <audio> (rompe il rientro dopo Cast) */
  if (!isIOS) return;
  try { audio.pause(); } catch (e) { /* ignore */ }
  try {
    audio.removeAttribute('src');
    audio.load();
  } catch (e) { /* ignore */ }
}

function enterIosBackgroundAudio() {
  if (!isIOS || castUi.casting) return;
  if (!state.power || state.stopped) return;
  /* TV: tieni l’audio del <video> (stessa canzone), niente salto al canale radio */
  if (isTvMode()) {
    try { handoffTvAudioForStandby(); } catch (e) { /* ignore */ }
    return;
  }
  const url = engine.currentUrl || state.locked?.url || iosBgUrl || nearest().station?.url;
  if (!url) return;
  iosBgUrl = url;
  const src = iosBgStreamSrc(url);
  const already = iosBgHandoff && !audio.muted && audio.getAttribute('src') === src && !audio.paused;
  iosBgHandoff = true;
  armMediaPlaybackSession();
  /* Il file silenzioso resta in play: è lui che tiene i tasti avanti/indietro dell’auto. */
  try { ensureIosCarNowPlaying(); } catch (e) { /* ignore */ }
  try { bindCarMediaControls(); } catch (e) { /* ignore */ }
  if (!isHlsAudioUrl(url)) {
    try { engine.suspendIosSpectrum(); } catch (e) { /* ignore */ }
  }
  if (!already) playIosLockedStream(url);
  else updateMediaSession();
}

function leaveIosBackgroundAudio() {
  if (!isIOS) return;
  if (!iosBgHandoff) {
    if (state.power && !state.stopped && !castUi.casting) {
      if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
    }
    return;
  }
  const url = iosBgUrl || state.locked?.url || engine.currentUrl;
  iosBgHandoff = false;
  /* Torna muto ma resta in play come keepalive */
  audio.muted = true;
  audio.volume = 0;
  if (!state.power || state.stopped || castUi.casting) {
    clearIosBackgroundAudio();
    updateMediaSession();
    return;
  }
  if (url) {
    if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
    engine.play(url);
    engine.setVolume(state.volume / 10);
    warmIosMediaKeepalive(url);
  }
  updateMediaSession();
}

const saved = readJSON('radio-face-v1', null);
const state = {
  // All'apertura parte sempre spenta: si accende solo con POWER
  power: false,
  stopped: false,
  band: saved?.band === 'am' ? 'am' : 'fm',
  fm: clamp(Number(saved?.fm) || brandFreq('Radio 105 Network') || 100.3, FM.min, FM.max),
  am: clamp(Number(saved?.am) || 810, AM.min, AM.max),
  volume: clamp(Number(saved?.volume ?? 5), 0, 10),
  bass: clamp(Number(saved?.bass) || 0, -12, 12),
  treble: clamp(Number(saved?.treble) || 0, -12, 12),
  stereo: saved?.stereo !== false,
  auto: saved?.auto === true,
  locked: null,
  viewMode: 'spectrum'
};

/* Catalogo completo API; `stations` = dial attivo (RADIO oppure TV) */
const catalog = {
  fm: FALLBACK.fm.map((s) => withVideo({ ...s })),
  am: FALLBACK.am.map((s) => withVideo({ ...s }))
};
const stations = {
  fm: catalog.fm.slice(),
  am: catalog.am.slice()
};

let hlsPlayer = null;
const presets = readJSON('radio-presets-v1', { fm: [], am: [] });
const presetIndex = { fm: -1, am: -1 };
/* Giro corto: ultimo salvato, primo salvato, canale che stava suonando. */
const presetArm = { fm: null, am: null };
for (const presetBand of ['fm', 'am']) {
  const raw = Array.isArray(presets[presetBand]) ? presets[presetBand] : [];
  presets[presetBand] = raw.filter((item) => item && item.url).slice(-2);
}
let afcToken = 0;
let seekToken = 0;
let dwellTimer = 0;
let dwellTarget = null;
let flashTimer = 0;
/* Telecomando: stazione che stai lasciando (niente risucchio finché giri dalla stessa parte) */
let remoteTuneLeave = null; /* { key, sign, origin } */
let remoteTuneSettleTimer = 0;
let remoteTuneTarget = null; /* { band, station, at } */
let remoteStateTimer = 0;
let remoteExitGuardUntil = 0; /* dopo exit: blocca power-on fantasma */

const fills = [];
const caps = [];
const peaks = SPEC.map(() => 0.04);

const engine = createEngine(audio);

function createEngine(media) {
  const eng = {
    ready: false,
    currentUrl: '',
    ctx: null,
    analyser: null,
    bins: null,
    signal: null,
    noise: null,
    volume: null,
    bass: null,
    treble: null,
    noiseLevel: 0,
    blocked: false
  };
  let splitter;
  let merger;
  let gL;
  let gR;
  let noiseTimer = 0;
  /* iOS: un solo ascolto via <audio>; spettro da tap silenzioso (niente doppio volume) */
  let iosAbort = null;
  let iosPending = new Uint8Array(0);
  let iosNext = 0;
  let iosSpecActive = false;
  let iosToken = 0;
  let iosDecoder = null;
  let iosUseCodecs = null;
  let iosTimestamp = 0;
  let iosLock = 0;
  let iosSpecUrl = '';
  const iosSources = new Set();
  /* Spettro durante Cast: decode nello stesso Gain dello spettro, uscita a 0.
     Non si usa l’<audio> del tablet: quello riprende il gruppo Casa. */
  let castAbort = null;
  let castPending = new Uint8Array(0);
  let castNext = 0;
  let castSpecActive = false;
  let castToken = 0;
  let castDecoder = null;
  let castUseCodecs = null;
  let castTimestamp = 0;
  let castSpecUrl = '';
  const castSources = new Set();

  function prime() {
    if (!eng.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      eng.ctx = new AC();
    }
    if (eng.ctx.state === 'suspended') eng.ctx.resume().catch(() => {});
  }

  function ensure() {
    if (eng.ready) {
      if (eng.ctx.state === 'suspended') eng.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    /* riusa il context già sbloccato dal gesto (iOS) */
    const ctx = eng.ctx || new AC();
    eng.ctx = ctx;
    try { media.crossOrigin = 'anonymous'; } catch (e) { /* ignore */ }
    const signal = ctx.createGain();
    const noiseGain = ctx.createGain();
    const mix = ctx.createGain();
    const bass = ctx.createBiquadFilter();
    const treble = ctx.createBiquadFilter();
    const volume = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    const analyser = ctx.createAnalyser();
    const specTap = ctx.createGain();
    const specMute = ctx.createGain();

    bass.type = 'lowshelf';
    bass.frequency.value = 160;
    bass.gain.value = state.bass;
    treble.type = 'highshelf';
    treble.frequency.value = 5200;
    treble.gain.value = state.treble;
    signal.gain.value = 0;
    noiseGain.gain.value = 0;
    volume.gain.value = volToGain(state.volume / 10);
    comp.threshold.value = -12;
    comp.knee.value = 18;
    comp.ratio.value = 2.4;
    comp.attack.value = 0.012;
    comp.release.value = 0.22;
    analyser.fftSize = isIOS ? 1024 : 2048;
    analyser.smoothingTimeConstant = isIOS ? 0.5 : 0.52;
    analyser.minDecibels = -90;
    analyser.maxDecibels = -20;
    specTap.gain.value = 1;
    specMute.gain.value = 0.0001;

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(ctx);
    noise.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 850;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6800;
    noise.connect(hp);
    hp.connect(lp);
    lp.connect(noiseGain);

    if (!isIOS) {
      const source = ctx.createMediaElementSource(media);
      source.connect(signal);
    }

    signal.connect(mix);
    noiseGain.connect(mix);
    mix.connect(bass);
    bass.connect(treble);

    splitter = ctx.createChannelSplitter(2);
    merger = ctx.createChannelMerger(2);
    gL = ctx.createGain();
    gR = ctx.createGain();
    gL.gain.value = 0.5;
    gR.gain.value = 0.5;
    splitter.connect(gL, 0);
    splitter.connect(gR, 1);
    gL.connect(merger, 0, 0);
    gL.connect(merger, 0, 1);
    gR.connect(merger, 0, 0);
    gR.connect(merger, 0, 1);

    volume.connect(comp);
    comp.connect(ctx.destination);

    eng.signal = signal;
    eng.noise = noiseGain;
    eng.volume = volume;
    eng.bass = bass;
    eng.treble = treble;
    eng.comp = comp;
    eng.analyser = analyser;
    eng.specTap = specTap;
    eng.specMute = specMute;
    eng.bins = new Uint8Array(analyser.frequencyBinCount);
    eng.ready = true;
    routeMode();
    noise.start();
    ctx.resume().catch(() => {});
    armMediaPlaybackSession();
  }

  function routeMode() {
    if (!eng.ready) return;
    try { eng.treble.disconnect(); } catch (e) { /* prima connessione */ }
    try { merger.disconnect(); } catch (e) { /* prima connessione */ }
    try { eng.analyser.disconnect(); } catch (e) { /* prima connessione */ }
    try { eng.volume.disconnect(); } catch (e) { /* ignore */ }
    try { eng.specTap.disconnect(); } catch (e) { /* ignore */ }
    try { eng.specMute.disconnect(); } catch (e) { /* ignore */ }

    if (state.stereo) eng.treble.connect(eng.analyser);
    else {
      eng.treble.connect(splitter);
      merger.connect(eng.analyser);
    }
    eng.analyser.connect(eng.volume);
    eng.volume.connect(eng.comp);
  }

  function setMix(signalLevel, noiseLevel) {
    eng.noiseLevel = Math.max(0, noiseLevel);
    iosLock = Math.max(0, Math.min(1, signalLevel));
    if (!eng.ready) return;
    const now = eng.ctx.currentTime;
    eng.signal.gain.setTargetAtTime(Math.max(0, signalLevel), now, 0.07);
    eng.noise.gain.setTargetAtTime(eng.noiseLevel * 0.18, now, 0.06);
  }

  function stopIosBuffers() {
    for (const src of iosSources) {
      try { src.stop(); } catch (e) { /* già fermato */ }
    }
    iosSources.clear();
    iosNext = 0;
  }

  function closeIosDecoder() {
    if (!iosDecoder) return;
    try { iosDecoder.close(); } catch (e) { /* ignore */ }
    iosDecoder = null;
  }

  function stopIosSpectrum() {
    iosSpecActive = false;
    iosToken += 1;
    iosTimestamp = 0;
    if (iosAbort) {
      try { iosAbort.abort(); } catch (e) { /* ignore */ }
      iosAbort = null;
    }
    iosPending = new Uint8Array(0);
    iosSpecUrl = '';
    closeIosDecoder();
    stopIosBuffers();
  }

  function scheduleIosBuffer(audioBuf) {
    if (!eng.ready || !iosSpecActive || !audioBuf || audioBuf.length < 32) return;
    const src = eng.ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(eng.signal);
    const now = eng.ctx.currentTime;
    if (!iosNext || iosNext < now + 0.03) iosNext = now + 0.05;
    try { src.start(iosNext); } catch (e) { return; }
    iosNext += audioBuf.duration;
    iosSources.add(src);
    src.onended = () => iosSources.delete(src);
  }

  function ensureIosDecoder(sampleRate, channels) {
    if (iosDecoder) return iosDecoder;
    iosDecoder = new AudioDecoder({
      output: (audioData) => {
        if (!iosSpecActive || !eng.ready) {
          try { audioData.close(); } catch (e) { /* ignore */ }
          return;
        }
        try {
          scheduleIosBuffer(audioDataToBuffer(eng.ctx, audioData));
        } catch (e) {
          try { audioData.close(); } catch (err) { /* ignore */ }
        }
      },
      error: () => {}
    });
    iosDecoder.configure({
      codec: 'mp3',
      sampleRate: sampleRate || 44100,
      numberOfChannels: channels || 2
    });
    return iosDecoder;
  }

  async function decodeIosChunk(chunk) {
    if (iosUseCodecs == null) iosUseCodecs = await canUseMp3AudioDecoder();
    if (iosUseCodecs) {
      ensureIosDecoder(chunk.sampleRate, chunk.channels);
      let offset = 0;
      while (offset + 4 < chunk.bytes.length) {
        const h = mp3HeaderAt(chunk.bytes, offset);
        if (!h || offset + h.length > chunk.bytes.length) break;
        const data = chunk.bytes.subarray(offset, offset + h.length).slice().buffer;
        const samples = h.layer === 1 ? 384 : 1152;
        const duration = Math.floor((samples * 1_000_000) / h.sampleRate);
        try {
          iosDecoder.decode(new EncodedAudioChunk({
            type: 'key',
            timestamp: iosTimestamp,
            duration,
            data
          }));
        } catch (e) { break; }
        iosTimestamp += duration;
        offset += h.length;
      }
      return;
    }
    scheduleIosBuffer(await eng.ctx.decodeAudioData(chunk.bytes.slice().buffer));
  }

  async function pumpIosSpectrum(url, token) {
    try {
      const res = await fetch(hubUrl(`/stream?u=${encodeURIComponent(url)}`), {
        signal: iosAbort.signal,
        cache: 'no-store',
        credentials: 'omit',
        headers: { Accept: 'audio/*,*/*;q=0.9' }
      });
      if (!res.ok || !res.body) return;
      const reader = res.body.getReader();
      while (iosSpecActive && token === iosToken) {
        while (iosSpecActive && token === iosToken && iosNext - eng.ctx.currentTime > 1.2) {
          await sleep(80);
        }
        if (!iosSpecActive || token !== iosToken) break;
        const { done, value } = await reader.read();
        if (done) break;
        iosPending = concatBytes(iosPending, value);
        let guard = 0;
        const primed = iosNext > eng.ctx.currentTime + 0.2;
        while (iosSpecActive && token === iosToken && guard < (primed ? 2 : 3)) {
          guard += 1;
          if (primed && iosNext - eng.ctx.currentTime > 0.65) break;
          const chunk = takeMp3Chunk(iosPending, primed ? 10 : 4, primed ? 20 : 8);
          if (!chunk) {
            if (iosPending.length > 280 * 1024) {
              const again = findMp3Frame(iosPending, 1);
              iosPending = again ? iosPending.subarray(again.index) : iosPending.subarray(iosPending.length >> 1);
            }
            break;
          }
          iosPending = chunk.rest.length ? chunk.rest.slice() : new Uint8Array(0);
          try { await decodeIosChunk(chunk); } catch (e) { /* prossimo blocco */ }
        }
      }
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }

  function stopCastSources() {
    for (const src of castSources) {
      try { src.stop(); } catch (e) { /* già fermato */ }
    }
    castSources.clear();
    castNext = 0;
  }

  function closeCastDecoder() {
    if (!castDecoder) return;
    try { castDecoder.close(); } catch (e) { /* ignore */ }
    castDecoder = null;
  }

  function stopCastSpectrum() {
    castSpecActive = false;
    castToken += 1;
    castTimestamp = 0;
    if (castAbort) {
      try { castAbort.abort(); } catch (e) { /* ignore */ }
      castAbort = null;
    }
    castPending = new Uint8Array(0);
    castSpecUrl = '';
    closeCastDecoder();
    stopCastSources();
  }

  function scheduleCastBuffer(audioBuf) {
    if (!eng.ready || !castSpecActive || !audioBuf || audioBuf.length < 32) return;
    const src = eng.ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(eng.signal);
    const now = eng.ctx.currentTime;
    if (!castNext || castNext < now + 0.03) castNext = now + 0.05;
    try { src.start(castNext); } catch (e) { return; }
    castNext += audioBuf.duration;
    castSources.add(src);
    src.onended = () => castSources.delete(src);
  }

  function ensureCastDecoder(sampleRate, channels) {
    if (castDecoder) return castDecoder;
    castDecoder = new AudioDecoder({
      output: (audioData) => {
        if (!castSpecActive || !eng.ready) {
          try { audioData.close(); } catch (e) { /* ignore */ }
          return;
        }
        try { scheduleCastBuffer(audioDataToBuffer(eng.ctx, audioData)); } catch (e) {
          try { audioData.close(); } catch (err) { /* ignore */ }
        }
      },
      error: () => {}
    });
    castDecoder.configure({
      codec: 'mp3',
      sampleRate: sampleRate || 44100,
      numberOfChannels: channels || 2
    });
    return castDecoder;
  }

  async function decodeCastChunk(chunk) {
    if (castUseCodecs == null) castUseCodecs = await canUseMp3AudioDecoder();
    if (castUseCodecs) {
      ensureCastDecoder(chunk.sampleRate, chunk.channels);
      let offset = 0;
      while (offset + 4 < chunk.bytes.length) {
        const h = mp3HeaderAt(chunk.bytes, offset);
        if (!h || offset + h.length > chunk.bytes.length) break;
        const data = chunk.bytes.subarray(offset, offset + h.length).slice().buffer;
        const samples = h.layer === 1 ? 384 : 1152;
        const duration = Math.floor((samples * 1_000_000) / h.sampleRate);
        try {
          castDecoder.decode(new EncodedAudioChunk({
            type: 'key',
            timestamp: castTimestamp,
            duration,
            data
          }));
        } catch (e) { break; }
        castTimestamp += duration;
        offset += h.length;
      }
      return;
    }
    scheduleCastBuffer(await eng.ctx.decodeAudioData(chunk.bytes.slice().buffer));
  }

  async function pumpCastSpectrum(url, token) {
    try {
      const res = await fetch(hubUrl(`/stream?u=${encodeURIComponent(url)}`), {
        signal: castAbort.signal,
        cache: 'no-store',
        credentials: 'omit',
        headers: { Accept: 'audio/*,*/*;q=0.9' }
      });
      if (!res.ok || !res.body) return;
      const reader = res.body.getReader();
      while (castSpecActive && token === castToken) {
        while (castSpecActive && token === castToken && castNext - eng.ctx.currentTime > 1.2) {
          await sleep(80);
        }
        if (!castSpecActive || token !== castToken) break;
        const { done, value } = await reader.read();
        if (done) break;
        castPending = concatBytes(castPending, value);
        let guard = 0;
        const primed = castNext > eng.ctx.currentTime + 0.2;
        while (castSpecActive && token === castToken && guard < (primed ? 2 : 3)) {
          guard += 1;
          if (primed && castNext - eng.ctx.currentTime > 0.65) break;
          const chunk = takeMp3Chunk(castPending, primed ? 10 : 4, primed ? 20 : 8);
          if (!chunk) {
            if (castPending.length > 280 * 1024) {
              const again = findMp3Frame(castPending, 1);
              castPending = again ? castPending.subarray(again.index) : castPending.subarray(castPending.length >> 1);
            }
            break;
          }
          castPending = chunk.rest.length ? chunk.rest.slice() : new Uint8Array(0);
          try { await decodeCastChunk(chunk); } catch (e) { /* prossimo blocco */ }
        }
      }
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }

  function startCastSpectrum(url) {
    if (!url || isIOS) return;
    if (castSpecActive && castSpecUrl === url) return;
    stopCastSpectrum();
    castSpecUrl = url;
    castSpecActive = true;
    castAbort = new AbortController();
    const token = ++castToken;
    if (eng.ctx?.state === 'suspended' || eng.ctx?.state === 'interrupted') {
      eng.ctx.resume().catch(() => {});
    }
    try { setMix(1, 0); } catch (e) { /* ignore */ }
    pumpCastSpectrum(url, token);
  }

  function startIosSpectrum(url) {
    if (!url || !isIOS) return;
    if (iosSpecActive && iosSpecUrl === url) return;
    stopIosSpectrum();
    iosSpecUrl = url;
    iosSpecActive = true;
    iosAbort = new AbortController();
    const token = ++iosToken;
    if (eng.ctx?.state === 'suspended') eng.ctx.resume().catch(() => {});
    pumpIosSpectrum(url, token);
  }

  return {
    get ready() { return eng.ready; },
    get currentUrl() { return eng.currentUrl; },
    get analyser() { return eng.analyser; },
    get bins() { return eng.bins; },
    get ctx() { return eng.ctx; },
    get streaming() {
      if (isIOS) return iosSpecActive || iosBgHandoff;
      return Boolean(eng.currentUrl) && !media.paused;
    },
    get programLive() {
      return Boolean(eng.currentUrl) && !media.paused && media.readyState >= 2;
    },
    start: ensure,
    prime,
    setVolume(unit) {
      if (!eng.ready) return;
      eng.volume.gain.setTargetAtTime(volToGain(unit), eng.ctx.currentTime, 0.03);
    },
    setTone(bassDb, trebleDb) {
      if (!eng.ready) return;
      const now = eng.ctx.currentTime;
      eng.bass.gain.setTargetAtTime(bassDb, now, 0.04);
      eng.treble.gain.setTargetAtTime(trebleDb, now, 0.04);
    },
    setMono(isMono) {
      state.stereo = !isMono;
      routeMode();
    },
    setMix,
    startCastSpectrum,
    stopCastSpectrum,
    play(url) {
      if (!url) return;
      ensure();
      eng.blocked = false;
      if (castUi.casting) {
        /* Cassa: stesso URL passato a play (la stazione scelta), non un remap parallelo. */
        const air = state.locked && state.locked.url === url
          ? state.locked
          : (state.locked || { name: '', url });
        syncCastMedia(true, { station: air, url });
        if (isIOS) {
          stopIosSpectrum();
          eng.currentUrl = url;
          muteTabletAudio(true);
          return;
        }
        eng.currentUrl = url;
        if (!castUi.remotePaused) feedCastSpectrum(url);
        return;
      }
      if (isIOS) {
        /* Schermo spento: resta sull’<audio> già in play, niente spettro (si congela) e niente muto. */
        if (!isHlsAudioUrl(url) && iosBgHandoff && document.visibilityState === 'hidden') {
          eng.currentUrl = url;
          iosBgUrl = url;
          eng.blocked = false;
          playIosLockedStream(url);
          return;
        }
        /* HLS/AAC ufficiale (Zeta/Freccia…): niente frame MP3 → audio nativo sull’<audio> */
        if (isHlsAudioUrl(url)) {
          if (eng.currentUrl === url && iosBgHandoff && !media.paused) {
            if (eng.ctx.state === 'suspended') eng.ctx.resume().catch(() => {});
            return;
          }
          stopIosSpectrum();
          eng.currentUrl = url;
          iosBgUrl = url;
          iosBgHandoff = true;
          armMediaPlaybackSession();
          media.muted = Boolean(castUi.casting || videoAudioLatched);
          media.volume = media.muted ? 0 : clamp(state.volume / 10, 0, 1);
          const src = iosStreamSrc(url);
          if (media.getAttribute('src') !== src) media.src = src;
          const pending = media.play();
          if (pending) pending.catch(() => { eng.blocked = true; });
          try { bindCarMediaControls(); } catch (e) { /* ignore */ }
          updateMediaSession();
          return;
        }
        if (iosBgHandoff) {
          iosBgHandoff = false;
          media.muted = true;
          media.volume = 0;
        }
        if (iosSpecActive && iosSpecUrl === url) {
          if (eng.ctx.state === 'suspended') eng.ctx.resume().catch(() => {});
          warmIosMediaKeepalive(url);
          return;
        }
        eng.currentUrl = url;
        startIosSpectrum(url);
        /* Keepalive muto: serve al background (play già concesso dal gesto) */
        warmIosMediaKeepalive(url);
        return;
      }
      /* Stessa URL già aperta (anche in buffering): non resettare src.
         In Cast l’elemento resta sulla stazione vecchia: se src non coincide, ricarica. */
      const wantSrc = hubUrl(`/stream?u=${encodeURIComponent(url)}`);
      const haveSrc = media.getAttribute('src') || '';
      const srcOk = haveSrc === wantSrc || haveSrc.includes(encodeURIComponent(url));
      if (eng.currentUrl === url && srcOk) {
        if (eng.ctx.state === 'suspended') eng.ctx.resume().catch(() => {});
        media.muted = false;
        media.volume = 1;
        /* readyState 0 e paused = sta ancora aprendo lo stream. Su Android
           resettare src in quel momento abortisce il play e la musica muore subito. */
        const broken = Boolean(media.error)
          || media.networkState === 3; /* NETWORK_NO_SOURCE */
        if (broken) {
          try { media.removeAttribute('src'); media.load(); } catch (e) { /* ignore */ }
          media.src = hubUrl(`/stream?u=${encodeURIComponent(url)}`);
        }
        if (media.paused || broken) {
          const pending = media.play();
          if (pending) pending.catch(() => { eng.blocked = true; });
        }
        return;
      }
      eng.currentUrl = url;
      media.muted = false;
      media.volume = 1;
      media.src = hubUrl(`/stream?u=${encodeURIComponent(url)}`);
      const pending = media.play();
      if (pending) {
        pending.then(() => {
          if (eng.ctx?.state === 'suspended') eng.ctx.resume().catch(() => {});
        }).catch(() => { eng.blocked = true; });
      }
    },
    suspendIosSpectrum() {
      if (isIOS) stopIosSpectrum();
    },
    halt() {
      if (isIOS) stopIosSpectrum();
      if (!iosBgHandoff) {
        try { media.pause(); } catch (e) { /* ignore */ }
      }
    },
    pause() {
      if (isIOS) stopIosSpectrum();
      try { media.pause(); } catch (e) { /* ignore */ }
      eng.currentUrl = '';
    },
    silence() {
      setMix(0, 0);
    },
    flutter(now) {
      if (!eng.ready || eng.noiseLevel < 0.04) return;
      if (isIOS && now - noiseTimer < 140) return;
      if (now - noiseTimer < 90) return;
      noiseTimer = now;
      const wobble = 0.78 + Math.random() * 0.4;
      eng.noise.gain.setTargetAtTime(eng.noiseLevel * 0.18 * wobble, eng.ctx.currentTime, 0.05);
    }
  };
}

function concatBytes(a, b) {
  if (!a.length) return b ? b.slice() : a;
  if (!b || !b.length) return a;
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/* MP3 frame parser (stile Phonograph): su iOS decodeAudioData accetta solo pezzi tagliati sui frame */
const MP3_BITRATE = {
  11: [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  12: [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  13: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  21: [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  22: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  23: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
};
const MP3_SR = {
  1: [44100, 48000, 32000],
  2: [22050, 24000, 16000]
};

function mp3HeaderAt(data, i) {
  if (i + 3 >= data.length) return null;
  if (data[i] !== 0xff || (data[i + 1] & 0xe0) !== 0xe0) return null;
  if ((data[i + 1] & 0x06) === 0) return null;
  if ((data[i + 2] & 0xf0) === 0xf0) return null;
  if ((data[i + 2] & 0x0c) === 0x0c) return null;
  const verBits = (data[i + 1] >> 3) & 0x03;
  const layerBits = (data[i + 1] >> 1) & 0x03;
  if (verBits === 1 || layerBits === 0) return null;
  const mpegVersion = verBits === 3 ? 1 : 2;
  const mpegLayer = 4 - layerBits;
  const brCode = (data[i + 2] >> 4) & 0x0f;
  const srCode = (data[i + 2] >> 2) & 0x03;
  if (!brCode || brCode === 0x0f || srCode === 0x03) return null;
  const table = MP3_BITRATE[`${mpegVersion}${mpegLayer}`];
  const rates = MP3_SR[mpegVersion];
  if (!table || !rates) return null;
  const bitrate = table[brCode] * 1000;
  const sampleRate = rates[srCode];
  if (!bitrate || !sampleRate) return null;
  const padding = (data[i + 2] >> 1) & 0x01;
  const length = mpegLayer === 1
    ? Math.floor((12 * bitrate) / sampleRate + padding) * 4
    : Math.floor((144 * bitrate) / sampleRate) + padding;
  if (length < 24) return null;
  return {
    length,
    sampleRate,
    layer: mpegLayer,
    channels: ((data[i + 3] >> 6) & 0x03) === 3 ? 1 : 2,
    mpegVersion: data[i + 1] & 0x08,
    mpegLayer: data[i + 1] & 0x06,
    sampleRateBits: data[i + 2] & 0x0c,
    channelMode: data[i + 3] & 0xc0
  };
}

function findMp3Frame(data, from = 0) {
  for (let i = from; i < data.length - 4; i += 1) {
    const h = mp3HeaderAt(data, i);
    if (!h) continue;
    if (i + h.length <= data.length) {
      const next = mp3HeaderAt(data, i + h.length);
      if (next || i + h.length + 4 >= data.length) return { index: i, header: h };
    } else if (i === from || data[i] === 0xff) {
      return { index: i, header: h, incomplete: true };
    }
  }
  return null;
}

function takeMp3Chunk(data, minFrames = 40, maxFrames = 72) {
  const first = findMp3Frame(data, 0);
  if (!first || first.incomplete) return null;
  let i = first.index;
  let frames = 0;
  let lastEnd = i;
  while (frames < maxFrames) {
    const h = mp3HeaderAt(data, i);
    if (!h) break;
    if (i + h.length > data.length) break;
    i += h.length;
    lastEnd = i;
    frames += 1;
    if (frames >= minFrames && data.length - lastEnd < 2048) break;
  }
  if (frames < Math.min(12, minFrames)) return null;
  return {
    bytes: data.subarray(first.index, lastEnd),
    rest: data.subarray(lastEnd),
    frames,
    sampleRate: first.header.sampleRate,
    channels: first.header.channels
  };
}

function audioDataToBuffer(ctx, audioData) {
  const buffer = ctx.createBuffer(
    audioData.numberOfChannels,
    audioData.numberOfFrames,
    audioData.sampleRate
  );
  for (let ch = 0; ch < audioData.numberOfChannels; ch += 1) {
    const dest = buffer.getChannelData(ch);
    try {
      audioData.copyTo(dest, { planeIndex: ch, format: 'f32-planar' });
    } catch (e) {
      try {
        audioData.copyTo(dest, { planeIndex: ch });
      } catch (err) {
        /* canale non copiabile */
      }
    }
  }
  try { audioData.close(); } catch (e) { /* ignore */ }
  return buffer;
}

async function canUseMp3AudioDecoder() {
  if (typeof AudioDecoder === 'undefined' || typeof EncodedAudioChunk === 'undefined') return false;
  try {
    const info = await AudioDecoder.isConfigSupported({
      codec: 'mp3',
      sampleRate: 44100,
      numberOfChannels: 2
    });
    return Boolean(info?.supported);
  } catch (e) {
    return false;
  }
}

function noiseBuffer(ctx) {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    data[i] = white * 0.55 + brown * 2.4;
  }
  return buffer;
}

function volToGain(unit) {
  if (unit <= 0.001) return 0;
  return Math.pow(unit, 1.75) * 0.92;
}

function clamp(n, a, b) {
  return Math.min(b, Math.max(a, n));
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function bandSpec() {
  return state.band === 'fm' ? FM : AM;
}

function currentFreq() {
  return state.band === 'fm' ? state.fm : state.am;
}

function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function nearest() {
  const list = stations[state.band];
  const freq = currentFreq();
  let station = null;
  let dist = Infinity;
  for (const item of list) {
    const d = Math.abs(item.freq - freq);
    if (d < dist) {
      dist = d;
      station = item;
    }
  }
  return { station, dist };
}

function remoteLeavingKey(key) {
  return Boolean(key && remoteTuneLeave && remoteTuneLeave.key === key);
}

function remoteLeavingStation(station) {
  return Boolean(station && remoteLeavingKey(stationKeyOf(station)));
}

/* Fuori da questa distanza la calamita non può più risucchiare la stazione lasciata */
function remoteLeaveEscapeDist() {
  return state.band === 'fm' ? bandSpec().win : 16;
}

function remoteLeaveClearedByDistance() {
  const leave = remoteTuneLeave;
  if (!leave) return false;
  const origin = Number(leave.origin);
  if (!Number.isFinite(origin)) return false;
  const dist = Math.abs(currentFreq() - origin);
  const travel = Number(leave.travel) || 0;
  /* Sgancio solo quando sei fuori finestra magnetica, o hai accumulato abbastanza micro-step */
  if (dist >= remoteLeaveEscapeDist() || travel >= remoteLeaveEscapeDist()) {
    remoteTuneLeave = null;
    return true;
  }
  return false;
}

/* Tiene l’aggancio se sei ancora vicino: evita che Zeta/RSC saltino a una vicina */
function nearestSticky() {
  const near = nearest();
  if (!state.locked) return near;
  const lockedKey = stationKeyOf(state.locked);
  /* Telecomando in uscita: non restare calamitati sulla stazione che stai lasciando */
  if (remoteLeavingKey(lockedKey)) return near;
  const still = (stations[state.band] || []).find((s) => stationKeyOf(s) === lockedKey) || state.locked;
  const lockedDist = Math.abs(Number(still.freq) - currentFreq());
  const stick = state.band === 'fm' ? 0.2 : 9;
  if (lockedDist <= stick) {
    if (!near.station || near.dist + 0.05 >= lockedDist) {
      return { station: still, dist: lockedDist };
    }
  }
  return near;
}

function supportsVideoSkin() {
  return radioSkinId === '';
}

function isTvMode() {
  return state.viewMode === 'video';
}

/* RADIO = catalogo audio; TV = mappa fissa (stessi MHz del brand) */
function rebuildDialForMode() {
  const fmAll = applyBrandFreqs(catalog.fm.map((s) => withVideo({ ...s })));
  const amAll = catalog.am.map((s) => withVideo({ ...s }));
  if (isTvMode()) {
    stations.fm = tvDial();
    stations.am = [];
    if (state.band === 'am') state.band = 'fm';
  } else {
    stations.fm = fmAll;
    stations.am = amAll;
  }
}

function paintModeTag() {
  if (!modeTag) return;
  const tv = isTvMode();
  modeTag.textContent = tv ? 'TV' : 'RADIO';
  modeTag.classList.toggle('is-tv', tv);
}

function findDialMatch(prev) {
  if (!prev) return null;
  const list = stations[state.band] || [];
  const prevVid = prev.video || videoForStation(prev.name);
  if (prevVid) {
    const byVid = list.find((s) => (s.video || videoForStation(s.name)) === prevVid);
    if (byVid) return byVid;
  }
  const rawPrev = String(prev.name || '').toLowerCase().replace(/\s+/g, ' ').trim();
  /* 105 Zoo TV → Radio 105 sul dial radio */
  if (/\b105\b/.test(rawPrev)) {
    const r105 = list.find((s) => /\b105\b/i.test(String(s.name || '')));
    if (r105) return r105;
  }
  /* Stessa frequenza se il brand c’è ancora sul dial */
  const byFreq = list.find((s) => Math.abs(s.freq - prev.freq) < 0.05);
  if (byFreq) return byFreq;
  const clean = (txt) => String(txt || '').toLowerCase().replace(/\s+/g, ' ').trim()
    .replace(/\s+social(\s+tv)?$/i, '')
    .replace(/\s+zoo(\s+tv)?$/i, '')
    .replace(/\s+tv$/i, '')
    .replace(/\s+network$/i, '')
    .trim();
  const key = clean(prev.name);
  return list.find((s) => {
    const n = clean(s.name);
    return n === key || n.includes(key) || key.includes(n);
  }) || null;
}

/* Trova sempre lo stream AUDIO radio reale (catalog.fm / FALLBACK.fm) gemello di un canale TV */
function findRadioAudioTwin(station) {
  if (!station) return null;
  const src = (catalog.fm && catalog.fm.length) ? catalog.fm : FALLBACK.fm;
  const list = applyBrandFreqs(src.map((s) => withVideo({ ...s })));
  const vid = station.video || videoForStation(station.name);
  if (vid) {
    const byVid = list.find((s) => s.url && (s.video || videoForStation(s.name)) === vid);
    if (byVid) return byVid;
  }
  const raw = String(station.name || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (/\b105\b/.test(raw)) {
    const r105 = list.find((s) => s.url && /\b105\b/i.test(String(s.name || '')));
    if (r105) return r105;
  }
  if (Number.isFinite(station.freq)) {
    const byFreq = list.find((s) => s.url && Math.abs(s.freq - station.freq) < 0.05);
    if (byFreq) return byFreq;
  }
  const clean = (txt) => String(txt || '').toLowerCase().replace(/\s+/g, ' ').trim()
    .replace(/\s+social(\s+tv)?$/i, '')
    .replace(/\s+zoo(\s+tv)?$/i, '')
    .replace(/\s+tv$/i, '')
    .replace(/\s+network$/i, '')
    .trim();
  const key = clean(station.name);
  if (key) {
    const byName = list.find((s) => {
      if (!s.url) return false;
      const n = clean(s.name);
      return n === key || n.includes(key) || key.includes(n);
    });
    if (byName) return byName;
  }
  return list.find((s) => Boolean(s.url)) || null;
}

function lockOf(dist) {
  const win = bandSpec().win;
  if (!Number.isFinite(dist) || dist >= win) return 0;
  return smoothstep(1 - dist / win);
}

function persistFace() {
  try {
    localStorage.setItem('radio-face-v1', JSON.stringify({
      band: state.band,
      fm: state.fm,
      am: state.am,
      volume: state.volume,
      bass: state.bass,
      treble: state.treble,
      stereo: state.stereo,
      auto: state.auto
    }));
  } catch (e) { /* memoria non disponibile */ }
}

function flash(text, gold) {
  window.clearTimeout(flashTimer);
  setStationNameText(text, { gold: Boolean(gold) });
  flashTimer = window.setTimeout(() => {
    if (stationName) stationName.classList.remove('is-gold');
    paintStation();
  }, 1300);
}

let lastTrackStationUrl = '';

let dialLampRaf = 0;
let dialLampWarm = 0;
let dialLampLevel = 0.55;
let dialLampPhase = Math.random() * Math.PI * 2;
let dialLampPhase2 = Math.random() * Math.PI * 2;

function dialLampTuneTarget() {
  if (!state.power) return 0;
  const { station, dist } = nearest();
  const lock = station ? lockOf(dist) : 0;
  /* Densità luce con la sintonia (solo opacità, niente layout) */
  let t = 0.22 + lock * 0.28;
  if (state.locked && !state.stopped) t += 0.06;
  if (state.stopped) t *= 0.7;
  return clamp(t, 0.14, 0.58);
}

function syncDialLamp() {
  const lamp = document.getElementById('dialLamp');
  if (!lamp) return;
  const on = Boolean(state.power);
  if (on && !dialLampRaf) {
    const tick = () => {
      if (!state.power) {
        dialLampRaf = 0;
        dialLampWarm = 0;
        dialLampLevel = 0;
        lamp.style.opacity = '0';
        return;
      }
      const target = dialLampTuneTarget();
      dialLampWarm += (1 - dialLampWarm) * 0.07;
      dialLampLevel += (target - dialLampLevel) * 0.1;
      /* Micro-hum elettrico: solo densità luce */
      dialLampPhase += 0.012 + Math.random() * 0.008;
      dialLampPhase2 += 0.02 + Math.random() * 0.01;
      const wave = Math.sin(dialLampPhase) * 0.028 + Math.sin(dialLampPhase2 * 1.6) * 0.016;
      const jitter = (Math.random() - 0.5) * 0.03;
      const live = clamp(dialLampLevel * dialLampWarm * (1 + wave + jitter), 0.08, 0.62);
      lamp.style.opacity = live.toFixed(3);
      dialLampRaf = requestAnimationFrame(tick);
    };
    dialLampRaf = requestAnimationFrame(tick);
  }
  if (!on && dialLampRaf) {
    cancelAnimationFrame(dialLampRaf);
    dialLampRaf = 0;
    dialLampWarm = 0;
    dialLampLevel = 0;
    lamp.style.opacity = '0';
  }
}

function paintStereoPilot() {
  /* Spia STEREO (display sinistro):
     - niente segnale → lampeggio
     - fruscio / avvicinamento → rosso fisso
     - stazione agganciata → verde fisso
     (anche in pausa sulla frequenza: verde, non lampeggio) */
  if (!state.power) {
    radio.classList.remove('is-locked', 'is-noise');
    return;
  }
  const { station, dist } = nearest();
  const lock = station ? lockOf(dist) : 0;
  const receiving = Boolean(state.locked && !state.stopped);
  const onStation = Boolean(station && lock > 0.55);
  const showLock = receiving || (state.stopped && onStation);
  const showNoise = !showLock && Boolean(station && lock > 0.15);
  radio.classList.toggle('is-locked', showLock);
  radio.classList.toggle('is-noise', showNoise);
}

function paintStation() {
  paintSonoraFace();
  paintStereoPilot();
  radio.classList.toggle('is-stereo', Boolean(state.stereo));
  paintViewAvail();
  paintModeTag();
  syncDialLamp();
  if (!state.power) {
    setStationNameText('');
    paintStationLogo(null);
    setNowPlaying('', '');
    stopTrackPoll();
    lastTrackStationUrl = '';
    updateMediaSession();
    syncVideoView();
    return;
  }
  /* Durante eventuale seek residuo: non azzerare nome/logo (evita salti head/meteo) */
  if (seekActive && !state.locked) {
    updateMediaSession();
    syncVideoView();
    return;
  }
  const station = state.locked || null;
  setStationNameText(station ? station.name : '');
  paintStationLogo(station);
  const url = station && !state.stopped ? station.url : '';
  if (url !== lastTrackStationUrl) {
    lastTrackStationUrl = url;
    setNowPlaying('', '');
    if (url) scheduleFirstTrackPoll();
    else stopTrackPoll();
  } else if (!url) {
    setNowPlaying('', '');
    stopTrackPoll();
  } else if (!trackPollTimer) {
    scheduleTrackPoll(10000);
  }
  updateMediaSession();
  syncVideoView();
}

function stationVideoUrl(station) {
  if (!station) return '';
  return station.video || videoForStation(station.name) || '';
}

let videoLoadGen = 0;
let videoAudioLatched = false;
let seekActive = false;
let holdVideoUrl = '';
/* CH± tenuti premuti: scan continuo che accelera, al rilascio aggancio stazione */
const chFastSeek = {
  held: false,
  active: false,
  dir: 0,
  raf: 0,
  holdTimer: 0,
  speed: 0,
  lastT: 0
};

function activeVideoStation() {
  if (!state.power) return null;
  /* Durante lo scan del dial in TV non agganciare canali di passaggio */
  if (seekActive && isTvMode()) return null;
  /* Stessa soglia del lock audio: niente verde “a vuoto” */
  let station = state.locked;
  if (!station) {
    const near = nearest();
    /* In TV soglia più bassa: non perdere l’HLS tra un tick e l’altro */
    const need = isTvMode() ? 0.42 : 0.78;
    if (near.station && lockOf(near.dist) > need) station = near.station;
  }
  if (!station) return null;
  const full = withVideo(station);
  return full?.video ? full : null;
}

function stationHasVideo() {
  return Boolean(activeVideoStation());
}

function paintViewAvail() {
  /* In TV il dial è già solo radiovisione; in RADIO verde = esiste versione TV (solo Classic 70/80) */
  let has = false;
  if (state.power && supportsVideoSkin()) {
    if (state.viewMode === 'video') {
      const near = nearest();
      has = Boolean(state.locked || (near.station && lockOf(near.dist) > 0.78));
    } else {
      has = stationHasVideo();
    }
  }
  btnViewMode?.classList.toggle('has-video', has);
  btnViewMode?.setAttribute('data-has-video', has ? '1' : '0');
}

function paintViewMode() {
  const video = state.viewMode === 'video';
  glass?.classList.toggle('is-video', video);
  btnViewMode?.classList.toggle('is-video', video);
  btnViewMode?.setAttribute('aria-pressed', String(video));
  paintModeTag();
  paintViewAvail();
  if (specPanel) specPanel.hidden = video;
  if (videoPanel) videoPanel.hidden = !video;
  syncVideoView();
}

function setCrtHud(text) {
  if (!crtHud) return;
  if (!text) {
    crtHud.hidden = true;
    crtHud.textContent = '';
    return;
  }
  crtHud.textContent = text;
  crtHud.hidden = false;
}

/*
  RADIO: audio MP3/AAC dello SPECTRUM.
  TV: audio+video dallo stesso HLS (radiovisione) — allineati.
*/
function hlsLiveConfig(url) {
  /* Icecast Rai è molto più in diretta del visual mediapolis: stringi il buffer HLS. */
  const raiVisual = /mediapolis\.rai\.it|cont=5674080/i.test(String(url || ''));
  return {
    enableWorker: true,
    lowLatencyMode: raiVisual,
    backBufferLength: raiVisual ? 12 : 30,
    maxBufferLength: raiVisual ? 12 : 24,
    maxMaxBufferLength: raiVisual ? 24 : 48,
    maxBufferSize: (raiVisual ? 36 : 60) * 1000 * 1000,
    maxBufferHole: 0.5,
    liveSyncDurationCount: raiVisual ? 1 : 3,
    liveMaxLatencyDurationCount: raiVisual ? 4 : 10,
    liveDurationInfinity: true,
    liveSyncOnStallIncrease: 1,
    maxLiveSyncPlaybackRate: raiVisual ? 1.2 : 1.0,
    testBandwidth: false,
    abrEwmaDefaultEstimate: 1800000,
    abrBandWidthFactor: 0.9,
    abrBandWidthUpFactor: 0.7,
    fragLoadingTimeOut: 12000,
    fragLoadingMaxRetry: 5,
    fragLoadingRetryDelay: 500,
    manifestLoadingTimeOut: 10000,
    manifestLoadingMaxRetry: 4,
    manifestLoadingRetryDelay: 500,
    levelLoadingTimeOut: 10000,
    levelLoadingMaxRetry: 4,
    levelLoadingRetryDelay: 500,
    xhrSetup(xhr) {
      try { xhr.withCredentials = false; } catch (e) { /* ignore */ }
    }
  };
}

function setStationVideoGain() {
  if (!stationVideo) return;
  stationVideo.volume = clamp(state.volume / 10, 0, 1);
}

function latchVideoAudio(on) {
  if (!stationVideo) return;
  if (on) {
    if (castUi.casting) {
      stationVideo.muted = true;
      stationVideo.volume = 0;
      return;
    }
    muteTabletAudio(true);
    try { if (engine.ready) engine.silence(); } catch (e) { /* ignore */ }
    /* Ferma il MP3 radio: altrimenti resta avanti rispetto all’HLS video */
    try { if (engine.ready) engine.halt(); } catch (e) { /* ignore */ }
    stationVideo.muted = false;
    setStationVideoGain();
    videoAudioLatched = true;
    return;
  }
  stationVideo.muted = true;
  stationVideo.volume = 0;
  if (!videoAudioLatched) return;
  videoAudioLatched = false;
  if (castUi.casting) return;
  muteTabletAudio(false);
  if (state.power && !state.stopped && engine.ready && !isTvMode()) {
    const { station, dist } = nearest();
    const lock = station ? lockOf(dist) : 0;
    engine.setMix(lock, 1 - lock);
  }
}

function stopStationVideo({ snow = true } = {}) {
  videoLoadGen += 1;
  crtRevealTok += 1;
  latchVideoAudio(false);
  if (snow) hideCrtSignal();
  else {
    videoWell?.classList.remove('has-signal');
    stopCrtStatic();
  }
  if (hlsPlayer) {
    try { hlsPlayer.destroy(); } catch (e) { /* ignore */ }
    hlsPlayer = null;
  }
  if (!stationVideo) return;
  try {
    stationVideo.pause();
    stationVideo.removeAttribute('src');
    stationVideo.removeAttribute('srcObject');
  } catch (e) { /* ignore */ }
  delete stationVideo.dataset.url;
  syncCrtAspect();
}

function playStationVideo(url) {
  if (!stationVideo || !url) return;
  if (stationVideo.dataset.url === url && (hlsPlayer || !stationVideo.error)) {
    if (stationVideo.paused) {
      hideCrtSignal();
      try { if (hlsPlayer) hlsPlayer.startLoad(-1); } catch (e) { /* ignore */ }
      stationVideo.play().then(() => {
        latchVideoAudio(true);
        armCrtReveal();
      }).catch(() => {
        if (state.viewMode === 'video' && state.power && !state.stopped) {
          delete stationVideo.dataset.url;
          playStationVideo(url);
        }
      });
    } else if (stationVideo.readyState >= 2 && stationVideo.currentTime > 0.05) {
      latchVideoAudio(true);
      showCrtSignal();
    } else {
      hideCrtSignal();
      armCrtReveal();
    }
    return;
  }

  const loadGen = ++videoLoadGen;
  if (hlsPlayer) {
    try { hlsPlayer.destroy(); } catch (e) { /* ignore */ }
    hlsPlayer = null;
  }
  try {
    stationVideo.pause();
    stationVideo.removeAttribute('src');
  } catch (e) { /* ignore */ }

  stationVideo.dataset.url = url;
  stationVideo.playsInline = true;
  /* Muto finché non c’è play: poi audio HLS (= canzone TV) */
  stationVideo.muted = true;
  stationVideo.volume = 0;
  hideCrtSignal();

  const alive = () => loadGen === videoLoadGen
    && state.viewMode === 'video'
    && state.power
    && !state.stopped
    && stationVideo.dataset.url === url;

  const onFail = () => {
    if (loadGen !== videoLoadGen) return;
    stopStationVideo();
    videoWell?.classList.add('no-signal');
    setCrtHud('NO SIGNAL');
  };

  const startReveal = () => {
    if (!alive()) return;
    latchVideoAudio(true);
    armCrtReveal();
  };

  stationVideo.preload = 'auto';
  stationVideo.crossOrigin = 'anonymous';
  stationVideo.dataset.cors = '1';

  if (stationVideo.canPlayType('application/vnd.apple.mpegurl')) {
    let retriedNoCors = false;
    const onNativeFail = () => {
      if (!alive()) return;
      if (!retriedNoCors && stationVideo.crossOrigin === 'anonymous') {
        retriedNoCors = true;
        stationVideo.dataset.cors = '0';
        stationVideo.removeAttribute('crossorigin');
        stationVideo.crossOrigin = null;
        stationVideo.src = url;
        stationVideo.play().then(startReveal).catch(onFail);
        return;
      }
      onFail();
    };
    stationVideo.src = url;
    stationVideo.play().then(startReveal).catch(onNativeFail);
    return;
  }
  if (window.Hls?.isSupported()) {
    /*
      Live radiovisione: stabile ma avvio rapido sul cambio canale.
      Rai mediapolis: più vicino al live edge (l’ice MP3 resta avanti).
    */
    hlsPlayer = new Hls(hlsLiveConfig(url));
    hlsPlayer.loadSource(url);
    hlsPlayer.attachMedia(stationVideo);
    hlsPlayer.on(Hls.Events.MANIFEST_PARSED, () => {
      if (!alive()) return;
      stationVideo.play().then(startReveal).catch(onFail);
    });
    let mediaRecoveries = 0;
    hlsPlayer.on(Hls.Events.ERROR, (_ev, data) => {
      if (loadGen !== videoLoadGen || !data) return;
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        try { hlsPlayer.startLoad(); } catch (e) { onFail(); }
        return;
      }
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        mediaRecoveries += 1;
        if (mediaRecoveries <= 3) {
          try { hlsPlayer.recoverMediaError(); } catch (e) { onFail(); }
          return;
        }
      }
      onFail();
    });
    return;
  }
  onFail();
}

if (stationVideo) {
  stationVideo.addEventListener('loadedmetadata', syncCrtAspect);
  stationVideo.addEventListener('loadeddata', syncCrtAspect);
  stationVideo.addEventListener('resize', syncCrtAspect);
  stationVideo.addEventListener('playing', () => {
    if (state.viewMode === 'video' && state.power && !state.stopped) {
      latchVideoAudio(true);
      armCrtReveal();
    }
  });
}

function syncVideoView() {
  if (!stationVideo || !videoPanel) return;
  if (state.viewMode !== 'video' || !state.power) {
    holdVideoUrl = '';
    stopStationVideo({ snow: false });
    stopCrtStatic();
    videoWell?.classList.remove('has-signal', 'is-paused', 'no-signal');
    setCrtHud('');
    return;
  }
  if (state.stopped) {
    holdVideoUrl = '';
    stopStationVideo({ snow: false });
    videoWell?.classList.remove('has-signal', 'no-signal');
    videoWell?.classList.add('is-paused');
    setCrtHud('PAUSE');
    return;
  }
  /* Standby TV: non ricaricare l’HLS (evita salti); tieni solo l’URL e l’audio vivo */
  if (idleStandbyActive && idleStandbyVideoHandoff) {
    const st = activeVideoStation();
    const u = stationVideoUrl(st);
    if (u) holdVideoUrl = u;
    return;
  }
  videoWell?.classList.remove('is-paused');
  let station = activeVideoStation();
  let url = stationVideoUrl(station);
  /* Non spegnere l’HLS a metà salto o tra due lock: tiene l’ultimo stream valido */
  if (!url && isTvMode()) {
    if (seekActive) {
      /* Durante lo scan: tieni ciò che sta già caricando (target o ultimo) */
      url = stationVideo.dataset.url || holdVideoUrl || '';
    } else {
      const near = nearest();
      if (near.station && stationVideoUrl(near.station) && lockOf(near.dist) > 0.12) {
        station = near.station;
        url = stationVideoUrl(near.station);
      }
    }
  }
  if (!url) {
    holdVideoUrl = '';
    stopStationVideo({ snow: false });
    videoWell?.classList.add('no-signal');
    setCrtHud('NO SIGNAL');
    hideCrtSignal();
    return;
  }
  holdVideoUrl = url;
  videoWell?.classList.remove('no-signal');
  if (!videoWell?.classList.contains('has-signal')) setCrtHud('');
  playStationVideo(url);
}

function snapToStation(station, { announce } = {}) {
  if (!station) return;
  cancelAfc();
  seekActive = false;
  if (state.band === 'fm') state.fm = station.freq;
  else state.am = station.freq;
  state.locked = state.power && !state.stopped ? station : null;
  paintDial();
  paintStation();
  if (state.power && !state.stopped) catchStation(station);
  persistFace();
  if (announce) flash(announce, true);
}

let settingsSuspendedForVideo = false;

function toggleViewMode(opts = {}) {
  const prev = state.locked || nearest().station;
  const goingTv = state.viewMode !== 'video';
  /* Il video esiste solo sulla radio Classic 70/80 */
  if (goingTv && !supportsVideoSkin()) return;
  /* Tasto video ha priorità: chiude subito le impostazioni, poi le ripristina al ritorno */
  if (goingTv) {
    if (isMonitorSettingsOpen()) {
      settingsSuspendedForVideo = true;
      openMonitorSettings(false, { preservePage: true });
    } else {
      settingsSuspendedForVideo = false;
    }
  }
  state.viewMode = goingTv ? 'video' : 'spectrum';
  rebuildDialForMode();
  /* TV: solo canali con radiovisione; RADIO: gemello audio sulla stessa frequenza */
  let match = findDialMatch(prev);
  if (!match && prev) {
    const list = stations.fm || [];
    let best = null;
    let dist = Infinity;
    for (const s of list) {
      const d = Math.abs(s.freq - prev.freq);
      if (d < dist) {
        dist = d;
        best = s;
      }
    }
    match = best;
  }
  match = match || stations.fm[0] || null;
  if (match) {
    state.band = 'fm';
    state.fm = match.freq;
    state.locked = state.power && !state.stopped ? match : null;
    if (goingTv) {
      engine.silence();
      holdVideoUrl = stationVideoUrl(match) || '';
    }
  } else {
    state.locked = null;
  }
  /* Lock già sulla frequenza giusta prima del paint → HLS subito, senza NO SIGNAL */
  paintViewMode();
  paintDial();
  if (!goingTv) {
    idleStandbyVideoHandoff = false;
    idleStandbyAudioUrl = '';
    try { unbindTvStandbyVideoPause(); } catch (e) { /* ignore */ }
    if (state.power && !state.stopped && !castUi.casting) {
      try {
        engine.start();
        if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
        muteTabletAudio(false);
        engine.setVolume(state.volume / 10);
      } catch (e) { /* ignore */ }
    }
  }
  if (state.power && !state.stopped && match) catchStation(match);
  else if (state.power && !state.stopped) settleTune();
  /* Cast attivo: in TV manda lo stream video, in RADIO l’audio. */
  if (castUi.casting && state.power && !state.stopped) {
    try { syncCastMedia(true); } catch (e) { /* ignore */ }
  }
  if (!opts.silent) flash(goingTv ? 'TV' : 'RADIO', true);
  if (!goingTv && settingsSuspendedForVideo) {
    settingsSuspendedForVideo = false;
    if (opts.restoreSettings !== false) openMonitorSettings(true, { preservePage: true });
  }
}

let lastNeedlePct = null;
let needleAnimToken = 0;

/* Stessi margini di drawScale: l’ago sta sul trattino del numero, non più avanti. */
const SCALE_VB = 1000;
const SCALE_PAD_L = 14;
const SCALE_PAD_R = 88;

function scaleMarkPct(freq, min, max) {
  const x = SCALE_PAD_L + ((freq - min) / (max - min)) * (SCALE_VB - SCALE_PAD_L - SCALE_PAD_R);
  return (x / SCALE_VB) * 100;
}

function needlePctForBand(band, skinId = radioSkinId) {
  const freq = band === 'am' ? state.am : state.fm;
  const spec = band === 'am' ? AM : FM;
  if (skinId === 'vintage50' || skinId === 'mini50') {
    const pad = skinId === 'vintage50' ? 0.8 : 2.0;
    return pad + ((freq - spec.min) / (spec.max - spec.min)) * (100 - pad * 2);
  }
  return scaleMarkPct(freq, spec.min, spec.max);
}

function setNeedlePosition(pct, { animate = false } = {}) {
  if (!dialNeedle) return;
  const pad = radioSkinId === 'vintage50' ? 0.8 : (radioSkinId === 'mini50' ? 2.0 : (SCALE_PAD_L / SCALE_VB) * 100);
  const to = clamp(pct, pad, 100 - pad);
  if (!animate || lastNeedlePct == null) {
    needleAnimToken += 1;
    dialNeedle.style.left = `${to}%`;
    if (vintageNeedle) vintageNeedle.style.left = `${to}%`;
    if (mini50Needle) mini50Needle.style.top = `${to}%`;
    lastNeedlePct = to;
    return;
  }
  const from = lastNeedlePct;
  const token = ++needleAnimToken;
  const t0 = performance.now();
  const dur = 340;
  const step = (now) => {
    if (token !== needleAnimToken) return;
    const t = Math.min(1, (now - t0) / dur);
    const e = t * t * (3 - 2 * t);
    const curPct = from + (to - from) * e;
    const needleLeft = `${curPct}%`;
    dialNeedle.style.left = needleLeft;
    if (vintageNeedle) vintageNeedle.style.left = needleLeft;
    if (mini50Needle) mini50Needle.style.top = needleLeft;
    if (t < 1) {
      requestAnimationFrame(step);
      return;
    }
    lastNeedlePct = to;
  };
  requestAnimationFrame(step);
}

function paintDial() {
  /* Un solo ago: posizione della banda attiva (animato su cambio FM/AM) */
  const animateNeedle = Boolean(paintDial._animateTune);
  setNeedlePosition(needlePctForBand(state.band), { animate: animateNeedle });
  /* Formato fisso stile Casio: allinea agli “8” fantasma sotto */
  freqFm.textContent = state.fm.toFixed(1).padStart(5, ' ');
  freqAm.textContent = String(Math.round(state.am)).padStart(4, ' ');
  bandFm.classList.toggle('is-active', state.power && state.band === 'fm');
  bandAm.classList.toggle('is-active', state.power && state.band === 'am');
  if (v50LampFm) v50LampFm.classList.toggle('is-lit', state.power && state.band === 'fm');
  if (v50LampAm) v50LampAm.classList.toggle('is-lit', state.power && state.band === 'am');
  paintV50DialWx();
  const spec = bandSpec();
  setTuneRotation(tuneAngle(), { animate: animateNeedle });
  paintDial._animateTune = false;
  tuneKnob.setAttribute('aria-valuenow', state.band === 'fm' ? state.fm.toFixed(1) : String(Math.round(state.am)));
  tuneKnob.setAttribute('aria-valuemin', String(spec.min));
  tuneKnob.setAttribute('aria-valuemax', String(spec.max));
  paintTuneIndicated();
  paintStation();
  paintFmPresetMarks();
  scheduleRemoteState();
}

function paintFmPresetMarks() {
  const host = document.getElementById('fmPresetMarks');
  if (!host) return;
  host.replaceChildren();
  const list = presets.fm || [];
  for (const item of list) {
    const freq = Number(item?.freq);
    if (!Number.isFinite(freq)) continue;
    const dot = document.createElement('i');
    dot.className = 'fm-preset-dot';
    dot.style.left = `${scaleMarkPct(freq, FM.min, FM.max)}%`;
    host.appendChild(dot);
  }
}

function paintTuneIndicated() {
  const nums = document.getElementById('tuneNums');
  if (!nums) return;
  const band = state.band;
  const freq = currentFreq();
  let best = null;
  let bestDist = Infinity;
  for (const el of nums.querySelectorAll(`.tune-lab.is-${band}[data-freq]`)) {
    el.classList.remove('is-indicated');
    const v = Number(el.dataset.freq);
    if (!Number.isFinite(v)) continue;
    const d = Math.abs(v - freq);
    if (d < bestDist) {
      bestDist = d;
      best = el;
    }
  }
  for (const el of nums.querySelectorAll(`.tune-lab.is-${band === 'fm' ? 'am' : 'fm'}[data-freq]`)) {
    el.classList.remove('is-indicated');
  }
  if (best) best.classList.add('is-indicated');
}

function tuneAngleForSkin(skinId = radioSkinId) {
  const spec = bandSpec();
  const p = clamp((currentFreq() - spec.min) / (spec.max - spec.min), 0, 1);
  if (skinId === 'vintage50') {
    /* Vintage 50: parte dal 90 (-144°) e arriva massimo all'ultima linea della scala (+150° = 106 sul display) */
    return -144 + p * 294;
  }
  if (skinId === 'mini50') {
    /* Mini Radio 50 HD: tacca centrata esattamente a 0° (ore 12) */
    return -145 + p * 290;
  }
  return -150 + p * 300;
}

function tuneAngle() {
  return tuneAngleForSkin(radioSkinId);
}

function volumeAngleForSkin(skinId = radioSkinId) {
  return skinId === 'mini50'
    ? (-140 + (state.volume / 10) * 280)
    : (-150 + (state.volume / 10) * 300);
}

let lastTuneDeg = tuneAngle();
let tuneAnimToken = 0;

function setTuneRotation(deg, { animate = false } = {}) {
  paintSonoraFace();
  const rotor = tuneSpin || tuneKnob;
  if (!rotor) return;
  if (!animate) {
    tuneAnimToken += 1;
    rotor.style.transition = 'none';
    rotor.style.transform = `rotate(${deg}deg)`;
    lastTuneDeg = deg;
    return;
  }
  const from = lastTuneDeg;
  const to = deg;
  const token = ++tuneAnimToken;
  const t0 = performance.now();
  const dur = 340;
  const step = (now) => {
    if (token !== tuneAnimToken) return;
    const t = Math.min(1, (now - t0) / dur);
    const e = t * t * (3 - 2 * t);
    const d = from + (to - from) * e;
    rotor.style.transform = `rotate(${d}deg)`;
    if (t < 1) {
      requestAnimationFrame(step);
      return;
    }
    lastTuneDeg = to;
  };
  requestAnimationFrame(step);
}

let volDegShown = -150 + (5 / 10) * 300;
let volAnim = 0;

function paintVolume(opts = {}) {
  paintSonoraFace();
  const animate = opts.animate !== false;
  const target = volumeAngleForSkin(radioSkinId);
  volKnob.setAttribute('aria-valuenow', state.volume.toFixed(1));
  if (panelZoomMode) showZoomHudVol();
  if (!animate) {
    if (volAnim) cancelAnimationFrame(volAnim);
    volAnim = 0;
    volDegShown = target;
    volSpin.style.transform = `rotate(${target}deg)`;
    return;
  }
  const from = volDegShown;
  const to = target;
  if (Math.abs(to - from) < 0.08) {
    volDegShown = to;
    volSpin.style.transform = `rotate(${to}deg)`;
    return;
  }
  if (volAnim) cancelAnimationFrame(volAnim);
  const t0 = performance.now();
  const dur = Math.min(520, 200 + Math.abs(to - from) * 1.6);
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    const e = t * t * (3 - 2 * t);
    const d = from + (to - from) * e;
    volDegShown = d;
    volSpin.style.transform = `rotate(${d}deg)`;
    if (t < 1) volAnim = requestAnimationFrame(step);
    else volAnim = 0;
  };
  volAnim = requestAnimationFrame(step);
}

function paintEq() {
  /* Bass/Treble UI rimossa: resta solo il tono nel motore audio */
}

function markActive(root, value) {
  for (const span of root.querySelectorAll('[data-v]')) {
    span.classList.toggle('is-active', span.dataset.v === value);
  }
}

function paintModes() {
  markActive(lblBand, state.band === 'am' ? 'am' : 'fm');
  markActive(lblStereo, state.stereo ? 'st' : 'mo');
  markActive(lblAuto, state.auto ? 'auto' : 'man');
  btnBand.classList.toggle('is-right', state.band === 'am');
  btnMono.classList.toggle('is-right', state.stereo);
  btnAuto.classList.toggle('is-right', !state.auto);
  if (mini50BtnFm) {
    mini50BtnFm.classList.toggle('is-down', state.band === 'fm');
    mini50BtnFm.setAttribute('aria-pressed', state.band === 'fm' ? 'true' : 'false');
  }
  if (mini50BtnAm) {
    mini50BtnAm.classList.toggle('is-down', state.band === 'am');
    mini50BtnAm.setAttribute('aria-pressed', state.band === 'am' ? 'true' : 'false');
  }
  radio.classList.toggle('band-fm', state.band === 'fm');
  radio.classList.toggle('band-am', state.band === 'am');
  radio.classList.toggle('is-stereo', Boolean(state.stereo));
  syncDialLamp();
}

function cancelAfc() {
  afcToken += 1;
  seekToken += 1;
  seekActive = false;
  window.clearTimeout(chFastSeek.holdTimer);
  chFastSeek.holdTimer = 0;
  chFastSeek.held = false;
  chFastSeek.active = false;
  if (chFastSeek.raf) {
    cancelAnimationFrame(chFastSeek.raf);
    chFastSeek.raf = 0;
  }
}

function stationAtFreq(freq) {
  const list = stations[state.band] || [];
  let best = null;
  let dist = Infinity;
  for (const s of list) {
    const d = Math.abs(s.freq - freq);
    if (d < dist) {
      dist = d;
      best = s;
    }
  }
  return best;
}

/* Salto stazione / AUTO: scan Casio sul dial (anche in TV), poi lock.
   opts.pace = 'remote' → scorrimento più lento/leggibile (telecomando). */
function seekFreqTo(target, opts = {}) {
  const spec = bandSpec();
  const to = clamp(target, spec.min, spec.max);
  const from = currentFreq();
  const dist = Math.abs(to - from);
  const fine = state.band === 'fm' ? 0.04 : 1.5;
  cancelAfc();
  const token = ++seekToken;
  const targetStation = stationAtFreq(to);
  const remotePace = opts.pace === 'remote';

  /* iPhone in standby: l’animazione non gira a schermo spento, il cambio stazione deve finire subito. */
  if (isIOS && document.visibilityState === 'hidden') {
    seekActive = false;
    if (state.band === 'fm') state.fm = targetStation ? targetStation.freq : to;
    else state.am = targetStation ? targetStation.freq : to;
    paintDial();
    if (state.power && !state.stopped && targetStation) catchStation(targetStation);
    else {
      state.locked = targetStation || null;
      paintStation();
    }
    persistFace();
    return;
  }

  /* Solo salti cortissimi: latch diretto (TV inclusa nell’animazione sotto) */
  if (dist <= fine) {
    seekActive = false;
    if (state.band === 'fm') state.fm = targetStation ? targetStation.freq : to;
    else state.am = targetStation ? targetStation.freq : to;
    paintDial();
    if (panelZoomMode) showZoomHudFreq();
    /* Audio prima del poll ICY (paintStation) */
    if (state.power && !state.stopped && targetStation) catchStation(targetStation);
    else {
      state.locked = targetStation || null;
      paintStation();
    }
    persistFace();
    return;
  }

  /* Velocità tipo scan; remote più lento così i MHz scorrono leggibili */
  const speed = remotePace
    ? (state.band === 'fm' ? 9 : 480)
    : (state.band === 'fm' ? 22 : 1200);
  const dur = clamp((dist / speed) * 1000, remotePace ? 380 : 240, remotePace ? 1600 : 1200);
  const t0 = performance.now();
  seekActive = true;
  state.locked = null;
  /* Non ripulire nome/logo a metà scan: evita salti verticali head/meteo */
  paintStereoPilot();
  paintViewAvail();
  paintModeTag();
  syncDialLamp();
  if (!isTvMode() && state.power && !state.stopped && !castUi.casting) {
    engine.setMix(0, 1);
  }

  const step = (now) => {
    /* Non toccare seekActive: un nuovo seek può essere già partito */
    if (token !== seekToken) return;
    const t = Math.min(1, (now - t0) / dur);
    /* Quasi lineare: i segmenti Casio scorrono in modo leggibile */
    const e = t < 0.85 ? t / 0.85 * 0.92 : 0.92 + (t - 0.85) / 0.15 * 0.08;
    const freq = from + (to - from) * Math.min(1, e);
    if (state.band === 'fm') state.fm = freq;
    else state.am = freq;
    paintDial();
    if (panelZoomMode) showZoomHudFreq();
    if (!isTvMode() && engine.ready && state.power && !state.stopped && !castUi.casting) {
      engine.flutter(now);
      /* Durante lo scan: apri già lo stream sotto al rumore → all’arrivo è bufferizzato */
      if (t > 0.42 && targetStation?.url && engine.currentUrl !== targetStation.url) {
        engine.play(targetStation.url);
      }
    } else if (isTvMode() && t > 0.22 && targetStation && state.power && !state.stopped) {
      /* Precarica HLS del canale target mentre il dial scorre */
      const vurl = stationVideoUrl(targetStation);
      if (vurl && stationVideo?.dataset.url !== vurl) {
        holdVideoUrl = vurl;
        playStationVideo(vurl);
      }
    }
    if (t < 1) {
      requestAnimationFrame(step);
      return;
    }
    if (token !== seekToken) return;
    seekActive = false;
    const landed = targetStation || stationAtFreq(to);
    if (state.band === 'fm') state.fm = landed ? landed.freq : to;
    else state.am = landed ? landed.freq : to;
    paintDial();
    if (state.power && !state.stopped && landed) catchStation(landed);
    else {
      state.locked = landed;
      paintStation();
      if (state.power && !state.stopped) settleTune();
    }
    persistFace();
  };
  requestAnimationFrame(step);
}

function setFreq(value, opts = {}) {
  const spec = bandSpec();
  const freq = clamp(value, spec.min, spec.max);
  if (opts.jump) {
    seekFreqTo(freq);
    if (panelZoomMode) showZoomHudFreq();
    return;
  }
  seekToken += 1;
  if (state.band === 'fm') state.fm = freq;
  else state.am = freq;
  paintDial();
  followTune(Boolean(opts.drag));
  if (panelZoomMode) showZoomHudFreq();
}

function followTune(dragging) {
  if (!state.power || state.stopped) {
    engine.silence();
    state.locked = null;
    paintStation();
    return;
  }
  if (castUi.casting) {
    muteTabletAudio(true);
    const { station, dist } = nearestSticky();
    const lock = station ? lockOf(dist) : 0;
    const next = lock > 0.72 && !remoteLeavingStation(station) ? station : null;
    const prevLocked = state.locked;
    state.locked = next;
    paintStation();
    /* Dial mentre Cast è attivo: aggiorna TV/radio se la stazione cambia */
    if (next && next !== prevLocked && state.power && !state.stopped) {
      try { syncCastMedia(true, { station: next, url: next.url }); } catch (_) { /* ignore */ }
      if (!castUi.remotePaused && next.url) feedCastSpectrum(next.url);
    }
    return;
  }
  const { station, dist } = nearestSticky();
  const lock = station ? lockOf(dist) : 0;

  /* Modalità TV: niente MP3 radio — solo lock + HLS A/V (isteresi anti stop/start) */
  if (isTvMode()) {
    window.clearTimeout(dwellTimer);
    dwellTimer = 0;
    dwellTarget = null;
    engine.silence();
    if (station && lock > 0.55 && !remoteLeavingStation(station)) {
      const prevUrl = stationVideoUrl(state.locked) || holdVideoUrl;
      const nextUrl = stationVideoUrl(station);
      state.locked = station;
      /* Aggiorna UI/video solo se cambia canale o non era in lock */
      if (prevUrl !== nextUrl || !radio.classList.contains('is-locked')) paintStation();
      else {
        paintViewAvail();
        paintModeTag();
      }
      return;
    }
    if (station && lock > 0.2 && state.locked && stationVideoUrl(state.locked) === stationVideoUrl(station)) {
      return;
    }
    if (lock < 0.18) {
      state.locked = null;
      paintStation();
    }
    return;
  }

  const loaded = station && engine.currentUrl === station.url;

  /* Pallino verde = segnale: avvia subito lo stream (soglia più bassa = ricezione più snella) */
  if (station && lock > 0.55 && !remoteLeavingStation(station)) {
    state.locked = station;
    window.clearTimeout(dwellTimer);
    dwellTimer = 0;
    dwellTarget = null;
    if (!loaded) engine.play(station.url);
    const mix = Math.max(lock, 0.9);
    engine.setMix(mix, 1 - mix);
    paintStation();
    return;
  }

  if (
    remoteLeavingStation(station)
    || !(state.locked && station && stationKeyOf(state.locked) === stationKeyOf(station) && lock > 0.28)
  ) {
    state.locked = null;
    paintStation();
  }
  if (loaded) engine.setMix(lock, 1 - lock);
  else engine.setMix(0, 1);

  /* Precarica in avvicinamento, senza riavviare il timer sulla stessa URL */
  if (dragging && station && lock > 0.22) {
    if (loaded || dwellTarget === station.url) return;
    window.clearTimeout(dwellTimer);
    dwellTarget = station.url;
    dwellTimer = window.setTimeout(() => {
      dwellTimer = 0;
      dwellTarget = null;
      if (!state.power || state.stopped || isTvMode()) return;
      if (engine.currentUrl === station.url) return;
      engine.play(station.url);
      const again = lockOf(Math.abs(station.freq - currentFreq()));
      engine.setMix(Math.max(again, 0.35), 1 - Math.max(again, 0.35));
    }, 40);
  } else {
    window.clearTimeout(dwellTimer);
    dwellTimer = 0;
    dwellTarget = null;
  }
}

function catchStation(station) {
  if (!station) return;
  if (isTvMode()) {
    engine.silence();
    state.locked = station;
    if (state.band === 'fm') state.fm = station.freq;
    else state.am = station.freq;
    holdVideoUrl = stationVideoUrl(station) || holdVideoUrl;
    paintStation();
    /* Forza subito l’HLS sul canale target (niente attesa soglia) */
    const url = stationVideoUrl(station);
    if (url && state.viewMode === 'video' && state.power && !state.stopped) {
      videoWell?.classList.remove('no-signal', 'is-paused');
      playStationVideo(url);
    }
    /* Cast TV: forza reload HLS sul receiver a ogni cambio canale (tablet/telecomando) */
    if (castUi.casting && state.power && !state.stopped) {
      try { syncCastMedia(true); } catch (_) { /* ignore */ }
    }
    return;
  }
  if (castUi.casting) {
    state.locked = station;
    engine.play(station.url);
    engine.setMix(1, 0);
    paintStation();
    try { syncCastMedia(true, { station, url: station.url }); } catch (_) { /* ignore */ }
    return;
  }
  state.locked = station;
  /* Stessa URL già aperta in scan/buffer: non riavviare, solo lock pieno */
  if (engine.currentUrl === station.url) {
    engine.play(station.url);
    engine.setMix(1, 0);
    paintStation();
    return;
  }
  engine.play(station.url);
  /* Latch subito: volume pieno al primo byte utile, senza fade lungo */
  engine.setMix(1, 0);
  paintStation();
  const arm = () => {
    if (!state.power || state.stopped) return;
    if (state.locked?.url !== station.url && engine.currentUrl !== station.url) return;
    engine.setMix(1, 0);
  };
  audio.addEventListener('playing', arm, { once: true });
  audio.addEventListener('canplay', arm, { once: true });
  audio.addEventListener('loadeddata', arm, { once: true });
}

function streamAbsolute(url) {
  return hubUrl(`/stream?u=${encodeURIComponent(url)}`);
}

/* Cast audio: SEMPRE lo stesso proxy della radio (URL assoluto).
   URL Icecast/HLS diretti sulla Default Media Receiver spesso restano su un pezzo
   ripetuto o su un flusso vecchio — non è lo stream live del tablet. */
function castStreamAbsolute(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  return `${HUB_ORIGIN}/stream?u=${encodeURIComponent(raw)}`;
}

function castContentUrl(url, opts = {}) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (opts.video) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
    } catch (e) { /* ignore */ }
  }
  return castStreamAbsolute(raw);
}

function guessCastContentType(url, isVideo = false) {
  const u = String(url || '').toLowerCase();
  if (/\.m3u8(\?|#|$)/.test(u) || u.includes('.m3u8') || u.includes('.isml') || u.includes('playlist_video') || u.includes('/playlist.')) {
    return 'application/x-mpegURL';
  }
  if (/\.mpd(\?|#|$)/.test(u)) return 'application/dash+xml';
  if (/\.(mp4|m4v)(\?|#|$)/.test(u)) return 'video/mp4';
  if (/\.(aac|m4a)(\?|#|$)/.test(u)) return 'audio/mp4';
  if (/\.mp3(\?|#|$)/.test(u)) return 'audio/mpeg';
  return isVideo ? 'application/x-mpegURL' : 'audio/mpeg';
}

/** In TV: HLS diretto; in RADIO: stesso /stream?u= della radio (proxy Worker). */
function castMediaPayload(station, streamUrl = '') {
  const st = station || {};
  const wantVideo = isTvMode();
  const enriched = withVideo(st) || st;
  const videoUrl = wantVideo ? stationVideoUrl(enriched) : '';
  if (videoUrl) {
    const url = castContentUrl(videoUrl, { video: true });
    const audioRaw = String(streamUrl || st.url || '').trim();
    return {
      url,
      contentType: guessCastContentType(url, true),
      isVideo: true,
      title: st.name || 'MyTuner',
      image: logoUrlForStation(st) || undefined,
      audioFallbackUrl: audioRaw ? castStreamAbsolute(audioRaw) : ''
    };
  }
  const raw = String(streamUrl || st.url || '').trim();
  const url = raw ? castStreamAbsolute(raw) : '';
  return {
    url,
    contentType: 'audio/mpeg',
    isVideo: false,
    title: st.name || 'MyTuner',
    image: logoUrlForStation(st) || undefined,
    audioFallbackUrl: ''
  };
}

function muteTabletAudio(on) {
  if (on) {
    audio.muted = true;
    audio.volume = 0;
    if (engine.ready) engine.setVolume(0);
  } else {
    audio.muted = false;
    audio.volume = 1;
    if (engine.ready) engine.setVolume(state.volume / 10);
  }
}

/* Dopo Cast OFF: stessa stazione che stava sulle Google Home */
function resumeTabletAfterCast() {
  castUi.contentUrl = '';
  castUi.loading = false;
  castUi.remotePaused = false;
  castUi.suppressCarPauseUntil = 0;
  try { engine.stopCastSpectrum(); } catch (e) { /* ignore */ }
  castUi.loadSeq += 1;
  clearCastSpecDelay();
  castSpecDelay.wasCasting = false;
  /* Unmute immediato — prima di qualsiasi await sulla cassa */
  muteTabletAudio(false);
  try {
    audio.muted = false;
    audio.volume = 1;
  } catch (e) { /* ignore */ }
  /* Non clearIosBackgroundAudio qui: su Android spegneva lo stream al rientro Cast */
  if (isIOS) {
    try { leaveIosBackgroundAudio(); } catch (e) { /* ignore */ }
  }
  if (!state.power || state.stopped) {
    castUi.aired = null;
    updateMediaSession();
    return;
  }
  engine.start();
  armMediaPlaybackSession();
  if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
  try { engine.setMix(1, 0); } catch (e) { /* ignore */ }
  engine.setVolume(state.volume / 10);
  engine.setTone(state.bass, state.treble);
  const station = resolveAiredStation() || state.locked || nearest().station;
  castUi.aired = null;
  if (station?.url) {
    if (station.band === 'am' || station.band === 'fm') state.band = station.band;
    if (Number.isFinite(Number(station.freq))) {
      if (state.band === 'fm') state.fm = Number(station.freq);
      else state.am = Number(station.freq);
    }
    state.locked = station;
    state.stopped = false;
    radio?.classList.remove('is-stopped');
    paintTransport();
    paintDial();
    paintStation();
    try { catchStation(station); } catch (e) {
      try { engine.play(station.url); } catch (e2) { /* ignore */ }
    }
  } else {
    settleTune();
  }
  updateMediaSession();
}

function setCastVolume(unit) {
  if (!castUi.casting) return;
  const v = clamp(unit, 0, 1);
  if (castUi.native) {
    try { window.MyTunerNative?.castSetVolume?.(v); } catch (e) { /* ignore */ }
    return;
  }
  try {
    cast.framework.CastContext.getInstance().getCurrentSession()?.setVolume(v);
  } catch (e) { /* ignore */ }
}

function paintDialCastIco() {
  const lit = Boolean(castUi.casting);
  const ico = document.getElementById('dialCastIco');
  if (ico) {
    ico.classList.toggle('is-lit', lit);
    ico.setAttribute('aria-pressed', String(lit));
    ico.title = lit ? 'Cast collegato' : 'Cast';
    ico.setAttribute('aria-label', lit ? 'Cast collegato alle casse' : 'Cast');
  }
  const v50 = document.getElementById('v50CastLamp');
  if (v50) v50.classList.toggle('is-lit', lit);
}

function paintCast() {
  if (!btnCast) return;
  /* Su iOS il Web Sender Cast non esiste: il tasto resta utilizzabile per il messaggio */
  const ready = castUi.ready || isIOS;
  const active = castUi.casting || castUi.pending || castUi.arming || castUi.pickerOpen;
  btnCast.classList.toggle('is-ready', ready);
  btnCast.classList.toggle('is-lit', active);
  btnCast.classList.toggle('is-ios-cast', isIOS);
  btnCast.setAttribute('aria-pressed', String(active));
  if (lblCast) {
    lblCast.textContent = active ? 'CAST ON' : 'CAST';
    lblCast.classList.toggle('is-active', active);
  }
  paintDialCastIco();
}

function initCast() {
  if (!window.cast?.framework || !window.chrome?.cast) return;
  try {
    const context = cast.framework.CastContext.getInstance();
    context.setOptions({
      receiverApplicationId: chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
      autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED
    });
    context.addEventListener(cast.framework.CastContextEventType.CAST_STATE_CHANGED, (event) => {
      const connected = event.castState === cast.framework.CastState.CONNECTED;
      const wasCasting = castUi.casting;
      castUi.casting = connected;
      if (connected) {
        castUi.pending = false;
        paintCast();
        armCastLocalSpectrum();
        /* Auto-join / sessione già aperta: carica senza aspettare toggle */
        if (!castUi.loading) syncCastMedia(true);
      } else {
        castUi.pending = false;
        paintCast();
        if (wasCasting) resumeTabletAfterCast();
      }
    });
    castUi.ready = true;
    castUi.casting = context.getCurrentSession() != null;
    castUi.pending = false;
    paintCast();
  } catch (e) {
    castUi.ready = false;
    paintCast();
  }
}

function buildWebCastLoadRequest(payload) {
  const mediaInfo = new chrome.cast.media.MediaInfo(payload.url, payload.contentType || 'audio/mpeg');
  mediaInfo.streamType = chrome.cast.media.StreamType.LIVE;
  if (payload.isVideo) {
    mediaInfo.metadata = new chrome.cast.media.GenericMediaMetadata();
    mediaInfo.metadata.metadataType = chrome.cast.media.MetadataType.GENERIC;
    mediaInfo.metadata.title = payload.title || 'MyTuner';
    mediaInfo.metadata.subtitle = 'MyTuner TV';
  } else {
    mediaInfo.metadata = new chrome.cast.media.MusicTrackMediaMetadata();
    mediaInfo.metadata.title = payload.title || 'MyTuner';
    mediaInfo.metadata.artist = 'MyTuner';
  }
  return new chrome.cast.media.LoadRequest(mediaInfo);
}

function castContentKey(station, payload) {
  const who = stationKeyOf(station) || station?.name || station?.url || '';
  return `${payload.isVideo ? 'v' : 'a'}|${who}|${payload.url || ''}`;
}

async function syncNativeCastMedia(force = false, opts = {}) {
  if (!castUi.native || !castUi.casting || !state.power || state.stopped) return;
  const station = opts.station || state.locked || nearest().station;
  if (!station) {
    flash('NO SIGNAL', true);
    return;
  }
  const streamUrl = opts.url || station.url || '';
  const payload = castMediaPayload(station, streamUrl);
  if (!payload.url) {
    flash('NO SIGNAL', true);
    return;
  }
  const contentKey = castContentKey(station, payload);
  /* Stesso contenuto già sul receiver / già in load: non rilanciare */
  if (castUi.contentUrl === contentKey || (castUi.loading && castUi.pendingKey === contentKey)) {
    rememberCastAir(station, streamUrl);
    muteTabletAudio(true);
    setCastVolume(state.volume / 10);
    return;
  }
  if (castUi.loading && !force) return;
  rememberCastAir(station, streamUrl);
  const seq = ++castUi.loadSeq;
  castUi.loading = true;
  castUi.pendingKey = contentKey;
  try {
    muteTabletAudio(true);
    await window.MyTunerNative.castLoadMedia({
      url: payload.url,
      title: payload.title,
      contentType: payload.contentType || 'audio/mpeg',
      mediaKind: payload.isVideo ? 'video' : 'audio',
      image: payload.image
    });
    if (seq !== castUi.loadSeq) return;
    castUi.contentUrl = contentKey;
    castUi.pendingKey = '';
    setCastVolume(state.volume / 10);
    flash(payload.isVideo ? `CAST TV  ${station.name}` : `CAST  ${station.name}`, true);
  } catch (e) {
    if (seq !== castUi.loadSeq) return;
    /* Video Cast fallito → prova audio della stessa stazione (sempre via proxy). */
    if (payload.isVideo && payload.audioFallbackUrl) {
      try {
        await window.MyTunerNative.castLoadMedia({
          url: payload.audioFallbackUrl,
          title: payload.title,
          contentType: 'audio/mpeg',
          mediaKind: 'audio',
          image: payload.image
        });
        if (seq !== castUi.loadSeq) return;
        castUi.contentUrl = castContentKey(station, { isVideo: false, url: payload.audioFallbackUrl });
        rememberCastAir(station, streamUrl || station.url);
        muteTabletAudio(true);
        setCastVolume(state.volume / 10);
        flash(`CAST AUDIO  ${station.name}`, true);
        return;
      } catch (eVid) { /* fall through */ }
    }
    flash('CAST FAIL', true);
  } finally {
    if (seq === castUi.loadSeq) castUi.loading = false;
  }
}

async function syncCastMedia(force = false, opts = {}) {
  if (castUi.native) {
    await syncNativeCastMedia(force, opts);
    return;
  }
  const session = window.cast?.framework?.CastContext?.getInstance()?.getCurrentSession?.();
  if (!session || !state.power || state.stopped) return;
  const station = opts.station || state.locked || nearest().station;
  if (!station) {
    flash('NO SIGNAL', true);
    return;
  }
  const streamUrl = opts.url || station.url || '';
  const payload = castMediaPayload(station, streamUrl);
  if (!payload.url) {
    flash('NO SIGNAL', true);
    return;
  }
  const contentKey = castContentKey(station, payload);
  /* Stesso contenuto già sul receiver / già in load: non rilanciare */
  if ((castUi.contentUrl === contentKey && session.getMediaSession())
    || (castUi.loading && castUi.pendingKey === contentKey)) {
    rememberCastAir(station, streamUrl);
    muteTabletAudio(true);
    setCastVolume(state.volume / 10);
    return;
  }
  if (castUi.loading && !force) return;
  rememberCastAir(station, streamUrl);
  const seq = ++castUi.loadSeq;
  castUi.loading = true;
  castUi.pendingKey = contentKey;
  try {
    const loading = session.loadMedia(buildWebCastLoadRequest(payload));
    muteTabletAudio(true);
    await loading;
    if (seq !== castUi.loadSeq) return;
    castUi.contentUrl = contentKey;
    castUi.pendingKey = '';
    setCastVolume(state.volume / 10);
    flash(payload.isVideo ? `CAST TV  ${station.name}` : `CAST  ${station.name}`, true);
  } catch (e) {
    if (seq !== castUi.loadSeq) return;
    /* Video Cast fallito → prova audio stesso proxy della radio. */
    if (payload.isVideo && payload.audioFallbackUrl) {
      try {
        const audioPayload = {
          url: payload.audioFallbackUrl,
          contentType: 'audio/mpeg',
          isVideo: false,
          title: payload.title
        };
        await session.loadMedia(buildWebCastLoadRequest(audioPayload));
        if (seq !== castUi.loadSeq) return;
        castUi.contentUrl = castContentKey(station, { isVideo: false, url: payload.audioFallbackUrl });
        rememberCastAir(station, streamUrl || station.url);
        muteTabletAudio(true);
        setCastVolume(state.volume / 10);
        flash(`CAST AUDIO  ${station.name}`, true);
        return;
      } catch (eVid) { /* fall through */ }
    }
    flash('CAST FAIL', true);
  } finally {
    if (seq === castUi.loadSeq) castUi.loading = false;
  }
}

function showCastRemoteGate(on) {
  const gate = document.getElementById('castRemoteGate');
  if (!gate) return;
  gate.classList.toggle('is-hidden', !on);
  castUi.arming = Boolean(on) && !castUi.casting && !castUi.pending;
  paintCast();
  try { if (typeof publishRemoteState === 'function') publishRemoteState(); } catch (e) { /* ignore */ }
}

function isCastPickerOpen() {
  const panel = document.getElementById('monitorCast');
  return Boolean(panel && !panel.classList.contains('is-hidden'));
}

function paintCastFocus() {
  const list = document.getElementById('monitorCastList');
  if (!list) return;
  const buttons = [...list.querySelectorAll('.monitor-cast-item')];
  if (!buttons.length) return;
  castUi.focus = ((castUi.focus % buttons.length) + buttons.length) % buttons.length;
  buttons.forEach((btn, i) => {
    const on = i === castUi.focus;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
    if (on) {
      try { btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
    }
  });
}

function castRoutesHtml(visible, focus = 0) {
  return visible.map((r, i) => {
    const name = String(r?.name || 'Cast').replace(/[<>&"]/g, '');
    let sub = 'Chromecast';
    if (r?.folder) sub = String(r.description || (r.back ? 'Indietro' : 'Altre casse'));
    else if (r?.connecting) sub = 'Connessione…';
    else if (r?.selected) sub = 'Selezionato';
    else if (r?.group) sub = 'Gruppo';
    else if (r?.description) sub = String(r.description);
    const subSafe = String(sub).replace(/[<>&"]/g, '');
    const sel = i === focus ? ' is-selected' : '';
    const folder = r?.folder ? ' is-folder' : '';
    const primary = !r?.folder && castRoutePrimaryRank(r) >= 0 ? ' is-primary' : '';
    const isTv = !r?.folder && castRouteIsTv(r);
    const tv = isTv ? ' is-tv' : '';
    const ico = r?.folder ? CAST_LIST_SVG : (isTv ? CAST_TV_SVG : CAST_SPEAKER_SVG);
    const label = isTv && /^android\b/i.test(name) ? 'Android TV' : name;
    const labelSafe = String(label).replace(/[<>&"]/g, '');
    const subShow = isTv && !r?.connecting && !r?.selected
      ? 'TV'
      : subSafe;
    return `<button type="button" class="monitor-cast-item${sel}${folder}${primary}${tv}" data-cast-id="${String(r.id || '').replace(/"/g, '')}" data-cast-folder="${r?.more ? 'more' : (r?.back ? 'back' : '')}" role="option" aria-selected="${i === focus ? 'true' : 'false'}">
      <span class="monitor-cast-ico">${ico}</span>
      <span class="monitor-cast-meta">
        <span class="monitor-cast-name">${labelSafe}</span>
        <span class="monitor-cast-sub">${subShow}</span>
      </span>
    </button>`;
  }).join('');
}

function paintCastRoutes(routes) {
  if (Array.isArray(routes)) castUi.allRoutes = routes;
  if (!castUi.allRoutes.length) castUi.listMode = 'main';
  const visible = castVisibleItems();
  castUi.routes = visible;
  const list = document.getElementById('monitorCastList');
  const empty = document.getElementById('monitorCastEmpty');
  paintCastListTitle();
  if (!list) return;
  if (!visible.length) {
    list.innerHTML = '';
    empty?.classList.remove('is-hidden');
    if (empty) empty.textContent = 'Cerca dispositivi…';
    scheduleRemoteState();
    return;
  }
  empty?.classList.add('is-hidden');
  if (castUi.focus >= visible.length) castUi.focus = 0;
  list.innerHTML = castRoutesHtml(visible, castUi.focus);
  paintCastFocus();
  scheduleRemoteState();
}

async function refreshCastRoutes() {
  if (!castUi.native) return;
  try {
    const res = await window.MyTunerNative.castListRoutes();
    paintCastRoutes(res?.routes || []);
  } catch (e) {
    paintCastRoutes([]);
  }
}

/* Rilegge le casse che Android ha già trovato, senza tornare alla prima pagina. */
async function reloadCastList() {
  if (!castUi.native) return;
  const page = castUi.listMode;
  try { await window.MyTunerNative.castStopScan(); } catch (e) { /* ignore */ }
  try {
    const res = await window.MyTunerNative.castStartScan();
    if (Array.isArray(res?.routes) && res.routes.length) paintCastRoutes(res.routes);
  } catch (e) { /* la lista in vista resta */ }
  castUi.listMode = page;
  paintCastRoutes();
  window.setTimeout(() => {
    if (!isCastPickerOpen()) return;
    const stay = castUi.listMode;
    window.MyTunerNative.castListRoutes().then((res) => {
      if (Array.isArray(res?.routes) && res.routes.length) paintCastRoutes(res.routes);
      castUi.listMode = stay;
      paintCastRoutes();
    }).catch(() => {});
  }, 800);
}

function warmCastDiscovery() {
  if (!castUi.native) return;
  try {
    window.MyTunerNative?.castStartScan?.().then((res) => {
      if (Array.isArray(res?.routes)) {
        castUi.allRoutes = res.routes;
        if (isCastPickerOpen()) paintCastRoutes(res.routes);
      }
    }).catch(() => {});
  } catch (e) { /* ignore */ }
}

function resetCastUiAfterEnd() {
  castUi.casting = false;
  castUi.pending = false;
  castUi.arming = false;
  castUi.loading = false;
  castUi.pendingKey = '';
  castUi.contentUrl = '';
  castUi.remotePaused = false;
  castUi.suppressCarPauseUntil = 0;
  castUi.loadSeq += 1;
  castUi.pickerOpen = false;
  castUi.listMode = 'main';
  castUi.focus = 0;
  castUi.endedAt = performance.now();
  const panel = document.getElementById('monitorCast');
  panel?.classList.add('is-hidden');
  try { window.MyTunerNative?.castStopScan?.(); } catch (e) { /* ignore */ }
  /* Subito dopo lo stacco riparti lo scan in background: al prossimo CAST la lista è pronta. */
  window.setTimeout(warmCastDiscovery, 180);
  paintCast();
}

function openCastPicker(on) {
  const panel = document.getElementById('monitorCast');
  if (!panel) return;
  if (on) {
    try { openMonitorSettings(false); } catch (e) { /* ignore */ }
    showCastRemoteGate(false);
    panel.classList.remove('is-hidden');
    castUi.pickerOpen = true;
    castUi.arming = true;
    castUi.endedAt = 0;
    castUi.listMode = 'main';
    castUi.focus = 0;
    paintCast();
    paintCastRoutes(castUi.allRoutes);
    window.MyTunerNative?.castStartScan?.().then((res) => {
      if (res?.routes) paintCastRoutes(res.routes);
      else refreshCastRoutes();
    }).catch(() => refreshCastRoutes());
    window.setTimeout(() => {
      if (isCastPickerOpen()) refreshCastRoutes();
    }, 450);
  } else {
    panel.classList.add('is-hidden');
    castUi.pickerOpen = false;
    if (!castUi.pending && !castUi.casting) castUi.arming = false;
    try { window.MyTunerNative?.castStopScan?.(); } catch (e) { /* ignore */ }
    paintCast();
  }
  scheduleRemoteState();
}

function castPickerNav(dir) {
  if (!isCastPickerOpen()) return;
  const n = castUi.routes.length;
  if (n <= 0) return;
  const d = String(dir || '').toLowerCase();
  const step = (d === 'down' || d === 'right' || d === '1' || d === '+') ? 1 : -1;
  castUi.focus = (castUi.focus + step + n) % n;
  paintCastFocus();
  scheduleRemoteState();
}

function castPickerOpenFolder(kind) {
  if (kind === 'more') {
    castUi.listMode = 'more';
    castUi.focus = 0;
    paintCastRoutes();
    return true;
  }
  if (kind === 'back') {
    castUi.listMode = 'main';
    castUi.focus = 0;
    paintCastRoutes();
    return true;
  }
  return false;
}

function castHasMorePage() {
  return splitCastRoutes(castUi.allRoutes).rest.length > 0;
}

function castNeighbor(dir) {
  if (dir === 'forward') {
    if (castUi.listMode === 'main' && castHasMorePage()) return 'more';
    return null;
  }
  if (dir === 'back') {
    if (castUi.listMode === 'more') return 'main';
    if (castUi.listMode === 'main') return '__close__';
    return null;
  }
  return null;
}

let castSwipeLock = false;

/* Swipe Cast: come le impostazioni, avanti verso Gruppi casse e indietro verso CAST / chiusura. */
(function bindCastSwipeNav() {
  const panel = document.getElementById('monitorCast');
  const stage = document.getElementById('monitorCastStage');
  const list = document.getElementById('monitorCastList');
  const peek = document.getElementById('monitorCastListPeek');
  if (!panel || !stage || !list || !peek) return;
  const SNAP = 0.28;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastT = 0;
  let tracking = false;
  let axis = null;
  let dragging = false;
  let dir = null;
  let peekMode = null;
  let width = 1;
  let snapTimer = 0;

  function clearInline(el) {
    if (!el) return;
    el.style.transition = '';
    el.style.transform = '';
  }

  function stopDragVisual() {
    panel.classList.remove('is-finger-drag', 'is-finger-snap');
    clearInline(list);
    clearInline(peek);
    clearInline(panel);
    peek.innerHTML = '';
    peekMode = null;
    dir = null;
    dragging = false;
  }

  function fillPeek(mode) {
    const prev = castUi.listMode;
    castUi.listMode = mode;
    const items = castVisibleItems();
    castUi.listMode = prev;
    peek.innerHTML = castRoutesHtml(items, 0);
  }

  function beginPeek(nextDir) {
    const next = castNeighbor(nextDir);
    if (!next) return false;
    dir = nextDir;
    width = Math.max(1, stage.getBoundingClientRect().width || panel.getBoundingClientRect().width || 1);
    panel.classList.add('is-finger-drag');
    if (next === '__close__') {
      peekMode = '__close__';
      panel.style.transition = 'none';
      panel.style.transform = 'translate3d(0,0,0)';
      return true;
    }
    peekMode = next;
    fillPeek(next);
    clearInline(list);
    clearInline(peek);
    peek.style.transform = nextDir === 'forward'
      ? `translate3d(${width}px,0,0)`
      : `translate3d(${-width}px,0,0)`;
    list.style.transform = 'translate3d(0,0,0)';
    return true;
  }

  function applyDrag(dx) {
    if (!dir) return;
    if (peekMode === '__close__') {
      const clamped = Math.max(0, Math.min(width, dx));
      panel.style.transform = `translate3d(${clamped}px,0,0)`;
      return;
    }
    const clamped = dir === 'forward'
      ? Math.max(-width, Math.min(0, dx))
      : Math.max(0, Math.min(width, dx));
    list.style.transform = `translate3d(${clamped}px,0,0)`;
    peek.style.transform = dir === 'forward'
      ? `translate3d(${width + clamped}px,0,0)`
      : `translate3d(${-width + clamped}px,0,0)`;
  }

  function finishDrag(commit, dx, velocity) {
    if (!dragging || !dir) {
      stopDragVisual();
      castSwipeLock = false;
      return;
    }
    if (peekMode === '__close__') {
      const progress = Math.abs(dx) / width;
      const fast = Math.abs(velocity) > 0.55;
      const shouldCommit = commit && (progress >= SNAP || (fast && progress > 0.08));
      panel.classList.remove('is-finger-drag');
      panel.classList.add('is-finger-snap');
      panel.style.transition = 'transform 0.28s cubic-bezier(0.32, 0.72, 0, 1)';
      panel.style.transform = shouldCommit
        ? 'translate3d(100%,0,0)'
        : 'translate3d(0,0,0)';
      window.clearTimeout(snapTimer);
      snapTimer = window.setTimeout(() => {
        panel.classList.remove('is-finger-snap');
        panel.style.transition = '';
        panel.style.transform = '';
        stopDragVisual();
        castSwipeLock = false;
        if (shouldCommit) openCastPicker(false);
      }, 290);
      return;
    }
    const progress = Math.abs(dx) / width;
    const fast = Math.abs(velocity) > 0.85;
    const shouldCommit = commit && (progress >= 0.38 || (fast && progress >= 0.22));
    const goMode = peekMode;
    panel.classList.remove('is-finger-drag');
    panel.classList.add('is-finger-snap');
    list.style.transition = 'transform 0.28s cubic-bezier(0.32, 0.72, 0, 1)';
    peek.style.transition = 'transform 0.28s cubic-bezier(0.32, 0.72, 0, 1)';
    if (shouldCommit) {
      list.style.transform = dir === 'forward'
        ? 'translate3d(-100%,0,0)'
        : 'translate3d(100%,0,0)';
      peek.style.transform = 'translate3d(0,0,0)';
    } else {
      list.style.transform = 'translate3d(0,0,0)';
      peek.style.transform = dir === 'forward'
        ? 'translate3d(100%,0,0)'
        : 'translate3d(-100%,0,0)';
    }
    window.clearTimeout(snapTimer);
    snapTimer = window.setTimeout(() => {
      const commitNow = shouldCommit;
      const mode = goMode;
      stopDragVisual();
      castSwipeLock = false;
      if (commitNow && (mode === 'more' || mode === 'main')) {
        castPickerOpenFolder(mode === 'more' ? 'more' : 'back');
      }
    }, 290);
  }

  function onStart(clientX, clientY) {
    if (!isCastPickerOpen() || castSwipeLock) return;
    tracking = true;
    axis = null;
    dragging = false;
    startX = clientX;
    startY = clientY;
    lastX = clientX;
    lastT = performance.now();
  }

  function onMove(clientX, clientY) {
    if (!tracking) return;
    const dx = clientX - startX;
    const dy = clientY - startY;
    if (!axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) >= 10 && Math.abs(dx) >= Math.abs(dy) * 0.75) axis = 'x';
      else if (Math.abs(dy) > Math.abs(dx) * 1.15) axis = 'y';
      else axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (axis === 'y') {
        tracking = false;
        return;
      }
    }
    if (axis !== 'x') return;
    lastX = clientX;
    lastT = performance.now();
    if (!dragging) {
      const want = dx < 0 ? 'forward' : 'back';
      if (!beginPeek(want)) {
        tracking = false;
        return;
      }
      dragging = true;
      castSwipeLock = true;
    }
    applyDrag(dx);
  }

  function onEnd(clientX) {
    if (!tracking) return;
    tracking = false;
    if (!dragging) {
      stopDragVisual();
      castSwipeLock = false;
      return;
    }
    const dx = clientX - startX;
    const dt = Math.max(1, performance.now() - lastT);
    const velocity = (clientX - lastX) / dt;
    finishDrag(true, dx, velocity);
  }

  function onCancel() {
    if (!tracking && !dragging) return;
    tracking = false;
    if (dragging) finishDrag(false, 0, 0);
    else {
      stopDragVisual();
      castSwipeLock = false;
    }
  }

  panel.addEventListener('touchstart', (event) => {
    if (event.target.closest?.('.monitor-cast-refresh, .monitor-settings-close')) return;
    const t = event.touches?.[0];
    if (!t) return;
    onStart(t.clientX, t.clientY);
  }, { passive: true });

  panel.addEventListener('touchmove', (event) => {
    if (!tracking) return;
    const t = event.touches?.[0];
    if (!t) return;
    if (axis === 'x' || (!axis && Math.abs(t.clientX - startX) > Math.abs(t.clientY - startY))) {
      try { event.preventDefault(); } catch (e) { /* ignore */ }
    }
    onMove(t.clientX, t.clientY);
  }, { passive: false });

  panel.addEventListener('touchend', (event) => {
    const t = event.changedTouches?.[0];
    onEnd(t?.clientX ?? startX);
  }, { passive: true });

  panel.addEventListener('touchcancel', () => onCancel(), { passive: true });
})();

async function castPickerEnter() {
  if (!isCastPickerOpen()) return;
  const route = castUi.routes[castUi.focus];
  if (!route?.id) {
    flash('NO DEVICE', true);
    return;
  }
  if (route.folder || route.more || route.back) {
    castPickerOpenFolder(route.more ? 'more' : 'back');
    return;
  }
  await castPickerSelectRoute(route);
}

async function castPickerSelectById(id) {
  const want = String(id || '');
  if (!want) {
    flash('NO DEVICE', true);
    return;
  }
  if (!isCastPickerOpen()) openCastPicker(true);
  if (want === '__cast_more__') {
    castPickerOpenFolder('more');
    return;
  }
  if (want === '__cast_back__') {
    castPickerOpenFolder('back');
    return;
  }
  /* Cerca anche nelle casse nascoste sotto «Gruppi casse». */
  let idx = castUi.routes.findIndex((r) => String(r?.id || '') === want);
  if (idx < 0) {
    const buried = castUi.allRoutes.find((r) => String(r?.id || '') === want);
    if (buried) {
      castUi.listMode = castRoutePrimaryRank(buried) >= 0 ? 'main' : 'more';
      paintCastRoutes();
      idx = castUi.routes.findIndex((r) => String(r?.id || '') === want);
    }
  }
  if (idx < 0) {
    flash('NO DEVICE', true);
    scheduleRemoteState();
    return;
  }
  castUi.focus = idx;
  paintCastFocus();
  await castPickerSelectRoute(castUi.routes[idx]);
}

async function castPickerSelectRoute(route) {
  if (!route?.id) {
    flash('NO DEVICE', true);
    return;
  }
  castUi.pending = true;
  castUi.arming = false;
  paintCast();
  scheduleRemoteState();
  flash(`CAST  ${route.name || ''}`, true);
  try {
    await window.MyTunerNative.castSelectRoute(route.id);
  } catch (e) {
    castUi.pending = false;
    paintCast();
    flash('CAST FAIL', true);
    scheduleRemoteState();
  }
}

function openCastFromRemote() {
  if (isIOS) {
    flash('CAST SOLO ANDROID', true);
    return;
  }
  /* APK nativo: lista custom nello schermo destro */
  if (castUi.native && castUi.ready) {
    toggleCast();
    return;
  }
  /* Web Chrome: requestSession() richiede gesto utente sul tablet */
  if (!castUi.ready) {
    flash('APRI IN CHROME', true);
    return;
  }
  if (castUi.casting || castUi.pending) {
    showCastRemoteGate(false);
    toggleCast();
    return;
  }
  if (!state.power || state.stopped) {
    flash('ACCENDI RADIO', true);
    return;
  }
  if (!state.locked && !nearest().station) {
    flash('NO SIGNAL', true);
    return;
  }
  showCastRemoteGate(true);
  flash('TOCCA CAST', true);
}

async function toggleNativeCast() {
  /* Secondo CAST: spegni se in cast, oppure chiudi lista */
  if (castUi.casting || (castUi.pending && !isCastPickerOpen() && !castUi.pickerOpen)) {
    showCastRemoteGate(false);
    resetCastUiAfterEnd();
    /* Tablet SUBITO; endSession cassa in background (niente await) */
    resumeTabletAfterCast();
    flash('CAST OFF', true);
    scheduleRemoteState();
    try { window.MyTunerNative.castEndSession(); } catch (e) { /* ignore */ }
    return;
  }
  /* Dopo lo stacco il pannello può restare “aperto” a vuoto: non chiuderlo al primo tap. */
  const justEnded = castUi.endedAt > 0 && (performance.now() - castUi.endedAt) < 1600;
  if (isCastPickerOpen() && !justEnded) {
    openCastPicker(false);
    castUi.pending = false;
    flash('CAST', true);
    return;
  }
  if (!state.power || state.stopped) {
    castUi.arming = false;
    showCastRemoteGate(false);
    paintCast();
    flash('ACCENDI RADIO', true);
    return;
  }
  if (!state.locked && !castUi.aired?.url && !nearest().station) {
    castUi.arming = false;
    showCastRemoteGate(false);
    paintCast();
    flash('NO SIGNAL', true);
    return;
  }
  openCastPicker(true);
  flash('CAST', true);
}

async function toggleCast() {
  /* Google: Cast Web Sender non supportato su iOS (Safari né Chrome iOS) */
  if (isIOS) {
    flash('CAST SOLO ANDROID', true);
    showCastRemoteGate(false);
    return;
  }
  const now = performance.now();
  if (now < castUi.toggleLockUntil) return;
  castUi.toggleLockUntil = now + 380;
  if (castUi.native && castUi.ready) {
    await toggleNativeCast();
    return;
  }
  if (!castUi.ready) {
    flash('APRI IN CHROME', true);
    showCastRemoteGate(false);
    return;
  }
  const context = cast.framework.CastContext.getInstance();
  if (castUi.casting || castUi.pending) {
    /* Secondo tocco / annulla: audio tablet subito, poi stacca cassa */
    castUi.pending = false;
    castUi.arming = false;
    castUi.contentUrl = '';
    castUi.loadSeq += 1;
    castUi.loading = false;
    const was = castUi.casting;
    castUi.casting = false;
    showCastRemoteGate(false);
    paintCast();
    if (was) resumeTabletAfterCast();
    else muteTabletAudio(false);
    flash('CAST OFF', true);
    try {
      context.getCurrentSession()?.getMediaSession()?.stop(null, () => {}, () => {});
    } catch (e) { /* ignore */ }
    try { context.endCurrentSession(true); } catch (e) { /* ignore */ }
    return;
  }
  if (!state.power || state.stopped) {
    castUi.arming = false;
    showCastRemoteGate(false);
    paintCast();
    flash('ACCENDI RADIO', true);
    return;
  }
  if (!state.locked && !nearest().station) {
    castUi.arming = false;
    showCastRemoteGate(false);
    paintCast();
    flash('NO SIGNAL', true);
    return;
  }
  /* Tasto già premuto durante la scelta casse */
  castUi.arming = false;
  castUi.pending = true;
  showCastRemoteGate(false);
  paintCast();
  try { if (typeof publishRemoteState === 'function') publishRemoteState(); } catch (e) { /* ignore */ }
  try {
    await context.requestSession();
    if (!context.getCurrentSession()) {
      castUi.pending = false;
      castUi.arming = false;
      paintCast();
      flash('NO DEVICE', true);
      return;
    }
    castUi.casting = true;
    castUi.pending = false;
    castUi.arming = false;
    paintCast();
    armCastLocalSpectrum();
    /* Come prima: load esplicito dopo la sessione (affidabile + veloce) */
    await syncCastMedia(true);
    armCastLocalSpectrum();
  } catch (e) {
    castUi.pending = false;
    castUi.arming = false;
    castUi.casting = false;
    paintCast();
    flash('NO DEVICE', true);
  }
}

/* Telecomando: ogni scatto del rullo = stazione successiva (mai micro-step 0.1 che
   lo settle risucchia sulla stessa). Catena lunga per giri lenti. */
const REMOTE_TUNE_CHAIN_MS = 4500;
const REMOTE_TUNE_LATCH_MS = 220;

function remoteTuneStep(dir) {
  if (!state.power) setPower(true);
  if (state.stopped) toggleStop();
  const sign = dir < 0 ? -1 : 1;
  const now = performance.now();
  const chain = remoteTuneTarget
    && remoteTuneTarget.band === state.band
    && now - remoteTuneTarget.at < REMOTE_TUNE_CHAIN_MS;
  const locked = state.locked;
  const baseFreq = chain
    ? Number(remoteTuneTarget.station.freq)
    : Number(locked?.freq ?? currentFreq());
  const next = nextStationFromFreq(sign, baseFreq);
  if (!next) return;
  if (locked && stationKeyOf(next) === stationKeyOf(locked) && !chain) {
    /* Già agganciati: salta comunque alla successiva nel senso di marcia */
    const again = nextStationFromFreq(sign, Number(next.freq));
    if (!again || stationKeyOf(again) === stationKeyOf(next)) return;
    return remoteTuneStepApply(sign, again, now);
  }
  remoteTuneStepApply(sign, next, now);
}

function remoteTuneStepApply(sign, next, now) {
  cancelAfc();
  const left = state.locked || remoteTuneTarget?.station;
  if (left && stationKeyOf(left) !== stationKeyOf(next)) {
    remoteTuneLeave = {
      key: stationKeyOf(left),
      sign,
      origin: Number(left.freq),
      travel: 0
    };
  } else {
    remoteTuneLeave = null;
  }
  window.clearTimeout(dwellTimer);
  dwellTimer = 0;
  dwellTarget = null;
  remoteTuneTarget = { band: state.band, station: next, at: now || performance.now() };

  /* Frequenza progressiva sul dial (niente salto); all’arrivo catchStation */
  window.clearTimeout(remoteTuneSettleTimer);
  remoteTuneSettleTimer = 0;
  state.locked = null;
  paintStation();
  seekFreqTo(next.freq, { pace: 'remote' });
  /* Al termine dello scroll, sblocca leave e aggiorna catena */
  window.clearTimeout(remoteTuneSettleTimer);
  remoteTuneSettleTimer = window.setTimeout(() => {
    remoteTuneSettleTimer = 0;
    if (!remoteTuneTarget || stationKeyOf(remoteTuneTarget.station) !== stationKeyOf(next)) return;
    remoteTuneLeave = null;
    remoteTuneTarget.at = performance.now();
  }, 1700);
}

/*
  Rullo continuo del telecomando: ogni grado sposta la frequenza (come il dial a mano).
  Al rilascio: stazione dentro la finestra di ricezione → aggancio, altrimenti
  scorre fino alla prossima nel senso di marcia (senza fare il giro della banda).
*/
const REMOTE_DRAG_FM_PER_DEG = 0.02;
const REMOTE_DRAG_AM_PER_DEG = 1;
let remoteDragActive = false;
let remoteDragLastDir = 1;
let remoteDragSafetyTimer = 0;

function remoteTuneDrag(deg) {
  const d = Number(deg);
  if (!Number.isFinite(d) || !d) return;
  if (!state.power) setPower(true);
  if (state.stopped) toggleStop();
  if (!remoteDragActive) {
    remoteDragActive = true;
    cancelAfc();
    window.clearTimeout(remoteTuneSettleTimer);
    remoteTuneSettleTimer = 0;
    remoteTuneTarget = null;
    remoteTuneLeave = null;
  }
  remoteDragLastDir = d > 0 ? 1 : -1;
  const per = state.band === 'fm' ? REMOTE_DRAG_FM_PER_DEG : REMOTE_DRAG_AM_PER_DEG;
  setFreq(currentFreq() + d * per, { drag: true });
  /* Rilascio perso (rete): aggancia comunque */
  window.clearTimeout(remoteDragSafetyTimer);
  remoteDragSafetyTimer = window.setTimeout(() => remoteTuneRelease(remoteDragLastDir), 1200);
}

function remoteTuneRelease(dir) {
  window.clearTimeout(remoteDragSafetyTimer);
  remoteDragSafetyTimer = 0;
  if (!remoteDragActive) return;
  remoteDragActive = false;
  const sign = Number(dir) < 0 ? -1 : 1;
  const freq = currentFreq();
  const list = (stations[state.band] || []).slice().sort((a, b) => a.freq - b.freq);
  if (!list.length) {
    settleTune();
    return;
  }
  const near = stationAtFreq(freq);
  let target = near && Math.abs(near.freq - freq) <= bandSpec().win ? near : null;
  if (!target) {
    target = sign > 0
      ? list.find((s) => s.freq > freq)
      : list.slice().reverse().find((s) => s.freq < freq);
  }
  if (!target) target = near;
  if (!target) {
    settleTune();
    return;
  }
  remoteTuneTarget = { band: state.band, station: target, at: performance.now() };
  seekFreqTo(target.freq, { pace: 'remote' });
}

function settleTune() {
  if (!state.power || state.stopped) return;
  if (castUi.casting) {
    muteTabletAudio(true);
    const { station, dist } = nearest();
    const lock = station ? lockOf(dist) : 0;
    state.locked = station && lock > 0.48 && !remoteLeavingStation(station) ? station : state.locked;
    if (remoteLeavingStation(station)) state.locked = null;
    paintStation();
    /* Se l’URL Cast è cambiato (o un load è ancora in corso), forza il reload */
    let forceCast = false;
    if (state.locked) {
      const payload = castMediaPayload(state.locked, state.locked.url);
      forceCast = castContentKey(state.locked, payload) !== castUi.contentUrl;
    }
    syncCastMedia(forceCast, state.locked ? { station: state.locked, url: state.locked.url } : {});
    if (state.locked?.url && !castUi.remotePaused) feedCastSpectrum(state.locked.url);
    persistFace();
    return;
  }
  const { station, dist } = nearestSticky();
  const lock = station ? lockOf(dist) : 0;
  /* Telecomando: mentre leave è attivo non risucchiare MAI sulla stazione lasciata */
  if (remoteLeavingStation(station)) {
    state.locked = null;
    paintStation();
    engine.pause();
    engine.setMix(0, 1);
    remoteLeaveClearedByDistance();
    persistFace();
    return;
  }
  /* TV: se c’è un canale nel dial, vai subito sulla sua frequenza e agganci l’HLS */
  if (isTvMode()) {
    if (station && lock > 0.12 && !remoteLeavingStation(station)) {
      snapToStation(station);
      return;
    }
    state.locked = null;
    engine.silence();
    paintStation();
    persistFace();
    return;
  }
  if (station && lock > 0.18 && !remoteLeavingStation(station)) {
    /* Vicino: snap sulla frequenza reale e musica senza riavvii inutili */
    if (lock > 0.38 || Math.abs(currentFreq() - station.freq) < (state.band === 'fm' ? 0.18 : 5)) {
      state.locked = station;
      if (state.band === 'fm') state.fm = station.freq;
      else state.am = station.freq;
      paintDial();
      paintStation();
      if (engine.currentUrl !== station.url) catchStation(station);
      else engine.setMix(1, 0);
      persistFace();
      return;
    }
    pullTo(station);
    return;
  }
  state.locked = null;
  paintStation();
  engine.pause();
  engine.setMix(0, 1);
  persistFace();
}

function pullTo(station) {
  if (!station || remoteLeavingStation(station)) return;
  const from = currentFreq();
  const to = station.freq;
  /* TV: nessun AFC animato — latch diretto */
  if (isTvMode()) {
    snapToStation(station);
    return;
  }
  const t0 = performance.now();
  const token = ++afcToken;
  seekToken += 1;
  seekActive = true;
  if (engine.currentUrl !== station.url) engine.play(station.url);
  engine.setMix(0.2, 0.8);
  /* AFC più snello: meno attesa prima del latch audio */
  const dur = clamp(Math.abs(to - from) / (state.band === 'fm' ? 9 : 320) * 1000, 90, 320);
  const step = (now) => {
    if (token !== afcToken) {
      seekActive = false;
      return;
    }
    const t = Math.min(1, (now - t0) / dur);
    const e = t * t * (3 - 2 * t);
    const freq = from + (to - from) * e;
    if (state.band === 'fm') state.fm = freq;
    else state.am = freq;
    paintDial();
    if (t < 1) {
      requestAnimationFrame(step);
      return;
    }
    seekActive = false;
    state.locked = station;
    if (state.band === 'fm') state.fm = station.freq;
    else state.am = station.freq;
    engine.setMix(1, 0);
    paintDial();
    paintStation();
    persistFace();
  };
  requestAnimationFrame(step);
}

function stepStation(dir) {
  const list = stations[state.band].slice().sort((a, b) => a.freq - b.freq);
  if (!list.length) return;
  const freq = currentFreq();
  const eps = state.band === 'fm' ? 0.08 : 3;
  let next = null;
  if (dir > 0) next = list.find((s) => s.freq > freq + eps) || list[0];
  else next = list.slice().reverse().find((s) => s.freq < freq - eps) || list[list.length - 1];
  cancelAfc();
  setFreq(next.freq, { jump: true });
}

function nextStationFromFreq(dir, freq) {
  const list = stations[state.band].slice().sort((a, b) => a.freq - b.freq);
  if (!list.length) return null;
  const eps = state.band === 'fm' ? 0.06 : 2.5;
  if (dir > 0) return list.find((s) => s.freq > freq + eps) || list[0];
  return list.slice().reverse().find((s) => s.freq < freq - eps) || list[list.length - 1];
}

/* Hold SEEK: la lancetta scorre e accelera; al rilascio si ferma sulla prossima stazione */
function startChannelFastSeek(dir) {
  if (!state.power) return;
  cancelAfc();
  const token = ++seekToken;
  const spec = bandSpec();
  chFastSeek.held = true;
  chFastSeek.active = true;
  chFastSeek.dir = dir < 0 ? -1 : 1;
  chFastSeek.speed = state.band === 'fm' ? 7 : 350;
  chFastSeek.lastT = performance.now();
  seekActive = true;
  state.locked = null;
  paintStereoPilot();
  paintViewAvail();
  paintModeTag();
  syncDialLamp();
  if (!isTvMode() && state.power && !state.stopped && !castUi.casting) {
    engine.setMix(0, 1);
  }

  const maxSpeed = state.band === 'fm' ? 48 : 2800;
  const accel = state.band === 'fm' ? 22 : 1100;

  const tick = (now) => {
    if (token !== seekToken || !chFastSeek.held) return;
    const dt = Math.min(0.05, Math.max(0, (now - chFastSeek.lastT) / 1000));
    chFastSeek.lastT = now;
    chFastSeek.speed = Math.min(maxSpeed, chFastSeek.speed + accel * dt);
    let freq = currentFreq() + chFastSeek.dir * chFastSeek.speed * dt;
    const span = spec.max - spec.min;
    if (freq > spec.max) freq = spec.min + ((freq - spec.max) % span);
    if (freq < spec.min) freq = spec.max - ((spec.min - freq) % span);
    if (state.band === 'fm') state.fm = freq;
    else state.am = freq;
    paintDial();
    if (panelZoomMode) showZoomHudFreq();
    if (!isTvMode() && engine.ready && state.power && !state.stopped && !castUi.casting) {
      engine.flutter(now);
    }
    chFastSeek.raf = requestAnimationFrame(tick);
  };
  chFastSeek.raf = requestAnimationFrame(tick);
}

function stopChannelFastSeek() {
  if (!chFastSeek.active && !chFastSeek.held) return;
  chFastSeek.held = false;
  if (chFastSeek.raf) {
    cancelAnimationFrame(chFastSeek.raf);
    chFastSeek.raf = 0;
  }
  const dir = chFastSeek.dir || 1;
  chFastSeek.active = false;
  const freq = currentFreq();
  const next = nextStationFromFreq(dir, freq);
  if (next) {
    setFreq(next.freq, { jump: true });
    return;
  }
  seekActive = false;
  settleTune();
}

function setBand(band) {
  if (state.band === band) return;
  state.band = band;
  cancelAfc();
  paintModes();
  paintDial._animateTune = true;
  paintDial();
  persistFace();
  if (!state.power || state.stopped) return;
  /* Dopo lo snap della linguetta, così l’animazione non viene tagliata */
  window.setTimeout(() => {
    if (state.band !== band || !state.power || state.stopped) return;
    if (state.auto) {
      const { station } = nearest();
      if (station) setFreq(station.freq, { jump: true });
      else settleTune();
      return;
    }
    settleTune();
  }, 360);
}

/* Volume effetti UI (tasti, ratchet volume/tuning, power, Casio) — indipendente dal volume musica */
const UI_FX_VOL_KEY = 'mytuner-ui-fx-vol-v1';
let uiFxVol = 0.5; /* prima apertura: 50%; poi resta il valore salvato */
try {
  const stored = localStorage.getItem(UI_FX_VOL_KEY);
  if (stored != null && stored !== '') {
    const raw = Number(stored);
    if (Number.isFinite(raw)) uiFxVol = clamp(raw, 0, 1);
  }
} catch (_) { /* ignore */ }

/* UI 0–100: 50% = livello originale effetti; 100% ancora più forte sulla musica */
function uiFxLevel() {
  const v = clamp(uiFxVol, 0, 1);
  if (v <= 0.5) return v * 2; /* 0→0, 0.5→1 */
  return 1 + (v - 0.5) * 12; /* 0.5→1, 1.0→7 */
}

function setUiFxVol(v, opts = {}) {
  uiFxVol = clamp(Number(v) || 0, 0, 1);
  try { localStorage.setItem(UI_FX_VOL_KEY, String(uiFxVol)); } catch (_) { /* ignore */ }
  paintUiFxPane();
  if (opts.preview) {
    try { playKeyClick(); } catch (_) { /* ignore */ }
  }
  if (!opts.quiet) scheduleRemoteState();
}

/*
  Feedback aptico solo da tocco diretto sullo schermo (mai da telecomando/tastiera).
  APK Android: effetti di sistema (rispettano «vibrazione al tocco»); web Android: vibrate breve;
  iPhone web (iOS 18+): switch nativo nascosto. Dispositivi senza motore: nessun effetto.
*/
let hapticTouchActive = false;
let hapticTouchUntil = 0;
let lastHapticTickAt = 0;
let iosHapticLabel = null;
let iosHapticPending = false;
/* iOS concede l'aptico solo dentro un gesto attivo (touchend/click), non su pointerdown/pointermove */
document.addEventListener('touchend', () => {
  if (!iosHapticPending) return;
  iosHapticPending = false;
  try { iosHapticTap(); } catch (e) { /* ignore */ }
}, { capture: true, passive: true });
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  hapticTouchActive = true;
  hapticTouchUntil = performance.now() + 600;
}, { capture: true, passive: true });
['pointerup', 'pointercancel'].forEach((type) => {
  window.addEventListener(type, (e) => {
    if (e.pointerType !== 'touch') return;
    hapticTouchActive = false;
    hapticTouchUntil = performance.now() + 450;
  }, { capture: true, passive: true });
});

let lastIosHapticAt = 0;
function iosHapticTap() {
  const now = performance.now();
  if (now - lastIosHapticAt < 150) return;
  lastIosHapticAt = now;
  if (!iosHapticLabel) {
    iosHapticLabel = document.createElement('label');
    iosHapticLabel.setAttribute('aria-hidden', 'true');
    iosHapticLabel.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    iosHapticLabel.appendChild(input);
    iosHapticLabel.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('click', (e) => e.stopPropagation());
    document.body.appendChild(iosHapticLabel);
  }
  iosHapticLabel.click();
}

function haptic(kind = 'tap') {
  try { if (settingsMirror.replaying) return; } catch (e) { /* non ancora inizializzato */ }
  const now = performance.now();
  if (!hapticTouchActive && now > hapticTouchUntil) return;
  if (kind === 'tick') {
    if (now - lastHapticTickAt < 38) return;
    lastHapticTickAt = now;
  }
  try {
    const native = window.Capacitor?.Plugins?.Haptic;
    if (native?.perform) {
      native.perform({ kind });
      return;
    }
    if (document.documentElement.classList.contains('is-ios')) {
      if (navigator.userActivation?.isActive && !hapticTouchActive) iosHapticTap();
      else if (kind !== 'tick') iosHapticPending = true;
      return;
    }
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(kind === 'tick' ? 6 : (kind === 'confirm' ? 18 : 10));
    }
  } catch (e) { /* aptico non essenziale */ }
}

function playKeyClick() {
  haptic('tap');
  try {
    engine.start();
    const ac = engine.ctx;
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const n = Math.max(1, Math.floor(ac.sampleRate * 0.028));
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.16));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 1.1;
    const gain = ac.createGain();
    const peak = 0.05 * uiFxLevel();
    gain.gain.setValueAtTime(Math.max(0.0001, peak), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.038);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + 0.04);
  } catch (e) { /* click non essenziale */ }
}

/* One-shot su destination (come playKeyClick): non tocca il grafo stream/analyser */
function playPowerOnHiss() {
  try {
    engine.start();
    const ac = engine.ctx;
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const dur = 0.48;
    const n = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const data = buf.getChannelData(0);
    let pink = 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const env = Math.sin(Math.PI * Math.min(1, t / 0.12)) * Math.exp(-t * 2.4);
      const white = Math.random() * 2 - 1;
      pink = pink * 0.92 + white * 0.08;
      let sample = pink * 0.72 + white * 0.28;
      if (Math.random() < 0.012) sample += (Math.random() * 2 - 1) * 1.4;
      data[i] = sample * env;
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 280;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.55;
    const gain = ac.createGain();
    const fx = uiFxLevel();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.28 * fx), t0 + 0.035);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.12 * fx), t0 + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch (e) { /* fx non essenziale */ }
}

function playPowerOffPop() {
  try {
    engine.start();
    const ac = engine.ctx;
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const dur = 0.22;
    const n = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const thump = Math.sin(2 * Math.PI * 55 * t) * Math.exp(-t * 28) * 0.7;
      const crack = (Math.random() * 2 - 1) * Math.exp(-t * 18) * (t < 0.08 ? 0.85 : 0.25);
      const spit = Math.random() < 0.04 ? (Math.random() * 2 - 1) * Math.exp(-t * 12) * 0.9 : 0;
      data[i] = thump + crack + spit;
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    const gain = ac.createGain();
    const peak = Math.max(0.0001, 0.32 * uiFxLevel());
    gain.gain.setValueAtTime(peak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(lp);
    lp.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch (e) { /* fx non essenziale */ }
}

function playSwitchClick() {
  playKeyClick();
}

/* Bip soft in uscita (radio già spenta): one-shot su destination, non tocca il grafo stream */
function playExitBeep() {
  try {
    engine.start();
    const ac = engine.ctx;
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const tones = [
      { f: 880, at: 0, dur: 0.09 },
      { f: 660, at: 0.11, dur: 0.12 }
    ];
    for (const tone of tones) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = tone.f;
      const a = t0 + tone.at;
      const peak = Math.max(0.0001, 0.085 * uiFxLevel());
      gain.gain.setValueAtTime(0.0001, a);
      gain.gain.exponentialRampToValueAtTime(peak, a + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, a + tone.dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(a);
      osc.stop(a + tone.dur + 0.02);
    }
  } catch (e) { /* bip non essenziale */ }
}

function showSpecFarewell() {
  const el = document.getElementById('specFarewell');
  if (!el) return;
  /* Mostra il pannello LED a destra anche se eri in TV */
  if (specPanel) specPanel.hidden = false;
  const videoPanel = document.getElementById('videoPanel');
  if (videoPanel) videoPanel.hidden = true;
  el.classList.remove('is-hidden');
  el.setAttribute('aria-hidden', 'false');
  /* Riavvia l’animazione lettere */
  el.querySelectorAll('.spec-farewell-ch').forEach((ch) => {
    ch.style.animation = 'none';
    void ch.offsetWidth;
    ch.style.animation = '';
  });
}

function hideSpecFarewell() {
  const el = document.getElementById('specFarewell');
  if (!el) return;
  el.classList.add('is-hidden');
  el.setAttribute('aria-hidden', 'true');
}

/* Long-press Power: saluto LED, poi chiude l’app. Se già spenta → bip, niente rumore cassa. */
function beginRemoteExit() {
  remoteExitGuardUntil = performance.now() + 4000;
  pendingDisplayWake = false;
  idleStandbyActive = false;
  idleStandbyWasPlaying = false;
  stopWakeNag();
  remoteLinked = true;
  const wasOn = Boolean(state.power);
  if (wasOn) {
    try { setPower(false); } catch (e) { /* ignore */ }
  } else {
    /* Già spenta: niente playPowerOffPop / hiss */
    try { engine.silence(); } catch (e) { /* ignore */ }
    try { engine.pause(); } catch (e) { /* ignore */ }
    playExitBeep();
  }
  showSpecFarewell();
  releaseScreenAwake();
  try { window.MyTunerNative?.keepAwake?.(false); } catch (e) { /* ignore */ }
  publishRemoteState();
  startRemoteGuard();
  window.setTimeout(() => {
    hideSpecFarewell();
    try { window.MyTunerNative?.exitApp?.(); } catch (e) { /* ignore */ }
  }, wasOn ? 900 : 1100);
}

let lastRatchetAt = 0;
function playRatchetClick() {
  try {
    const now = performance.now();
    if (now - lastRatchetAt < 16) return;
    lastRatchetAt = now;
    haptic('tick');
    engine.start();
    const ac = engine.ctx;
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const n = Math.max(1, Math.floor(ac.sampleRate * 0.01));
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.2));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2700 + Math.random() * 900;
    bp.Q.value = 3.2;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const gain = ac.createGain();
    const peak = Math.max(0.0001, 0.032 * uiFxLevel());
    gain.gain.setValueAtTime(peak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.014);
    src.connect(bp);
    bp.connect(hp);
    hp.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + 0.016);
  } catch (e) { /* click non essenziale */ }
}

/* Brillamento ambient: un colpo solo, leggero (random + picchi di basso) */
let glassAmbientFlickTimer = 0;
let glassBassFlickCoolUntil = 0;
let glassBassEma = 0.18;
let glassFlickBusyUntil = 0;

/* Solo striscia scale FM/AM + neon — mai Casio / testa / meteo / spettro */
function dialFlickNodes() {
  return [
    document.getElementById('scaleFm'),
    document.getElementById('scaleAm'),
    document.getElementById('dialLamp')
  ].filter(Boolean);
}

function setDialFlickClass(cls, on) {
  for (const node of dialFlickNodes()) {
    node.classList.toggle(cls, on);
    if (!on) node.style.filter = '';
  }
}

/* Spegnimento immediato del filter (niente flash a metà keyframe) */
function killDialFlickNow(holdMs = 900) {
  window.clearTimeout(glassAmbientFlickTimer);
  glassAmbientFlickTimer = 0;
  glass?.classList.remove('flick', 'flick-soft');
  dialEl?.classList.remove('flick', 'flick-soft');
  for (const node of dialFlickNodes()) {
    node.classList.remove('flick', 'flick-soft');
    node.style.filter = 'none';
  }
  requestAnimationFrame(() => {
    for (const node of dialFlickNodes()) {
      if (node.style.filter === 'none') node.style.filter = '';
    }
  });
  glassFlickBusyUntil = performance.now() + holdMs;
}

function clearGlassFlickClasses() {
  glass?.classList.remove('flick', 'flick-soft');
  dialEl?.classList.remove('flick', 'flick-soft');
  if (dialEl) dialEl.style.filter = '';
  setDialFlickClass('flick', false);
  setDialFlickClass('flick-soft', false);
}

function stopGlassAmbientFlick() {
  window.clearTimeout(glassAmbientFlickTimer);
  glassAmbientFlickTimer = 0;
  glassBassFlickCoolUntil = 0;
  glassFlickBusyUntil = 0;
  clearGlassFlickClasses();
}

function canGlassAmbientFlick() {
  if (!state.power || isIOS) return false;
  if (document.hidden) return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return false;
  if (!dialFlickNodes().length) return false;
  if (panelZoomBusy) return false;
  if (dialFlickNodes().some((n) => n.classList.contains('flick') || n.classList.contains('flick-soft'))) {
    return false;
  }
  if (performance.now() < glassFlickBusyUntil) return false;
  return true;
}

function armGlassFlickCleanup() {
  for (const node of dialFlickNodes()) {
    if (node._flickCleanupBound) continue;
    node._flickCleanupBound = true;
    node.addEventListener('animationend', (ev) => {
      const name = String(ev.animationName || '');
      if (!name.startsWith('flicker')) return;
      node.classList.remove('flick', 'flick-soft');
    });
  }
}

function triggerGlassAmbientFlick() {
  if (!canGlassAmbientFlick()) return false;
  armGlassFlickCleanup();
  const nodes = dialFlickNodes();
  for (const node of nodes) {
    node.classList.remove('flick-soft');
    void node.offsetWidth;
    node.classList.add('flick-soft');
  }
  glassFlickBusyUntil = performance.now() + 520;
  return true;
}

function scheduleGlassAmbientFlick(afterMs) {
  window.clearTimeout(glassAmbientFlickTimer);
  if (!state.power || isIOS) {
    glassAmbientFlickTimer = 0;
    return;
  }
  /* Random più frequente; il grosso resta sui picchi audio */
  const wait = afterMs != null
    ? afterMs
    : (18000 + Math.random() * 28000); /* ~18–46 s */
  glassAmbientFlickTimer = window.setTimeout(() => {
    glassAmbientFlickTimer = 0;
    if (!state.power) return;
    if (Math.random() < 0.45) triggerGlassAmbientFlick();
    scheduleGlassAmbientFlick();
  }, wait);
}

/* Consumo energia: colpo luce su audio più forte (spettro già calcolato) */
function maybeBassGlassFlick(now, frameMax) {
  if (!state.power || state.stopped || isIOS) return;
  if (castUi.casting) return;
  if (now < glassBassFlickCoolUntil) return;
  const bass = (rawLevels[0] + rawLevels[1] + rawLevels[2]) / 3;
  const loud = Math.max(frameMax, bass);
  glassBassEma += (loud - glassBassEma) * 0.035;
  const punch = loud - glassBassEma;
  if (loud < 0.52 || punch < 0.14) return;
  if (Math.random() > 0.22) {
    glassBassFlickCoolUntil = now + 400;
    return;
  }
  if (!triggerGlassAmbientFlick()) return;
  glassBassFlickCoolUntil = now + 7000 + Math.random() * 9000; /* 7–16 s */
}

let powerAnimClearTimer = 0;
function armPowerVisualAnim() {
  if (!radio) return;
  radio.classList.add('is-power-anim');
  window.clearTimeout(powerAnimClearTimer);
  powerAnimClearTimer = window.setTimeout(() => {
    radio?.classList.remove('is-power-anim');
  }, 800);
}

function setPower(on, opts = {}) {
  const fromAlarm = Boolean(opts.fromAlarm);
  const quiet = Boolean(opts.quiet);
  state.power = on;
  state.stopped = Boolean(on && quiet);
  /* Animazione dial/lampade SOLO qui: cambio skin non deve “riaccendere”. */
  if (!quiet) armPowerVisualAnim();
  radio.classList.toggle('is-on', on);
  radio.classList.toggle('is-stereo', Boolean(state.stereo));
  radio.classList.toggle('is-stopped', state.stopped);
  btnPower.setAttribute('aria-pressed', String(on));
  syncDialLamp();
  cancelAfc();
  if (!on) {
    /* Spegnimento esplicito: esci da idle-standby, poi timer “radio spenta” */
    idleStandbyActive = false;
    idleStandbyWasPlaying = false;
    idleStandbyVideoHandoff = false;
    idleStandbyAudioUrl = '';
    idleStandbyHandoffToken += 1;
    stopIdleStandbyAudioKeepAlive();
    try { unbindTvStandbyVideoPause(); } catch (e) { /* ignore */ }
    radio?.classList.remove('is-idle-standby');
    clearV50Glitch();
    if (!quiet) {
      haptic('confirm');
      playPowerOffPop();
    }
    try { openMonitorSettings(false); } catch (e) { /* ignore */ }
    try { openCastPicker(false); } catch (e) { /* ignore */ }
    dismissAlarm();
    stopGlassAmbientFlick();
    stopWxFlair();
    stopAlbumArtFlip();
    stopNameSweep();
    clearGlassFlickClasses();
    state.locked = null;
    clearIosBackgroundAudio();
    engine.silence();
    engine.pause();
    stopStationVideo();
    if (castUi.casting) {
      try { cast.framework.CastContext.getInstance().endCurrentSession(true); } catch (e) { /* ignore */ }
    }
    releaseScreenAwake();
    clearIdlePowerTimers();
    clearIdleDimUi();
    paintDial();
    paintTransport();
    updateMediaSession();
    persistFace();
    bumpIdleActivity();
    scheduleRemoteState();
    return;
  }
  idleStandbyActive = false;
  idleStandbyWasPlaying = false;
  stopIdleStandbyAudioKeepAlive();
  radio?.classList.remove('is-idle-standby');
  if (!fromAlarm) dismissAlarm();
  askRemoteNotifyPermission();
  stopRemoteGuard();
  syncNativeKeepAwake();
  engine.start();
  armMediaPlaybackSession();
  if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
  engine.setVolume(state.volume / 10);
  engine.setTone(state.bass, state.treble);
  if (!quiet) {
    haptic('confirm');
    playPowerOnHiss();
  }
  if (!quiet && !isIOS && dialFlickNodes().length) {
    armGlassFlickCleanup();
    clearGlassFlickClasses();
    for (const node of dialFlickNodes()) {
      void node.offsetWidth;
      node.classList.add('flick');
    }
    scheduleGlassAmbientFlick(6000 + Math.random() * 10000);
    scheduleWxFlair(4000 + Math.random() * 7000);
    scheduleAlbumArtFlip(6000 + Math.random() * 10000);
  }
  if (!quiet) scheduleNameSweep(3500 + Math.random() * 5500);
  if (!quiet) runV50BootGlitches();
  paintDial();
  paintTransport();
  if (quiet) {
    state.locked = null;
    clearIosBackgroundAudio();
    engine.silence();
    engine.pause();
    updateMediaSession();
    persistFace();
    if (remoteLinked) syncRemoteWakeLock();
    return;
  }
  settleTune();
  persistFace();
  /* Telecomando collegato + radio accesa → tieni schermo; idle dim/standby a parte */
  if (remoteLinked) syncRemoteWakeLock();
  bumpIdleActivity();
}

let tvZoomDock = null;
let tvZoomDockTimer = 0;
let zoomVolHoldTimer = 0;
let zoomVolHoldDir = 0;
let zoomHud = null;
let zoomHudTimer = 0;

function paintZoomDockPause() {
  const btn = tvZoomDock?.querySelector('[data-act="pause"]');
  if (!btn) return;
  const held = Boolean(state.power && state.stopped);
  btn.classList.toggle('is-held', held);
  btn.setAttribute('aria-pressed', String(held));
  btn.setAttribute('aria-label', held ? 'Riprendi' : 'Pausa');
}

function paintTransport() {
  const stopped = state.power && state.stopped;
  btnStop?.setAttribute('aria-label', stopped ? 'Riprendi' : 'Pausa');
  btnStop?.setAttribute('aria-pressed', String(Boolean(state.stopped)));
  paintZoomDockPause();
}

function toggleStop() {
  dismissAlarm();
  if (!state.power) return;
  state.stopped = !state.stopped;
  radio.classList.toggle('is-stopped', state.stopped);
  paintTransport();
  cancelAfc();
  if (state.stopped) {
    state.locked = null;
    resetSpecPauseWord();
    pauseWordActive = true;
    armSpecPauseFx();
    clearIosBackgroundAudio();
    engine.silence();
    engine.pause();
    if (castUi.casting) {
      castUi.remotePaused = true;
      try { engine.stopCastSpectrum(); } catch (e) { /* ignore */ }
      try { window.MyTunerNative?.castPause?.(); } catch (e) { /* ignore */ }
      try {
        window.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.()?.getMediaSession?.()?.pause();
      } catch (e) { /* ignore */ }
    }
    paintStation();
    updateMediaSession();
    if (bgThemeId === 'ballo-salotto-out') {
      try { pauseSceneVideoBg(); } catch (e) { /* ignore */ }
    }
    return;
  }
  beginSpecPauseExit();
  try { resumeSceneVideoBg(); } catch (e) { /* ignore */ }
  armMediaPlaybackSession();
  if (castUi.casting) {
    castUi.remotePaused = false;
    try { window.MyTunerNative?.castPlay?.(); } catch (e) { /* ignore */ }
    try {
      window.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.()?.getMediaSession?.()?.play();
    } catch (e) { /* ignore */ }
    syncCastMedia(true);
    armCastLocalSpectrum();
  } else settleTune();
  updateMediaSession();
}

function persistPresets() {
  try { localStorage.setItem('radio-presets-v1', JSON.stringify(presets)); } catch (e) { /* memoria non disponibile */ }
}

function currentPresetSnapshot() {
  const near = nearest();
  const found = state.locked || (near.station && lockOf(near.dist) > 0.5 ? near.station : null);
  if (found && found.url) return { name: found.name, url: found.url, freq: found.freq };
  return { name: '', url: '', freq: currentFreq() };
}

function samePreset(a, b) {
  if (!a || !b) return false;
  if (a.url && b.url) return a.url === b.url;
  const eps = state.band === 'fm' ? 0.08 : 3;
  return Math.abs(Number(a.freq) - Number(b.freq)) < eps;
}

function recallPresetItem(item) {
  if (!item) return;
  cancelAfc();
  if (state.band === 'fm') state.fm = clamp(item.freq, FM.min, FM.max);
  else state.am = clamp(item.freq, AM.min, AM.max);
  state.locked = item.url ? item : null;
  paintDial();
  if (state.power && !state.stopped && item.url) catchStation(item);
  else if (state.power && !state.stopped) settleTune();
  else paintStation();
  persistFace();
}

function savePreset() {
  const found = state.locked || (nearest().station && lockOf(nearest().dist) > 0.5 ? nearest().station : null);
  if (!found || !found.url) {
    flash('NO SIGNAL', true);
    return false;
  }
  const list = presets[state.band];
  const item = { name: found.name, url: found.url, freq: found.freq };
  const idx = list.findIndex((entry) => entry.url === item.url);
  if (idx >= 0) list.splice(idx, 1);
  list.push(item);
  while (list.length > 2) list.shift();
  persistPresets();
  presetArm[state.band] = null;
  presetIndex[state.band] = list.length - 1;
  paintFmPresetMarks();
  flash(`P${list.length}  ${item.name}`, true);
  return true;
}

function clearPresets() {
  presets[state.band] = [];
  presetIndex[state.band] = -1;
  presetArm[state.band] = null;
  persistPresets();
  paintFmPresetMarks();
  flash('VUOTO', true);
}

function cyclePreset() {
  const band = state.band;
  const list = presets[band];
  if (!list.length) return;
  const live = currentPresetSnapshot();
  const arm = presetArm[band];
  if (!arm || !samePreset(live, arm.expect)) {
    presetArm[band] = { back: live, step: -1, expect: null };
  }
  const turn = presetArm[band];
  const slots = list.length >= 2
    ? [list[list.length - 1], list[0], turn.back]
    : [list[0], turn.back];
  turn.step = (turn.step + 1) % slots.length;
  const item = slots[turn.step];
  turn.expect = item;
  presetIndex[band] = turn.step;
  recallPresetItem(item);
  if (list.length >= 2 && turn.step === 0) flash(`P2  ${item.name}`, true);
  else if (turn.step === 0 || (list.length >= 2 && turn.step === 1)) flash(`P1  ${item.name}`, true);
  else flash(item.name || 'LIVE', true);
}

function pointerAngle(event, el) {
  const rect = el.getBoundingClientRect();
  return Math.atan2(event.clientY - (rect.top + rect.height / 2), event.clientX - (rect.left + rect.width / 2));
}

function bindKnob(el, onDelta, onEnd) {
  let last = null;
  let moved = false;
  let active = false;
  let ratchet = 0;
  let pid = null;
  let centerX = 0;
  let centerY = 0;
  const STEP = 0.105;

  const detachWin = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };

  const onMove = (event) => {
    if (!active || last == null) return;
    if (pid != null && event.pointerId !== pid) return;
    event.preventDefault();
    const angle = Math.atan2(event.clientY - centerY, event.clientX - centerX);
    let delta = angle - last;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    last = angle;
    if (Math.abs(delta) < 0.0008) return;
    moved = true;
    /* Click solo se il valore cambia: a fine corsa volume/tuning niente rumore */
    const applied = onDelta(delta);
    if (applied === false) {
      ratchet = 0;
      return;
    }
    ratchet += Math.abs(delta);
    while (ratchet >= STEP) {
      ratchet -= STEP;
      playRatchetClick();
    }
  };

  const onUp = (event) => {
    if (!active) return;
    if (pid != null && event.pointerId != null && event.pointerId !== pid) return;
    active = false;
    last = null;
    ratchet = 0;
    el.classList.remove('is-grab');
    detachWin();
    if (pid != null) {
      try { el.releasePointerCapture(pid); } catch (e) { /* ignore */ }
    }
    pid = null;
    if (onEnd) onEnd(moved);
  };

  const onDown = (event) => {
    event.preventDefault();
    cancelAfc();
    active = true;
    moved = false;
    ratchet = 0;
    pid = event.pointerId;
    const rect = el.getBoundingClientRect();
    centerX = rect.left + rect.width * 0.5;
    centerY = rect.top + rect.height * 0.5;
    last = Math.atan2(event.clientY - centerY, event.clientX - centerX);
    el.classList.add('is-grab');
    try { el.setPointerCapture(event.pointerId); } catch (e) { /* iOS a volte rifiuta */ }
    /* move su window: su iOS al primo tocco la capture spesso fallisce */
    detachWin();
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp, { passive: false });
    window.addEventListener('pointercancel', onUp, { passive: false });
    engine.start();
  };

  el.addEventListener('pointerdown', onDown);
}

function tuneFromX(el, clientX, rect) {
  const box = rect || el.getBoundingClientRect();
  const span = bandSpec();
  const p = clamp((clientX - box.left) / box.width, 0, 1);
  setFreq(span.min + p * (span.max - span.min), { drag: true });
}

function bindScale(el) {
  const band = el.dataset.band;
  let dragging = false;
  let lastX = 0;
  let dragRect = null;
  el.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (state.band !== band) setBand(band);
    cancelAfc();
    dragging = true;
    lastX = event.clientX;
    dragRect = el.getBoundingClientRect();
    try { el.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    engine.start();
    if (!state.auto) tuneFromX(el, event.clientX, dragRect);
  });
  el.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    event.preventDefault();
    if (state.auto) {
      const dx = event.clientX - lastX;
      if (Math.abs(dx) > 26) {
        stepStation(dx > 0 ? 1 : -1);
        lastX = event.clientX;
      }
      return;
    }
    tuneFromX(el, event.clientX, dragRect);
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    if (!state.auto) settleTune();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

function drawScale(svg, { min, max, step, labels, unit, align = 'bottom' }) {
  const ns = 'http://www.w3.org/2000/svg';
  const width = 1000;
  const height = 100;
  /* Scala spostata a sinistra (verso FM/AM); a destra più aria per MHz/kHz. */
  const baseY = align === 'top' ? 28 : 90;
  const labelY = align === 'top' ? 14 : 72;
  const padL = 14;
  const padR = 88; /* ultima cifra più a sinistra → unità staccata */
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  /* Proporzioni fisse: l’altezza CSS della scala segue il viewBox (niente stiramento) */
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.dataset.align = align;
  svg.replaceChildren();
  const xOf = (freq) => padL + ((freq - min) / (max - min)) * (width - padL - padR);

  const baseline = document.createElementNS(ns, 'line');
  baseline.setAttribute('class', 'scale-base');
  baseline.setAttribute('x1', String(padL));
  baseline.setAttribute('x2', String(width - padR + 12));
  baseline.setAttribute('y1', String(baseY));
  baseline.setAttribute('y2', String(baseY));
  baseline.setAttribute('stroke-width', '1');
  svg.appendChild(baseline);

  for (let freq = min; freq <= max + 1e-6; freq += step) {
    const rounded = Math.round(freq * 10) / 10;
    const major = labels.some((label) => Math.abs(label - rounded) < step * 0.45);
    const x = xOf(rounded);
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('class', major ? 'scale-tick major' : 'scale-tick');
    line.setAttribute('x1', x);
    line.setAttribute('x2', x);
    line.setAttribute('y1', String(major ? baseY - 12 : baseY - 6));
    line.setAttribute('y2', String(baseY));
    line.setAttribute('stroke-width', major ? '1.2' : '0.7');
    line.setAttribute('opacity', major ? '0.85' : '0.35');
    svg.appendChild(line);
    if (!major) continue;
    const text = document.createElementNS(ns, 'text');
    text.setAttribute('class', 'scale-label');
    text.setAttribute('x', x);
    text.setAttribute('y', String(labelY));
    const atStart = Math.abs(rounded - min) < step * 0.45;
    text.setAttribute('text-anchor', atStart ? 'start' : 'middle');
    text.setAttribute('font-family', 'Share Tech Mono, monospace');
    text.setAttribute('font-weight', '500');
    /* User unit (viewBox): su iPhone un filo più grandi */
    text.setAttribute('font-size', isIOS ? '33' : '28');
    text.textContent = String(Math.round(rounded));
    svg.appendChild(text);
  }
  if (unit) {
    const end = document.createElementNS(ns, 'text');
    end.setAttribute('class', 'scale-unit');
    /* Ben a destra, staccata dal numero finale */
    end.setAttribute('x', String(width - 2));
    end.setAttribute('y', String(labelY));
    end.setAttribute('text-anchor', 'end');
    end.setAttribute('font-family', 'Share Tech Mono, monospace');
    end.setAttribute('font-weight', '500');
    end.setAttribute('font-size', isIOS ? '25' : '21');
    end.textContent = unit;
    svg.appendChild(end);
  }
}

function buildSpectrum() {
  SPEC.forEach((band, index) => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    const fill = document.createElement('i');
    fill.className = 'fill';
    const cap = document.createElement('i');
    cap.className = 'cap';
    bar.append(fill, cap);
    barsHost.append(bar);
    fills.push(fill);
    caps.push(cap);
    if (!band.label) return;
    const label = document.createElement('span');
    label.textContent = band.label;
    label.style.left = `${((index + 0.5) / SPEC.length) * 100}%`;
    specLabels.append(label);
  });
}

function bandEnergy(bins, hz, sampleRate) {
  const nyquist = sampleRate / 2;
  const half = Math.max(hz * 0.28, 40);
  const i0 = clamp(Math.floor(((hz - half) / nyquist) * bins.length), 0, bins.length - 1);
  const i1 = clamp(Math.ceil(((hz + half) / nyquist) * bins.length), i0, bins.length - 1);
  let sum = 0;
  let peak = 0;
  for (let i = i0; i <= i1; i += 1) {
    const v = bins[i];
    sum += v;
    if (v > peak) peak = v;
  }
  const avg = sum / ((i1 - i0 + 1) * 255);
  const pk = peak / 255;
  return avg * 0.55 + pk * 0.45;
}

const rawLevels = new Float32Array(SPEC.length);
/* In Cast lo stream locale è avanti rispetto alla cassa: ritarda solo il paint dello spettro. */
const CAST_SPEC_Q_MAX = 180;
const castSpecDelay = {
  q: [],
  wasCasting: false,
  lastKeepAliveAt: 0,
  /* Quanto la cassa è dietro lo stream: si aggiorna quando le Home partono. */
  lagMs: 700
};

function clearCastSpecDelay() {
  castSpecDelay.q.length = 0;
}

function pushCastSpecSample(now, levels, frameMax) {
  const t = Number.isFinite(now) ? now : performance.now();
  const copy = new Float32Array(levels.length);
  copy.set(levels);
  castSpecDelay.q.push({ t, levels: copy, frameMax });
  while (castSpecDelay.q.length > CAST_SPEC_Q_MAX) castSpecDelay.q.shift();
  const keepFrom = t - castSpecDelay.lagMs - 600;
  while (castSpecDelay.q.length > 2 && castSpecDelay.q[0].t < keepFrom) {
    castSpecDelay.q.shift();
  }
}

function takeCastSpecDelayed(now) {
  const t = Number.isFinite(now) ? now : performance.now();
  const target = t - castSpecDelay.lagMs;
  const q = castSpecDelay.q;
  if (!q.length) return null;
  let best = null;
  for (let i = 0; i < q.length; i += 1) {
    if (q[i].t <= target) best = q[i];
    else break;
  }
  while (q.length > 1 && best && q[0] !== best && q[0].t < target - 80) {
    q.shift();
  }
  /* Mai lasciare lo spettro fermo: finché non c’è abbastanza storia usa il campione più vecchio. */
  return best || q[0];
}

/* Non riaccendere l’<audio> del tablet durante il Cast: stacca il gruppo Casa. */
function playMutedLocalForCast() {}

function keepCastSpectrumAlive() {
  if (!castUi.casting || !state.power || state.stopped || castUi.remotePaused || isIOS) return;
  const station = state.locked || nearest().station;
  const url = station?.url || engine.currentUrl;
  if (!url) return;
  try {
    if (engine.ctx?.state === 'suspended' || engine.ctx?.state === 'interrupted') {
      engine.ctx.resume().catch(() => {});
    }
  } catch (e) { /* ignore */ }
  try { engine.setVolume(0); } catch (e) { /* ignore */ }
  try { engine.startCastSpectrum(url); } catch (e) { /* ignore */ }
}

/* Spettro in Cast: decode nel grafo già esistente, Gain a 0. L’<audio> del tablet resta fermo. */
function feedCastSpectrum(url) {
  if (!url || isIOS || !castUi.casting || castUi.remotePaused || state.stopped) return;
  try { engine.start(); } catch (e) { /* ignore */ }
  try { engine.setMix(1, 0); } catch (e) { /* ignore */ }
  try { engine.setVolume(0); } catch (e) { /* ignore */ }
  /* Non chiamare audio.pause(): il sistema lo inoltra alla cassa e le Home restano in silenzio. */
  try {
    audio.muted = true;
    audio.volume = 0;
  } catch (e) { /* ignore */ }
  clearCastSpecDelay();
  try { engine.startCastSpectrum(url); } catch (e) { /* ignore */ }
}

function armCastLocalSpectrum() {
  if (!castUi.casting || isIOS) return;
  castUi.suppressCarPauseUntil = performance.now() + 4000;
  const station = state.locked || nearest().station;
  const url = station?.url || engine.currentUrl;
  if (!url) return;
  window.setTimeout(() => feedCastSpectrum(url), 1400);
}

function setCastPausedFromCar(paused) {
  if (!castUi.casting) return;
  castUi.remotePaused = Boolean(paused);
  if (castUi.remotePaused) {
    try { engine.stopCastSpectrum(); } catch (e) { /* ignore */ }
    try { audio.pause(); } catch (e) { /* ignore */ }
    try { window.MyTunerNative?.castPause?.(); } catch (e) { /* ignore */ }
    try {
      window.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.()?.getMediaSession?.()?.pause();
    } catch (e) { /* ignore */ }
  } else {
    try { window.MyTunerNative?.castPlay?.(); } catch (e) { /* ignore */ }
    try {
      window.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.()?.getMediaSession?.()?.play();
    } catch (e) { /* ignore */ }
    const station = state.locked || nearest().station;
    if (station?.url) feedCastSpectrum(station.url);
  }
  try { updateMediaSession(); } catch (e) { /* ignore */ }
}

window.__castHoldSpectrum = () => {};

const sNeedle = document.getElementById('sNeedle');
let sMeterSmooth = 0;

const clockHoursEl = document.getElementById('clockHours');
const clockMinsEl = document.getElementById('clockMins');
const coronaHoursEl = document.getElementById('coronaHours');
const coronaMinsEl = document.getElementById('coronaMins');
const coronaSecsEl = document.getElementById('coronaSecs');
const coronaDateEl = document.getElementById('coronaClockDate');
const coronaCrownEl = document.getElementById('coronaCrown');
const digitalHoursEl = document.getElementById('digitalHours');
const digitalMinsEl = document.getElementById('digitalMins');
const digitalSecsEl = document.getElementById('digitalSecs');
const digitalTempEl = document.getElementById('digitalTemp');
const radioClockSlot = document.getElementById('radioClockSlot');
const v50OdoRoot = document.getElementById('v50Odo');
const v50OdoCanvas = document.getElementById('v50OdoCanvas');
const V50_ODO_MOD = [3, 10, 6, 10, 6, 10];
let v50OdoCtx = null;
let v50OdoAssets = null;
let v50OdoPrev = '';
let v50OdoCur = [0, 0, 0, 0, 0, 0];
let v50OdoFrom = [0, 0, 0, 0, 0, 0];
let v50OdoTo = [0, 0, 0, 0, 0, 0];
let v50OdoTarget = [0, 0, 0, 0, 0, 0];
let v50OdoAnimT0 = 0;
let v50OdoRaf = 0;
let clockTimer = 0;
let coronaRaf = 0;
let coronaSegs = [];

const CLOCK_THEME_KEY = 'mytuner-clock-theme-v1';
const CLOCK_TINT_KEY = 'mytuner-clock-tint-v1';
const CLOCK_THEMES = [
  { id: 'casio', name: 'Casio LCD', preview: 'casio' },
  { id: 'digital', name: 'Digital clock', preview: 'digital' },
  { id: 'corona', name: 'Corona spettro', preview: 'corona' }
];
const CLOCK_TINTS = [
  { id: 'cyan', name: 'CIANO' },
  { id: 'white', name: 'BIANCO' },
  { id: 'red', name: 'ROSSO' }
];
let clockThemeId = 'casio';
let clockThemeFocus = 0;
let clockTintId = 'cyan';

const IT_DAYS = ['DOMENICA', 'LUNEDÌ', 'MARTEDÌ', 'MERCOLEDÌ', 'GIOVEDÌ', 'VENERDÌ', 'SABATO'];
const IT_DAYS_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const IT_MONTHS = ['GENNAIO', 'FEBBRAIO', 'MARZO', 'APRILE', 'MAGGIO', 'GIUGNO', 'LUGLIO', 'AGOSTO', 'SETTEMBRE', 'OTTOBRE', 'NOVEMBRE', 'DICEMBRE'];

function pad2(n) {
  return n < 10 ? `0${n}` : String(n);
}

function formatDigitalClockDate(now = new Date()) {
  const dow = IT_DAYS_SHORT[now.getDay()] || '——';
  return `${dow} ${pad2(now.getDate())}`;
}

/* Allinea al fantasma Casio "-88": spazio al posto del meno se positiva */
function formatDigitalTemp(t) {
  if (!(typeof t === 'number' && Number.isFinite(t))) return ' --';
  const n = Math.round(t);
  const abs = Math.min(99, Math.abs(n));
  const digits = abs < 10 ? ` ${abs}` : String(abs);
  return `${n < 0 ? '-' : ' '}${digits}`;
}

function readClockThemeId() {
  try {
    const id = String(localStorage.getItem(CLOCK_THEME_KEY) || 'casio');
    return CLOCK_THEMES.some((t) => t.id === id) ? id : 'casio';
  } catch (e) {
    return 'casio';
  }
}

function persistClockThemeId() {
  try {
    localStorage.setItem(CLOCK_THEME_KEY, clockThemeId);
  } catch (e) { /* ignore */ }
}

function readClockTintId() {
  try {
    const id = String(localStorage.getItem(CLOCK_TINT_KEY) || 'cyan');
    return CLOCK_TINTS.some((t) => t.id === id) ? id : 'cyan';
  } catch (e) {
    return 'cyan';
  }
}

function persistClockTintId() {
  try {
    localStorage.setItem(CLOCK_TINT_KEY, clockTintId);
  } catch (e) { /* ignore */ }
}

function applyClockTint() {
  const tint = CLOCK_TINTS.find((t) => t.id === clockTintId) || CLOCK_TINTS[0];
  clockTintId = tint.id;
  if (radioClockSlot) radioClockSlot.dataset.clockTint = clockTintId;
}

let casioBeepEl = null;
function playCasioBeep(level = 0.10) {
  try {
    /* Bip Casio: stesso livello FX degli altri click (non a volume pieno) */
    if (!casioBeepEl) {
      casioBeepEl = new Audio(`/audio/casio-beep.mp3?v=${APP_VERSION}`);
      casioBeepEl.preload = 'auto';
    }
    casioBeepEl.pause();
    casioBeepEl.currentTime = 0;
    /* Orologio 0.10. CH+/CH− più basso, sopra il click già presente */
    casioBeepEl.volume = clamp(level * uiFxLevel(), 0, 1);
    const p = casioBeepEl.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) { /* ignore */ }
}

function cycleClockTint() {
  const i = CLOCK_TINTS.findIndex((t) => t.id === clockTintId);
  const next = CLOCK_TINTS[(i + 1 + CLOCK_TINTS.length) % CLOCK_TINTS.length] || CLOCK_TINTS[0];
  clockTintId = next.id;
  persistClockTintId();
  applyClockTint();
  playCasioBeep();
  flash(next.name, true);
  scheduleRemoteState();
}

function ensureCoronaCrown() {
  if (!coronaCrownEl) return;
  if (coronaSegs.length && coronaCrownEl.querySelector('path.seg')) return;
  coronaCrownEl.innerHTML = '';
  coronaSegs = [];
  const n = 36;
  const ns = 'http://www.w3.org/2000/svg';
  const cx = 100;
  const cy = 58;
  const r0 = 46;
  const r1 = 54;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i += 1) {
    /* Mezza corona superiore: π → 0 */
    const t0 = i / n;
    const t1 = (i + 0.72) / n;
    const a0 = Math.PI - t0 * Math.PI;
    const a1 = Math.PI - t1 * Math.PI;
    const x0o = cx + Math.cos(a0) * r1;
    const y0o = cy - Math.sin(a0) * r1;
    const x1o = cx + Math.cos(a1) * r1;
    const y1o = cy - Math.sin(a1) * r1;
    const x1i = cx + Math.cos(a1) * r0;
    const y1i = cy - Math.sin(a1) * r0;
    const x0i = cx + Math.cos(a0) * r0;
    const y0i = cy - Math.sin(a0) * r0;
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('class', 'seg');
    path.setAttribute(
      'd',
      `M${x0o.toFixed(2)} ${y0o.toFixed(2)} L${x1o.toFixed(2)} ${y1o.toFixed(2)} L${x1i.toFixed(2)} ${y1i.toFixed(2)} L${x0i.toFixed(2)} ${y0i.toFixed(2)} Z`
    );
    frag.appendChild(path);
  }
  coronaCrownEl.appendChild(frag);
  coronaSegs = [...coronaCrownEl.querySelectorAll('.seg')];
}

function paintCoronaCrown(now) {
  if (!coronaSegs.length) ensureCoronaCrown();
  if (!coronaSegs.length) return;
  const n = coronaSegs.length;
  const powered = Boolean(state?.power);
  const sec = now.getSeconds() + now.getMilliseconds() / 1000;
  const head = (sec / 60) * n;
  const trail = Math.max(6, Math.round(n * 0.38));
  for (let i = 0; i < n; i += 1) {
    const d = (head - i + n) % n;
    const bright = d < trail ? 1 - d / trail : 0;
    const el = coronaSegs[i];
    const lit = powered && bright > 0.05;
    el.classList.toggle('is-lit', lit);
    el.style.fill = lit
      ? `rgba(255, ${Math.round(110 + 50 * bright)}, ${Math.round(20 + 20 * bright)}, ${0.35 + bright * 0.65})`
      : 'rgba(70,70,70,0.55)';
    el.style.filter = lit ? `drop-shadow(0 0 ${2 + bright * 3}px rgba(255,140,40,${0.35 + bright * 0.55}))` : 'none';
  }
}

function buildV50OdoAssets() {
  if (v50OdoAssets || !v50OdoCanvas) return v50OdoAssets;
  const cw = v50OdoCanvas.width || 556;
  const ch = v50OdoCanvas.height || 184;
  v50OdoCtx = v50OdoCanvas.getContext('2d');
  if (!v50OdoCtx) return null;

  const pad = Math.round(cw * 0.016);
  const colonW = Math.round(cw * 0.074);
  const redW = Math.round(cw * 0.032);
  const gapW = Math.round(cw * 0.022);
  const avail = cw - 2 * pad - colonW - redW - 3 * gapW;
  const dw = avail / 6;

  const drums = [];
  let cur = pad;
  drums.push({ x0: cur, x1: cur + dw, sec: false }); cur += dw + gapW;
  drums.push({ x0: cur, x1: cur + dw, sec: false }); cur += dw;
  const colonX = [cur, cur + colonW]; cur += colonW;
  drums.push({ x0: cur, x1: cur + dw, sec: false }); cur += dw + gapW;
  drums.push({ x0: cur, x1: cur + dw, sec: false }); cur += dw;
  const redX = [cur, cur + redW]; cur += redW;
  drums.push({ x0: cur, x1: cur + dw, sec: true }); cur += dw + gapW;
  drums.push({ x0: cur, x1: cur + dw, sec: true });

  /* Curva di illuminazione cilindrica verticale campionata dalla foto reale */
  const cylV = new Float32Array(ch);
  for (let y = 0; y < ch; y += 1) {
    const yy = y / (ch - 1);
    let v = 0.10
      + 0.42 * Math.exp(-(((yy - 0.30) ** 2) / (2 * 0.16 * 0.16)))
      + 0.48 * Math.exp(-(((yy - 0.25) ** 2) / (2 * 0.055 * 0.055)))
      + 0.08 * Math.exp(-(((yy - 0.72) ** 2) / (2 * 0.12 * 0.12)));
    v *= Math.max(0.06, Math.min(1, yy / 0.11));
    v *= Math.max(0.08, Math.min(1, (1 - yy) / 0.13));
    cylV[y] = v;
  }

  /* 1. Layer base: 6 tamburi cilindrici con grana fine e riflesso superiore */
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = cw;
  bgCanvas.height = ch;
  const bctx = bgCanvas.getContext('2d');
  const imgData = bctx.createImageData(cw, ch);
  const data = imgData.data;

  /* Fondo scuro uniforme */
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 8; data[i + 1] = 7; data[i + 2] = 6; data[i + 3] = 255;
  }

  /* Generatore pseudocasuale deterministico per grana plastica/metallica */
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) - 0.5;
  };

  for (let idx = 0; idx < drums.length; idx += 1) {
    const d = drums[idx];
    const ix0 = Math.round(d.x0);
    const ix1 = Math.round(d.x1);
    const wd = Math.max(1, ix1 - ix0);
    const edgePx = Math.max(2, Math.round(cw * 0.0055));
    for (let y = 0; y < ch; y += 1) {
      const cv = cylV[y];
      for (let x = ix0; x < ix1; x += 1) {
        const xn = ((x - ix0) / (wd - 1 || 1)) * 2 - 1;
        const cylH = 0.72 + 0.28 * Math.sqrt(Math.max(0, 1 - 0.75 * xn * xn));
        const rim = 0.14 * Math.exp(-(((Math.abs(xn) - 0.86) ** 2) / (2 * 0.07 * 0.07)));
        const sh = Math.min(1.15, cv * (cylH + rim));
        const n = rand() * 5.2 * (0.4 + 0.5 * sh);
        let r = 9 + (82 - 9) * sh + n;
        let g = 8 + (78 - 8) * sh + n;
        let b = 6 + (72 - 6) * sh + n;
        if (x - ix0 < edgePx || ix1 - 1 - x < edgePx) {
          r *= 0.28; g *= 0.28; b *= 0.28;
        }
        const p = (y * cw + x) * 4;
        data[p] = Math.max(0, Math.min(255, r));
        data[p + 1] = Math.max(0, Math.min(255, g));
        data[p + 2] = Math.max(0, Math.min(255, b));
        data[p + 3] = 255;
      }
    }
  }
  bctx.putImageData(imgData, 0, 0);

  /* Trattini grigi orizzontali nelle fessure tra coppie di rulli (identici alla foto) */
  [0, 2, 4].forEach((i) => {
    const gx0 = Math.round(drums[i].x1);
    const gx1 = Math.round(drums[i + 1].x0);
    if (gx1 <= gx0) return;
    bctx.fillStyle = '#0c0b09';
    bctx.fillRect(gx0, 0, gx1 - gx0, ch);
    const my0 = Math.round(ch * 0.475);
    const mh = Math.max(3, Math.round(ch * 0.05));
    const padX = Math.max(1, Math.floor((gx1 - gx0) * 0.18));
    bctx.fillStyle = '#76726c';
    bctx.fillRect(gx0 + padX, my0, Math.max(2, gx1 - gx0 - padX * 2), mh);
  });

  /* Colon centrale (due punti avorio tra ore e minuti, dimensioni e spaziatura della foto) */
  {
    const cx0 = Math.round(colonX[0]);
    const cwC = Math.round(colonX[1] - colonX[0]);
    const cGrad = bctx.createLinearGradient(0, 0, 0, ch);
    cGrad.addColorStop(0, '#0a0908');
    cGrad.addColorStop(0.28, '#23201c');
    cGrad.addColorStop(0.75, '#151310');
    cGrad.addColorStop(1, '#080706');
    bctx.fillStyle = cGrad;
    bctx.fillRect(cx0, 0, cwC, ch);
    const ccx = cx0 + cwC * 0.5;
    const dotR = Math.max(2.5, cwC * 0.175);
    [0.40, 0.60].forEach((fy) => {
      const cy = ch * fy;
      bctx.beginPath();
      bctx.arc(ccx, cy, dotR + 1.2, 0, Math.PI * 2);
      bctx.fillStyle = 'rgba(0,0,0,0.75)';
      bctx.fill();
      bctx.beginPath();
      bctx.arc(ccx, cy, dotR, 0, Math.PI * 2);
      bctx.fillStyle = '#d4cec2';
      bctx.fill();
    });
  }

  /* 2. Layer superiore: linea rossa meccanica + ombre incassate della cornice + riflesso vetro */
  const fgCanvas = document.createElement('canvas');
  fgCanvas.width = cw;
  fgCanvas.height = ch;
  const fctx = fgCanvas.getContext('2d');

  /* Linea rossa verticale prima dei secondi (vernice anni '50 patinata) */
  {
    const rx0 = Math.round(redX[0]);
    const rw = Math.round(redX[1] - redX[0]);
    fctx.fillStyle = '#0a0907';
    fctx.fillRect(rx0, 0, rw, ch);
    const rcx = rx0 + rw * 0.5;
    const lw = Math.max(2, Math.round(cw * 0.0065));
    const rGrad = fctx.createLinearGradient(0, ch * 0.06, 0, ch * 0.94);
    rGrad.addColorStop(0, '#441a13');
    rGrad.addColorStop(0.26, '#ad4d3c');
    rGrad.addColorStop(0.56, '#903a2c');
    rGrad.addColorStop(1, '#36130e');
    fctx.fillStyle = rGrad;
    fctx.fillRect(Math.round(rcx - lw / 2), Math.round(ch * 0.07), lw, Math.round(ch * 0.86));
  }

  /* Ombra incassata superiore e inferiore (feritoia della cornice bronzea) */
  const topSh = fctx.createLinearGradient(0, 0, 0, ch * 0.30);
  topSh.addColorStop(0, 'rgba(0,0,0,0.88)');
  topSh.addColorStop(0.45, 'rgba(0,0,0,0.34)');
  topSh.addColorStop(1, 'rgba(0,0,0,0)');
  fctx.fillStyle = topSh;
  fctx.fillRect(0, 0, cw, ch * 0.32);

  const botSh = fctx.createLinearGradient(0, ch, 0, ch * 0.70);
  botSh.addColorStop(0, 'rgba(0,0,0,0.84)');
  botSh.addColorStop(0.45, 'rgba(0,0,0,0.30)');
  botSh.addColorStop(1, 'rgba(0,0,0,0)');
  fctx.fillStyle = botSh;
  fctx.fillRect(0, ch * 0.68, cw, ch * 0.32);

  /* Ombra laterale ai bordi sinistro e destro della finestra */
  const leftSh = fctx.createLinearGradient(0, 0, cw * 0.03, 0);
  leftSh.addColorStop(0, 'rgba(0,0,0,0.68)');
  leftSh.addColorStop(1, 'rgba(0,0,0,0)');
  fctx.fillStyle = leftSh;
  fctx.fillRect(0, 0, cw * 0.035, ch);

  const rightSh = fctx.createLinearGradient(cw, 0, cw * 0.97, 0);
  rightSh.addColorStop(0, 'rgba(0,0,0,0.68)');
  rightSh.addColorStop(1, 'rgba(0,0,0,0)');
  fctx.fillStyle = rightSh;
  fctx.fillRect(cw * 0.965, 0, cw * 0.035, ch);

  /* Sottilissimo riflesso vetro orizzontale in alto */
  const gl = fctx.createLinearGradient(0, ch * 0.06, 0, ch * 0.24);
  gl.addColorStop(0, 'rgba(255,248,232,0)');
  gl.addColorStop(0.5, 'rgba(255,248,232,0.065)');
  gl.addColorStop(1, 'rgba(255,248,232,0)');
  fctx.fillStyle = gl;
  fctx.fillRect(0, ch * 0.06, cw, ch * 0.18);

  /* 3. Sprite dei glifi 0..9 (avorio caldo e rosso vernice invecchiato anni '50) */
  const gw = Math.round(dw * 1.12);
  const gh = Math.round(ch * 0.64);
  const makeGlyphs = (color, aged) => {
    const arr = [];
    for (let d = 0; d < 10; d += 1) {
      const c = document.createElement('canvas');
      c.width = gw;
      c.height = gh;
      const gctx = c.getContext('2d');
      gctx.textAlign = 'center';
      gctx.textBaseline = 'middle';
      const fontSize = Math.round(ch * 0.46);
      gctx.font = `600 ${fontSize}px "Helvetica Neue", "Arial", "Segoe UI", sans-serif`;
      gctx.save();
      gctx.translate(gw / 2, gh / 2 + fontSize * 0.03);
      gctx.scale(0.92, 1.0);
      gctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      gctx.shadowBlur = 2;
      gctx.shadowOffsetY = 1.5;
      if (aged) {
        const gGrad = gctx.createLinearGradient(0, -fontSize * 0.42, 0, fontSize * 0.42);
        gGrad.addColorStop(0, '#9c4333');
        gGrad.addColorStop(0.36, '#bc5c49');
        gGrad.addColorStop(0.68, '#a44736');
        gGrad.addColorStop(1, '#7c3024');
        gctx.fillStyle = gGrad;
      } else {
        gctx.fillStyle = color;
      }
      gctx.fillText(String(d), 0, 0);
      gctx.restore();

      if (aged) {
        /* Leggera patina/usura vernice smaltata sui numeri rossi dei secondi */
        gctx.save();
        gctx.globalCompositeOperation = 'source-atop';
        let gSeed = 4099 + d * 7919;
        const gRand = () => {
          gSeed = (gSeed * 16807) % 2147483647;
          return gSeed / 2147483647;
        };
        /* Velo caldo opaco tipo vernice scolorita dal tempo */
        gctx.fillStyle = 'rgba(54, 34, 24, 0.16)';
        gctx.fillRect(0, 0, gw, gh);
        /* Micro-puntinatura di usura e macchioline brunite */
        for (let k = 0; k < 46; k += 1) {
          const sx = gRand() * gw;
          const sy = gRand() * gh;
          const sr = 0.7 + gRand() * 2.0;
          gctx.fillStyle = k % 3 === 0
            ? `rgba(218, 176, 146, ${0.10 + gRand() * 0.12})`
            : `rgba(38, 18, 12, ${0.14 + gRand() * 0.20})`;
          gctx.beginPath();
          gctx.arc(sx, sy, sr, 0, Math.PI * 2);
          gctx.fill();
        }
        gctx.restore();
      }
      arr.push(c);
    }
    return arr;
  };

  v50OdoAssets = {
    cw,
    ch,
    dw,
    drums,
    bgCanvas,
    fgCanvas,
    glyphsIvory: makeGlyphs('#d6d0c4', false),
    glyphsRed: makeGlyphs('#b3513f', true)
  };
  return v50OdoAssets;
}

function drawV50OdoFrame(vals) {
  const a = buildV50OdoAssets();
  if (!a || !v50OdoCtx) return;
  const ctx = v50OdoCtx;
  const { cw, ch, drums, bgCanvas, fgCanvas, glyphsIvory, glyphsRed } = a;

  ctx.drawImage(bgCanvas, 0, 0);

  /* Raggio del cilindro tarato sulla foto: centrale ben raccolta + ~1/3 di cifra sopra e sotto */
  const R = ch * 0.68;
  const cy = ch * 0.50;
  const stepAng = (Math.PI * 2) / 10;

  for (let i = 0; i < drums.length; i += 1) {
    const d = drums[i];
    const mod = V50_ODO_MOD[i];
    const glyphs = d.sec ? glyphsRed : glyphsIvory;
    const val = vals[i];
    const base = Math.floor(val);
    const frac = val - base;
    const x0 = Math.round(d.x0);
    const wd = Math.round(d.x1) - x0;
    const dcx = x0 + wd * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 + 1, 0, Math.max(1, wd - 2), ch);
    ctx.clip();

    for (let off = -2; off <= 2; off += 1) {
      const digit = (((base + off) % mod) + mod) % mod;
      const theta = (off - frac) * stepAng;
      if (Math.abs(theta) > 1.38) continue;
      const scaleY = Math.cos(theta);
      if (scaleY <= 0.08) continue;
      const yProj = cy + R * Math.sin(theta);
      const sp = glyphs[digit];
      const drawW = wd * 0.96;
      const drawH = sp.height * scaleY;
      ctx.globalAlpha = Math.max(0.24, Math.min(1, 0.30 + 0.74 * Math.pow(scaleY, 0.85)));
      ctx.drawImage(sp, dcx - drawW * 0.5, yProj - drawH * 0.5, drawW, drawH);
    }

    ctx.restore();
  }

  ctx.globalAlpha = 1;
  ctx.drawImage(fgCanvas, 0, 0);
}

function stopV50OdoAnim() {
  if (v50OdoRaf) {
    cancelAnimationFrame(v50OdoRaf);
    v50OdoRaf = 0;
  }
}

function paintV50Odo(now, force) {
  if (!v50OdoRoot || !v50OdoCanvas || radioSkinId !== 'vintage50') {
    stopV50OdoAnim();
    return;
  }
  const hh = now.getHours();
  const mm = now.getMinutes();
  const ss = now.getSeconds();
  const target = [
    Math.floor(hh / 10),
    hh % 10,
    Math.floor(mm / 10),
    mm % 10,
    Math.floor(ss / 10),
    ss % 10
  ];
  const stamp = target.join('');
  if (!force && stamp === v50OdoPrev) return;

  const animate = Boolean(v50OdoPrev) && !force;
  v50OdoPrev = stamp;

  if (!animate) {
    stopV50OdoAnim();
    v50OdoCur = target.slice();
    v50OdoFrom = target.slice();
    v50OdoTo = target.slice();
    v50OdoTarget = target.slice();
    drawV50OdoFrame(v50OdoCur);
    return;
  }

  /* Imposta la rotazione sempre in avanti secondo il modulo di ciascun rullo */
  v50OdoTarget = target.slice();
  v50OdoFrom = v50OdoCur.slice();
  v50OdoTo = target.map((t, i) => {
    const mod = V50_ODO_MOD[i];
    const from = ((v50OdoFrom[i] % mod) + mod) % mod;
    v50OdoFrom[i] = from;
    const diff = ((t - Math.round(from)) % mod + mod) % mod;
    return from + diff;
  });

  v50OdoAnimT0 = performance.now();
  const DUR = 360;

  if (!v50OdoRaf) {
    const step = (ts) => {
      if (radioSkinId !== 'vintage50') {
        v50OdoRaf = 0;
        return;
      }
      const u = Math.max(0, Math.min(1, (ts - v50OdoAnimT0) / DUR));
      /* Curva meccanica fluida del tamburo */
      const ease = u < 0.5
        ? 4 * u * u * u
        : 1 - Math.pow(-2 * u + 2, 3) / 2;
      for (let i = 0; i < 6; i += 1) {
        v50OdoCur[i] = v50OdoFrom[i] + (v50OdoTo[i] - v50OdoFrom[i]) * ease;
      }
      drawV50OdoFrame(v50OdoCur);
      if (u < 1) {
        v50OdoRaf = requestAnimationFrame(step);
      } else {
        v50OdoRaf = 0;
        v50OdoCur = v50OdoTarget.slice();
        drawV50OdoFrame(v50OdoCur);
      }
    };
    v50OdoRaf = requestAnimationFrame(step);
  }
}

function tickRadioClock() {
  const now = new Date();
  if (clockHoursEl && clockMinsEl) {
    clockHoursEl.textContent = pad2(now.getHours());
    clockMinsEl.textContent = pad2(now.getMinutes());
  }
  if (coronaHoursEl) coronaHoursEl.textContent = pad2(now.getHours());
  if (coronaMinsEl) coronaMinsEl.textContent = pad2(now.getMinutes());
  if (coronaSecsEl) coronaSecsEl.textContent = pad2(now.getSeconds());
  if (coronaDateEl) {
    coronaDateEl.textContent = `${IT_DAYS[now.getDay()]}, ${now.getDate()} ${IT_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  }
  if (digitalHoursEl && digitalMinsEl) {
    digitalHoursEl.textContent = pad2(now.getHours());
    digitalMinsEl.textContent = pad2(now.getMinutes());
  }
  if (digitalSecsEl) digitalSecsEl.textContent = pad2(now.getSeconds());
  syncDigitalClockDate(now);
  if (digitalTempEl) {
    const t = Number.isFinite(localeWxTempC) ? localeWxTempC : window.__mytunerWxTempC;
    digitalTempEl.textContent = formatDigitalTemp(t);
  }
  if (clockThemeId === 'corona') paintCoronaCrown(now);
  paintV50Odo(now, false);
}

function stopCoronaAnim() {
  if (coronaRaf) {
    cancelAnimationFrame(coronaRaf);
    coronaRaf = 0;
  }
}

function startCoronaAnim() {
  stopCoronaAnim();
  if (clockThemeId !== 'corona') return;
  const loop = () => {
    paintCoronaCrown(new Date());
    coronaRaf = requestAnimationFrame(loop);
  };
  coronaRaf = requestAnimationFrame(loop);
}

function applyClockTheme() {
  const theme = CLOCK_THEMES.find((t) => t.id === clockThemeId) || CLOCK_THEMES[0];
  clockThemeId = theme.id;
  if (radioClockSlot) radioClockSlot.dataset.clock = clockThemeId;
  document.querySelectorAll('.radio-clock-slot .clock-skin').forEach((el) => {
    const on = el.dataset.clock === clockThemeId;
    el.classList.toggle('is-active', on);
    if (on) el.removeAttribute('hidden');
    else el.setAttribute('hidden', '');
  });
  if (clockThemeId === 'corona') {
    ensureCoronaCrown();
    startCoronaAnim();
  } else {
    stopCoronaAnim();
  }
  tickRadioClock();
}

function paintClockThemeList() {
  const list = document.getElementById('clockThemeList');
  if (!list) return;
  list.innerHTML = '';
  CLOCK_THEMES.forEach((theme, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'clock-theme-item';
    btn.dataset.id = theme.id;
    btn.setAttribute('role', 'option');
    if (theme.id === clockThemeId) {
      btn.classList.add('is-active');
      clockThemeFocus = idx;
    }
    const prev = document.createElement('span');
    prev.className = `clock-theme-preview is-${theme.preview}`;
    prev.setAttribute('aria-hidden', 'true');
    if (theme.preview === 'casio') {
      prev.innerHTML = '<span class="pv-lcd">12:45</span>';
    } else if (theme.preview === 'digital') {
      prev.innerHTML = '<span class="pv-digital"><b>10:09</b><i>FM</i></span>';
    } else {
      prev.innerHTML = '<span class="pv-corona-half"><i class="pv-arc"></i><b>15:42</b></span>';
    }
    const name = document.createElement('span');
    name.className = 'clock-theme-name';
    name.textContent = theme.name;
    btn.append(prev, name);
    list.append(btn);
  });
  paintClockThemeFocus();
}

function paintClockThemeFocus() {
  const items = [...document.querySelectorAll('#clockThemeList .clock-theme-item')];
  items.forEach((el, i) => {
    el.classList.toggle('is-focus', i === clockThemeFocus);
    el.setAttribute('aria-selected', String(i === clockThemeFocus));
  });
  items[clockThemeFocus]?.scrollIntoView?.({ block: 'nearest' });
}

function selectClockTheme(id) {
  const next = CLOCK_THEMES.some((t) => t.id === id) ? id : 'casio';
  clockThemeId = next;
  persistClockThemeId();
  applyClockTheme();
  paintClockThemeList();
  flash(CLOCK_THEMES.find((t) => t.id === next)?.name || 'CLOCK', true);
  scheduleRemoteState();
}

function openClockPane(on, opts = {}) {
  const pane = document.getElementById('monitorClockPane');
  if (!pane) return;
  if (on) {
    paintClockThemeList();
    showSettingsPage('clock', { dir: opts.dir || 'forward', instant: opts.instant });
  } else {
    showSettingsPage('home', { dir: opts.dir || 'back', instant: opts.instant });
  }
  scheduleRemoteState();
}

function isClockPaneOpen() {
  return isMonitorSettingsOpen() && settingsPage === 'clock';
}

function tickCasioClock() {
  tickRadioClock();
}

function initCasioClock() {
  try {
    clockThemeId = readClockThemeId();
    clockTintId = readClockTintId();
    ensureCoronaCrown();
    applyClockTheme();
    applyClockTint();
    window.clearInterval(clockTimer);
    clockTimer = window.setInterval(() => {
      try { tickRadioClock(); } catch (e) { /* ignore */ }
    }, 1000);
    if (radioClockSlot && !radioClockSlot.dataset.tintBound) {
      radioClockSlot.dataset.tintBound = '1';
      radioClockSlot.setAttribute('role', 'button');
      radioClockSlot.setAttribute('tabindex', '0');
      radioClockSlot.setAttribute('aria-label', 'Cambia colore orologio');
      radioClockSlot.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        try { cycleClockTint(); } catch (e) { /* ignore */ }
      });
      radioClockSlot.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        try { cycleClockTint(); } catch (e) { /* ignore */ }
      });
    }
  } catch (e) {
    console.warn('initCasioClock', e);
  }
}

function buildSMeterScale() {
  const ticks = document.querySelector('.smeter-ticks');
  if (!ticks) return;
  const ns = 'http://www.w3.org/2000/svg';
  const cx = 100;
  const cy = 108;
  const r0 = 78;
  /* 0 → S1 … ~0.60 → S9 … 1 → +60dB — più tacche = più definizione */
  const marks = [
    { t: 0.00, label: '1', major: true },
    { t: 0.06, label: '', major: false },
    { t: 0.12, label: '', major: false },
    { t: 0.17, label: '', major: false },
    { t: 0.22, label: '3', major: true },
    { t: 0.27, label: '', major: false },
    { t: 0.32, label: '', major: false },
    { t: 0.36, label: '', major: false },
    { t: 0.40, label: '5', major: true },
    { t: 0.44, label: '', major: false },
    { t: 0.48, label: '', major: false },
    { t: 0.52, label: '7', major: true },
    { t: 0.56, label: '', major: false },
    { t: 0.60, label: '9', major: true },
    { t: 0.66, label: '', major: false },
    { t: 0.72, label: '+20dB', major: true, db: true },
    { t: 0.79, label: '', major: false },
    { t: 0.86, label: '+40dB', major: true, db: true, red: true },
    { t: 0.93, label: '', major: false },
    { t: 1.00, label: '+60dB', major: true, db: true }
  ];
  for (const mark of marks) {
    const ang = (-48 + mark.t * 96) * (Math.PI / 180);
    const len = mark.major ? (mark.db ? 11 : 12) : 7;
    const x1 = cx + Math.sin(ang) * (r0 - len);
    const y1 = cy - Math.cos(ang) * (r0 - len);
    const x2 = cx + Math.sin(ang) * r0;
    const y2 = cy - Math.cos(ang) * r0;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('class', mark.major ? 'smeter-tick' : 'smeter-tick is-minor');
    line.setAttribute('x1', x1.toFixed(2));
    line.setAttribute('y1', y1.toFixed(2));
    line.setAttribute('x2', x2.toFixed(2));
    line.setAttribute('y2', y2.toFixed(2));
    ticks.appendChild(line);
    if (!mark.label) continue;
    const tx = cx + Math.sin(ang) * (r0 - (mark.db ? 21 : 24));
    const ty = cy - Math.cos(ang) * (r0 - (mark.db ? 21 : 24));
    const text = document.createElementNS(ns, 'text');
    text.setAttribute('class', `smeter-num${mark.db ? ' is-db' : ''}${mark.red ? ' is-red' : ''}`);
    text.setAttribute('x', tx.toFixed(2));
    text.setAttribute('y', ty.toFixed(2));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'middle');
    text.textContent = mark.label;
    ticks.appendChild(text);
  }
}

function signalMeterTarget(frameMax) {
  if (!state.power || state.stopped) return 0;
  const { station, dist } = nearest();
  const lock = station ? lockOf(dist) : 0;
  const tuned = Boolean(state.locked) || lock > 0.72;
  if (castUi.casting && tuned) {
    return clamp(0.55 + lock * 0.35, 0.4, 0.95);
  }
  if (!engine.ready) return lock * 0.35;
  const audio = clamp(frameMax, 0, 1);
  if (tuned) {
    return clamp(0.42 + audio * 0.5 + lock * 0.12, 0.28, 1);
  }
  if (lock > 0.2) return clamp(lock * 0.55 + audio * 0.1, 0, 0.48);
  return clamp(audio * 0.12, 0, 0.12);
}

const v50SignalNeedle = document.getElementById('v50SignalNeedle');
/* Meter SIGNAL V50 in px della foto (155×99): perno ≠ centro arco, la lunghezza cambia con l'angolo */
const V50_SM = { h: 99, pcx: 0.3, pcy: 13.8, r: 58.5, rest: 45.8 };
function v50NeedleHeightPct(angDeg) {
  const a = (angDeg * Math.PI) / 180;
  const b = V50_SM.pcx * Math.sin(a) - V50_SM.pcy * Math.cos(a);
  const c = V50_SM.pcx * V50_SM.pcx + V50_SM.pcy * V50_SM.pcy - V50_SM.r * V50_SM.r;
  const t = -b + Math.sqrt(Math.max(0, b * b - c));
  return (t / V50_SM.h) * 100;
}

function applySMeterNeedles(level) {
  const lv = clamp(level, 0, 1);
  if (sNeedle) {
    const ang = -48 + lv * 96;
    sNeedle.style.transform = `translateX(-50%) rotate(${ang.toFixed(2)}deg)`;
  }
  /* Sempre aggiornato anche fuori dalla V50: al rientro non riparte da zero. */
  if (v50SignalNeedle) {
    const ang = -V50_SM.rest + lv * V50_SM.rest * 2;
    v50SignalNeedle.style.transform = `translateX(-50%) rotate(${ang.toFixed(2)}deg)`;
    v50SignalNeedle.style.height = `${v50NeedleHeightPct(ang).toFixed(2)}%`;
  }
}

function paintSMeter(frameMax) {
  const target = signalMeterTarget(frameMax);
  sMeterSmooth += (target - sMeterSmooth) * (target > sMeterSmooth ? 0.22 : 0.12);
  const wobble = state.power && !state.stopped && sMeterSmooth > 0.2
    ? Math.sin(performance.now() / 180) * 0.012 * sMeterSmooth
    : 0;
  applySMeterNeedles(sMeterSmooth + wobble);
}

/* Vintage 50: calo di tensione soft su CH± / LED cassa (ogni tanto) */
const v50SignalLed = document.getElementById('v50SignalLed');
let v50BrownoutTimer = 0;
let v50BrownoutIdleTimer = 0;

function v50BrownoutTargets() {
  /* Solo channel sotto: niente traballio sulla lucina cassa */
  const up = document.querySelector('.radio.skin-vintage50 .key-well:has(#btnChUp)');
  const down = document.querySelector('.radio.skin-vintage50 .key-well:has(#btnChDown)');
  return [up, down].filter(Boolean);
}

function clearV50Glitch() {
  window.clearTimeout(v50BrownoutTimer);
  window.clearTimeout(v50BrownoutIdleTimer);
  v50BrownoutTimer = 0;
  v50BrownoutIdleTimer = 0;
  for (const el of v50BrownoutTargets()) el.classList.remove('is-brownout');
}

function runV50BrownoutDip() {
  if (!state.power || radioSkinId !== 'vintage50') return;
  const targets = v50BrownoutTargets();
  if (!targets.length) return;
  /* Uno o due LED “perdono tensione” un attimo, poi riprendono */
  const pick = targets.filter(() => Math.random() < 0.7);
  const list = pick.length ? pick : [targets[Math.floor(Math.random() * targets.length)]];
  for (const el of list) el.classList.add('is-brownout');
  const hold = 140 + Math.random() * 220;
  v50BrownoutTimer = window.setTimeout(() => {
    for (const el of list) el.classList.remove('is-brownout');
  }, hold);
}

function scheduleV50IdleGlitch() {
  window.clearTimeout(v50BrownoutIdleTimer);
  if (!state.power || radioSkinId !== 'vintage50') return;
  /* Raro: ogni ~12–40 s */
  const wait = 12000 + Math.random() * 28000;
  v50BrownoutIdleTimer = window.setTimeout(() => {
    if (!state.power || radioSkinId !== 'vintage50') return;
    runV50BrownoutDip();
    scheduleV50IdleGlitch();
  }, wait);
}

function runV50BootGlitches() {
  clearV50Glitch();
  if (radioSkinId !== 'vintage50' || !state.power) return;
  /* All’accensione: 1–2 cali soft, niente sfarfallio maniacale */
  v50BrownoutTimer = window.setTimeout(() => {
    runV50BrownoutDip();
    if (Math.random() < 0.65) {
      v50BrownoutTimer = window.setTimeout(() => {
        runV50BrownoutDip();
        scheduleV50IdleGlitch();
      }, 350 + Math.random() * 500);
    } else {
      scheduleV50IdleGlitch();
    }
  }, 280 + Math.random() * 420);
}

const PAUSE_WORD_TOP = 0.92;
/* Centro verticale dello spettro (punto di riposo della scritta) */
const PAUSE_WORD_MID = 0.50;
const PAUSE_WORD_EXIT_Y = 1.22;
const PAUSE_OLA_DELAY_MS = 3000;
const pauseWordY = [PAUSE_WORD_TOP, PAUSE_WORD_TOP, PAUSE_WORD_TOP, PAUSE_WORD_TOP, PAUSE_WORD_TOP, PAUSE_WORD_TOP];
let pauseWordActive = false;
let pauseWordExiting = false;
let pauseFxOlaTimer = 0;

function clearSpecPauseFx() {
  if (pauseFxOlaTimer) clearTimeout(pauseFxOlaTimer);
  pauseFxOlaTimer = 0;
  if (specPause) specPause.classList.remove('is-ola-ready', 'is-rolling');
}

function armSpecPauseFx() {
  clearSpecPauseFx();
  if (!specPause) return;
  pauseFxOlaTimer = window.setTimeout(() => {
    pauseFxOlaTimer = 0;
    if (!state.power || !state.stopped || !pauseWordActive) return;
    specPause.classList.add('is-ola-ready');
  }, PAUSE_OLA_DELAY_MS);
}

function resetSpecPauseWord() {
  clearSpecPauseFx();
  pauseWordActive = false;
  pauseWordExiting = false;
  for (let i = 0; i < pauseWordY.length; i += 1) pauseWordY[i] = PAUSE_WORD_TOP;
}

function beginSpecPauseExit() {
  if (!pauseWordActive && !pauseWordExiting) return;
  clearSpecPauseFx();
  pauseWordExiting = true;
  pauseWordActive = false;
}

let pauseMotionAt = 0;

function pauseMotionScale(now) {
  const prev = pauseMotionAt || now;
  pauseMotionAt = now;
  const dt = Math.max(0, Math.min(100, now - prev));
  return dt / 16.67;
}

function nearestBarIndexForSlot(slot) {
  const n = fills.length;
  if (n <= 1) return 0;
  return Math.max(0, Math.min(n - 1, Math.round(slot * (n - 1))));
}

function paintSpecPauseWord(now) {
  if (!specPause || !specPauseChars.length || !barsHost) return;
  const wantShow = Boolean(
    state.power
    && state.stopped
    && state.viewMode !== 'video'
    && !specPanel?.hidden
  );
  if (!wantShow && !pauseWordActive && !pauseWordExiting) return;
  const n = specPauseChars.length;
  const wordSpan = 0.64;
  const wordStart = (1 - wordSpan) / 2;
  const step = pauseMotionScale(now || performance.now());

  const placeLetters = () => {
    for (let li = 0; li < n; li += 1) {
      const el = specPauseChars[li];
      const slot = wordStart + ((li + 0.5) / n) * wordSpan;
      el.style.left = `${(slot * 100).toFixed(2)}%`;
      el.style.bottom = `${(pauseWordY[li] * 100).toFixed(1)}%`;
    }
  };

  /* Uscita verso l’alto quando si toglie la pausa */
  if (!wantShow) {
    if (pauseWordActive) beginSpecPauseExit();
    if (pauseWordExiting) {
      let allGone = true;
      for (let li = 0; li < n; li += 1) {
        pauseWordY[li] += (0.055 + Math.max(0, pauseWordY[li] - PAUSE_WORD_MID) * 0.08) * step;
        if (pauseWordY[li] < PAUSE_WORD_EXIT_Y) allGone = false;
      }
      placeLetters();
      if (allGone) {
        resetSpecPauseWord();
        specPause.classList.add('is-hidden');
        specPause.setAttribute('aria-hidden', 'true');
        return;
      }
      specPause.classList.remove('is-hidden');
      specPause.setAttribute('aria-hidden', 'false');
      return;
    }
    specPause.classList.add('is-hidden');
    specPause.setAttribute('aria-hidden', 'true');
    return;
  }

  pauseWordExiting = false;
  if (!pauseWordActive) {
    pauseWordActive = true;
    for (let i = 0; i < pauseWordY.length; i += 1) pauseWordY[i] = PAUSE_WORD_TOP;
    pauseMotionAt = now || performance.now();
    armSpecPauseFx();
    placeLetters();
  }
  specPause.classList.remove('is-hidden');
  specPause.setAttribute('aria-hidden', 'false');

  /*
    Come la PAUSA video: parola stretta al centro (non sparsa su tutto lo spettro).
    Il gate verticale usa la barra LED più vicina sotto ogni lettera.
  */
  for (let li = 0; li < n; li += 1) {
    const slot = wordStart + ((li + 0.5) / n) * wordSpan;
    const bi = nearestBarIndexForSlot(slot);
    const rowPeak = peaks[bi] || 0;
    const gate = Math.max(PAUSE_WORD_MID, rowPeak);
    /* Caduta a tempo (60 fps): su iPhone non deve dipendere da quanti frame arrivano. */
    const drop = (0.022 + Math.max(0, pauseWordY[li] - gate) * 0.07) * step;
    pauseWordY[li] = Math.max(gate, pauseWordY[li] - drop);
  }
  placeLetters();
}

const specFillY = new Array(SPEC.length).fill('');
const specCapY = new Array(SPEC.length).fill('');

function frame(now) {
  requestAnimationFrame(frame);
  const tNow = Number.isFinite(now) ? now : performance.now();
  /* Flutter rumore solo in ascolto locale; spettro anche in Cast (stream muto) */
  if (!castUi.casting) engine.flutter(tNow);
  else if (tNow - castSpecDelay.lastKeepAliveAt > 900) {
    castSpecDelay.lastKeepAliveAt = tNow;
    keepCastSpectrumAlive();
  }
  const powered = state.power && !state.stopped;
  if (engine.ready && powered) {
    if (engine.ctx.state === 'suspended') engine.ctx.resume().catch(() => {});
    engine.analyser.getByteFrequencyData(engine.bins);
  }
  let frameMax = 0.08;
  if (powered && engine.ready && engine.bins) {
    for (let i = 0; i < SPEC.length; i += 1) {
      rawLevels[i] = bandEnergy(engine.bins, SPEC[i].hz, engine.ctx.sampleRate);
      if (rawLevels[i] > frameMax) frameMax = rawLevels[i];
    }
  } else {
    rawLevels.fill(0);
    frameMax = 0;
  }

  /* Cast: paint ritardato (~2s) per seguire la musica della cassa, non lo stream locale anticipato. */
  let paintLevels = rawLevels;
  let paintMax = frameMax;
  if (castUi.casting) {
    if (!castSpecDelay.wasCasting) {
      clearCastSpecDelay();
      castSpecDelay.wasCasting = true;
      keepCastSpectrumAlive();
    }
    pushCastSpecSample(tNow, rawLevels, frameMax);
    const delayed = takeCastSpecDelayed(tNow);
    if (delayed) {
      paintLevels = delayed.levels;
      paintMax = delayed.frameMax;
    }
  } else if (castSpecDelay.wasCasting) {
    clearCastSpecDelay();
    castSpecDelay.wasCasting = false;
  }

  for (let i = 0; i < SPEC.length; i += 1) {
    let level = 0;
    if (powered && engine.ready && engine.bins) {
      const raw = paintLevels[i] || 0;
      const relative = raw / Math.max(paintMax, 0.08);
      const shaped = Math.pow(Math.max(0, relative), 1.25);
      level = Math.max(0.03, Math.min(0.94, shaped * 0.75 + raw * 0.55));
      peaks[i] = Math.max(level, peaks[i] * 0.96);
    } else if (state.power && state.stopped) {
      peaks[i] *= 0.62;
      if (peaks[i] < 0.012) peaks[i] = 0;
      level = peaks[i];
    } else {
      peaks[i] *= 0.96;
      level = 0;
    }
    const fill = level > 0 ? `scaleY(${level.toFixed(3)})` : 'scaleY(0)';
    if (specFillY[i] !== fill) {
      specFillY[i] = fill;
      fills[i].style.transform = fill;
    }
    const cap = `${(peaks[i] * 100).toFixed(1)}%`;
    if (specCapY[i] !== cap) {
      specCapY[i] = cap;
      caps[i].style.bottom = cap;
      if (caps[i].style.transform) caps[i].style.transform = '';
    }
  }
  paintSpecPauseWord(tNow);
  paintSMeter(paintMax);
  if (powered && engine.ready) maybeBassGlassFlick(tNow, paintMax);
}

function resumeDialZoomFlair() {
  if (!state.power) return;
  /* In zoom le stesse animazioni del dial devono ripartire subito */
  scheduleNameSweep(600 + Math.random() * 900);
  scheduleWxFlair(900 + Math.random() * 1200);
  scheduleAlbumArtFlip(1100 + Math.random() * 1600);
  if (!isIOS) scheduleGlassAmbientFlick(1400 + Math.random() * 1600);
  window.setTimeout(() => {
    if (panelZoomMode !== 'dial' || !state.power) return;
    playNameSweep();
  }, 700);
}

/* Android: icona WhatsApp a destra sul dial, subito prima della sveglia */
const dialWaIco = document.getElementById('dialWaIco');
const dialWaCount = document.getElementById('dialWaCount');
let waMsgCount = 0;
let waAccessAsked = false;

function paintDialWaIco() {
  if (!dialWaIco) return;
  const n = Math.max(0, waMsgCount | 0);
  const lit = n > 0;
  dialWaIco.classList.toggle('is-lit', lit);
  dialWaIco.setAttribute('aria-pressed', String(lit));
  if (lit) {
    const label = n === 1 ? '1 messaggio WhatsApp' : `${n} messaggi WhatsApp`;
    dialWaIco.title = label;
    dialWaIco.setAttribute('aria-label', label);
  } else {
    dialWaIco.title = 'WhatsApp';
    dialWaIco.setAttribute('aria-label', 'WhatsApp');
  }
  if (dialWaCount) {
    if (lit) {
      dialWaCount.hidden = false;
      dialWaCount.textContent = n > 9 ? '9+' : String(n);
    } else {
      dialWaCount.hidden = true;
      dialWaCount.textContent = '0';
    }
  }
}

function bumpWaMessage(count) {
  const add = Number.isFinite(Number(count)) && Number(count) > 0 ? Math.floor(Number(count)) : 1;
  waMsgCount = Math.min(99, waMsgCount + add);
  paintDialWaIco();
}

function clearWaMessages() {
  waMsgCount = 0;
  paintDialWaIco();
}

function initWhatsAppDialAlert() {
  const native = window.MyTunerNative;
  if (!dialWaIco) return;
  paintDialWaIco();
  if (!native?.hasWhatsAppNotify?.()) return;

  dialWaIco.addEventListener('click', (event) => {
    event.stopPropagation();
    clearWaMessages();
    try { native.openWhatsApp?.(); } catch (e) { /* ignore */ }
  });

  native.onWhatsAppNotify?.((ev) => {
    if (ev?.kind && ev.kind !== 'message') return;
    bumpWaMessage(ev?.count);
  });

  /* Una sola volta: se manca il permesso, apri le impostazioni di sistema */
  native.whatsAppAccessEnabled?.().then((ok) => {
    if (ok || waAccessAsked) return;
    waAccessAsked = true;
    try {
      const key = 'mytuner-wa-access-asked';
      if (localStorage.getItem(key) === '1') return;
      localStorage.setItem(key, '1');
    } catch (e) { /* ignore */ }
    window.setTimeout(() => {
      try { native.openWhatsAppAccessSettings?.(); } catch (e) { /* ignore */ }
    }, 1200);
  }).catch(() => {});
}

initWhatsAppDialAlert();

function placeVolumeNumbers() {
  const ticks = document.getElementById('volTicks');
  for (let i = 0; i <= 10; i += 1) {
    const deg = -150 + (i / 10) * 300;
    const rad = (deg * Math.PI) / 180;
    const span = document.createElement('span');
    span.textContent = String(i);
    span.style.left = `${50 + Math.sin(rad) * 47}%`;
    span.style.top = `${50 - Math.cos(rad) * 47}%`;
    volNums.append(span);

    if (!ticks) continue;
    for (let t = 0; t < 5; t += 1) {
      if (i === 10 && t > 0) break;
      const tickDeg = deg + (t / 5) * 30;
      const tickRad = (tickDeg * Math.PI) / 180;
      const major = t === 0;
      const r = major ? 39.5 : 38.2;
      const tick = document.createElement('i');
      tick.className = major ? 'tick major' : 'tick';
      tick.style.left = `${50 + Math.sin(tickRad) * r}%`;
      tick.style.top = `${50 - Math.cos(tickRad) * r}%`;
      tick.style.transform = `translate(-50%, -50%) rotate(${tickDeg}deg)`;
      ticks.append(tick);
    }
  }
}

/** Linea TUNING→FM: su live o su un chassis ghost (già composta, niente apparizione ritardata). */
function placeTuneBridge(scopeEl = null) {
  const root = scopeEl || null;
  const radioRoot = root?.closest?.('.radio') || radio;
  const bridge = root ? root.querySelector('.tune-bridge') : tuneBridge;
  const controls = root ? root.querySelector('.controls') : controlsEl;
  const lblT = root ? root.querySelector('#lblTune') : lblTune;
  const lblB = root ? root.querySelector('#lblBand') : lblBand;
  const bandBtn = root ? root.querySelector('#btnBand') : btnBand;
  if (!bridge || !controls || !lblT || !lblB || !bandBtn) return;
  const portrait = window.matchMedia('(orientation: portrait)').matches
    && !radioRoot?.classList.contains('is-classic-niche-uiscale');
  if (portrait || radioRoot?.classList.contains('skin-vintage50') || radioRoot?.classList.contains('skin-mini50') || radioRoot?.classList.contains('skin-sonora')) {
    bridge.style.display = 'none';
    return;
  }

  const box = controls.getBoundingClientRect();
  const tune = lblT.getBoundingClientRect();
  const fm = lblB.getBoundingClientRect();
  const well = bandBtn.closest('.key-well') || bandBtn;
  const wellBox = well.getBoundingClientRect();
  /* Lo scaffale scala la radio con transform: i rettangoli visivi sono piccoli,
     ma left/width sono nello spazio del layout. Senza questa correzione la linea
     risulta corta e viene spenta finché la radio non è vicina. */
  const scaleX = controls.offsetWidth > 0 ? box.width / controls.offsetWidth : 1;
  const scaleY = controls.offsetHeight > 0 ? box.height / controls.offsetHeight : 1;
  const sx = scaleX > 0.05 ? scaleX : 1;
  const sy = scaleY > 0.05 ? scaleY : 1;

  const startX = (tune.right - box.left) / sx + 5;
  /* iOS stretto: fino a poco prima del tasto; altrimenti fino alla scritta FM */
  let endX = (fm.left - box.left) / sx - 2;
  if (isIOS) {
    endX = Math.min(endX, (wellBox.left - box.left) / sx - 8);
  }
  /* stessa altezza delle due scritte TUNING / FM */
  const y = (((tune.top + tune.bottom) / 2 + (fm.top + fm.bottom) / 2) / 2 - box.top) / sy;

  const width = endX - startX;
  if (width < 12) {
    bridge.style.display = 'none';
    return;
  }

  bridge.style.display = 'block';
  bridge.style.left = `${startX}px`;
  bridge.style.top = `${y}px`;
  bridge.style.width = `${width}px`;
  bridge.style.right = 'auto';
}

function placeTuneScale() {
  const ticks = document.getElementById('tuneTicks');
  const nums = document.getElementById('tuneNums');
  if (!ticks || !nums) return;
  ticks.replaceChildren();
  nums.replaceChildren();

  /* Due anelli fissi (incisi): FM fuori, AM dentro — non si ricostruiscono al cambio banda */
  const rings = [
    {
      band: 'fm',
      min: FM.min,
      max: FM.max,
      labels: [88, 90, 92, 94, 96, 98, 100, 102, 104, 106, 108],
      steps: 4,
      numR: 47,
      majorR: 39.5,
      minorR: 38.2
    },
    {
      band: 'am',
      min: AM.min,
      max: AM.max,
      labels: [530, 600, 700, 800, 900, 1000, 1200, 1400, 1600],
      steps: 2,
      numR: 43.2,
      majorR: 36.2,
      minorR: 35.2
    }
  ];

  const placeAt = (deg, r) => {
    const rad = (deg * Math.PI) / 180;
    return {
      left: `${50 + Math.sin(rad) * r}%`,
      top: `${50 - Math.cos(rad) * r}%`
    };
  };

  for (const ring of rings) {
    const span = ring.max - ring.min;
    for (let i = 0; i < ring.labels.length; i += 1) {
      const p = (ring.labels[i] - ring.min) / span;
      const deg = -150 + clamp(p, 0, 1) * 300;
      const pos = placeAt(deg, ring.numR);
      const spanEl = document.createElement('span');
      spanEl.className = `tune-lab is-${ring.band}`;
      spanEl.dataset.freq = String(ring.labels[i]);
      spanEl.textContent = String(ring.labels[i]);
      spanEl.style.left = pos.left;
      spanEl.style.top = pos.top;
      nums.append(spanEl);

      const mpos = placeAt(deg, ring.majorR);
      const major = document.createElement('i');
      /* niente is-fm/is-am sui tacchi: aspetto meccanico fisso */
      major.className = ring.band === 'am' ? 'tick major tick-inner' : 'tick major';
      major.style.left = mpos.left;
      major.style.top = mpos.top;
      major.style.transform = `translate(-50%, -50%) rotate(${deg}deg)`;
      ticks.append(major);

      if (i >= ring.labels.length - 1) continue;
      const next = ring.labels[i + 1];
      for (let t = 1; t < ring.steps; t += 1) {
        const mid = ring.labels[i] + ((next - ring.labels[i]) * t) / ring.steps;
        const mp = (mid - ring.min) / span;
        const mdeg = -150 + clamp(mp, 0, 1) * 300;
        const tpos = placeAt(mdeg, ring.minorR);
        const tick = document.createElement('i');
        tick.className = ring.band === 'am' ? 'tick tick-inner' : 'tick';
        tick.style.left = tpos.left;
        tick.style.top = tpos.top;
        tick.style.transform = `translate(-50%, -50%) rotate(${mdeg}deg)`;
        ticks.append(tick);
      }
    }
  }

  /* Legende bilanciate: FM a sinistra (inizio scala), AM a destra vicino al 108 */
  const tagFm = document.createElement('span');
  tagFm.className = 'tune-lab tune-band-tag is-fm';
  tagFm.textContent = 'FM';
  Object.assign(tagFm.style, placeAt(-158, 48.2));
  nums.append(tagFm);
  const tagAm = document.createElement('span');
  tagAm.className = 'tune-lab tune-band-tag is-am';
  tagAm.textContent = 'AM';
  /* Stessa r (altezza) di FM; angolo un filo prima del 108 per non sovrapporsi */
  Object.assign(tagAm.style, placeAt(146, 48.2));
  nums.append(tagAm);
}

function ensurePlaying() {
  if (!state.power || state.stopped) return;
  if (castUi.casting) {
    muteTabletAudio(true);
    return;
  }
  if (engine.streaming) {
    if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
    return;
  }
  settleTune();
}

function showLockedName() {
  const { station, dist } = nearest();
  state.locked = station && dist < bandSpec().win * 0.45 ? station : null;
  paintStation();
  paintViewAvail();
}

async function loadStations() {
  try {
    const response = await fetch(hubUrl('/api/stations'));
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    const fm = Array.isArray(data.fm) ? data.fm : [];
    const am = Array.isArray(data.am) ? data.am : [];
    if (fm.length) catalog.fm = applyBrandFreqs(ensureLocalStations(fm.map(withVideo)));
    if (am.length) catalog.am = am.map(withVideo);
  } catch (e) {
    if (!catalog.fm.length) catalog.fm = FALLBACK.fm.map((s) => withVideo({ ...s }));
    if (!catalog.am.length) catalog.am = FALLBACK.am.map((s) => withVideo({ ...s }));
  }
  if (!catalog.fm.length) catalog.fm = FALLBACK.fm.map((s) => withVideo({ ...s }));
  if (!catalog.am.length) catalog.am = FALLBACK.am.map((s) => withVideo({ ...s }));
  catalog.fm = applyBrandFreqs(ensureLocalStations(catalog.fm.map((s) => withVideo({ ...s }))));
  try { prefetchStationLogos(allCatalogStations()); } catch (e) { /* ignore */ }
  rebuildDialForMode();
  showLockedName();
  paintModeTag();
  refreshLocaleFromZone();
  try {
    if (isStationsPaneOpen()) paintSettingsStationsGrid();
  } catch (e) { /* ignore */ }
  /* Dopo il primo paint: evita splash PWA bloccata su HLS/audio all’avvio */
  window.setTimeout(() => {
    paintOnlineStatus();
    if (navigator.onLine) {
      if (state.power && !state.stopped) settleTune();
      syncVideoView();
      requestZoneFromGps();
    } else if (state.power && !state.stopped) {
      /* Offline: UI ok, niente stream — resta sulla stazione/catalogo locale */
      try { showLockedName(); } catch (e) { /* ignore */ }
    }
  }, 0);
}

let wasOnline = typeof navigator.onLine === 'boolean' ? navigator.onLine : true;

function paintOnlineStatus() {
  const online = typeof navigator.onLine === 'boolean' ? navigator.onLine : true;
  radio?.classList.toggle('is-offline', !online);
  const badge = document.getElementById('dialOffline');
  if (badge) badge.hidden = online;
  if (!online && wasOnline) {
    try { flash('RADIO OFFLINE', true); } catch (e) { /* ignore */ }
  }
  wasOnline = online;
}

function onNetworkOnline() {
  paintOnlineStatus();
  try { onTabletResume(); } catch (e) { /* ignore */ }
  if (state.power && !state.stopped) {
    try { settleTune(); } catch (e) { /* ignore */ }
  }
}

function onNetworkOffline() {
  paintOnlineStatus();
}

document.addEventListener('pointerdown', (event) => {
  const turningOff = event.target.closest('#btnPower') && state.power;
  const stopping = event.target.closest('#btnStop') && state.power && !state.stopped;
  if (castUi.casting) {
    muteTabletAudio(true);
    if (turningOff || stopping) return;
    if (event.target.closest('#btnCast, #btnPower, #btnStop, #btnChUp, #btnChDown, #volKnob, #tuneKnob, #mini50BtnFm, #mini50BtnAm, #mini50ToneKnob, #mini50ToneSlider, #btnSpecSettings, #btnViewMode, #btnFaceEdit, .v50-edit-bar, #v50Paint, .band-body, .monitor-settings, .monitor-cast')) return;
    return;
  }
  engine.start();
  try { resumeSceneVideoBg(); } catch (e) { /* ignore */ }
  engine.setVolume(state.volume / 10);
  engine.setTone(state.bass, state.treble);
  if (turningOff || stopping) return;
  if (event.target.closest('#tuneKnob, .band-body, #btnBand, #btnAuto, #btnPreset, #btnMono, #btnCast, #btnChUp, #btnChDown, #mini50BtnFm, #mini50BtnAm, #mini50ToneKnob, #mini50ToneSlider, .sonora-ui')) return;
  ensurePlaying();
}, true);

document.addEventListener('contextmenu', (event) => event.preventDefault());

document.addEventListener('visibilitychange', () => {
  if (castUi.casting) {
    muteTabletAudio(true);
    return;
  }
  if (document.visibilityState === 'hidden') {
    stopGlassAmbientFlick();
    stopWxFlair();
    stopAlbumArtFlip();
    stopNameSweep();
    try { pauseSceneVideoBg(); } catch (e) { /* ignore */ }
    /* Non passare ad audio “solo background” se stiamo aspettando il tap per lo schermo */
    if (!pendingDisplayWake) enterIosBackgroundAudio();
    return;
  }
  try { resumeSceneVideoBg(); } catch (e) { /* ignore */ }
  leaveIosBackgroundAudio();
  if (pendingDisplayWake) {
    completeRemotePowerOn('visible');
    return;
  }
  if (!state.power || state.stopped) return;
  if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
  if (isIOS && !engine.streaming) settleTune();
  if (remoteLinked) syncRemoteWakeLock();
  if (!isIOS) {
    scheduleGlassAmbientFlick(5000 + Math.random() * 8000);
    scheduleWxFlair(3500 + Math.random() * 6000);
    scheduleAlbumArtFlip(5000 + Math.random() * 9000);
    scheduleNameSweep(3000 + Math.random() * 5000);
  }
});

window.addEventListener('pagehide', () => {
  if (!castUi.casting) enterIosBackgroundAudio();
});

window.addEventListener('pageshow', () => {
  if (!castUi.casting) leaveIosBackgroundAudio();
});

bindKnob(tuneKnob, (delta) => {
  /* Continuo + fruscio; sensibilità ridotta per centrare meglio le stazioni */
  remoteTuneLeave = null;
  const before = currentFreq();
  const spec = bandSpec();
  const full = (300 * Math.PI) / 180;
  const span = spec.max - spec.min;
  setFreq(before + (delta / full) * span * 0.16, { drag: true });
  return Math.abs(currentFreq() - before) > 1e-6;
}, () => {
  remoteTuneLeave = null;
  settleTune();
});

bindKnob(volKnob, (delta) => {
  const before = state.volume;
  const full = (300 * Math.PI) / 180;
  state.volume = clamp(before + (delta / full) * 10, 0, 10);
  if (state.volume === before) return false;
  paintVolume({ animate: false });
  if (videoAudioLatched) setStationVideoGain();
  if (castUi.casting) {
    muteTabletAudio(true);
    setCastVolume(state.volume / 10);
  } else if (iosBgHandoff) {
    audio.volume = clamp(state.volume / 10, 0, 1);
  } else if (!videoAudioLatched) {
    engine.setVolume(state.volume / 10);
  }
  return true;
}, () => persistFace());

/* Scale FM/AM: niente bindScale.
   Zoom: STESSO nodo sotto #radio (stili .radio.is-on intatti), solo translate+scale */

let panelZoomMode = ''; /* '' | 'dial' | 'spec' | 'tv' */
let panelZoomBusy = false;
let panelZoomBackdrop = null;
let panelZoomMotion = null;
let panelZoomGesture = null;
let panelZoomSuppressClick = false;

function zoomTargetEl(mode) {
  if (mode === 'spec') return specPanel;
  /* video-well = solo TV grigia, senza la colonna “TV” */
  if (mode === 'tv') return videoWell || videoPanel;
  return dialEl;
}

function resumeZoomVideo() {
  if (!stationVideo?.dataset?.url) return;
  try {
    if (stationVideo.paused) stationVideo.play().catch(() => {});
  } catch (e) { /* ignore */ }
}

function bumpZoomVolume(dir, step = 0.06) {
  const before = state.volume;
  state.volume = clamp(before + dir * step, 0, 10);
  if (state.volume === before) return;
  try { playRatchetClick(); } catch (e) { /* ignore */ }
  paintVolume();
  if (videoAudioLatched) setStationVideoGain();
  if (castUi.casting) {
    muteTabletAudio(true);
    setCastVolume(state.volume / 10);
  } else if (iosBgHandoff) {
    audio.volume = clamp(state.volume / 10, 0, 1);
  } else if (!videoAudioLatched) {
    engine.setVolume(state.volume / 10);
  }
  persistFace();
}

function ensureZoomHud() {
  if (zoomHud) return zoomHud;
  zoomHud = document.createElement('div');
  zoomHud.className = 'zoom-hud';
  zoomHud.hidden = true;
  zoomHud.setAttribute('aria-live', 'polite');
  zoomHud.innerHTML = '<span class="zoom-hud-val"></span><span class="zoom-hud-unit"></span>';
  document.body.appendChild(zoomHud);
  return zoomHud;
}

function placeZoomHud() {
  if (!zoomHud || !panelZoomMode) return;
  const panel = zoomTargetEl(panelZoomMode);
  if (!panel) return;
  const r = panel.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return;
  const x = Math.round(r.left + Math.max(12, Math.min(36, r.width * 0.035)));
  const y = Math.round(r.top + r.height * 0.45);
  zoomHud.style.left = `${x}px`;
  zoomHud.style.top = `${y}px`;
}

function hideZoomHud() {
  window.clearTimeout(zoomHudTimer);
  zoomHudTimer = 0;
  if (!zoomHud) return;
  zoomHud.classList.remove('is-on');
  zoomHud.hidden = true;
}

function showZoomHud(kind, valueText, unitText = '') {
  if (!panelZoomMode) return;
  const el = ensureZoomHud();
  placeZoomHud();
  el.dataset.kind = kind;
  const val = el.querySelector('.zoom-hud-val');
  const unit = el.querySelector('.zoom-hud-unit');
  if (val) val.textContent = valueText;
  if (unit) unit.textContent = unitText;
  el.hidden = false;
  el.classList.add('is-on');
  window.clearTimeout(zoomHudTimer);
  zoomHudTimer = window.setTimeout(() => {
    el.classList.remove('is-on');
    zoomHudTimer = window.setTimeout(() => {
      if (!el.classList.contains('is-on')) el.hidden = true;
      zoomHudTimer = 0;
    }, 200);
  }, 1000);
}

function showZoomHudVol() {
  const n = Math.round(state.volume * 10) / 10;
  const text = Number.isInteger(n) ? String(n) : n.toFixed(1);
  showZoomHud('vol', text, '');
}

function showZoomHudFreq() {
  const f = currentFreq();
  if (state.band === 'am') showZoomHud('freq', String(Math.round(f)), 'kHz');
  else showZoomHud('freq', Number(f).toFixed(1), 'MHz');
}

function stopZoomVolHold() {
  window.clearTimeout(zoomVolHoldTimer);
  zoomVolHoldTimer = 0;
  zoomVolHoldDir = 0;
}

function startZoomVolHold(dir) {
  stopZoomVolHold();
  zoomVolHoldDir = dir;
  bumpZoomVolume(dir, 0.08);
  const tick = () => {
    if (zoomVolHoldDir !== dir || panelZoomBusy || !panelZoomMode) {
      stopZoomVolHold();
      return;
    }
    bumpZoomVolume(dir, 0.05);
    zoomVolHoldTimer = window.setTimeout(tick, 45);
  };
  zoomVolHoldTimer = window.setTimeout(tick, 160);
}

function hideTvZoomDock() {
  window.clearTimeout(tvZoomDockTimer);
  tvZoomDockTimer = 0;
  stopZoomVolHold();
  hideZoomHud();
  if (!tvZoomDock) return;
  tvZoomDock.classList.remove('is-on', 'is-frame-unified');
  tvZoomDock.hidden = true;
}

function placeTvZoomDock(finalBox) {
  if (!tvZoomDock) return;
  if (!panelZoomMode) return;
  let left;
  let top;
  let width;
  let height;
  if (finalBox) {
    left = finalBox.left;
    top = finalBox.top;
    width = finalBox.width;
    height = finalBox.height;
  } else {
    const el = zoomTargetEl(panelZoomMode);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return;
    left = r.left;
    top = r.top;
    width = r.width;
    height = r.height;
  }
  const unify = radio?.classList.contains('is-fit-fullscreen') && panelZoomMode === 'tv';
  /* Mentoniera unificata: un filo più bassa → più video; tasti restano ≥42px */
  const dockH = unify
    ? Math.round(clamp(window.innerHeight * 0.072, 52, 60))
    : Math.round(clamp(window.innerHeight * 0.09, 60, 72));
  const btn = Math.round(clamp(dockH * (unify ? 0.8 : 0.72), unify ? 42 : 44, unify ? 48 : 52));
  let dockTop;
  let dockLeft;
  let dockW;
  if (unify) {
    /* Un pezzo col bordo: mentoniera più bassa di ~1mm (altezza già ridotta) */
    dockLeft = 0;
    dockW = window.innerWidth;
    dockTop = Math.max(0, window.innerHeight - dockH);
    tvZoomDock.classList.add('is-frame-unified');
  } else {
    tvZoomDock.classList.remove('is-frame-unified');
    dockLeft = left;
    dockW = width;
    dockTop = Math.round(top + height - 3);
    if (dockTop + dockH > window.innerHeight - 4) {
      dockTop = Math.max(4, window.innerHeight - dockH - 4);
    }
  }
  tvZoomDock.style.left = `${Math.round(dockLeft)}px`;
  tvZoomDock.style.top = `${dockTop}px`;
  tvZoomDock.style.width = `${Math.round(dockW)}px`;
  tvZoomDock.style.height = `${dockH}px`;
  tvZoomDock.style.setProperty('--tv-zoom-btn', `${btn}px`);
  tvZoomDock.style.fontSize = `${Math.round(clamp(btn * 0.38, 15, 20))}px`;
}

function ensureTvZoomDock() {
  if (tvZoomDock?.dataset.layout === 'bottom-v3') return tvZoomDock;
  try { tvZoomDock?.remove(); } catch (e) { /* ignore */ }
  tvZoomDock = document.createElement('div');
  tvZoomDock.className = 'tv-zoom-dock';
  tvZoomDock.dataset.layout = 'bottom-v3';
  tvZoomDock.hidden = true;
  const mk = (act, label, inner, extra = '') =>
    `<button type="button" class="tv-zoom-btn${extra}" data-act="${act}" aria-label="${label}"><span class="tv-zoom-cap">${inner}</span></button>`;
  tvZoomDock.innerHTML = `<div class="tv-zoom-keys">${[
    mk('vol-down', 'Volume meno', '<span class="tv-zoom-glyph is-minus">−</span>'),
    mk('vol-up', 'Volume più', '<span class="tv-zoom-glyph is-plus">+</span>'),
    mk('ch-prev', 'Canale precedente', '<i class="tv-zoom-tri prev" aria-hidden="true"></i>'),
    mk('ch-next', 'Canale successivo', '<i class="tv-zoom-tri next" aria-hidden="true"></i>'),
    mk('pause', 'Pausa', '<i class="tv-zoom-pause" aria-hidden="true"></i>'),
    mk('power', 'Esci dallo zoom', '', ' is-power')
  ].join('')}</div>`;
  tvZoomDock.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
    const btn = event.target.closest('[data-act]');
    if (!btn || panelZoomBusy) return;
    const act = btn.getAttribute('data-act');
    if (act === 'vol-up') {
      event.preventDefault();
      startZoomVolHold(1);
      return;
    }
    if (act === 'vol-down') {
      event.preventDefault();
      startZoomVolHold(-1);
    }
  });
  const endVol = () => stopZoomVolHold();
  tvZoomDock.addEventListener('pointerup', endVol);
  tvZoomDock.addEventListener('pointercancel', endVol);
  tvZoomDock.addEventListener('pointerleave', endVol);
  tvZoomDock.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const btn = event.target.closest('[data-act]');
    if (!btn || panelZoomBusy) return;
    const act = btn.getAttribute('data-act');
    if (act === 'vol-up' || act === 'vol-down') return;
    if (act === 'ch-next') zoomNudgeStation(1);
    else if (act === 'ch-prev') zoomNudgeStation(-1);
    else if (act === 'pause') {
      if (state.power) toggleStop();
    } else if (act === 'power') setPanelZoom('');
  });
  radio.appendChild(tvZoomDock);
  paintZoomDockPause();
  return tvZoomDock;
}

function showTvZoomDock(finalBox) {
  if (!panelZoomMode) return;
  ensureTvZoomDock();
  placeTvZoomDock(finalBox);
  tvZoomDock.hidden = false;
  tvZoomDock.classList.add('is-on');
  paintZoomDockPause();
}

function flashZoomDockAct(act) {
  if (!act || !tvZoomDock || tvZoomDock.hidden) return;
  const btn = tvZoomDock.querySelector(`[data-act="${act}"]`);
  if (!btn) return;
  btn.classList.add('is-held', 'is-remote-press');
  window.setTimeout(() => {
    btn.classList.remove('is-held', 'is-remote-press');
  }, 200);
}

function remoteFlashZoomDock(action, value) {
  if (!panelZoomMode) return;
  const act = String(action || '');
  if (act === 'vol_up') flashZoomDockAct('vol-up');
  else if (act === 'vol_down') flashZoomDockAct('vol-down');
  else if (act === 'ch_up' || act === 'nav_right') flashZoomDockAct('ch-next');
  else if (act === 'ch_down' || act === 'nav_left') flashZoomDockAct('ch-prev');
  else if (act === 'pause') flashZoomDockAct('pause');
  else if (act === 'tune_up') flashZoomDockAct('ch-next');
  else if (act === 'tune_down') flashZoomDockAct('ch-prev');
}

function togglePanelZoom(mode) {
  const next = mode === 'dial' || mode === 'spec' || mode === 'tv' ? mode : '';
  if (!next) {
    setPanelZoom('');
    return;
  }
  if (panelZoomMode === next) setPanelZoom('');
  else setPanelZoom(next);
}

function ensureZoomBackdrop() {
  if (panelZoomBackdrop) return panelZoomBackdrop;
  panelZoomBackdrop = document.createElement('div');
  panelZoomBackdrop.className = 'panel-zoom-backdrop';
  panelZoomBackdrop.addEventListener('click', () => {
    if (!panelZoomBusy && panelZoomMode) setPanelZoom('');
  });
  radio.appendChild(panelZoomBackdrop);
  return panelZoomBackdrop;
}

function clearZoomInline(node) {
  if (!node) return;
  node.classList.remove('is-panel-zoom', 'flick', 'flick-soft');
  for (const n of dialFlickNodes()) n.classList.remove('flick', 'flick-soft');
  node.style.position = '';
  node.style.left = '';
  node.style.top = '';
  node.style.width = '';
  node.style.height = '';
  node.style.minWidth = '';
  node.style.minHeight = '';
  node.style.maxWidth = '';
  node.style.maxHeight = '';
  node.style.transform = '';
  node.style.zIndex = '';
  node.style.transition = '';
  node.style.overflow = '';
  node.style.fontSize = '';
  node.style.padding = '';
  node.style.paddingTop = '';
  node.style.paddingRight = '';
  node.style.paddingBottom = '';
  node.style.paddingLeft = '';
  node.style.boxSizing = '';
  node.style.gap = '';
}

function restoreZoomPanel(node) {
  if (!node?.dataset.zoomHome) return;
  clearZoomInline(node);
  const ph = node._zoomPlaceholder;
  if (ph?.parentNode) ph.parentNode.insertBefore(node, ph);
  ph?.remove();
  node._zoomPlaceholder = null;
  delete node.dataset.zoomHome;
}

function restoreAllZoomPanels() {
  restoreZoomPanel(dialEl);
  restoreZoomPanel(specPanel);
  restoreZoomPanel(videoWell);
  restoreZoomPanel(videoPanel);
  resumeZoomVideo();
}

function setPanelZoom(mode) {
  if (!radio || !chassis || panelZoomBusy) return;
  const next = mode === 'dial' || mode === 'spec' || mode === 'tv' ? mode : '';
  if (next === panelZoomMode) return;
  if (next === 'spec' && (!specPanel || specPanel.hidden || glass?.classList.contains('is-video'))) return;
  if (next === 'tv' && (!videoPanel || videoPanel.hidden || !glass?.classList.contains('is-video') || !zoomTargetEl('tv'))) return;
  if (next === 'dial' && !dialEl) return;

  const backdrop = ensureZoomBackdrop();

  /* USCITA: solo scale inverso → stesso nodo nello slot, senza ricalcoli layout */
  if (panelZoomMode && !next) {
    const cur = zoomTargetEl(panelZoomMode);
    const wasDial = panelZoomMode === 'dial';
    panelZoomBusy = true;
    panelZoomGesture = null;
    hideTvZoomDock();
    /* Niente brillamento sul rientro: spegni filter subito */
    if (wasDial) killDialFlickNow(1200);
    if (cur && panelZoomMotion) {
      /* Togli backdrop subito: evita flash “radio sparita” durante lo scale-back */
      radio.classList.remove('is-panel-zooming', 'is-tv-zoom');
      cur.style.transform = 'translate(0px, 0px) scale(1)';
      window.setTimeout(() => {
        restoreAllZoomPanels();
        panelZoomMode = '';
        panelZoomMotion = null;
        panelZoomBusy = false;
        suspendClassicLive3dForZoom(false);
        if (wasDial) {
          killDialFlickNow(1400);
          if (state.power && !isIOS) scheduleGlassAmbientFlick(2200 + Math.random() * 1800);
        }
        scheduleRemoteState();
      }, 430);
      return;
    }
    restoreAllZoomPanels();
    radio.classList.remove('is-panel-zooming', 'is-tv-zoom');
    panelZoomMode = '';
    panelZoomMotion = null;
    panelZoomBusy = false;
    suspendClassicLive3dForZoom(false);
    if (wasDial) killDialFlickNow(1400);
    scheduleRemoteState();
    return;
  }

  hideTvZoomDock();
  if (panelZoomMode === 'dial' || next === 'dial') killDialFlickNow(800);
  restoreAllZoomPanels();
  suspendClassicLive3dForZoom(true);
  panelZoomMode = next;

  const el = zoomTargetEl(next);
  if (!el) {
    panelZoomMode = '';
    return;
  }

  const first = el.getBoundingClientRect();
  const host = chassis.getBoundingClientRect();
  if (first.width < 8 || first.height < 8 || host.width < 8) {
    panelZoomMode = '';
    return;
  }

  /*
    Congela il box ESATTO prima di position:fixed.
    Critico per il dial: padding in % con fixed si ricalcola sul viewport
    e abbassa FM/meteo — lo spettro usa già px/vh quindi non succede.
  */
  const cs = getComputedStyle(el);
  const w = first.width;
  const h = first.height;
  const left = first.left;
  const top = first.top;
  const frozen = {
    fontSize: cs.fontSize,
    paddingTop: cs.paddingTop,
    paddingRight: cs.paddingRight,
    paddingBottom: cs.paddingBottom,
    paddingLeft: cs.paddingLeft,
    gap: cs.gap
  };

  /* Zoom: su Schermo intero tutto (dial/spec/TV) va a viewport; altrimenti TV/dial full, spec = chassis */
  const fitFs = radio.classList.contains('is-fit-fullscreen');
  let boxW = host.width;
  let boxH = host.height;
  let boxLeft = host.left;
  let boxTop = host.top;
  let pad = 10;
  const mm = Math.max(3, Math.round(96 / 25.4)); /* ≈1mm */
  /* Mentoniera TV FS più bassa (allineata a placeTvZoomDock unify) */
  const chin = (fitFs && next === 'tv')
    ? Math.round(clamp(window.innerHeight * 0.072, 52, 60))
    : Math.round(clamp(window.innerHeight * 0.09, 60, 72));
  if (fitFs || next === 'tv' || next === 'dial') {
    boxW = window.innerWidth;
    boxH = window.innerHeight - chin;
    boxLeft = 0;
    boxTop = 0;
    pad = fitFs
      ? Math.max(4, Math.round(Math.min(boxW, boxH) * 0.01))
      : Math.max(8, Math.round(Math.min(boxW, boxH) * 0.018));
    /* Solo VIDEO zoom + Schermo intero: 1mm sopra/lati (continua nella mentoniera sotto) */
    if (fitFs && next === 'tv') {
      boxLeft = mm;
      boxTop = mm; /* bordatura sopra */
      boxW = window.innerWidth - mm * 2;
      /* mentoniera più bassa → chin minore → più video sotto */
      boxH = Math.max(1, window.innerHeight - chin - mm);
      pad = 0;
    }
  }
  /* TV FS: cover quasi pieno (solo ~1mm di telaio fuori) */
  let scale = (fitFs && next === 'tv')
    ? Math.max(boxW / w, boxH / h) * 0.99
    : Math.min((boxW - pad * 2) / w, (boxH - pad * 2) / h);
  const finalW = w * scale;
  const finalH = h * scale;
  const dx = boxLeft + (boxW - finalW) / 2 - left;
  /* TV FS: bias verso l’alto così il basso del video non finisce sotto la mentoniera */
  const dy = (fitFs && next === 'tv' && finalH > boxH)
    ? boxTop - top + Math.min(0, (boxH - finalH) * 0.22)
    : boxTop + (boxH - finalH) / 2 - top;
  panelZoomMotion = { dx, dy, scale };
  const finalBox = {
    left: left + dx,
    top: top + dy,
    width: finalW,
    height: finalH
  };

  const ph = document.createElement('div');
  ph.className = 'zoom-slot';
  ph.style.width = `${w}px`;
  ph.style.height = `${h}px`;
  el._zoomPlaceholder = ph;
  el.parentNode?.insertBefore(ph, el);
  el.dataset.zoomHome = '1';

  el.style.boxSizing = 'border-box';
  el.style.position = 'fixed';
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
  el.style.minWidth = `${w}px`;
  el.style.minHeight = `${h}px`;
  el.style.maxWidth = `${w}px`;
  el.style.maxHeight = `${h}px`;
  el.style.fontSize = frozen.fontSize;
  el.style.paddingTop = frozen.paddingTop;
  el.style.paddingRight = frozen.paddingRight;
  el.style.paddingBottom = frozen.paddingBottom;
  el.style.paddingLeft = frozen.paddingLeft;
  if (frozen.gap && frozen.gap !== 'normal') el.style.gap = frozen.gap;
  el.style.transform = 'translate(0px, 0px) scale(1)';
  el.style.zIndex = '50';
  el.style.overflow = next === 'tv' ? 'hidden' : 'visible';
  el.classList.add('is-panel-zoom');
  radio.appendChild(el);
  if (next === 'tv') resumeZoomVideo();

  radio.classList.add('is-panel-zooming');
  radio.classList.toggle('is-tv-zoom', next === 'tv');
  panelZoomGesture = null;
  panelZoomSuppressClick = false;

  /* Mentoniera comandi anche in zoom spettro/TV/dial */
  window.clearTimeout(tvZoomDockTimer);
  showTvZoomDock(finalBox);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
      if (next === 'tv') resumeZoomVideo();
      if (next === 'dial') {
        window.setTimeout(() => resumeDialZoomFlair(), 480);
      }
    });
  });
  scheduleRemoteState();
}

function zoomNudgeStation(dir) {
  engine.start();
  try { playRatchetClick(); } catch (e) { /* ignore */ }
  if (!state.power) setPower(true);
  if (state.stopped) toggleStop();
  stepStation(dir);
}

function zoomDialDragBy(dxPx, panelWidth) {
  if (!dxPx) return;
  engine.start();
  if (!state.power) setPower(true);
  if (state.stopped) toggleStop();
  cancelAfc();
  remoteTuneLeave = null;
  const w = Math.max(120, panelWidth || 300);
  const spec = bandSpec();
  const span = spec.max - spec.min;
  /* Drag lento: tutta la larghezza ≈ ~25% della banda */
  setFreq(currentFreq() + (dxPx / w) * span * 0.25, { drag: true });
}

function zoomGestureVelocityX(g, clientX) {
  const now = performance.now();
  const samples = g.samples || [];
  samples.push({ t: now, x: clientX });
  while (samples.length > 1 && now - samples[0].t > 90) samples.shift();
  g.samples = samples;
  if (samples.length < 2) return 0;
  const a = samples[0];
  const b = samples[samples.length - 1];
  const dt = b.t - a.t;
  if (dt < 12) return 0;
  return (b.x - a.x) / dt; /* px/ms */
}

function endZoomGesture(event) {
  const g = panelZoomGesture;
  if (!g || event.pointerId !== g.id) return;
  panelZoomGesture = null;
  panelZoomSuppressClick = true;
  window.setTimeout(() => { panelZoomSuppressClick = false; }, 320);
  if (panelZoomBusy || !panelZoomMode) return;

  const dx = event.clientX - g.x0;
  const dy = event.clientY - g.y0;
  const dist = Math.hypot(dx, dy);
  const vx = zoomGestureVelocityX(g, event.clientX);

  /* Tap semplice → esci dallo zoom */
  if (!g.moved || dist < 16) {
    setPanelZoom('');
    return;
  }

  if (g.mode === 'tv') {
    /* Swipe orizzontale → un canale per gesto */
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      zoomNudgeStation(dx > 0 ? 1 : -1);
    }
    return;
  }

  if (g.mode === 'dial') {
    const fast =
      Math.abs(vx) >= 0.62
      && Math.abs(dx) >= 36
      && Math.abs(dx) > Math.abs(dy) * 1.05;
    if (fast) {
      /* Sweep veloce: come AUTO +/- → stazione successiva, niente mezza strada */
      if (state.band === 'fm') state.fm = g.freq0;
      else state.am = g.freq0;
      paintDial();
      zoomNudgeStation(vx > 0 || dx > 0 ? 1 : -1);
      return;
    }
    settleTune();
  }
}

let specEqSuppressClick = false;
let specEqOpen = false;
let specEqDragging = false;

document.addEventListener('pointerdown', (event) => {
  if (!panelZoomMode || panelZoomBusy || event.button) return;
  if (event.target.closest('.tv-zoom-dock, .spec-eq-curtain')) return;
  const el = zoomTargetEl(panelZoomMode);
  if (!el || !el.contains(event.target)) return;
  const now = performance.now();
  panelZoomGesture = {
    id: event.pointerId,
    mode: panelZoomMode,
    x0: event.clientX,
    y0: event.clientY,
    lastX: event.clientX,
    moved: false,
    freq0: currentFreq(),
    samples: [{ t: now, x: event.clientX }]
  };
  try { el.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
  event.preventDefault();
}, true);

document.addEventListener('pointermove', (event) => {
  const g = panelZoomGesture;
  if (!g || event.pointerId !== g.id || !panelZoomMode) return;
  const dx = event.clientX - g.x0;
  const dy = event.clientY - g.y0;
  if (Math.hypot(dx, dy) > 12) g.moved = true;
  zoomGestureVelocityX(g, event.clientX);

  if (g.mode === 'dial' && g.moved) {
    const step = event.clientX - g.lastX;
    g.lastX = event.clientX;
    const el = zoomTargetEl('dial');
    const w = el?.getBoundingClientRect().width || 300;
    zoomDialDragBy(step, w);
    event.preventDefault();
  }
}, { passive: false, capture: true });

document.addEventListener('pointerup', endZoomGesture, true);
document.addEventListener('pointercancel', endZoomGesture, true);

document.addEventListener('click', (event) => {
  if (panelZoomBusy) return;
  if (panelZoomSuppressClick || specEqSuppressClick) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  /* In zoom i gesti sono su pointer; il click sul quadro non fa altro */
  if (panelZoomMode) {
    const el = zoomTargetEl(panelZoomMode);
    if (el?.contains(event.target)) return;
  }

  if (event.target.closest('#tuneKnob, #volKnob, #mini50BtnFm, #mini50BtnAm, #mini50ToneKnob, #mini50ToneSlider, #btnViewMode, #btnFaceEdit, #btnSpecSettings, #btnPower, #btnStop, #btnCast, #btnBand, #btnAuto, #btnPreset, #btnMono, #btnChUp, #btnChDown, .v50-edit-bar, #v50Paint, .key, .lamp, .controls, .monitor-settings, .monitor-cast, .spec-eq-curtain, .sonora-ui')) {
    return;
  }
  if (!event.target.closest('#radio')) return;
  if (event.target.closest('.dial')) {
    setPanelZoom('dial');
    return;
  }
  /* Zoom TV/spettro: #settingsSwipeZone copre la baia destra — hit-test geometrico sul tap */
  if (!settingsSwipeLock && !isMonitorSettingsOpen()) {
    const onSwipe = Boolean(event.target.closest('#settingsSwipeZone'));
    const pointIn = (el) => {
      const r = el?.getBoundingClientRect?.();
      return Boolean(
        r && r.width > 10 &&
        event.clientX >= r.left && event.clientX <= r.right &&
        event.clientY >= r.top && event.clientY <= r.bottom
      );
    };
    if (glass?.classList.contains('is-video') && supportsVideoSkin()) {
      const hitVideo = event.target.closest('.crt, .video-well, .video-panel');
      if (hitVideo || (onSwipe && pointIn(crtFrame || videoWell || videoPanel))) {
        setPanelZoom('tv');
        return;
      }
    } else if (!glass?.classList.contains('is-video')) {
      const hitSpec = event.target.closest('.spec');
      if (hitSpec || (onSwipe && pointIn(specPanel))) {
        setPanelZoom('spec');
      }
    }
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && panelZoomMode) setPanelZoom('');
});

window.addEventListener('resize', () => {
  if (!panelZoomMode) return;
  if (tvZoomDock && !tvZoomDock.hidden) placeTvZoomDock();
  if (zoomHud && !zoomHud.hidden) placeZoomHud();
});

tuneKnob.addEventListener('wheel', (event) => {
  event.preventDefault();
  engine.start();
  const dir = Math.sign(event.deltaY || event.deltaX);
  if (!dir) return;
  remoteTuneLeave = null;
  if (state.auto) {
    playRatchetClick();
    stepStation(dir);
  } else {
    const before = currentFreq();
    const step = state.band === 'fm' ? 0.1 : 9;
    setFreq(before + dir * step * Math.min(3, Math.abs(event.deltaY) / 80), { drag: true });
    if (Math.abs(currentFreq() - before) > 1e-6) playRatchetClick();
    window.clearTimeout(dwellTimer);
    dwellTimer = window.setTimeout(() => settleTune(), 90);
  }
}, { passive: false });

volKnob.addEventListener('wheel', (event) => {
  event.preventDefault();
  const dir = Math.sign(event.deltaY);
  const before = state.volume;
  state.volume = clamp(before - dir * 0.25, 0, 10);
  if (state.volume === before) return;
  playRatchetClick();
  paintVolume({ animate: false });
  if (videoAudioLatched) setStationVideoGain();
  if (castUi.casting) {
    muteTabletAudio(true);
    setCastVolume(state.volume / 10);
  } else if (iosBgHandoff) {
    audio.volume = clamp(state.volume / 10, 0, 1);
  } else if (!videoAudioLatched) {
    engine.start();
    engine.setVolume(state.volume / 10);
  }
  persistFace();
}, { passive: false });

document.addEventListener('pointerdown', (event) => {
  if (event.button != null && event.button !== 0) return;
  if (event.target.closest('button.lamp, button.key')) playKeyClick();
}, true);

btnPower.addEventListener('click', () => setPower(!state.power));
btnStop.addEventListener('click', () => toggleStop());
btnViewMode?.addEventListener('click', () => {
  playKeyClick();
  toggleViewMode();
});
document.getElementById('btnSpecSettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  const panel = document.getElementById('monitorSettings');
  const opening = panel?.classList.contains('is-hidden');
  openMonitorSettings(Boolean(opening));
});
document.getElementById('btnMonitorCastClose')?.addEventListener('click', (event) => {
  event.stopPropagation();
  openCastPicker(false);
});
document.getElementById('btnCastRefresh')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  reloadCastList();
});
document.getElementById('monitorCastList')?.addEventListener('click', (event) => {
  if (castSwipeLock) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  const btn = event.target.closest('.monitor-cast-item');
  if (!btn) return;
  event.stopPropagation();
  const folder = btn.getAttribute('data-cast-folder') || '';
  if (folder && castPickerOpenFolder(folder)) return;
  const buttons = [...document.querySelectorAll('#monitorCastList .monitor-cast-item')];
  const idx = buttons.indexOf(btn);
  if (idx >= 0) castUi.focus = idx;
  paintCastFocus();
  castPickerEnter();
});
document.getElementById('btnDeviceName')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  settingsFocus = 0;
  paintSettingsFocus();
  openDeviceNameEditor(true);
});
document.getElementById('btnAlarmSettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  settingsFocus = 1;
  paintSettingsFocus();
  openAlarmEditor(true);
});
document.getElementById('btnAlarmHush')?.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  playKeyClick();
  dismissAlarm();
});
document.getElementById('btnStationsSettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  settingsFocus = 2;
  paintSettingsFocus();
  openStationsPane(true, 'browse');
});
document.getElementById('btnStandbySettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  settingsFocus = 3;
  paintSettingsFocus();
  openStandbyEditor(true);
});
document.getElementById('btnClockSettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  settingsFocus = 4;
  paintSettingsFocus();
  openClockPane(true);
});
document.getElementById('clockThemeList')?.addEventListener('click', (event) => {
  const btn = event.target.closest('.clock-theme-item');
  if (!btn) return;
  event.stopPropagation();
  playKeyClick();
  selectClockTheme(btn.dataset.id || 'casio');
});
document.getElementById('btnBgSettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  settingsFocus = 5;
  paintSettingsFocus();
  openBgPane(true);
});
document.getElementById('btnRadioModels')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  openRadiosPane(true);
});
document.getElementById('btnEditDisplay')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  openEditDisplayPane(true);
});
document.getElementById('btnAnimationSettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  openAnimationPane(true);
});
document.getElementById('btnTextureSettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  openTexturePane(true);
});
document.getElementById('monitorTexturePane')?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-texture]');
  if (!btn) return;
  event.stopPropagation();
  playKeyClick();
  setClassicTexture(btn.dataset.texture);
});
document.getElementById('btnUiFxSettings')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  settingsTrail = false;
  openUiFxPane(true);
});
document.getElementById('monitorRadiosBody')?.addEventListener('click', (event) => {
  const btn = event.target.closest('.monitor-set-ico-btn');
  if (!btn || !btn.closest('#monitorRadiosBody')) return;
  event.stopPropagation();
  playKeyClick();
  selectRadioSkin(btn.dataset.radio || '');
});
document.getElementById('bgThemeList')?.addEventListener('click', (event) => {
  const btn = event.target.closest('.bg-theme-item');
  if (!btn || btn.disabled || btn.classList.contains('is-disabled')) return;
  event.stopPropagation();
  playKeyClick();
  selectBgTheme(btn.dataset.id || '');
});
document.getElementById('monitorStandbyEditor')?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-idle-field]');
  if (!btn) return;
  event.stopPropagation();
  playKeyClick();
  openStandbyMinsPick(btn.getAttribute('data-idle-field') || 'onDim');
});
document.getElementById('monitorStandbyEditor')?.addEventListener('submit', (event) => {
  event.preventDefault();
});
document.getElementById('standbyMinsList')?.addEventListener('click', (event) => {
  const btn = event.target.closest('.standby-min-item');
  if (!btn) return;
  event.stopPropagation();
  playKeyClick();
  selectStandbyMin(Number(btn.dataset.sec ?? btn.dataset.min));
});
document.getElementById('btnDeviceNameCancel')?.addEventListener('click', (event) => {
  event.stopPropagation();
  openDeviceNameEditor(false);
});
document.getElementById('monitorNameEditor')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = document.getElementById('deviceNameInput');
  setDeviceName(input?.value || '');
  openDeviceNameEditor(false);
});
document.getElementById('monitorAlarmEditor')?.addEventListener('submit', (event) => {
  event.preventDefault();
});
document.getElementById('alarmPowerBtn')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  alarmDraft.enabled = !alarmDraft.enabled;
  paintAlarmWheels();
  commitAlarmDraft({ flash: true });
});
document.getElementById('alarmSoundSelect')?.addEventListener('change', () => {
  commitAlarmDraft({ quiet: true });
});
document.querySelectorAll('input[name="alarmMode"]').forEach((el) => {
  el.addEventListener('change', () => {
    const mode = document.querySelector('input[name="alarmMode"]:checked')?.value || 'sound';
    alarmDraft.mode = mode === 'music' ? 'music' : 'sound';
    syncAlarmModeUi();
    commitAlarmDraft({ quiet: true });
    if (alarmDraft.mode === 'music') openStationsPane(true, 'alarm');
  });
});
document.getElementById('alarmModeMusicLab')?.addEventListener('click', () => {
  /* Se Musica è già attiva, riapri la scelta stazione */
  if (alarmDraft.mode === 'music') {
    openStationsPane(true, 'alarm');
  }
});
document.getElementById('dialAlarmIco')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  /* Secondo tap: chiude impostazioni e torna a spettro/TV dove si era */
  if (isAlarmEditorOpen() || (isMonitorSettingsOpen() && settingsPage === 'alarm')) {
    try { commitAlarmDraft({ quiet: true }); } catch (e) { /* ignore */ }
    settingsTrail = false;
    openMonitorSettings(false);
    return;
  }
  settingsTrail = false;
  openMonitorSettings(true);
  openAlarmEditor(true, { dir: 'forward' });
});
document.getElementById('dialCastIco')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  openCastFromRemote();
});
paintDeviceNameLabel();
/* Premi il CAST subito al tocco (anche mentre apre il picker casse) */
btnCast?.addEventListener('pointerdown', (event) => {
  if (event.button != null && event.button !== 0) return;
  if (isIOS || !castUi.ready) return;
  if (castUi.casting || castUi.pending) return;
  if (!state.power || state.stopped) return;
  if (!state.locked && !nearest().station) return;
  castUi.arming = true;
  paintCast();
});
btnCast?.addEventListener('pointercancel', () => {
  if (castUi.arming && !castUi.pending && !castUi.casting) {
    castUi.arming = false;
    paintCast();
  }
});
btnCast?.addEventListener('click', () => toggleCast());
document.getElementById('castRemoteGateBtn')?.addEventListener('click', () => {
  showCastRemoteGate(false);
  toggleCast();
});
document.getElementById('castRemoteGate')?.addEventListener('click', (event) => {
  if (event.target?.id === 'castRemoteGate') showCastRemoteGate(false);
});
/* CH ±: tap = prossima stazione; tieni premuto = Fast Seek (accelera), al rilascio aggancio */
function bindChannelStep(btn, dir) {
  if (!btn) return;
  const HOLD_MS = 340;
  let pressId = null;
  let didHold = false;
  let flashTimer = 0;
  const well = btn.closest('.key-well');

  const setPressed = (on) => {
    if (well) well.classList.toggle('is-pressed', !!on);
  };

  const triggerChFlash = () => {
    if (!well) return;
    well.classList.remove('is-ch-flash');
    void well.offsetWidth;
    well.classList.add('is-ch-flash');
    window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => {
      well.classList.remove('is-ch-flash');
      flashTimer = 0;
    }, 420);
  };

  const endPress = (event) => {
    if (pressId == null) return;
    if (event.pointerId != null && event.pointerId !== pressId) return;
    window.clearTimeout(chFastSeek.holdTimer);
    chFastSeek.holdTimer = 0;
    const wasHold = didHold;
    didHold = false;
    pressId = null;
    setPressed(false);
    if (wasHold) stopChannelFastSeek();
    else {
      engine.start();
      stepStation(dir);
    }
  };

  btn.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!state.power) return;
    event.preventDefault();
    engine.start();
    playKeyClick();
    playCasioBeep(0.018);
    triggerChFlash();
    didHold = false;
    pressId = event.pointerId;
    setPressed(true);
    try { btn.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    window.clearTimeout(chFastSeek.holdTimer);
    chFastSeek.holdTimer = window.setTimeout(() => {
      if (pressId == null) return;
      didHold = true;
      startChannelFastSeek(dir);
    }, HOLD_MS);
  });

  btn.addEventListener('pointerup', endPress);
  btn.addEventListener('pointercancel', endPress);
  btn.addEventListener('lostpointercapture', endPress);
  btn.addEventListener('click', (event) => {
    event.preventDefault();
  });
}
bindChannelStep(document.getElementById('btnChUp'), 1);
bindChannelStep(document.getElementById('btnChDown'), -1);

/* Mini Radio 50: due pulsanti fisici separati FM e AM (resta schiacciato quello attivo) */
if (mini50BtnFm) {
  mini50BtnFm.addEventListener('click', (event) => {
    event.preventDefault();
    playKeyClick();
    if (state.band !== 'fm') setBand('fm');
    else paintModes();
  });
}
if (mini50BtnAm) {
  mini50BtnAm.addEventListener('click', (event) => {
    event.preventDefault();
    playKeyClick();
    if (state.band !== 'am') setBand('am');
    else paintModes();
  });
}

/* Mini Radio 50: regolatore TONE sincronizzato (manopola circolare + slitta verticale a sinistra)
 * Puramente grafico/meccanico + stato salvato (zero modifiche al grafo Web Audio). */
const MINI50_TONE_KEY = 'mytuner.mini50.tone.v1';
let mini50Tone = (() => {
  try {
    const raw = localStorage.getItem(MINI50_TONE_KEY);
    if (raw !== null && raw !== '') {
      const v = Number(raw);
      if (Number.isFinite(v)) return clamp(v, 0, 1);
    }
  } catch (e) { /* ignore */ }
  return 0.65;
})();

function paintMini50Tone() {
  const pct = Math.round(mini50Tone * 100);
  /* Sprite HD mini50-tone-spin.png: tacca centrata esattamente a 0° (ore 12, corsa -135°..+135°) */
  const deg = -135 + mini50Tone * 270;
  if (mini50ToneSpin) mini50ToneSpin.style.transform = `rotate(${deg.toFixed(2)}deg)`;
  if (mini50ToneThumb) mini50ToneThumb.style.bottom = `${(mini50Tone * 100).toFixed(2)}%`;
  if (mini50ToneKnob) mini50ToneKnob.setAttribute('aria-valuenow', String(pct));
  if (mini50ToneSlider) mini50ToneSlider.setAttribute('aria-valuenow', String(pct));
}

function setMini50Tone(val) {
  const next = clamp(Number(val), 0, 1);
  if (!Number.isFinite(next)) return;
  mini50Tone = next;
  paintMini50Tone();
  try { localStorage.setItem(MINI50_TONE_KEY, next.toFixed(3)); } catch (e) { /* ignore */ }
}

if (mini50ToneKnob) {
  let toneDrag = null;
  mini50ToneKnob.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const r = mini50ToneKnob.getBoundingClientRect();
    toneDrag = {
      id: event.pointerId,
      cx: r.left + r.width * 0.5,
      cy: r.top + r.height * 0.5,
      startY: event.clientY,
      startX: event.clientX,
      startVal: mini50Tone,
      prevAng: Math.atan2(event.clientY - (r.top + r.height * 0.5), event.clientX - (r.left + r.width * 0.5))
    };
    try { mini50ToneKnob.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
  });
  mini50ToneKnob.addEventListener('pointermove', (event) => {
    if (!toneDrag || event.pointerId !== toneDrag.id) return;
    event.preventDefault();
    const dx = event.clientX - toneDrag.cx;
    const dy = event.clientY - toneDrag.cy;
    if (Math.hypot(dx, dy) > 14) {
      const ang = Math.atan2(dy, dx);
      let d = ang - toneDrag.prevAng;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      toneDrag.prevAng = ang;
      setMini50Tone(mini50Tone + d / ((270 * Math.PI) / 180));
    } else {
      const deltaY = (toneDrag.startY - event.clientY) / 110;
      setMini50Tone(toneDrag.startVal + deltaY);
    }
  });
  const endToneKnob = (event) => {
    if (!toneDrag || (event.pointerId != null && event.pointerId !== toneDrag.id)) return;
    toneDrag = null;
  };
  mini50ToneKnob.addEventListener('pointerup', endToneKnob);
  mini50ToneKnob.addEventListener('pointercancel', endToneKnob);
  mini50ToneKnob.addEventListener('lostpointercapture', endToneKnob);
  mini50ToneKnob.addEventListener('wheel', (event) => {
    event.preventDefault();
    setMini50Tone(mini50Tone + (event.deltaY < 0 ? 0.05 : -0.05));
  }, { passive: false });
  mini50ToneKnob.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') { event.preventDefault(); setMini50Tone(mini50Tone + 0.05); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') { event.preventDefault(); setMini50Tone(mini50Tone - 0.05); }
  });
}

if (mini50ToneSlider) {
  let slId = null;
  const applySliderY = (clientY) => {
    const r = mini50ToneSlider.getBoundingClientRect();
    if (r.height < 4) return;
    const p = 1 - (clientY - r.top) / r.height;
    setMini50Tone(p);
  };
  mini50ToneSlider.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    slId = event.pointerId;
    try { mini50ToneSlider.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    applySliderY(event.clientY);
  });
  mini50ToneSlider.addEventListener('pointermove', (event) => {
    if (slId == null || event.pointerId !== slId) return;
    event.preventDefault();
    applySliderY(event.clientY);
  });
  const endSlider = (event) => {
    if (slId == null || (event.pointerId != null && event.pointerId !== slId)) return;
    slId = null;
  };
  mini50ToneSlider.addEventListener('pointerup', endSlider);
  mini50ToneSlider.addEventListener('pointercancel', endSlider);
  mini50ToneSlider.addEventListener('lostpointercapture', endSlider);
  mini50ToneSlider.addEventListener('wheel', (event) => {
    event.preventDefault();
    setMini50Tone(mini50Tone + (event.deltaY < 0 ? 0.05 : -0.05));
  }, { passive: false });
  mini50ToneSlider.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') { event.preventDefault(); setMini50Tone(mini50Tone + 0.05); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') { event.preventDefault(); setMini50Tone(mini50Tone - 0.05); }
  });
}
paintMini50Tone();
/* Switch faccia: tap sulla sede vuota o drag del pallino */
function bindFaceSwitch(btn, { isRight, setRight }) {
  if (!btn) return;
  const well = btn.closest('.switch-well') || btn.parentElement;
  if (!well) return;
  try { btn.tabIndex = -1; } catch (e) { /* ignore */ }
  let dragging = false;
  let moved = false;
  let startX = 0;
  let pid = null;

  const pad = 4;
  const travel = () => Math.max(1, well.clientWidth - btn.offsetWidth - pad * 2);

  const placeKnob = (clientX) => {
    const rect = well.getBoundingClientRect();
    const x = clientX - rect.left - pad - btn.offsetWidth / 2;
    const pct = Math.max(0, Math.min(1, x / travel()));
    btn.classList.add('is-dragging');
    btn.classList.remove('is-right');
    btn.style.left = `${pad + pct * travel()}px`;
  };

  const clearDragStyle = () => {
    btn.classList.remove('is-dragging');
    btn.style.left = '';
  };

  const finish = (clientX) => {
    if (!dragging) return;
    dragging = false;
    pid = null;
    clearDragStyle();
    let wantRight;
    if (moved) {
      /* Drag: posizione di rilascio */
      const rect = well.getBoundingClientRect();
      wantRight = clientX >= rect.left + rect.width / 2;
    } else {
      /* Pressione semplice: cambia sempre (toggle) */
      wantRight = !isRight();
    }
    if (wantRight === isRight()) {
      paintModes();
      return;
    }
    playKeyClick();
    setRight(wantRight);
  };

  well.addEventListener('pointerdown', (event) => {
    if (event.button != null && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    try { btn.blur(); } catch (e) { /* ignore */ }
    try { if (document.activeElement?.blur) document.activeElement.blur(); } catch (e) { /* ignore */ }
    dragging = true;
    moved = false;
    startX = event.clientX;
    pid = event.pointerId;
    try { well.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    placeKnob(event.clientX);
  });

  well.addEventListener('pointermove', (event) => {
    if (!dragging || (pid != null && event.pointerId !== pid)) return;
    if (Math.abs(event.clientX - startX) > 3) moved = true;
    placeKnob(event.clientX);
  });

  well.addEventListener('pointerup', (event) => {
    if (pid != null && event.pointerId !== pid) return;
    finish(event.clientX);
  });
  well.addEventListener('pointercancel', (event) => {
    if (pid != null && event.pointerId !== pid) return;
    finish(event.clientX);
  });

  btn.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
}

bindFaceSwitch(btnBand, {
  isRight: () => state.band === 'am',
  setRight: (right) => setBand(right ? 'am' : 'fm')
});

bindFaceSwitch(btnMono, {
  isRight: () => state.stereo,
  setRight: (right) => {
    if (right === state.stereo) return;
    engine.start();
    engine.setMono(!right);
    paintModes();
    persistFace();
    ensurePlaying();
  }
});

bindFaceSwitch(btnAuto, {
  isRight: () => !state.auto,
  setRight: (right) => {
    const wantAuto = !right;
    if (state.auto === wantAuto) return;
    state.auto = wantAuto;
    paintModes();
    persistFace();
    if (state.power && !state.stopped) {
      if (state.auto) {
        const { station } = nearest();
        if (station) setFreq(station.freq, { jump: true });
        else ensurePlaying();
      } else ensurePlaying();
    }
  }
});

let presetPhase = 'idle';
let presetSaveTimer = 0;
let presetClearTimer = 0;
let presetBeepTimer = 0;
let presetBeepBuf = null;
let presetBeepLoading = null;
function flashPresetKey() {
  btnPreset.classList.add('is-lit');
  window.setTimeout(() => btnPreset.classList.remove('is-lit'), 280);
}
function ensurePresetBeepBuf() {
  if (presetBeepBuf) return Promise.resolve(presetBeepBuf);
  if (presetBeepLoading) return presetBeepLoading;
  try { engine.start(); } catch (e) { /* ignore */ }
  const ac = engine.ctx;
  if (!ac) return Promise.resolve(null);
  presetBeepLoading = fetch(`/audio/casio-beep.mp3?v=${APP_VERSION}`)
    .then((res) => res.arrayBuffer())
    .then((raw) => ac.decodeAudioData(raw.slice(0)))
    .then((buf) => {
      presetBeepBuf = buf;
      return buf;
    })
    .catch(() => null);
  return presetBeepLoading;
}
/* One-shot su destination, come il click dei tasti: suona col dito ancora giù. */
function playPresetBeep() {
  try {
    engine.start();
    const ac = engine.ctx;
    if (!ac) {
      playCasioBeep(0.12);
      return;
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const fire = (buf) => {
      if (!buf) {
        playCasioBeep(0.12);
        return;
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const gain = ac.createGain();
      gain.gain.value = Math.max(0.0001, 0.55 * uiFxLevel());
      src.connect(gain);
      gain.connect(ac.destination);
      src.start();
    };
    if (presetBeepBuf) fire(presetBeepBuf);
    else ensurePresetBeepBuf().then(fire);
  } catch (e) {
    playCasioBeep(0.12);
  }
}
btnPreset.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  presetPhase = 'down';
  btnPreset.classList.add('is-down');
  try { btnPreset.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
  try { engine.start(); } catch (e) { /* ignore */ }
  ensurePresetBeepBuf();
  window.clearTimeout(presetSaveTimer);
  window.clearTimeout(presetClearTimer);
  window.clearTimeout(presetBeepTimer);
  presetSaveTimer = window.setTimeout(() => {
    if (presetPhase !== 'down') return;
    presetPhase = 'saved';
    if (savePreset()) {
      playPresetBeep();
      flashPresetKey();
    }
  }, 500);
  presetClearTimer = window.setTimeout(() => {
    if (presetPhase !== 'saved' && presetPhase !== 'down') return;
    presetPhase = 'cleared';
    clearPresets();
    playPresetBeep();
    presetBeepTimer = window.setTimeout(() => playPresetBeep(), 180);
    flashPresetKey();
  }, 1500);
});
btnPreset.addEventListener('pointerup', () => {
  window.clearTimeout(presetSaveTimer);
  window.clearTimeout(presetClearTimer);
  btnPreset.classList.remove('is-down');
  if (presetPhase === 'down') cyclePreset();
  presetPhase = 'idle';
});
btnPreset.addEventListener('pointercancel', () => {
  window.clearTimeout(presetSaveTimer);
  window.clearTimeout(presetClearTimer);
  window.clearTimeout(presetBeepTimer);
  btnPreset.classList.remove('is-down');
  presetPhase = 'idle';
});

window.addEventListener('keydown', (event) => {
  if (event.repeat && (event.key === ' ' || event.key === 'p' || event.key === 'P')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    engine.start();
    const dir = event.key === 'ArrowRight' ? 1 : -1;
    remoteTuneLeave = null;
    if (state.auto) stepStation(dir);
    else {
      setFreq(currentFreq() + dir * (state.band === 'fm' ? 0.1 : 9), { drag: true });
      window.clearTimeout(dwellTimer);
      dwellTimer = window.setTimeout(() => settleTune(), 70);
    }
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    state.volume = clamp(state.volume + (event.key === 'ArrowUp' ? 0.3 : -0.3), 0, 10);
    paintVolume();
    engine.start();
    engine.setVolume(state.volume / 10);
    persistFace();
  } else if (event.key === ' ') {
    event.preventDefault();
    playKeyClick();
    toggleStop();
  } else if (event.key === 'p' || event.key === 'P') {
    playKeyClick();
    setPower(!state.power);
  } else if (event.key === 'b' || event.key === 'B') {
    playKeyClick();
    setBand(state.band === 'fm' ? 'am' : 'fm');
  } else if (event.key === 'm' || event.key === 'M') {
    playKeyClick();
    engine.start();
    engine.setMono(state.stereo);
    paintModes();
    persistFace();
  } else if (event.key === 'a' || event.key === 'A') {
    playKeyClick();
    state.auto = !state.auto;
    paintModes();
    persistFace();
    if (state.power && !state.stopped) {
      if (state.auto) {
        const { station } = nearest();
        if (station) setFreq(station.freq, { jump: true });
        else ensurePlaying();
      } else ensurePlaying();
    }
  }
});

let androidStreamRetries = 0;
audio.addEventListener('playing', () => {
  androidStreamRetries = 0;
});
audio.addEventListener('error', () => {
  if (!audio.error || audio.error.code === 1) return;
  if (!state.power || state.stopped || castUi.casting) return;
  const url = state.locked?.url || engine.currentUrl;
  /* Android: il WebView manda spesso un errore sul primo aggancio. Un retry
     sulla stessa stazione, senza rifare il grafo audio. */
  if (isAndroid && url && androidStreamRetries < 2) {
    androidStreamRetries += 1;
    window.setTimeout(() => {
      if (!state.power || state.stopped || castUi.casting) return;
      try {
        engine.play(url);
        engine.setMix(1, 0);
      } catch (e) { /* ignore */ }
    }, 500);
    return;
  }
  engine.setMix(0, 1);
  flash('NO SIGNAL', true);
});

drawScale(document.getElementById('scaleFm'), {
  min: FM.min,
  max: FM.max,
  step: 0.5,
  labels: [88, 90, 92, 94, 96, 98, 100, 102, 104, 106, 108],
  unit: 'MHz',
  align: 'bottom'
});
drawScale(document.getElementById('scaleAm'), {
  min: AM.min,
  max: AM.max,
  step: 10,
  labels: [530, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600],
  unit: 'kHz',
  align: 'top'
});

placeVolumeNumbers();
placeTuneScale();
placeTuneBridge();
buildSMeterScale();
initCasioClock();
buildSpectrum();
paintVolume();
paintEq();
paintModes();
paintDial();
paintTransport();
paintViewMode();
radio.classList.toggle('is-on', state.power);
paintCast();
async function initNativeCast() {
  const native = window.MyTunerNative;
  if (!native?.isNative?.() || !native.hasNativeCast?.()) return false;
  const ok = await native.castAvailable();
  if (!ok) return false;
  castUi.native = true;
  castUi.ready = true;
  try {
    const st = await native.castGetState();
    if (st?.connected) {
      castUi.casting = true;
      muteTabletAudio(true);
    }
  } catch (e) { /* ignore */ }
  paintCast();
  native.onCastState((ev) => {
    const connected = Boolean(ev?.connected);
    const was = castUi.casting || castUi.pending;
    if (connected) {
      castUi.casting = true;
      castUi.pending = false;
      castUi.arming = false;
      castUi.remotePaused = false;
      castUi.endedAt = 0;
      openCastPicker(false);
      paintCast();
      armCastLocalSpectrum();
      if (!castUi.loading) {
        Promise.resolve(syncCastMedia(true)).finally(() => {
          armCastLocalSpectrum();
        });
      }
      try { if (typeof publishRemoteState === 'function') publishRemoteState(); } catch (e) { /* ignore */ }
      return;
    }
    /* Sessione finita lato cassa / dopo endSession: reset pulito + scan caldo */
    if (was || castUi.casting || castUi.pending) {
      resetCastUiAfterEnd();
      if (was) resumeTabletAfterCast();
    } else {
      castUi.casting = false;
      castUi.pending = false;
      if (!isCastPickerOpen()) castUi.arming = false;
      paintCast();
      warmCastDiscovery();
    }
    try { if (typeof publishRemoteState === 'function') publishRemoteState(); } catch (e) { /* ignore */ }
  });
  native.onCastLag((ev) => {
    const ms = Number(ev?.ms);
    if (!Number.isFinite(ms)) return;
    castSpecDelay.lagMs = Math.max(200, Math.min(1600, Math.round(ms)));
  });
  native.onCastRoutes((ev) => {
    if (!isCastPickerOpen() && !castUi.pickerOpen) return;
    paintCastRoutes(ev?.routes || []);
  });
  return true;
}
initNativeCast().then((usedNative) => {
  if (usedNative) return;
  if (window.__castApiAvailable) initCast();
}).catch(() => {
  if (window.__castApiAvailable) initCast();
});
window.addEventListener('cast-api', () => {
  if (castUi.native) return;
  if (window.__castApiAvailable) initCast();
});
window.addEventListener('resize', () => {
  placeTuneScale();
  placeTuneBridge();
});
window.addEventListener('orientationchange', () => {
  requestAnimationFrame(() => {
    placeTuneScale();
    placeTuneBridge();
  });
});

registerServiceWorker();
/* Bluetooth auto / auricolari: next/prev = stazioni, play/pause = centrale */
function bindCarMediaControls() {
  if (!('mediaSession' in navigator)) return;
  const bindMedia = (action, handler) => {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch (e) { /* non supportato */ }
  };
  const mediaStepStation = (dir) => {
    if (!state.power) return;
    armMediaPlaybackSession();
    engine.start();
    stepStation(dir);
    if (!state.stopped && document.visibilityState !== 'hidden') {
      window.clearTimeout(dwellTimer);
      dwellTimer = window.setTimeout(() => settleTune(), 60);
    }
    updateMediaSession();
  };
  bindMedia('play', () => {
    if (castUi.casting && castUi.remotePaused) {
      setCastPausedFromCar(false);
      return;
    }
    armMediaPlaybackSession();
    if (!state.power) return;
    if (state.stopped) toggleStop();
    ensureIosCarNowPlaying();
  });
  bindMedia('pause', () => {
    /* In Cast la pausa della cassa la fa solo il tasto della radio.
       La pausa che manda Android allo stream locale zittiva le Home. */
    if (castUi.casting) return;
    if (state.power && !state.stopped) toggleStop();
  });
  bindMedia('stop', () => {
    if (castUi.casting) return;
    if (state.power && !state.stopped) toggleStop();
  });
  bindMedia('nexttrack', () => mediaStepStation(1));
  bindMedia('previoustrack', () => mediaStepStation(-1));
  /* Alcune auto mappano i tasti frequenza su seek invece che sulla traccia */
  bindMedia('seekforward', () => mediaStepStation(1));
  bindMedia('seekbackward', () => mediaStepStation(-1));
}
bindCarMediaControls();
requestAnimationFrame(() => {
  placeTuneBridge();
  requestAnimationFrame(() => {
    placeTuneBridge();
    window.setTimeout(placeTuneBridge, 120);
    window.setTimeout(placeTuneBridge, 400);
  });
});
function scheduleMarqueeSync() {
  window.clearTimeout(marqueeResizeTimer);
  marqueeResizeTimer = window.setTimeout(() => {
    syncTrackMarquee();
    syncArtistMarquee();
    syncNameMarquee();
  }, 180);
}
if (typeof ResizeObserver === 'function') {
  trackResizeObs = new ResizeObserver(() => scheduleMarqueeSync());
  if (trackLine) trackResizeObs.observe(trackLine);
  if (trackArtistRow) trackResizeObs.observe(trackArtistRow);
  if (stationName) trackResizeObs.observe(stationName);
}
window.addEventListener('resize', scheduleMarqueeSync);
requestAnimationFrame(frame);
loadStations();

/* ——— MyTuner Control: la radio si annuncia e riceve i comandi ——— */
const REMOTE_ID_KEY = 'mytuner-remote-device-id';
const REMOTE_NAME_KEY = 'mytuner-remote-device-name';
let remoteWs = null;
let remoteWsTimer = 0;
function guessDeviceKind() {
  const ua = navigator.userAgent || '';
  if (/iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'tablet';
  if (/iPhone|iPod/.test(ua)) return 'phone';
  if (/Android/i.test(ua) && /Mobile/i.test(ua)) return 'phone';
  if (/Android/i.test(ua)) return 'tablet';
  if (/Windows|Macintosh|Linux/i.test(ua)) return 'desktop';
  return 'device';
}

function guessDeviceName() {
  try {
    const saved = localStorage.getItem(REMOTE_NAME_KEY);
    if (saved) return saved.slice(0, 48);
  } catch (e) { /* ignore */ }
  const kind = guessDeviceKind();
  if (kind === 'tablet') return 'Tablet MyTuner';
  if (kind === 'phone') return 'Telefono MyTuner';
  if (kind === 'desktop') return 'PC MyTuner';
  return 'MyTuner';
}

function setDeviceName(name) {
  const clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 48);
  try {
    if (clean) localStorage.setItem(REMOTE_NAME_KEY, clean);
    else localStorage.removeItem(REMOTE_NAME_KEY);
  } catch (e) { /* ignore */ }
  const finalName = guessDeviceName();
  paintDeviceNameLabel();
  if (remoteWs?.readyState === WebSocket.OPEN) {
    try {
      remoteWs.send(JSON.stringify({
        type: 'hello',
        name: finalName,
        kind: guessDeviceKind()
      }));
    } catch (e) { /* ignore */ }
  }
  flash(finalName.toUpperCase().slice(0, 18), true);
  return finalName;
}

let settingsFocus = 0;
let volPersistTimer = 0;
const ALARM_KEY = 'mytuner-alarm-v1';
const ALARM_SOUNDS = [
  {
    id: 'leggera',
    label: 'Leggera musicale',
    src: '/audio/alarm-leggera-musicale.mp3',
    icon: 'music'
  },
  {
    id: 'casio',
    label: 'Casio alarm',
    src: '/audio/alarm-casio.mp3',
    icon: 'casio'
  }
];
const ALARM_SOUND_ICON_SVG = {
  /* Due note musicali */
  music: `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
    <path d="M22 16v26a6 6 0 1 1-3.5-5.5V20l18-4v22a6 6 0 1 1-3.5-5.5V14l-11 2z" fill="currentColor"/>
    <path d="M40 12v22a5.5 5.5 0 1 1-3.2-5V15l12-3v18.5a5.5 5.5 0 1 1-3.2-5V10l-5.6 2z" fill="currentColor" opacity="0.92"/>
  </svg>`,
  /* Orologio */
  casio: `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
    <circle cx="32" cy="34" r="16" fill="none" stroke="currentColor" stroke-width="3.2"/>
    <path d="M32 34V24M32 34l9 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M22 16l4 4M42 16l-4 4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`
};

function defaultAlarmSettings() {
  return {
    enabled: false,
    time: '07:00',
    mode: 'sound',
    soundId: 'leggera',
    stationKey: ''
  };
}

function normalizeAlarmSoundId(id) {
  if (ALARM_SOUNDS.some((s) => s.id === id)) return id;
  return 'leggera';
}

function paintAlarmSoundPicker() {
  const wrap = document.getElementById('alarmSoundWrap');
  if (!wrap) return;
  let list = document.getElementById('alarmSoundPicker');
  if (!list) {
    list = document.createElement('div');
    list.id = 'alarmSoundPicker';
    list.className = 'alarm-sound-picker';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Suono sveglia');
    wrap.querySelector('#alarmSoundSelect') || null;
    const keep = document.getElementById('alarmSoundSelect');
    wrap.innerHTML = '';
    wrap.appendChild(list);
    if (keep) wrap.appendChild(keep);
  }
  const cur = normalizeAlarmSoundId(alarmDraft?.soundId || alarmSettings?.soundId);
  list.innerHTML = '';
  ALARM_SOUNDS.forEach((pack) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'alarm-sound-row';
    btn.dataset.sound = pack.id;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(pack.id === cur));
    btn.classList.toggle('is-selected', pack.id === cur);
    btn.innerHTML = `
      <span class="alarm-sound-ico" aria-hidden="true">${ALARM_SOUND_ICON_SVG[pack.icon] || ALARM_SOUND_ICON_SVG.music}</span>
      <span class="alarm-sound-lab">${pack.label}</span>`;
    btn.addEventListener('click', () => {
      alarmDraft.soundId = pack.id;
      const hidden = document.getElementById('alarmSoundSelect');
      if (hidden) hidden.value = pack.id;
      paintAlarmSoundPicker();
      commitAlarmDraft({ quiet: true });
      try {
        const a = new Audio(`${pack.src}?v=${APP_VERSION}`);
        a.volume = pack.id === 'casio' ? 0.75 : 0.7;
        a.play()?.catch?.(() => {});
        window.setTimeout(() => { try { a.pause(); } catch (_) {} }, pack.id === 'casio' ? 2200 : 1800);
      } catch (_) { /* ignore */ }
    });
    list.appendChild(btn);
  });
  let hidden = document.getElementById('alarmSoundSelect');
  if (!hidden) {
    hidden = document.createElement('select');
    hidden.id = 'alarmSoundSelect';
    hidden.className = 'is-hidden-alarm-sound';
    hidden.setAttribute('aria-hidden', 'true');
    hidden.tabIndex = -1;
    wrap.appendChild(hidden);
  }
  hidden.innerHTML = ALARM_SOUNDS.map((s) =>
    `<option value="${s.id}">${s.label}</option>`
  ).join('');
  hidden.value = cur;
}

function readAlarmSettings() {
  const base = defaultAlarmSettings();
  try {
    const raw = JSON.parse(localStorage.getItem(ALARM_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    return {
      enabled: Boolean(raw.enabled),
      time: String(raw.time || base.time).slice(0, 5),
      mode: raw.mode === 'music' ? 'music' : 'sound',
      soundId: normalizeAlarmSoundId(raw.soundId),
      stationKey: String(raw.stationKey || '')
    };
  } catch (e) {
    return base;
  }
}

let alarmSettings = readAlarmSettings();
let alarmLastFiredKey = '';
let alarmRinging = false;
let alarmAudioEl = null;
let alarmVolRampTimer = 0;
let alarmVolRampToken = 0;
paintDialAlarmIco();

function stationKeyOf(st) {
  if (!st) return '';
  return `${st.band || 'fm'}|${Number(st.freq)}|${String(st.name || '')}`;
}

function allCatalogStations() {
  /* Stesso catalogo del dial RADIO: locali incluse, frequenze zona, ordinate */
  const fm = applyBrandFreqs(ensureLocalStations((catalog.fm || []).map((s) => withVideo({ ...s }))))
    .map((s) => ({ ...s, band: 'fm' }));
  const am = (catalog.am || [])
    .map((s) => withVideo({ ...s }))
    .slice()
    .sort((a, b) => a.freq - b.freq)
    .map((s) => ({ ...s, band: 'am' }));
  return fm.concat(am);
}

function findStationByKey(key) {
  if (!key) return null;
  return allCatalogStations().find((s) => stationKeyOf(s) === key) || null;
}

function tvStationsForRemote() {
  return tvDial().map((s) => ({ ...s, band: 'fm' }));
}

function findTvStationByKey(key) {
  if (!key) return null;
  return tvStationsForRemote().find((s) => stationKeyOf(s) === key) || null;
}

function stationsPayloadForRemote(list) {
  return (list || []).slice(0, 80).map((s) => ({
    key: stationKeyOf(s),
    name: String(s.name || ''),
    band: s.band === 'am' ? 'am' : 'fm',
    freq: Number(s.freq) || 0,
    logo: logoUrlForStation(s) || ''
  }));
}

/* Elenco completo al telecomando solo su richiesta (lo salva in locale) */
function sendStationsToRemote() {
  if (!remoteWs || remoteWs.readyState !== WebSocket.OPEN) return;
  try {
    remoteWs.send(JSON.stringify({
      type: 'stations',
      radio: stationsPayloadForRemote(allCatalogStations()),
      tv: stationsPayloadForRemote(tvStationsForRemote())
    }));
  } catch (e) { /* ignore */ }
}

/* Impostazioni per il telecomando (landscape destra): solo su richiesta, mai nello stato */
function settingsPayloadForRemote() {
  const alarmStation = alarmSettings?.stationKey
    ? allCatalogStations().find((s) => stationKeyOf(s) === alarmSettings.stationKey)
    : null;
  return {
    version: APP_VERSION,
    name: guessDeviceName(),
    alarm: {
      enabled: Boolean(alarmSettings?.enabled),
      time: String(alarmSettings?.time || '07:00'),
      mode: alarmSettings?.mode === 'music' ? 'music' : 'sound',
      stationKey: String(alarmSettings?.stationKey || ''),
      stationName: alarmStation?.name || ''
    },
    idle: {
      on: { ...idleSettings.on },
      off: { ...idleSettings.off }
    },
    idleChoices: IDLE_SEC_CHOICES.slice(),
    clockId: clockThemeId,
    clockThemes: CLOCK_THEMES.map((t) => ({ id: t.id, name: t.name, preview: t.preview || t.id })),
    bgId: bgThemeId,
    bgThemes: BG_THEMES
      .filter((t) => bgThemeAllowedForCurrentSkin(t.id))
      .map((t) => ({ id: t.id, name: t.name, thumb: t.thumb || '' }))
  };
}

function sendSettingsToRemote() {
  if (!remoteWs || remoteWs.readyState !== WebSocket.OPEN) return;
  try {
    remoteWs.send(JSON.stringify({ type: 'settings', settings: settingsPayloadForRemote() }));
  } catch (e) { /* ignore */ }
}

/*
  Specchio impostazioni per il telecomando: il telecomando mostra il pannello impostazioni VERO
  (stesso DOM, stesse classi, stesso CSS) e rimanda qui tocchi/gesti, rieseguiti sugli stessi elementi.
  Qualsiasi nuova impostazione aggiunta a #settingsBay compare da sola sul telecomando.
*/
const settingsMirror = {
  active: false,
  openedByMirror: false,
  expireTimer: 0,
  sendTimer: 0,
  lastSentAt: 0,
  lastHtml: '',
  observer: null,
  pointers: new Map(),
  replaying: 0
};

function settingsMirrorBay() {
  return document.getElementById('settingsBay');
}

function serializeSettingsMirror() {
  const bay = settingsMirrorBay();
  if (!bay) return null;
  const clone = bay.cloneNode(true);
  const srcFields = bay.querySelectorAll('input, select, textarea');
  const dstFields = clone.querySelectorAll('input, select, textarea');
  srcFields.forEach((src, i) => {
    const dst = dstFields[i];
    if (!dst) return;
    if (src.tagName === 'SELECT') {
      [...dst.options].forEach((o, j) => {
        if (src.options[j]?.selected) o.setAttribute('selected', '');
        else o.removeAttribute('selected');
      });
    } else if (src.type === 'checkbox' || src.type === 'radio') {
      if (src.checked) dst.setAttribute('checked', '');
      else dst.removeAttribute('checked');
    } else if (src.tagName === 'TEXTAREA') {
      dst.textContent = src.value;
    } else {
      dst.setAttribute('value', src.value);
    }
  });
  clone.querySelectorAll('script, video, audio, canvas').forEach((el) => el.remove());
  const chain = [];
  let el = bay.parentElement;
  while (el && el !== document.body) {
    /* Niente classi di sfondo/nicchia: sul telefono le impostazioni non devono cambiare misura. */
    const cls = [...el.classList].filter((c) => !/^(is-idle-|is-skin-|is-scene-|is-live-3d|is-fit-|is-classic-niche|is-classic-phone|is-phone-|is-boot-|is-settings-offscreen|is-falegname-|has-scene-|has-real-|has-video-|has-world-|has-photo-|skin-)/.test(c));
    chain.unshift({ tag: el.tagName.toLowerCase(), id: el.id || '', cls: cls.join(' '), theme: '' });
    if (el === radio) break;
    el = el.parentElement;
  }
  /* Misura fissata all’apertura del telecomando: uno sfondo non la ricalcola. */
  return { html: clone.outerHTML, chain, size: settingsMirrorLockedSize() };
}

let settingsMirrorSize = null;

function classicPlainBaySize() {
  const vw = Math.max(320, window.innerWidth || 1024);
  const vh = Math.max(240, window.innerHeight || 600);
  const chassisW = Math.min(vw * 0.94, vh * 0.78 * 2.05, 1280);
  const chassisH = Math.min(vh * 0.78, chassisW / 2.05, 680);
  const share = 0.95 / 2.15;
  return {
    w: Math.max(120, Math.round(chassisW * share)),
    h: Math.max(80, Math.round(chassisH))
  };
}

function settingsMirrorLockedSize() {
  if (!settingsMirrorSize) settingsMirrorSize = classicPlainBaySize();
  return settingsMirrorSize;
}

function sendSettingsMirrorNow() {
  settingsMirror.sendTimer = 0;
  if (!settingsMirror.active || !remoteWs || remoteWs.readyState !== WebSocket.OPEN) return;
  const snap = serializeSettingsMirror();
  if (!snap) return;
  const key = `${snap.size.w}x${snap.size.h}|${snap.html}`;
  if (key === settingsMirror.lastHtml) return;
  settingsMirror.lastHtml = key;
  settingsMirror.lastSentAt = performance.now();
  try {
    remoteWs.send(JSON.stringify({
      type: 'settings_dom',
      html: snap.html,
      chain: snap.chain,
      size: snap.size,
      version: APP_VERSION
    }));
  } catch (e) { /* ignore */ }
}

function scheduleSettingsMirrorSend() {
  if (!settingsMirror.active || settingsMirror.sendTimer) return;
  const wait = Math.max(0, 70 - (performance.now() - settingsMirror.lastSentAt));
  settingsMirror.sendTimer = window.setTimeout(sendSettingsMirrorNow, wait);
}

function stopSettingsMirror() {
  if (!settingsMirror.active) return;
  settingsMirror.active = false;
  window.clearTimeout(settingsMirror.expireTimer);
  window.clearTimeout(settingsMirror.sendTimer);
  settingsMirror.sendTimer = 0;
  settingsMirror.observer?.disconnect();
  settingsMirror.pointers.clear();
  settingsMirrorSize = null;
  radio?.classList.remove('is-settings-offscreen');
  if (settingsMirror.openedByMirror && isMonitorSettingsOpen()) {
    try { openMonitorSettings(false); } catch (e) { /* ignore */ }
  }
  settingsMirror.openedByMirror = false;
}

function startSettingsMirror() {
  window.clearTimeout(settingsMirror.expireTimer);
  /* Il telecomando rinnova ogni pochi secondi: se sparisce, lo specchio si chiude da solo */
  settingsMirror.expireTimer = window.setTimeout(stopSettingsMirror, 12000);
  if (!settingsMirror.active) {
    settingsMirror.active = true;
    settingsMirror.lastHtml = '';
    if (!isMonitorSettingsOpen()) {
      settingsMirror.openedByMirror = true;
      try { openMonitorSettings(true); } catch (e) { /* ignore */ }
    }
    const bay = settingsMirrorBay();
    if (bay) {
      if (!settingsMirror.observer) settingsMirror.observer = new MutationObserver(scheduleSettingsMirrorSend);
      settingsMirror.observer.observe(bay, { subtree: true, childList: true, attributes: true, characterData: true });
    }
  }
  scheduleSettingsMirrorSend();
}

function resolveSettingsMirrorTarget(v) {
  const bay = settingsMirrorBay();
  if (!bay) return null;
  let el = v?.id ? (bay.querySelector(`#${CSS.escape(String(v.id))}`) || (bay.id === v.id ? bay : null)) : bay;
  if (!el) el = bay;
  const path = Array.isArray(v?.path) ? v.path : [];
  for (const idx of path) {
    const next = el.children[Number(idx)];
    if (!next) break;
    el = next;
  }
  return el;
}

function replaySettingsMirrorPointer(type, el, x, y, pid) {
  const init = {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: x,
    clientY: y,
    pointerId: 7000 + pid,
    pointerType: 'touch',
    isPrimary: pid === 0,
    button: type === 'pointermove' ? -1 : 0,
    buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1
  };
  settingsMirror.replaying += 1;
  try {
    /* Lo swipe tra pagine ascolta touchstart/move/end, non i pointer da dito */
    const touch = new Touch({
      identifier: pid,
      target: el,
      clientX: x,
      clientY: y,
      pageX: x,
      pageY: y,
      screenX: x,
      screenY: y
    });
    const ending = type === 'pointerup' || type === 'pointercancel';
    const touchType = type === 'pointerdown' ? 'touchstart'
      : type === 'pointermove' ? 'touchmove'
        : type === 'pointercancel' ? 'touchcancel' : 'touchend';
    el.dispatchEvent(new TouchEvent(touchType, {
      bubbles: true,
      cancelable: true,
      composed: true,
      touches: ending ? [] : [touch],
      targetTouches: ending ? [] : [touch],
      changedTouches: [touch]
    }));
  } catch (e) { /* ignore */ }
  try { el.dispatchEvent(new PointerEvent(type, init)); } catch (e) { /* ignore */ }
  settingsMirror.replaying -= 1;
}

function applySettingsMirrorInput(v) {
  if (!v || typeof v !== 'object') return;
  startSettingsMirror();
  const pid = Math.max(0, Math.min(20, Number(v.pid) || 0));
  const bay = settingsMirrorBay();
  const bayRect = bay?.getBoundingClientRect();
  if (v.kind === 'down') {
    const el = resolveSettingsMirrorTarget(v);
    if (!el || !bayRect) return;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width * clamp(Number(v.fx) || 0, 0, 1);
    const y = r.top + r.height * clamp(Number(v.fy) || 0, 0, 1);
    const sx = Number(v.bw) > 0 ? bayRect.width / Number(v.bw) : 1;
    const sy = Number(v.bh) > 0 ? bayRect.height / Number(v.bh) : 1;
    settingsMirror.pointers.set(pid, { el, x0: x, y0: y, x, y, sx, sy, moved: false });
    replaySettingsMirrorPointer('pointerdown', el, x, y, pid);
    return;
  }
  const p = settingsMirror.pointers.get(pid);
  if (v.kind === 'move' && p) {
    p.x = p.x0 + (Number(v.dx) || 0) * p.sx;
    p.y = p.y0 + (Number(v.dy) || 0) * p.sy;
    if (Math.hypot(p.x - p.x0, p.y - p.y0) > 10) p.moved = true;
    replaySettingsMirrorPointer('pointermove', p.el, p.x, p.y, pid);
    return;
  }
  if ((v.kind === 'up' || v.kind === 'cancel') && p) {
    settingsMirror.pointers.delete(pid);
    if (v.kind === 'cancel') {
      replaySettingsMirrorPointer('pointercancel', p.el, p.x, p.y, pid);
      return;
    }
    replaySettingsMirrorPointer('pointerup', p.el, p.x, p.y, pid);
    if (!p.moved && p.el.isConnected) {
      settingsMirror.replaying += 1;
      try {
        p.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX: p.x, clientY: p.y }));
      } catch (e) { /* ignore */ }
      settingsMirror.replaying -= 1;
    }
    return;
  }
  if (v.kind === 'value') {
    const el = resolveSettingsMirrorTarget(v);
    if (!el || !('value' in el)) return;
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = Boolean(v.checked);
    else el.value = String(v.value ?? '');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

function remoteSetAlarm(v) {
  const time = /^\d{2}:\d{2}$/.test(String(v?.time || '')) ? String(v.time) : (alarmSettings?.time || '07:00');
  const [hh, mm] = time.split(':').map(Number);
  if (!(hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59)) return;
  const next = {
    ...alarmSettings,
    enabled: v?.enabled == null ? Boolean(alarmSettings?.enabled) : Boolean(v.enabled),
    time,
    mode: v?.mode === 'music' ? 'music' : (v?.mode === 'sound' ? 'sound' : (alarmSettings?.mode || 'sound')),
    stationKey: v?.stationKey == null ? String(alarmSettings?.stationKey || '') : String(v.stationKey)
  };
  alarmSettings = next;
  alarmDraft = { ...next };
  try { localStorage.setItem(ALARM_KEY, JSON.stringify(alarmSettings)); } catch (e) { /* ignore */ }
  paintDialAlarmIco();
  syncNativeAlarmClock();
  flash(alarmSettings.enabled ? `SVEGLIA ${alarmSettings.time}` : 'SVEGLIA OFF', true);
}

function remoteSetIdle(v) {
  const field = String(v?.field || '');
  const sec = Number(v?.sec);
  if (!IDLE_SEC_CHOICES.includes(sec)) return;
  const next = { on: { ...idleSettings.on }, off: { ...idleSettings.off } };
  if (field === 'onDim') next.on.dimSec = sec;
  else if (field === 'onStandby') next.on.standbySec = sec;
  else if (field === 'offDim') next.off.dimSec = sec;
  else if (field === 'offStandby') next.off.standbySec = sec;
  else return;
  commitIdleSettings(next, { flash: true });
}

function remoteApplySetting(value) {
  const section = String(value?.section || '');
  if (section === 'user') {
    const name = String(value?.name || '').trim();
    if (name) setDeviceName(name);
  } else if (section === 'alarm') {
    remoteSetAlarm(value);
  } else if (section === 'idle') {
    remoteSetIdle(value);
  } else if (section === 'clock') {
    selectClockTheme(String(value?.id || ''));
  } else if (section === 'bg') {
    selectBgTheme(String(value?.id ?? ''));
  }
  sendSettingsToRemote();
}

/* Telecomando landscape: tap su stazione radio o canale TV */
function remotePickStation(value) {
  let mode = 'radio';
  let key = '';
  if (value && typeof value === 'object') {
    mode = value.mode === 'tv' ? 'tv' : 'radio';
    key = String(value.key || '');
  } else {
    key = String(value || '');
  }
  if (!key) return;
  if (mode === 'tv') {
    if (!supportsVideoSkin()) {
      if (isTvMode()) toggleViewMode({ silent: true, restoreSettings: false });
      const stRadio = findStationByKey(key);
      if (stRadio) tuneToStation(stRadio);
      return;
    }
    if (!isTvMode()) toggleViewMode();
    const st = findTvStationByKey(key);
    if (!st) {
      flash('NO TV', true);
      return;
    }
    if (!state.power) setPower(true);
    else if (state.stopped) toggleStop();
    window.setTimeout(() => {
      cancelAfc();
      setFreq(st.freq, { jump: true });
    }, 120);
    return;
  }
  if (isTvMode()) toggleViewMode();
  const st = findStationByKey(key);
  if (!st) {
    flash('NO STATION', true);
    return;
  }
  tuneToStation(st);
}

function paintDeviceNameLabel() {
  const input = document.getElementById('deviceNameInput');
  if (input) input.value = guessDeviceName();
  const verEl = document.getElementById('deviceVersionLab');
  if (!verEl) return;
  const onNative = Boolean(
    window.MyTunerNative?.isNative?.() || window.Capacitor?.isNativePlatform?.()
  );
  if (!onNative) {
    verEl.textContent = APP_VERSION;
    return;
  }
  verEl.textContent = `${APP_VERSION} · ${APP_NATIVE_VERSION}`;
  const App = window.Capacitor?.Plugins?.App;
  if (!App?.getInfo) return;
  Promise.resolve(App.getInfo())
    .then((info) => {
      const nv = String(info?.version || '').trim();
      if (nv) verEl.textContent = `${APP_VERSION} · ${nv}`;
    })
    .catch(() => {});
}

function settingsIconButtons() {
  const root = settingsPage === 'home2'
    ? '#monitorHome2Body'
    : settingsPage === 'radios'
      ? '#monitorRadiosBody'
      : settingsPage === 'texture'
        ? '#monitorTexturePane'
        : '#monitorSettingsBody';
  return [...document.querySelectorAll(`${root} .monitor-set-ico-btn`)].filter((btn) => !btn.hidden);
}

const SETTINGS_PAGES = {
  home: 'monitorSettingsBody',
  home2: 'monitorHome2Body',
  radios: 'monitorRadiosBody',
  editDisplay: 'monitorEditDisplayPane',
  animation: 'monitorAnimationPane',
  texture: 'monitorTexturePane',
  sounds: 'monitorUiFxPane',
  user: 'monitorNameEditor',
  alarm: 'monitorAlarmEditor',
  stations: 'monitorStationsPane',
  standby: 'monitorStandbyEditor',
  standbyMins: 'monitorStandbyMinsPane',
  clock: 'monitorClockPane',
  bg: 'monitorBgPane'
};
let settingsPage = 'home';
let settingsSlideTimer = 0;
let settingsTrail = false; /* true = navigazione swipe a catena */
let settingsSwipeLock = false; /* swipe orizzontale in corso: ignora tap tasti */
let deviceKbShift = false;

function settingsPageEl(id) {
  return document.getElementById(SETTINGS_PAGES[id] || id);
}

function clearSettingsPageAnimClasses(el) {
  if (!el) return;
  el.classList.remove(
    'is-on',
    'is-prep-left', 'is-prep-right', 'is-out-left', 'is-out-right',
    'is-prep-top', 'is-prep-bottom', 'is-out-top', 'is-out-bottom'
  );
}

function showSettingsPage(next, opts = {}) {
  const page = SETTINGS_PAGES[next] ? next : 'home';
  const instant = Boolean(opts.instant);
  const rawDir = String(opts.dir || 'forward');
  const vertical = rawDir === 'up' || rawDir === 'down' || opts.axis === 'y';
  const dir = rawDir === 'back' || rawDir === 'down' ? 'back' : 'forward';
  const to = settingsPageEl(page);
  if (!to) return;

  if (instant || page === settingsPage) {
    window.clearTimeout(settingsSlideTimer);
    Object.keys(SETTINGS_PAGES).forEach((key) => {
      const el = settingsPageEl(key);
      clearSettingsPageAnimClasses(el);
      if (key === page) el?.classList.add('is-on');
    });
    settingsPage = page;
    scheduleRemoteState();
    return;
  }

  const from = settingsPageEl(settingsPage);
  window.clearTimeout(settingsSlideTimer);
  Object.keys(SETTINGS_PAGES).forEach((key) => {
    if (key === settingsPage || key === page) return;
    clearSettingsPageAnimClasses(settingsPageEl(key));
  });

  clearSettingsPageAnimClasses(to);
  const prep = vertical
    ? (dir === 'forward' ? 'is-prep-bottom' : 'is-prep-top')
    : (dir === 'forward' ? 'is-prep-right' : 'is-prep-left');
  const leave = vertical
    ? (dir === 'forward' ? 'is-out-top' : 'is-out-bottom')
    : (dir === 'forward' ? 'is-out-left' : 'is-out-right');
  to.classList.add(prep);
  void to.offsetWidth;
  if (from) {
    from.classList.remove('is-on', 'is-prep-left', 'is-prep-right', 'is-prep-top', 'is-prep-bottom');
    from.classList.add(leave);
  }
  to.classList.remove('is-prep-left', 'is-prep-right', 'is-prep-top', 'is-prep-bottom');
  to.classList.add('is-on');
  settingsPage = page;

  settingsSlideTimer = window.setTimeout(() => {
    Object.keys(SETTINGS_PAGES).forEach((key) => {
      if (key === settingsPage) return;
      const el = settingsPageEl(key);
      if (el && !el.classList.contains('is-on')) clearSettingsPageAnimClasses(el);
    });
  }, 380);
  scheduleRemoteState();
}

function isMonitorSettingsOpen() {
  const panel = document.getElementById('monitorSettings');
  return Boolean(panel && !panel.classList.contains('is-hidden'));
}

/* Impostazioni vere sulla radio. Sul telecomando restano aperte ma non devono bloccare lo sfondo. */
function settingsPinnedOnRadio() {
  return isMonitorSettingsOpen() && !radio?.classList.contains('is-settings-offscreen');
}

function isDeviceNameEditorOpen() {
  return isMonitorSettingsOpen() && settingsPage === 'user';
}

function isAlarmEditorOpen() {
  return isMonitorSettingsOpen() && settingsPage === 'alarm';
}

function isStationsPaneOpen() {
  return isMonitorSettingsOpen() && settingsPage === 'stations';
}

function isStandbyEditorOpen() {
  return isMonitorSettingsOpen() && settingsPage === 'standby';
}

function isStandbyMinsOpen() {
  return isMonitorSettingsOpen() && settingsPage === 'standbyMins';
}

function isBgPaneOpen() {
  return isMonitorSettingsOpen() && settingsPage === 'bg';
}

const BG_THEME_KEY = 'mytuner-bg-theme-v1';
const BG_THEMES = [
  { id: '', name: 'Nessuno', thumb: '' },
  {
    id: 'schermo-intero',
    name: 'Schermo intero',
    thumb: '',
    thumbClass: 'is-fullscreen',
    fit: 'fullscreen'
  },
  {
    id: 'scaffale-legno-noce',
    name: 'Scaffale in legno noce',
    thumb: '/img/bg/scaffale-legno-noce.jpg',
    image: '/img/bg/scaffale-legno-noce.jpg',
    clickZoom: true,
    /* Baia centrale vuota: radio poggiata sul piano di legno */
    imgW: 1024,
    imgH: 636,
    niche: { x: 0.06, y: 0.10, w: 0.88, h: 0.51 },
    nichePad: 0.028,
    nicheShrink: 0.90,
    nicheAlign: 'bottom',
    nicheBottomGap: 0,
    /* Misure PROPRIE di questo tema — non condividere con panoramico */
    nicheClassic: {
      niche: { x: 0.06, y: 0.10, w: 0.88, h: 0.51 },
      nichePad: 0.028,
      nicheShrink: 0.90,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.016,
      uiScale: true,
      fitViewport: true,
      maxViewFracH: 0.52
    },
    nicheVintage50: {
      niche: { x: 0.06, y: 0.10, w: 0.88, h: 0.51 },
      nichePad: 0.028,
      nicheShrink: 0.90,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.016,
      fitViewport: true,
      maxViewFracH: 0.54
    },
    /* Mini 50: proporzionata alle altre radio dentro lo scaffale in legno noce */
    nicheMini50: {
      niche: { x: 0.08, y: 0.10, w: 0.84, h: 0.52 },
      nichePad: 0.018,
      nicheShrink: 0.92,
      nicheAlign: 'bottom',
      nicheBottomGap: -0.014,
      fitViewport: true,
      maxViewFracH: 0.56
    }
  },
  {
    id: 'scaffale-panoramico',
    name: 'Scaffale panoramico',
    thumb: '/img/bg/scaffale-panoramico.jpg',
    image: '/img/bg/scaffale-panoramico.jpg',
    clickZoom: true,
    /* Rettangolo interno dello scomparto vuoto (frazioni sull’immagine 1024×636) */
    imgW: 1024,
    imgH: 636,
    niche: { x: 0.245, y: 0.165, w: 0.51, h: 0.575 },
    nichePad: 0.015,
    nicheShrink: 1.09,
    nicheAlign: 'bottom',
    nicheBottomGap: 0.020,
    /* Classic: struttura orizzontale bloccata + leggermente ingrandita SOLO su questo tema. */
    nicheClassic: {
      niche: { x: 0.245, y: 0.165, w: 0.51, h: 0.575 },
      nichePad: 0.016,
      nicheShrink: 1.09,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.020,
      uiScale: true,
      fitViewport: true,
      maxViewFracH: 0.54
    },
    nicheVintage50: {
      niche: { x: 0.245, y: 0.165, w: 0.51, h: 0.575 },
      nichePad: 0.015,
      nicheShrink: 1.09,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.020,
      fitViewport: true,
      maxViewFracH: 0.62
    },
    /* Mini 50: leggermente più grande anche lei, sempre poggiata sul legno */
    nicheMini50: {
      niche: { x: 0.262, y: 0.180, w: 0.476, h: 0.570 },
      nichePad: 0.010,
      nicheShrink: 0.98,
      nicheAlign: 'bottom',
      nicheBottomGap: -0.018,
      fitViewport: true,
      maxViewFracH: 0.64
    }
  },
  {
    id: 'laccata-grigia',
    name: 'Laccata grigia',
    thumb: '/img/bg/laccata-grigia.png',
    image: '/img/bg/laccata-grigia.png'
  },
  {
    id: 'acciaio-incassato',
    name: 'Acciaio incassato',
    thumb: '/img/bg/acciaio-incassato.png',
    image: '/img/bg/acciaio-incassato.png',
    skin: 'acciaio'
  },
  {
    id: 'soggiorno-chiaro',
    name: 'Soggiorno chiaro',
    thumb: '/img/bg/soggiorno-chiaro.jpg',
    image: '/img/bg/soggiorno-chiaro.jpg',
    imgW: 1024,
    imgH: 636,
    /* Mini 50: stessa grandezza di Soggiorno radio (CSS ~85dvh), piedi sul piano. */
    nicheMini50: {
      niche: { x: 0.04, y: 0.10, w: 0.92, h: 0.82 },
      nichePad: 0.004,
      nicheShrink: 1.12,
      nicheAlign: 'bottom',
      /* Solo alzata (stessa grandezza): piedi sul piano legno */
      nicheBottomGap: 0.095,
      fitViewport: true,
      maxViewFracH: 0.85
    }
  },
  {
    id: 'soggiorno-radio',
    name: 'Soggiorno radio',
    /* Niente più JPG “vicino/lontano” con radio baked-in: solo stanza + world 3D. */
    thumb: '/img/bg/soggiorno-vuoto.jpg',
    image: '/img/bg/soggiorno-vuoto.jpg',
    approach: true,
    approach3d: true,
    approachModel: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelFull: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelClassic: '/img/bg/soggiorno-radio-3d/classic7080-hq.glb',
    approachModelMini50: '/img/bg/soggiorno-radio-3d/mini50-hq.glb',
    approachWorld: '/img/bg/soggiorno-radio-3d/salotto.glb',
    approachRoomEmpty: '/img/bg/soggiorno-vuoto.jpg',
    approachRoomWall: '/img/bg/soggiorno-stanza-parete.jpg',
    approachFar: '/img/bg/soggiorno-vuoto.jpg',
    approachNear: '/img/bg/soggiorno-vuoto.jpg'
  },
  {
    id: 'banco-falegname',
    name: 'Banco falegname',
    thumb: '/img/bg/banco-falegname-lontano.jpg',
    /* Solo vuoto/hq (stesso AR). Niente banco-falegname.jpg (2616×1200, ritaglio sbagliato). */
    image: '/img/bg/banco-falegname-vuoto.jpg',
    approach: true,
    approach3d: true,
    approachPreset: 'falegname',
    approachModel: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelFull: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelClassic: '/img/bg/soggiorno-radio-3d/classic7080-hq.glb',
    approachModelMini50: '/img/bg/soggiorno-radio-3d/mini50-hq.glb',
    approachRoomEmpty: '/img/bg/banco-falegname-vuoto.jpg',
    approachRoomWall: '/img/bg/banco-falegname-parete.jpg',
    approachPhotoAspect: 3072 / 1290,
    approachFar: '/img/bg/banco-falegname-vuoto.jpg',
    approachNear: '/img/bg/banco-falegname-vuoto.jpg'
  },
  {
    id: 'ballo-salotto',
    name: 'Ballo salotto (avanti)',
    disabled: true,
    thumb: '/img/bg/ballo-salotto-thumb.jpg',
    image: '/img/bg/ballo-salotto-poster.jpg',
    videoBg: '/img/bg/ballo-salotto.mp4',
    approach: true,
    approachVideo: 'in',
    videoRestPose: 'near',
    videoRadio3d: true,
    approachModel: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelFull: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelClassic: '/img/bg/soggiorno-radio-3d/classic7080-hq.glb',
    approachModelMini50: '/img/bg/soggiorno-radio-3d/mini50-hq.glb',
    imgW: 1920,
    imgH: 1072,
    /* Tavolo in legno in primo piano (libero da pianta/candela a sx e sedia a dx), coppia sopra. */
    niche: { x: 0.28, y: 0.44, w: 0.56, h: 0.45 },
    nichePad: 0.008,
    nicheShrink: 1.0,
    nicheAlign: 'bottom',
    nicheBottomGap: 0.016,
    nicheClassic: {
      niche: { x: 0.28, y: 0.44, w: 0.56, h: 0.45 },
      nichePad: 0.008,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.016,
      uiScale: true,
      fitViewport: true,
      maxViewFracH: 0.48
    },
    nicheVintage50: {
      niche: { x: 0.28, y: 0.43, w: 0.56, h: 0.46 },
      nichePad: 0.008,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.014,
      fitViewport: true,
      maxViewFracH: 0.50
    },
    nicheMini50: {
      niche: { x: 0.34, y: 0.43, w: 0.44, h: 0.49 },
      nichePad: 0.006,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.008,
      fitViewport: true,
      maxViewFracH: 0.52
    }
  },
  {
    id: 'ballo-salotto-out',
    name: 'Ballo salotto (indietro)',
    thumb: '/img/bg/ballo-salotto-thumb.jpg',
    image: '/img/bg/ballo-salotto-poster.jpg',
    videoBg: '/img/bg/ballo-salotto.mp4',
    approach: true,
    approachVideo: 'out',
    videoRestPose: 'near',
    videoRadio3d: true,
    /* Da lontano si intravede il tetto della radio; in avvicinamento torna frontale. */
    videoPlateTilt: 0.11,
    approachModel: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelFull: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelClassic: '/img/bg/soggiorno-radio-3d/classic7080-hq.glb',
    approachModelMini50: '/img/bg/soggiorno-radio-3d/mini50-hq.glb',
    imgW: 1920,
    imgH: 1072,
    niche: { x: 0.28, y: 0.44, w: 0.56, h: 0.45 },
    nichePad: 0.008,
    nicheShrink: 1.0,
    nicheAlign: 'bottom',
    nicheBottomGap: 0.016,
    nicheClassic: {
      niche: { x: 0.28, y: 0.44, w: 0.56, h: 0.45 },
      nichePad: 0.008,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.016,
      uiScale: true,
      fitViewport: true,
      maxViewFracH: 0.48
    },
    nicheVintage50: {
      niche: { x: 0.28, y: 0.43, w: 0.56, h: 0.46 },
      nichePad: 0.008,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.014,
      fitViewport: true,
      maxViewFracH: 0.50
    },
    nicheMini50: {
      niche: { x: 0.34, y: 0.43, w: 0.44, h: 0.49 },
      nichePad: 0.006,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.008,
      fitViewport: true,
      maxViewFracH: 0.52
    }
  },
  {
    id: 'natale-ambiente',
    name: 'Natale',
    thumb: '/img/bg/natale-ambiente-thumb.jpg',
    image: '/img/bg/natale-ambiente-poster.jpg',
    videoBg: '/img/bg/natale-ambiente.mp4',
    approach: true,
    approachVideo: 'in',
    videoRadio3d: true,
    /* Da lontano più obliqua verso destra, come la scrivania.
       Poi la telecamera si avvicina quasi dritta e si mette di fronte solo alla fine. */
    videoCameraOnly: true,
    videoPlateHoldFar: true,
    videoModelYaw: -0.24,
    videoPlateTilt: 0.03,
    videoPlateYaw: -0.36,
    videoFarFit: 0.68,
    approachModel: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelFull: '/img/bg/soggiorno-radio-3d/vintage60-hq.glb',
    approachModelClassic: '/img/bg/soggiorno-radio-3d/classic7080-hq.glb',
    approachModelMini50: '/img/bg/soggiorno-radio-3d/mini50-hq.glb',
    imgW: 1920,
    imgH: 1072,
    /* Piano del tavolo, libero da candela e pallina: radio poggiata, un filo obliqua. */
    niche: { x: 0.20, y: 0.56, w: 0.38, h: 0.30 },
    nichePad: 0.006,
    nicheShrink: 1.0,
    nicheAlign: 'bottom',
    nicheBottomGap: 0.012,
    nicheClassic: {
      niche: { x: 0.20, y: 0.56, w: 0.38, h: 0.30 },
      nichePad: 0.006,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.012,
      uiScale: true,
      fitViewport: true,
      maxViewFracH: 0.46
    },
    nicheVintage50: {
      niche: { x: 0.20, y: 0.55, w: 0.38, h: 0.32 },
      nichePad: 0.006,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.010,
      fitViewport: true,
      maxViewFracH: 0.48
    },
    nicheMini50: {
      niche: { x: 0.26, y: 0.55, w: 0.34, h: 0.34 },
      nichePad: 0.006,
      nicheShrink: 1.0,
      nicheAlign: 'bottom',
      nicheBottomGap: 0.006,
      fitViewport: true,
      maxViewFracH: 0.50
    }
  },
  {
    id: 'sfondo-real',
    name: 'Sfondo Real',
    thumb: '',
    thumbClass: 'is-real-cam',
    realCam: true
  }
];
let bgThemeId = '';
let bgThemeFocus = 0;

/* Sfondi non adatti per radio: nascosti da impostazioni + saltati in swipe/selezione. */
const SKIP_BG_THEME_IDS_BY_SKIN = {
  mini50: new Set([
    'schermo-intero',
    'laccata-grigia',
    'acciaio-incassato'
  ]),
  vintage50: new Set([
    'schermo-intero',
    'laccata-grigia'
  ])
};

function bgThemeAllowedForCurrentSkin(themeId, skinId = radioSkinId) {
  const skip = SKIP_BG_THEME_IDS_BY_SKIN[skinId || ''];
  if (skip && skip.has(String(themeId || ''))) return false;
  return true;
}

function bgThemeSelectable(themeId, skinId = radioSkinId) {
  const theme = BG_THEMES.find((t) => t.id === themeId);
  if (!theme || theme.disabled) return false;
  return bgThemeAllowedForCurrentSkin(themeId, skinId);
}

function firstAllowedBgThemeId(skinId = radioSkinId) {
  const hit = BG_THEMES.find((t) => bgThemeAllowedForCurrentSkin(t.id, skinId));
  return hit ? hit.id : '';
}

function resolveBgThemeIdForSkin(id, skinId = radioSkinId) {
  const next = BG_THEMES.some((t) => t.id === id) ? id : '';
  if (bgThemeSelectable(next, skinId)) return next;
  const hit = BG_THEMES.find((t) => bgThemeSelectable(t.id, skinId));
  return hit ? hit.id : '';
}

/** Se lo sfondo corrente non è compatibile con la radio, passa al primo adatto. */
function ensureBgThemeCompatibleWithSkin(opts = {}) {
  if (bgThemeAllowedForCurrentSkin(bgThemeId)) {
    try { paintBgThemeList(); } catch (e) { /* ignore */ }
    return false;
  }
  const fallback = firstAllowedBgThemeId();
  if (fallback === bgThemeId) return false;
  selectBgTheme(fallback, { skipApproach: true, silent: true, ...opts });
  return true;
}
let fitLayoutTimer = 0;
let sceneApproachTimer = 0;
let sceneApproachMidTimer = 0;
let sceneApproachEl = null;
let sceneApproach3dHandle = null;
let sceneWorldBgHandle = null;
/** Tema a cui appartiene il canvas world parcheggiato (evita di riusarlo su un altro sfondo). */
let sceneWorldBgThemeId = '';
let approachInFlight = false;

function stopWorld3dBg(opts = {}) {
  try { sceneWorldBgHandle?.stop?.(); } catch (e) { /* ignore */ }
  sceneWorldBgHandle = null;
  sceneWorldBgThemeId = '';
  radio?.classList.remove('has-world-3d-bg');
  if (!opts.keepLiveFace) clearClassicLive3dFace();
}

function parkWorld3dBgHandle(handle, themeId) {
  if (sceneWorldBgHandle && sceneWorldBgHandle !== handle) {
    try { sceneWorldBgHandle.stop?.(); } catch (e) { /* ignore */ }
  }
  sceneWorldBgHandle = handle || null;
  sceneWorldBgThemeId = handle ? String(themeId || bgThemeId || '') : '';
}

/** Gameplay soggiorno: il modello radio 3D resta SEMPRE nascosto (si usa la DOM). */
function setParkedWorldModelVisible(visible) {
  const show = Boolean(visible);
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (!themeUsesParked3dBg(theme) && show) return;
  try { sceneWorldBgHandle?.setModelVisible?.(show); } catch (e) { /* ignore */ }
  try { sceneApproach3dHandle?.setModelVisible?.(show); } catch (e) { /* ignore */ }
  try { bootParkedHandle?.setModelVisible?.(show); } catch (e) { /* ignore */ }
}

/**
 * Durante lo switch radio sul soggiorno: solo modello radio 3D spento.
 * Il canvas del salone resta dove sta (niente freeze JPG ↔ 3D = niente salto di luminosità).
 */
function suspendParkedWorldForSkinSlide() {
  setParkedWorldModelVisible(false);
}

/** Ballo: togli la radio 3D prima dello scorrimento, così scorrono le due facciate. */
function suspendVideoRadioForSkinSlide() {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (!theme?.videoRadio3d) return;
  videoRadio3dGen += 1;
  const handle = videoRadio3dHandle;
  videoRadio3dHandle = null;
  try { handle?.stop?.(); } catch (e) { /* ignore */ }
  classicLive3dActive = false;
  classicLive3dRef = null;
  classicLive3dLastQuad = null;
  classicLive3dSuspendedForZoom = false;
  balloAvantiLockQuad = null;
  radio?.classList.remove('is-live-3d-face');
  if (chassis) {
    chassis.style.transform = '';
    chassis.style.transformOrigin = '';
  }
}

function resumeVideoRadioAfterSkinSlide() {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (!theme?.videoRadio3d || !videoCamLoop.active || videoCamLoop.themeId !== theme.id) return;
  startVideoRadio3d(theme);
}

function resumeParkedWorldAfterSkinSlide() {
  setParkedWorldModelVisible(false);
}

/* ——— Facciata gameplay live proiettata 3D sul cabinet (Classic 70/80 e Vintage 50) ——— */
let classicLive3dActive = false;
let classicLive3dRef = null;
let classicLive3dLastQuad = null;
let classicLive3dSuspendedForZoom = false;

function skinSupportsLive3dFace(theme) {
  if (!CLASSIC_LIVE_FACE_3D || !theme) return false;
  if (radioSkinId === '' && theme.approachModelClassic) return true;
  if (radioSkinId === 'vintage50' && theme.approachModel) return true;
  if (radioSkinId === 'mini50' && theme.approachModelMini50) return true;
  if (radioSkinId === 'sonora' && (theme.approach3d || theme.videoRadio3d || theme.approachModel || theme.approachModelClassic)) return true;
  return false;
}

function computeQuadMatrix3d(w, h, tl, tr, bl, br) {
  if (!(w > 10 && h > 10)) return null;
  const dx1 = tr.x - br.x;
  const dx2 = bl.x - br.x;
  const dx3 = tl.x - tr.x + br.x - bl.x;
  const dy1 = tr.y - br.y;
  const dy2 = bl.y - br.y;
  const dy3 = tl.y - tr.y + br.y - bl.y;
  const det = dx1 * dy2 - dx2 * dy1;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-6) return null;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const hVal = (dx1 * dy3 - dx3 * dy1) / det;
  const a = tr.x - tl.x + g * tr.x;
  const b = bl.x - tl.x + hVal * bl.x;
  const c = tl.x;
  const d = tr.y - tl.y + g * tr.y;
  const e = bl.y - tl.y + hVal * bl.y;
  const f = tl.y;
  const aW = a / w, dW = d / w, gW = g / w;
  const bH = b / h, eH = e / h, hH = hVal / h;
  const vals = [aW, dW, 0, gW, bH, eH, 0, hH, 0, 0, 1, 0, c, f, 0, 1];
  if (!vals.every(Number.isFinite)) return null;
  return `matrix3d(${vals.join(',')})`;
}

function skinFaceAspect() {
  if (radioSkinId === 'vintage50') return 978 / 508;
  if (radioSkinId === 'mini50') return 1024 / 738;
  if (radioSkinId === 'sonora') return 830 / 632;
  return 2.05;
}

function faceSizeMatchesSkin(w, h) {
  if (!(w >= 260 && h >= 120)) return false;
  const aspect = w / h;
  const want = skinFaceAspect();
  return aspect > want * 0.75 && aspect < want * 1.28;
}

function classicVideoNaturalFaceSize() {
  if (!chassis) return null;
  const prevTf = chassis.style.transform;
  const prevW = chassis.style.getPropertyValue('width');
  const prevWPrio = chassis.style.getPropertyPriority('width');
  const prevH = chassis.style.getPropertyValue('height');
  const prevHPrio = chassis.style.getPropertyPriority('height');
  chassis.style.transform = 'none';
  chassis.style.removeProperty('width');
  chassis.style.removeProperty('height');
  const r = chassis.getBoundingClientRect();
  if (prevTf) chassis.style.transform = prevTf;
  else chassis.style.removeProperty('transform');
  if (prevW) chassis.style.setProperty('width', prevW, prevWPrio);
  else chassis.style.removeProperty('width');
  if (prevH) chassis.style.setProperty('height', prevH, prevHPrio);
  else chassis.style.removeProperty('height');
  if (r.width < 260 || r.height < 120) return null;
  return { w: Math.round(r.width), h: Math.round(r.height) };
}

function measureClassicLive3dRef() {
  if (!chassis) return null;
  /* Classic e Vintage sul video: misura intera, come il layout vero.
     Mini 50 tiene il rettangolo a schermo, che lì non taglia la facciata. */
  const videoDomFace = Boolean(
    videoCamLoop.active
    && videoCamLoop.theme?.videoRadio3d
    && radioSkinId !== 'mini50'
    && radioSkinId !== 'sonora'
  );
  if (videoDomFace) {
    const natural = classicVideoNaturalFaceSize();
    if (natural) return natural;
  }
  if (!classicLive3dActive && !radio?.classList.contains('is-portrait-stereo')) {
    const r = chassis.getBoundingClientRect();
    if (faceSizeMatchesSkin(r.width, r.height)) {
      return { w: Math.round(r.width), h: Math.round(r.height) };
    }
  }
  const vw = Math.max(320, window.innerWidth || 1024);
  const vh = Math.max(240, window.innerHeight || 600);
  if (radioSkinId === 'vintage50') {
    const w = Math.round(Math.min(vw * 0.96, 1280, vh * 0.88 * 1.925));
    const h = Math.round(Math.min(w * 508 / 978, vh * 0.92, 720));
    return { w: Math.max(280, w), h: Math.max(145, h) };
  }
  if (radioSkinId === 'mini50') {
    const w = Math.round(Math.min(vw * 0.90, 1140, vh * 0.85 * 1.38753));
    const h = Math.round(w * 738 / 1024);
    return { w: Math.max(240, w), h: Math.max(173, h) };
  }
  if (radioSkinId === 'sonora') {
    const w = Math.round(Math.min(vw * 0.90, 1100, vh * 0.82 * (830 / 632)));
    const h = Math.round(w * 632 / 830);
    return { w: Math.max(240, w), h: Math.max(180, h) };
  }
  if (vw < vh) {
    const w = Math.round(Math.min(vw * 0.94, 520));
    const h = Math.round(Math.min(vh * 0.88, 760));
    return { w: Math.max(280, w), h: Math.max(380, h) };
  }
  const w = Math.round(Math.min(vw * 0.94, vh * 0.78 * 2.05, 1280));
  const h = Math.round(Math.min(vh * 0.78, w / 2.05, 680));
  return { w: Math.max(320, w), h: Math.max(156, h) };
}

function viewportChangeMatters(prevW, prevH, w, h) {
  if (!(prevW > 0) || !(prevH > 0)) return true;
  const wasPort = prevH > prevW;
  const nowPort = h > w;
  if (wasPort !== nowPort) return true;
  if (Math.abs(w - prevW) > 48) return true;
  if (Math.abs(h - prevH) > 96) return true;
  return false;
}

/* Safari muove la barra e cambia innerHeight di pochi pixel: non è un nuovo layout. */
{
  let faceVw = window.innerWidth;
  let faceVh = window.innerHeight;
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!viewportChangeMatters(faceVw, faceVh, w, h)) return;
    const flipped = (faceVh > faceVw) !== (h > w);
    faceVw = w;
    faceVh = h;
    if (flipped) return;
    if (classicLive3dActive) classicLive3dRef = null;
  }, { passive: true });
}

function liveQuadIsSane(quad) {
  const pts = [quad.tl, quad.tr, quad.bl, quad.br];
  if (!pts.every((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y))) return false;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  const vw = Math.max(320, window.innerWidth || 1024);
  const vh = Math.max(240, window.innerHeight || 600);
  if (width < 24 || height < 16) return false;
  if (width > vw * 1.8 || height > vh * 1.8) return false;
  const area = Math.abs(
    (quad.tr.x - quad.tl.x) * (quad.bl.y - quad.tl.y)
    - (quad.bl.x - quad.tl.x) * (quad.tr.y - quad.tl.y)
  ) * 0.5;
  return area > 400 && area < vw * vh * 1.6;
}

/* Classic 70/80 sul video.
   Verticale: solo lo stereo CSS a tutto schermo. L'animazione del video non si tocca.
   Orizzontale: si toglie lo stereo e la faccia si riaggancia all'animazione dov'è. */
let classicPortraitStereoOn = false;

function classicLayoutIsPortrait() {
  const w = window.innerWidth || 0;
  const h = window.innerHeight || 0;
  if (w > 0 && h > 0) return h > w + 24;
  return window.matchMedia('(orientation: portrait)').matches;
}

function classicVideoPortraitHold() {
  return radioSkinId === ''
    && Boolean(videoCamLoop.active && videoCamLoop.theme?.videoRadio3d)
    && classicLayoutIsPortrait();
}

function showClassicStereoFullscreen() {
  if (!radio) return;
  classicPortraitStereoOn = true;
  radio.classList.add('is-portrait-stereo');
  document.querySelector('.scene-approach.scene-approach-3d.is-video-plate')?.classList.add('is-portrait-hold');
  if (chassis) {
    chassis.style.removeProperty('width');
    chassis.style.removeProperty('height');
  }
}

function releaseClassicPortraitStereo() {
  const plate = document.querySelector('.scene-approach.scene-approach-3d.is-portrait-hold');
  const had = classicPortraitStereoOn
    || Boolean(radio?.classList.contains('is-portrait-stereo'))
    || Boolean(plate);
  if (!had) return false;
  classicPortraitStereoOn = false;
  radio?.classList.remove('is-portrait-stereo');
  plate?.classList.remove('is-portrait-hold');
  return true;
}

function syncClassicVideoOrientation() {
  if (!videoCamLoop.active || !videoCamLoop.theme?.videoRadio3d) return;
  if (classicVideoPortraitHold()) {
    showClassicStereoFullscreen();
    return;
  }
  releaseClassicPortraitStereo();
}

function applyClassicLive3dQuad(quad) {
  if (!CLASSIC_LIVE_FACE_3D || !radio || !chassis || !quad) return;
  const cover = classicVideoPortraitHold();
  if (cover) showClassicStereoFullscreen();
  if (!liveQuadIsSane(quad)) return;
  if (radioSkinId !== '' && radioSkinId !== 'vintage50' && radioSkinId !== 'mini50' && radioSkinId !== 'sonora') return;
  classicLive3dLastQuad = quad;
  if (classicLive3dSuspendedForZoom) return;
  if (!classicLive3dRef) {
    if (cover) return;
    classicLive3dRef = measureClassicLive3dRef();
  }
  if (!classicLive3dRef) return;
  const { w, h } = classicLive3dRef;
  /* Calcola la matrix PRIMA di mettere is-live-3d-face (altrimenti un frame a left:0 top:0). */
  const prevW = chassis.style.getPropertyValue('width');
  const prevWPrio = chassis.style.getPropertyPriority('width');
  const prevH = chassis.style.getPropertyValue('height');
  const prevHPrio = chassis.style.getPropertyPriority('height');
  chassis.style.transition = 'none';
  const sizeLabel = `${w}px`;
  const heightLabel = `${h}px`;
  const sameSize = prevW === sizeLabel && prevH === heightLabel;
  if (!cover && !sameSize) {
    chassis.style.setProperty('width', sizeLabel, 'important');
    chassis.style.setProperty('height', heightLabel, 'important');
  }
  const ow = cover || sameSize ? w : (chassis.offsetWidth || w);
  const oh = cover || sameSize ? h : (chassis.offsetHeight || h);
  const m = computeQuadMatrix3d(ow, oh, quad.tl, quad.tr, quad.bl, quad.br);
  if (!m) {
    if (prevW) chassis.style.setProperty('width', prevW, prevWPrio);
    else chassis.style.removeProperty('width');
    if (prevH) chassis.style.setProperty('height', prevH, prevHPrio);
    else chassis.style.removeProperty('height');
    return;
  }
  if (!classicLive3dActive) {
    classicLive3dActive = true;
    radio.classList.add('is-live-3d-face');
  }
  chassis.style.transform = m;
  chassis.style.opacity = '1';
  chassis.style.filter = 'none';
}

let classicFaceSettled = false;

function chassisHasSettlePin() {
  return Boolean(
    classicFaceSettled
    || (chassis && chassis.style.position === 'fixed' && chassis.style.left && !classicLive3dActive)
  );
}

function clearClassicLive3dFace() {
  /* Sempre: anche se i flag JS sono già false, la classe DOM può restare
   * (is-live-3d-face + left:0/top:0 senza matrix = radio in alto a sinistra). */
  const hadDom = Boolean(radio?.classList.contains('is-live-3d-face'));
  classicLive3dActive = false;
  classicFaceSettled = false;
  classicLive3dRef = null;
  classicLive3dLastQuad = null;
  classicLive3dSuspendedForZoom = false;
  radio?.classList.remove('is-live-3d-face');
  clearChassisApproachPin();
  if (chassis) {
    chassis.style.opacity = '1';
    chassis.style.filter = 'none';
    chassis.style.removeProperty('transform');
  }
  return hadDom;
}

/* Fine approach: congela la posizione a schermo in fixed left/top, SENZA is-live-3d-face
 * (quella classe con transform assente manda la radio in alto a sinistra). */
function settleClassicFaceAfterApproach() {
  if (!chassis) {
    clearClassicLive3dFace();
    return;
  }
  const live = Boolean(classicLive3dActive || radio?.classList.contains('is-live-3d-face'));
  if (!live) {
    clearClassicLive3dFace();
    return;
  }
  /* Il rettangolo del transform prospettico è più largo/alto della radio vera e la lascia deformata. */
  const quad = classicLive3dLastQuad;
  const aspect = skinFaceAspect();
  let left;
  let top;
  let w;
  let h;
  if (quad && liveQuadIsSane(quad)) {
    const cx = (quad.tl.x + quad.tr.x + quad.bl.x + quad.br.x) / 4;
    const cy = (quad.tl.y + quad.tr.y + quad.bl.y + quad.br.y) / 4;
    const topW = Math.hypot(quad.tr.x - quad.tl.x, quad.tr.y - quad.tl.y);
    const botW = Math.hypot(quad.br.x - quad.bl.x, quad.br.y - quad.bl.y);
    w = Math.max(280, Math.round((topW + botW) / 2));
    h = Math.max(120, Math.round(w / aspect));
    left = cx - w / 2;
    top = cy - h / 2;
  } else {
    const r = chassis.getBoundingClientRect();
    const ref = classicLive3dRef;
    w = ref && faceSizeMatchesSkin(ref.w, ref.h) ? ref.w : Math.round(r.width);
    h = ref && faceSizeMatchesSkin(ref.w, ref.h) ? ref.h : Math.round(r.height);
    left = r.left + r.width / 2 - w / 2;
    top = r.top + r.height / 2 - h / 2;
  }
  classicLive3dActive = false;
  classicLive3dRef = null;
  classicLive3dLastQuad = null;
  classicLive3dSuspendedForZoom = false;
  radio?.classList.remove('is-live-3d-face');
  chassis.style.transition = 'none';
  chassis.style.position = 'fixed';
  chassis.style.left = `${Math.round(left)}px`;
  chassis.style.top = `${Math.round(top)}px`;
  chassis.style.setProperty('width', `${Math.round(w)}px`, 'important');
  chassis.style.setProperty('height', `${Math.round(h)}px`, 'important');
  chassis.style.right = 'auto';
  chassis.style.bottom = 'auto';
  chassis.style.margin = '0';
  chassis.style.transform = 'none';
  chassis.style.setProperty('max-width', 'none', 'important');
  chassis.style.setProperty('max-height', 'none', 'important');
  chassis.style.zIndex = '1';
  chassis.style.opacity = '1';
  chassis.style.filter = 'none';
  classicFaceSettled = true;
}

function suspendClassicLive3dForZoom(suspend) {
  if (!classicLive3dActive && !classicLive3dSuspendedForZoom) return;
  if (suspend) {
    if (classicLive3dSuspendedForZoom) return;
    classicLive3dSuspendedForZoom = true;
    radio?.classList.remove('is-live-3d-face');
    clearChassisApproachPin();
    if (chassis) {
      chassis.style.transition = 'none';
      chassis.style.opacity = '1';
      chassis.style.filter = 'none';
    }
    return;
  }
  if (!classicLive3dSuspendedForZoom) return;
  classicLive3dSuspendedForZoom = false;
  if (classicLive3dLastQuad && (radioSkinId === '' || radioSkinId === 'vintage50' || radioSkinId === 'mini50' || radioSkinId === 'sonora') && (sceneWorldBgHandle || sceneApproach3dHandle)) {
    classicLive3dActive = false;
    applyClassicLive3dQuad(classicLive3dLastQuad);
  }
}

function world3dBgAlive() {
  try {
    const h = sceneWorldBgHandle;
    if (!h) return false;
    if (typeof h.isAlive === 'function') return Boolean(h.isAlive());
    return Boolean(h.el?.isConnected);
  } catch (e) {
    return false;
  }
}

function themeUsesParked3dBg(theme) {
  return Boolean(theme?.approachWorld || theme?.id === 'banco-falegname');
}

let bootParkedHandle = null;
let bootParkedGen = 0;
let bootParkedInFlight = false;
let worldGpuCooldownUntil = 0;

/* Snapshot all’arrivo del salotto 3D: all’avvio mostra QUESTO (fisso), non la JPG “lontana”. */
const SOGGIORNO_FREEZE_KEY = 'mytuner-soggiorno-freeze-v1';
let soggiornoFreezeDataUrl = '';

function loadSoggiornoFreezeFromStorage() {
  try {
    const raw = String(localStorage.getItem(SOGGIORNO_FREEZE_KEY) || '');
    soggiornoFreezeDataUrl = raw.startsWith('data:image/') ? raw : '';
  } catch (e) {
    soggiornoFreezeDataUrl = '';
  }
}

function writeSoggiornoFreeze(dataUrl) {
  if (!dataUrl || !String(dataUrl).startsWith('data:image/')) return;
  soggiornoFreezeDataUrl = dataUrl;
  try {
    localStorage.setItem(SOGGIORNO_FREEZE_KEY, dataUrl);
  } catch (e) {
    try {
      /* Quota: ritenta più leggero. */
      const c = document.createElement('canvas');
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 1280;
          const scale = Math.min(1, maxW / Math.max(1, img.width));
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const small = c.toDataURL('image/jpeg', 0.7);
          soggiornoFreezeDataUrl = small;
          localStorage.setItem(SOGGIORNO_FREEZE_KEY, small);
        } catch (err) { /* ignore */ }
      };
      img.src = dataUrl;
    } catch (err) { /* ignore */ }
  }
}

function captureWorldParkFreeze() {
  /* Non leggere il canvas WebGL: toDataURL a piena risoluzione blocca iPhone e tablet. */
}

function applySoggiornoFreezeCss() {
  if (!radio) return false;
  if (!soggiornoFreezeDataUrl) loadSoggiornoFreezeFromStorage();
  if (!soggiornoFreezeDataUrl) return false;
  radio.style.setProperty('--scene-bg', `url("${soggiornoFreezeDataUrl}")`);
  radio.style.setProperty('--scene-bg-size', 'cover');
  radio.style.setProperty('--scene-bg-pos', 'center center');
  radio.classList.add('has-scene-bg');
  radio.classList.remove('has-world-3d-bg');
  return true;
}

/** Mai JPG “stanza vuota” come gameplay: freeze/HQ oppure niente (radio DOM sempre sopra). */
function applyStableApproachBridge(theme) {
  if (!radio || !theme) return false;
  revealBootWorldChassis();
  if (theme.id === 'banco-falegname') {
    try { applyFalegGameplayBg(); } catch (e) { /* ignore */ }
    return true;
  }
  if (theme.approachWorld) {
    if (applySoggiornoFreezeCss()) return true;
    /* Niente soggiorno-vuoto.jpg: resta scuro finché arriva il world 3D, con radio visibile. */
    radio.classList.remove('has-scene-bg', 'is-boot-world-pending');
    radio.style.removeProperty('--scene-bg');
    radio.style.removeProperty('--scene-bg-size');
    radio.style.removeProperty('--scene-bg-pos');
    return true;
  }
  return false;
}

function revealBootWorldChassis() {
  radio?.classList.remove('is-boot-world-pending');
  if (chassis) {
    chassis.style.transition = 'none';
    chassis.style.opacity = '1';
    chassis.style.filter = 'none';
  }
}

/** Avvio/resume: world 3D già all’arrivo (radio CSS in primo piano). Nessuna carrellata. */
async function bootParkedSceneWorld(opts = {}) {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (!theme?.approachWorld || !theme.approachModel) return;
  if (performance.now() < worldGpuCooldownUntil) {
    revealBootWorldChassis();
    try { applySoggiornoFreezeCss(); } catch (e) { /* ignore */ }
    return;
  }
  if (world3dBgAlive()) {
    revealBootWorldChassis();
    return;
  }
  /* Già in caricamento per questo tema: mai uccidere il 1° boot e rilanciarne un 2°. */
  if (bootParkedInFlight && bootParkedHandle) {
    revealBootWorldChassis();
    return;
  }
  const myGen = ++bootParkedGen;
  bootParkedInFlight = true;
  /* Ponte = freeze all’arrivo + radio SEMPRE visibile. Mai salone vuoto senza radio. */
  applyStableApproachBridge(theme);
  revealBootWorldChassis();
  try { bootParkedHandle?.stop?.(); } catch (e) { /* ignore */ }
  bootParkedHandle = null;
  try {
    const mod = await import(`./scene-approach-3d.js?v=${APP_VERSION}`);
    if (myGen !== bootParkedGen || bgThemeId !== theme.id) {
      if (myGen === bootParkedGen) bootParkedInFlight = false;
      return;
    }
    if (world3dBgAlive()) {
      bootParkedInFlight = false;
      revealBootWorldChassis();
      return;
    }
    const modelPath = approachModelForTheme(theme, {});
    if (!modelPath) {
      bootParkedInFlight = false;
      revealBootWorldChassis();
      return;
    }
    const v = `?v=${APP_VERSION}`;
    /* Stessa geometria facciata delle animazioni (liveDomFace=true, onFaceQuad=null):
       camEnd identico al pixel allo snapshot freeze (zero stacco 1ª→2ª immagine). */
    const matchLiveFace = skinSupportsLive3dFace(theme);
    const handle = mod.playApproach3D({
      modelUrl: `${modelPath}${v}`,
      worldUrl: `${theme.approachWorld}${v}`,
      roomEmptyUrl: theme.approachRoomEmpty ? `${theme.approachRoomEmpty}${v}` : '',
      roomWallUrl: theme.approachRoomWall ? `${theme.approachRoomWall}${v}` : '',
      targetEl: chassis,
      durationMs: 100,
      startParked: true,
      pose: readApproach3dPose(theme.id),
      preset: theme.approachPreset || 'soggiorno',
      photoAspect: theme.approachPhotoAspect || 0,
      getFace: readGameplayFaceState,
      finish: classicTextureMode(),
      liveDomFace: matchLiveFace,
      onFaceQuad: null,
      onReady: () => {
        if (myGen !== bootParkedGen || bgThemeId !== theme.id) {
          try { handle.stop?.(); } catch (e) { /* ignore */ }
          return;
        }
        /* Rivela SEMPRE la radio DOM nello stesso istante in cui compare il salone 3D (mai salone vuoto!). */
        revealBootWorldChassis();
        radio?.classList.add('has-world-3d-bg');
        radio?.classList.remove('has-scene-bg', 'is-scene-approaching', 'is-scene-arriving');
        radio?.style.removeProperty('--scene-bg');
      },
      onDone: (info) => {
        if (myGen !== bootParkedGen || bgThemeId !== theme.id) {
          try { handle.stop?.(); } catch (e) { /* ignore */ }
          if (bootParkedHandle === handle) bootParkedHandle = null;
          return;
        }
        bootParkedInFlight = false;
        bootParkedHandle = null;
        if (info?.parked) {
          parkWorld3dBgHandle(handle, theme.id);
          revealBootWorldChassis();
          radio?.classList.add('has-world-3d-bg');
          radio?.classList.remove('has-scene-bg', 'is-scene-approaching', 'is-scene-arriving');
          radio?.style.removeProperty('--scene-bg');
          try { clearClassicLive3dFace(); } catch (e) { /* ignore */ }
          scheduleStableGameplayPose(40);
          window.setTimeout(() => {
            if (sceneWorldBgHandle !== handle || bgThemeId !== theme.id) return;
            try { captureWorldParkFreeze(handle); } catch (e) { /* ignore */ }
          }, 150);
          return;
        }
        try { handle.stop?.(); } catch (e) { /* ignore */ }
        revealBootWorldChassis();
        try { applyStableApproachBridge(theme); } catch (e) { /* ignore */ }
      },
      onFail: () => {
        if (myGen !== bootParkedGen) return;
        worldGpuCooldownUntil = performance.now() + 20000;
        bootParkedInFlight = false;
        bootParkedHandle = null;
        revealBootWorldChassis();
        try { applyStableApproachBridge(theme); } catch (e) { /* ignore */ }
      }
    });
    if (myGen !== bootParkedGen || bgThemeId !== theme.id) {
      try { handle.stop?.(); } catch (e) { /* ignore */ }
      return;
    }
    bootParkedHandle = handle;
  } catch (e) {
    if (myGen === bootParkedGen) bootParkedInFlight = false;
    bootParkedHandle = null;
    revealBootWorldChassis();
    try { applyStableApproachBridge(theme); } catch (err) { /* ignore */ }
  }
}

function cancelBootParkedSceneWorld() {
  bootParkedGen += 1;
  bootParkedInFlight = false;
  try { bootParkedHandle?.stop?.(); } catch (e) { /* ignore */ }
  bootParkedHandle = null;
  revealBootWorldChassis();
}

/**
 * Interruzione (swipe radio / tap): mai lasciare la carrellata a metà.
 * Torna subito allo stato fermo = world all’arrivo (o foto gameplay).
 */
function abortSceneApproachToStable() {
  approachGen += 1;
  approachInFlight = false;
  stopVideoApproach({ silent: true });
  window.clearTimeout(sceneApproachTimer);
  window.clearTimeout(sceneApproachMidTimer);
  sceneApproachTimer = 0;
  sceneApproachMidTimer = 0;
  try { sceneApproach3dHandle?.stop?.(); } catch (e) { /* ignore */ }
  sceneApproach3dHandle = null;
  try { clearClassicLive3dFace(); } catch (e) { /* ignore */ }
  radio?.classList.remove('is-scene-approaching', 'is-scene-arriving', 'is-video-approaching');
  if (chassis) {
    chassis.style.transition = 'none';
    chassis.style.transform = '';
    chassis.style.transformOrigin = '';
    chassis.style.opacity = '1';
    chassis.style.filter = 'none';
    try { applyV50Zoom(); } catch (e) { /* ignore */ }
  }
  if (sceneApproachEl) {
    sceneApproachEl.classList.remove('is-run', 'is-mid', 'is-end');
    if (sceneApproachEl.parentNode) {
      sceneApproachEl.parentNode.removeChild(sceneApproachEl);
      sceneApproachEl = null;
    }
  }
  try { bgAnimApproachFinish?.(); } catch (e) { /* ignore */ }
  /* Canvas a metà dolly: buttalo e riparti dall’arrivo stabile. */
  stopWorld3dBg({ keepLiveFace: true });
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  revealBootWorldChassis();
  if (theme?.approachWorld) {
    try { applyStableApproachBridge(theme); } catch (e) { /* ignore */ }
    try { bootParkedSceneWorld({ keepChassisVisible: true }); } catch (e) { /* ignore */ }
  } else if (theme?.id === 'banco-falegname') {
    try { applyFalegGameplayBg(); } catch (e) {
      try { applySceneBg(); } catch (err) { /* ignore */ }
    }
  } else {
    try { applySceneBg(); } catch (e) { /* ignore */ }
  }
  try { syncBgAnimationSchedule({ reset: true }); } catch (e) { /* ignore */ }
  scheduleStableGameplayPose(80);
}

/*
  Posa gameplay canonica: radio al layout CSS naturale (Standard/Full inclusi) e sfondo 3D parcheggiato
  riallineato a quel rettangolo. Non interviene durante carrellata, slide radio o editor.
*/
function ensureStableGameplayPose() {
  if (!radio || !chassis || document.hidden) return;
  if (videoCamLoop.active && videoCamLoop.themeId === bgThemeId) {
    try { refreshVideoCameraMetrics(); } catch (e) { /* ignore */ }
    return;
  }
  if (approachInFlight || sceneApproach3dHandle || bgAnimCarouselRunning) return;
  const c = radio.classList;
  if (c.contains('is-scene-approaching') || c.contains('is-scene-arriving')) return;
  if (c.contains('is-skin-sliding') || skinSlide || edit3dOn || displayEditOn) return;
  /* Pin residuo post-carrellata (fixed left/top/w/h): sempre sganciare, anche se i flag JS sono incoerenti. */
  const stuckPin = Boolean(
    classicLive3dActive
    || classicFaceSettled
    || c.contains('is-live-3d-face')
    || (chassis.style.position === 'fixed' && chassis.style.left && !c.contains('is-scene-niche'))
  );
  if (stuckPin) {
    try { clearClassicLive3dFace(); } catch (e) { /* ignore */ }
    try { clearChassisApproachPin(); } catch (e) { /* ignore */ }
  }
  const themeNow = BG_THEMES.find((t) => t.id === bgThemeId);
  if (themeNow && !themeNow.niche && !themeNow.nicheMini50 && !themeNow.nicheVintage50 && !themeNow.nicheClassic) {
    try { clearSceneNicheState(radio); } catch (e) { /* ignore */ }
  }
  clearPoseNicheLock();
  revealBootWorldChassis();
  try { layoutFullscreenFit(); } catch (e) { /* ignore */ }
  try { layoutSceneNicheBox(); } catch (e) { /* ignore */ }
  try { applyPhoneRadioSizeClasses(radio); } catch (e) { /* ignore */ }
  void chassis.offsetWidth;
  if (world3dBgAlive()) {
    const handle = sceneWorldBgHandle;
    try { handle.recalibrateParked?.(); } catch (e) { /* ignore */ }
  }
  try { placeTuneBridge(); } catch (e) { /* ignore */ }
}

function scheduleStableGameplayPose(ms = 120) {
  window.clearTimeout(stablePoseTimer);
  stablePoseTimer = window.setTimeout(() => {
    stablePoseTimer = 0;
    ensureStableGameplayPose();
  }, ms);
}

/* Standby / app nascosta: ferma timer e qualsiasi carrellata in corso (torna al fermo). */
function haltBgAnimationsForStandby() {
  clearBgAnimationTimer();
  const carousel = Boolean(bgAnimCarouselRunning || bgAnimCarouselTimer || bgAnimApproachFinish);
  const approaching = Boolean(
    approachInFlight || sceneApproach3dHandle
    || radio?.classList.contains('is-scene-approaching')
    || radio?.classList.contains('is-scene-arriving')
  );
  if (carousel) {
    try { abortBgAnimCarousel(); } catch (e) { /* ignore */ }
  }
  if (approaching || carousel) {
    try { abortSceneApproachToStable(); } catch (e) { /* ignore */ }
  }
}

/* Dopo standby la facciata DOM resta sulla matrix vecchia e il corpo 3D no. */
function realignLiveVideoRadio() {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (!theme?.videoRadio3d || !videoCamLoop.active || videoCamLoop.themeId !== theme.id) return false;
  const handle = videoRadio3dHandle;
  const alive = Boolean(handle && (typeof handle.isAlive !== 'function' || handle.isAlive()));
  if (!alive) {
    try { startVideoRadio3d(theme); } catch (e) { /* ignore */ }
    return true;
  }
  classicLive3dRef = null;
  try { handle.recalibrate?.(); } catch (e) { /* ignore */ }
  requestAnimationFrame(() => {
    if (handle !== videoRadio3dHandle) return;
    try { handle.recalibrate?.(); } catch (e) { /* ignore */ }
  });
  return true;
}

/* Ritorno: sempre gameplay fermo a schermo; il conteggio animazioni riparte da zero. */
function resumeGameplayAfterStandby() {
  if (document.hidden) return;
  haltBgAnimationsForStandby();
  if (videoCamLoop.active && videoCamLoop.themeId === bgThemeId) {
    try { refreshVideoCameraMetrics(); } catch (e) { /* ignore */ }
    try { realignLiveVideoRadio(); } catch (e) { /* ignore */ }
    try { syncBgAnimationSchedule({ reset: true }); } catch (e) { /* ignore */ }
    return;
  }
  scheduleStableGameplayPose(350);
  try { syncBgAnimationSchedule({ reset: true }); } catch (e) { /* ignore */ }
}

document.addEventListener('visibilitychange', () => {
  if (videoCamLoop.active) videoCamLoop.lastNow = performance.now();
  if (document.hidden) haltBgAnimationsForStandby();
  else resumeGameplayAfterStandby();
});
window.addEventListener('pageshow', (ev) => {
  if (ev?.persisted) resumeGameplayAfterStandby();
});
{
  let lastVw = window.innerWidth;
  let lastVh = window.innerHeight;
  const onViewportChange = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!viewportChangeMatters(lastVw, lastVh, w, h)) return;
    const flipped = (lastVh > lastVw) !== (h > w);
    lastVw = w;
    lastVh = h;
    try { syncClassicVideoOrientation(); } catch (e) { /* ignore */ }
    if (!flipped && !(radioSkinId === '' && videoCamLoop.active && videoCamLoop.theme?.videoRadio3d)) {
      scheduleStableGameplayPose(260);
    }
  };
  window.addEventListener('resize', onViewportChange, { passive: true });
  window.addEventListener('orientationchange', onViewportChange, { passive: true });
}

/* Dopo standby/GPU sleep: se lo sfondo 3D parcheggiato è morto, ripristina (niente JPG obsolete). */
function ensureSceneBgAfterResume() {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId) || BG_THEMES[0];
  /* Video già in corso (Natale, Ballo): non ricostruire lo sfondo, riallinea solo la faccia al 3D. */
  if (theme?.videoBg && videoCamLoop.active && videoCamLoop.themeId === theme.id) {
    try { resumeSceneVideoBg(); } catch (e) { /* ignore */ }
    try { refreshVideoCameraMetrics(); } catch (e) { /* ignore */ }
    if (theme.videoRadio3d) {
      try { realignLiveVideoRadio(); } catch (e) { /* ignore */ }
    }
    return;
  }
  if (themeUsesParked3dBg(theme) && world3dBgAlive() && sceneWorldBgThemeId === theme.id) {
    try { sceneWorldBgHandle.redraw?.(); } catch (e) { /* ignore */ }
    return;
  }
  if (sceneWorldBgHandle || radio?.classList.contains('has-world-3d-bg')) {
    stopWorld3dBg({ keepLiveFace: true });
  }
  revealBootWorldChassis();
  if (theme?.approachWorld) {
    if (bootParkedInFlight) {
      revealBootWorldChassis();
      return;
    }
    try { applyStableApproachBridge(theme); } catch (e) { /* ignore */ }
    try { bootParkedSceneWorld({ keepChassisVisible: true }); } catch (e) { /* ignore */ }
    return;
  }
  const apply = () => {
    try { applySceneBg(); } catch (e) { /* ignore */ }
  };
  if (theme?.id === 'banco-falegname') {
    try {
      warmFalegnameBgMemory()
        .then(() => { try { applyFalegGameplayBg(); } catch (e) { apply(); } })
        .catch(() => { try { applyFalegGameplayBg(); } catch (e) { apply(); } });
      return;
    } catch (e) { /* fall through */ }
  }
  apply();
}

/* Ponte tra un’animazione e l’altra: sempre una foto tema, mai schermo nero. */
/* Falegname: JPG tenute in RAM (blob + decode) così il cambio sfondo non riscarica. */
const FALEG_FREEZE_KEY = 'mytuner-faleg-freeze-v1';
const falegBgMem = {
  vuoto: '',
  hq: '',
  detail: '',
  freezeOn: false,
  freezeSize: '',
  freezePos: '',
  warming: null
};

function readFalegFreezeSaved() {
  try {
    const raw = localStorage.getItem(FALEG_FREEZE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o?.bgSize || !o?.bgPos) return null;
    return { bgSize: String(o.bgSize), bgPos: String(o.bgPos) };
  } catch (e) {
    return null;
  }
}

function writeFalegFreezeSaved(frame) {
  if (!frame?.bgSize || !frame?.bgPos) return;
  try {
    localStorage.setItem(FALEG_FREEZE_KEY, JSON.stringify({
      bgSize: String(frame.bgSize),
      bgPos: String(frame.bgPos)
    }));
  } catch (e) { /* ignore */ }
}

function loadFalegFreezeFromStorage() {
  const saved = readFalegFreezeSaved();
  if (!saved) return false;
  falegBgMem.freezeOn = true;
  falegBgMem.freezeSize = saved.bgSize;
  falegBgMem.freezePos = saved.bgPos;
  return true;
}

function falegBgHttp(kind) {
  if (kind === 'detail') return `/img/bg/banco-falegname-detail-hd.jpg?v=${APP_VERSION}`;
  if (kind === 'hq') return `/img/bg/banco-falegname-hq.jpg?v=${APP_VERSION}`;
  return `/img/bg/banco-falegname-vuoto.jpg?v=${APP_VERSION}`;
}

function falegBgUrl(kind) {
  const mem = kind === 'detail' ? falegBgMem.detail : (kind === 'hq' ? falegBgMem.hq : falegBgMem.vuoto);
  return mem || falegBgHttp(kind);
}

function falegBgCss(kind) {
  const mem = kind === 'detail' ? falegBgMem.detail : (kind === 'hq' ? falegBgMem.hq : falegBgMem.vuoto);
  /* Solo blob già in RAM: niente HTTP “a caldo” (prima volta = ricarica ritaglio). */
  return mem ? `url("${mem}")` : 'none';
}

function warmFalegnameBgMemory() {
  if (falegBgMem.hq && falegBgMem.vuoto && falegBgMem.detail) return Promise.resolve();
  if (falegBgMem.warming) return falegBgMem.warming;
  falegBgMem.warming = (async () => {
    try {
      await Promise.all(['vuoto', 'hq', 'detail'].map(async (kind) => {
        if (falegBgMem[kind]) return;
        const http = falegBgHttp(kind);
        try {
          const res = await fetch(http, { credentials: 'same-origin', cache: 'force-cache' });
          if (!res.ok) return;
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          const img = new Image();
          img.decoding = 'async';
          img.src = blobUrl;
          await img.decode();
          falegBgMem[kind] = blobUrl;
        } catch (e) { /* riprova al prossimo warm */ }
      }));
    } finally {
      /* Se manca ancora qualcosa, permetti un nuovo tentativo. */
      falegBgMem.warming = null;
    }
  })();
  return falegBgMem.warming;
}

function clearFalegFreeze(opts = {}) {
  falegBgMem.freezeOn = false;
  falegBgMem.freezeSize = '';
  falegBgMem.freezePos = '';
  if (opts.forgetSaved) {
    try { localStorage.removeItem(FALEG_FREEZE_KEY); } catch (e) { /* ignore */ }
  }
}

/**
 * Freeze = HQ già in RAM + framing CSS (stesso fotogramma del 3D).
 * Attende il blob: le prime volte senza memoria altrimenti ricaricano un ritaglio HTTP.
 */
async function applyFalegFreezeFrame(frame) {
  if (!radio || !frame?.bgSize || !frame?.bgPos) return false;
  try { await warmFalegnameBgMemory(); } catch (e) { /* ignore */ }
  if (!falegBgMem.hq) {
    try { await warmFalegnameBgMemory(); } catch (e) { /* ignore */ }
  }
  if (!falegBgMem.hq) return false;
  falegBgMem.freezeOn = true;
  falegBgMem.freezeSize = frame.bgSize;
  falegBgMem.freezePos = frame.bgPos;
  writeFalegFreezeSaved(frame);
  radio.style.setProperty('--scene-bg', `url("${falegBgMem.hq}")`);
  radio.style.setProperty('--scene-bg-size', frame.bgSize);
  radio.style.setProperty('--scene-bg-pos', frame.bgPos);
  radio.classList.add('has-scene-bg');
  radio.classList.remove('has-world-3d-bg');
  /* Un frame: il browser ha già decodificato il blob, niente flash di ricarica. */
  await new Promise((r) => requestAnimationFrame(() => r()));
  return true;
}

function restoreFalegFreezeCss() {
  if (!radio) return false;
  if (!falegBgMem.freezeOn || !falegBgMem.freezeSize) loadFalegFreezeFromStorage();
  if (!falegBgMem.freezeOn || !falegBgMem.freezeSize) return false;
  const hq = falegBgMem.hq || falegBgHttp('hq');
  radio.style.setProperty('--scene-bg', `url("${hq}")`);
  radio.style.setProperty('--scene-bg-size', falegBgMem.freezeSize);
  radio.style.setProperty('--scene-bg-pos', falegBgMem.freezePos);
  radio.classList.add('has-scene-bg');
  radio.classList.remove('has-world-3d-bg');
  return true;
}

/**
 * Gameplay falegname: sempre HQ + framing fine-zoom (mai vuoto+contain = ritaglio letterbox).
 * Se non c’è freeze salvato, usa un default vicino all’arrivo 3D.
 */
function applyFalegGameplayBg() {
  if (!radio) return;
  if (restoreFalegFreezeCss()) return;
  const hq = falegBgMem.hq || falegBgHttp('hq');
  /* Default: zoom sul banco (come fine dolly), riempie lo schermo. */
  const size = '215% 215%';
  const pos = '50% 56%';
  falegBgMem.freezeOn = true;
  falegBgMem.freezeSize = size;
  falegBgMem.freezePos = pos;
  radio.style.setProperty('--scene-bg', `url("${hq}")`);
  radio.style.setProperty('--scene-bg-size', size);
  radio.style.setProperty('--scene-bg-pos', pos);
  radio.classList.add('has-scene-bg');
  radio.classList.remove('has-world-3d-bg');
}

function ensureThemeImageBridge(theme, opts = {}) {
  /* keepBg: non spegnere lo sfondo/world attuale prima del 3D. */
  if (!opts.keepBg) stopWorld3dBg();
  if (!radio || !theme?.image) return;
  revealBootWorldChassis();
  /* keepBg: non cambiare lo screenshot/sfondo prima dell'animazione 3D. */
  if (!opts.keepBg) {
    radio.classList.remove('has-world-3d-bg');
    /* Mai vuoto.jpg / banco-vuoto: ponte stabile con radio sempre visibile. */
    if (theme.id === 'banco-falegname' || theme.approachWorld) {
      applyStableApproachBridge(theme);
    } else {
      radio.classList.add('has-scene-bg');
      radio.style.setProperty('--scene-bg', `url("${theme.image}")`);
    }
  } else if (!world3dBgAlive()) {
    radio.classList.add('has-scene-bg');
  }
  if (chassis) {
    chassis.style.transition = 'none';
    chassis.style.opacity = '1';
    chassis.style.filter = 'none';
  }
}

/** Avvio/approach falegname: niente JPG ritagliato sotto — solo colore, poi il 3D. */
function clearFalegCroppedBridge() {
  clearFalegFreeze();
  try {
    const all = readAllApproach3dPoses();
    const p = all['banco-falegname'];
    if (p && (p.bgSize || p.bgPos)) {
      delete p.bgSize;
      delete p.bgPos;
      all['banco-falegname'] = p;
      localStorage.setItem(APPROACH3D_POSE_KEY, JSON.stringify(all));
    }
  } catch (e) { /* ignore */ }
  if (!radio) return;
  radio.style.removeProperty('--scene-bg');
  radio.style.removeProperty('--scene-bg-size');
  radio.style.removeProperty('--scene-bg-pos');
  radio.classList.add('has-scene-bg');
}

function applyThemeApproachStartBg(theme) {
  if (!radio || !theme) return;
  /* Se il world 3D è ancora a schermo, non sostituirlo con una JPG “finale” (niente anteprima). */
  if (world3dBgAlive()) return;
  /* Mai vuoto: ponte stabile con radio, oppure lascia lo sfondo precedente. */
  if (theme.id === 'banco-falegname' || theme.approachWorld) {
    applyStableApproachBridge(theme);
  }
}

function readBgThemeId() {
  try {
    const id = String(localStorage.getItem(BG_THEME_KEY) || '');
    return BG_THEMES.some((t) => t.id === id) ? id : '';
  } catch (e) {
    return '';
  }
}

function persistBgThemeId() {
  try {
    localStorage.setItem(BG_THEME_KEY, bgThemeId);
  } catch (e) { /* ignore */ }
}

function viewportFitBox() {
  const vv = window.visualViewport;
  const w = Math.max(1, Math.round(vv?.width || window.innerWidth || document.documentElement.clientWidth || 1));
  const h = Math.max(1, Math.round(vv?.height || window.innerHeight || document.documentElement.clientHeight || 1));
  return { w, h };
}

function layoutFullscreenFit() {
  if (!radio) return;
  if (!radio.classList.contains('is-fit-fullscreen')) {
    radio.style.removeProperty('--fit-w');
    radio.style.removeProperty('--fit-h');
    radio.style.removeProperty('--fit-pad');
    return;
  }
  /* Riempie il viewport: solo schermi + tasti, senza letterbox della cassa */
  const { w, h } = viewportFitBox();
  const margin = 0;
  const aw = Math.max(1, w - margin * 2);
  const ah = Math.max(1, h - margin * 2);
  radio.style.setProperty('--fit-pad', `${margin}px`);
  radio.style.setProperty('--fit-w', `${Math.floor(aw)}px`);
  radio.style.setProperty('--fit-h', `${Math.floor(ah)}px`);
}

/* Override nicchia per skin — SEMPRE dal tema corrente (niente misure condivise tra temi). */
function nicheParamsForSkin(theme, skinId) {
  const ov = skinId === 'mini50' || skinId === 'sonora'
    ? theme.nicheMini50
    : (skinId === 'vintage50' ? theme.nicheVintage50 : theme.nicheClassic);
  return {
    niche: ov?.niche || theme.niche,
    nichePad: ov?.nichePad ?? theme.nichePad,
    nicheShrink: ov?.nicheShrink ?? theme.nicheShrink,
    nicheAlign: ov?.nicheAlign || theme.nicheAlign || 'bottom',
    nicheBottomGap: ov?.nicheBottomGap ?? theme.nicheBottomGap,
    uiScale: Boolean(ov?.uiScale),
    fitViewport: Boolean(ov?.fitViewport),
    maxViewFracH: Number(ov?.maxViewFracH) || 0
  };
}

/** Se il tema lo chiede: tieni la radio dentro il viewport (cover landscape su portrait sballava Classic). */
function fitNicheBoxToViewport(box, params, viewW, viewH, aspect) {
  if (!box || !params?.fitViewport) return box;
  const marginX = Math.max(8, Math.round(viewW * 0.02));
  const marginY = Math.max(8, Math.round(viewH * 0.02));
  const maxW = Math.max(120, viewW - marginX * 2);
  const fracH = params.maxViewFracH > 0 ? params.maxViewFracH : 0.54;
  const maxH = Math.max(80, Math.min(viewH - marginY * 2, viewH * fracH));
  let w = box.w;
  let h = box.h;
  const ar = aspect > 0 ? aspect : (w / Math.max(1, h));
  if (w > maxW) {
    w = maxW;
    h = w / ar;
  }
  if (h > maxH) {
    h = maxH;
    w = h * ar;
  }
  /* Mantieni il bordo inferiore sullo scaffale, poi clamp nello schermo */
  const bottom = box.top + box.h;
  let left = box.left + (box.w - w) / 2;
  let top = bottom - h;
  left = Math.min(Math.max(marginX, left), viewW - w - marginX);
  top = Math.min(Math.max(marginY, top), viewH - h - marginY);
  return {
    left: Math.round(left),
    top: Math.round(top),
    w: Math.round(w),
    h: Math.round(h)
  };
}

/* Calcola nicchia geometrica per un tema e una skin (anche se a riposo il tema è in primo piano) */
function computeThemeNicheRect(theme, skinId) {
  if (!theme?.niche && !theme?.nicheMini50 && !theme?.nicheVintage50 && !theme?.nicheClassic) return null;
  const params = nicheParamsForSkin(theme, skinId);
  if (!params.niche) return null;
  const { w: viewW, h: viewH } = viewportFitBox();
  const imgW = Number(theme.imgW) || 1024;
  const imgH = Number(theme.imgH) || 636;
  const scale = Math.max(viewW / imgW, viewH / imgH);
  const dispW = imgW * scale;
  const dispH = imgH * scale;
  const offsetX = (viewW - dispW) / 2;
  const offsetY = (viewH - dispH) / 2;
  const n = params.niche;
  const pad = Number(params.nichePad) || 0.03;
  const padX = pad * n.w;
  const padY = pad * n.h;
  const nx = offsetX + (n.x + padX) * dispW;
  const ny = offsetY + (n.y + padY) * dispH;
  const nw = Math.max(48, (n.w - padX * 2) * dispW);
  const nh = Math.max(36, (n.h - padY * 2) * dispH);
  const aspect = skinId === 'vintage50'
    ? (978 / 508)
    : (skinId === 'mini50' ? (1024 / 738) : (skinId === 'sonora' ? (830 / 632) : 2.05));
  let cw = nw;
  let ch = cw / aspect;
  if (ch > nh) {
    ch = nh;
    cw = ch * aspect;
  }
  const shrink = Number(params.nicheShrink) || 0.95;
  cw *= shrink;
  ch *= shrink;
  const left = nx + (nw - cw) / 2;
  const align = params.nicheAlign || 'bottom';
  const gap = (Number(params.nicheBottomGap) || 0) * dispH;
  const top = align === 'center'
    ? ny + (nh - ch) / 2
    : ny + Math.max(0, nh - ch) - gap;
  const box = {
    left: Math.round(left),
    top: Math.round(top),
    w: Math.round(cw),
    h: Math.round(ch)
  };
  return fitNicheBoxToViewport(box, params, viewW, viewH, aspect);
}

/* Calcola nicchia per una skin (Classic / Vintage 50 / Mini Radio 50 hanno formati diversi) */
function computeNicheLayout(skinId) {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (!theme || theme.videoRestPose === 'near' || theme.clickZoom) return null;
  return computeThemeNicheRect(theme, skinId);
}

function clearClassicNicheUiScale(el = radio) {
  if (!el) return;
  el.classList.remove('is-classic-niche-uiscale');
  el.style.removeProperty('--classic-niche-scale');
}

function clearSceneNicheState(el = radio) {
  if (!el) return;
  el.classList.remove('is-scene-niche', 'is-classic-niche-uiscale');
  el.style.removeProperty('--niche-left');
  el.style.removeProperty('--niche-top');
  el.style.removeProperty('--niche-w');
  el.style.removeProperty('--niche-h');
  el.style.removeProperty('--classic-niche-scale');
}

/* Isola lo stato del tema corrente su #radio: nessun residuo del tema precedente
   (nicchia, fullscreen, skin acciaio o pin 3D) può contaminare il tema nuovo. */
function syncThemeStateOnRadio(theme, opts = {}) {
  if (!radio) return;
  const t = theme || BG_THEMES[0];
  radio.dataset.bgTheme = t.id || '';
  radio.classList.toggle('is-falegname-play', t.id === 'banco-falegname');
  if (!t.niche && !t.nicheMini50 && !t.nicheVintage50 && !t.nicheClassic) {
    clearSceneNicheState(radio);
  }
  if (t.fit !== 'fullscreen') {
    radio.classList.remove('is-fit-fullscreen');
    radio.style.removeProperty('--fit-w');
    radio.style.removeProperty('--fit-h');
    radio.style.removeProperty('--fit-pad');
  }
  [...radio.classList].forEach((cls) => {
    if (cls.startsWith('skin-') && cls !== 'skin-vintage50' && cls !== 'skin-mini50' && cls !== 'skin-sonora') {
      radio.classList.remove(cls);
    }
  });
  if (t.skin) radio.classList.add(`skin-${t.skin}`);
  if (!t.approach && !opts.keepLiveFace) {
    clearClassicLive3dFace();
  }
  if (!t.realCam) {
    radio.classList.remove('has-real-bg');
    try { stopRealBgTheme(); } catch (e) { /* ignore */ }
  }
  if (!t.videoBg) {
    radio.classList.remove('has-video-bg');
    try { stopSceneVideoBg(); } catch (e) { /* ignore */ }
  }
  if (!t.clickZoom) {
    radio.classList.remove('has-photo-zoom-bg');
    try { stopScenePhotoBg(); } catch (e) { /* ignore */ }
  }
}

/* Posiziona la radio dentro lo scomparto dello sfondo (cover + center) */
function layoutSceneNiche() {
  if (videoCamLoop.active && videoCamLoop.themeId === bgThemeId) {
    syncPhoneRadioSize();
    refreshVideoCameraMetrics();
    return;
  }
  if (radio?.classList.contains('is-video-approaching')) return;
  layoutSceneNicheBox();
  syncPhoneRadioSize();
  syncSceneVideoRestPose();
}

function layoutSceneNicheBox() {
  if (poseNicheLock || radio?.classList.contains('is-video-approaching') || (videoCamLoop.active && videoCamLoop.themeId === bgThemeId)) return;
  const themeNow = BG_THEMES.find((t) => t.id === bgThemeId);
  if (themeNow?.approachVideo && radioSkinId !== 'mini50') return;
  if (!radio) return;
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  const box = computeNicheLayout(radioSkinId);
  if (!box) {
    clearSceneNicheState(radio);
    requestAnimationFrame(() => {
      try { placeTuneBridge(); scheduleMarqueeSync(); } catch (e) { /* ignore */ }
    });
    return;
  }
  radio.classList.add('is-scene-niche');
  radio.style.setProperty('--niche-left', `${box.left}px`);
  radio.style.setProperty('--niche-top', `${box.top}px`);
  radio.style.setProperty('--niche-w', `${box.w}px`);
  radio.style.setProperty('--niche-h', `${box.h}px`);
  /* Controlli Classic in cqw: solo temi con uiScale (panoramico). */
  const params = theme ? nicheParamsForSkin(theme, radioSkinId) : null;
  const wantUiScale = Boolean(
    params?.uiScale
    && radioSkinId !== 'vintage50'
    && radioSkinId !== 'mini50'
    && radioSkinId !== 'sonora'
  );
  if (wantUiScale) radio.classList.add('is-classic-niche-uiscale');
  else clearClassicNicheUiScale(radio);
  requestAnimationFrame(() => {
    try { placeTuneBridge(); scheduleMarqueeSync(); } catch (e) { /* ignore */ }
  });
}

/* ——— Ambiente video in loop (es. Ballo salotto): muto, zero impatto su Web Audio ——— */
const sceneVideoBg = {
  active: false,
  src: '',
  root: null,
  video: null,
  canvas: null,
  ctx: null,
  shown: false,
  gen: 0
};

function sizeSceneVideoCanvas() {
  const canvas = sceneVideoBg.canvas;
  const root = sceneVideoBg.root;
  if (!canvas || !root) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(2, Math.round((root.clientWidth || window.innerWidth) * dpr));
  const h = Math.max(2, Math.round((root.clientHeight || window.innerHeight) * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

/* Cover: il fotogramma riempie il canvas come object-fit:cover. */
function paintSceneVideoFrame() {
  const video = sceneVideoBg.video;
  const canvas = sceneVideoBg.canvas;
  const ctx = sceneVideoBg.ctx;
  if (!video || !canvas || !ctx) return false;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return false;
  const cw = canvas.width;
  const ch = canvas.height;
  const scale = Math.max(cw / vw, ch / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  ctx.drawImage(video, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  return true;
}

function kickSceneVideoPaint() {
  const gen = ++sceneVideoBg.gen;
  const step = () => {
    if (gen !== sceneVideoBg.gen || !sceneVideoBg.active) return;
    sizeSceneVideoCanvas();
    const ok = paintSceneVideoFrame();
    if (ok && !sceneVideoBg.shown && sceneVideoBg.canvas) {
      sceneVideoBg.shown = true;
      sceneVideoBg.canvas.classList.add('is-ready');
    }
    const video = sceneVideoBg.video;
    if (!video) return;
    if (video.paused && ok) return;
    if (typeof video.requestVideoFrameCallback === 'function' && video.readyState >= 2) {
      video.requestVideoFrameCallback(() => step());
    } else {
      requestAnimationFrame(step);
    }
  };
  step();
}

function ensureSceneVideoDom() {
  if (sceneVideoBg.root?.isConnected) return sceneVideoBg.root;
  const root = document.createElement('div');
  root.id = 'sceneVideoLayer';
  root.className = 'scene-video-layer';
  root.setAttribute('aria-hidden', 'true');

  const canvas = document.createElement('canvas');
  canvas.className = 'scene-video-canvas';

  const host = document.createElement('div');
  host.className = 'scene-video-decode';
  host.setAttribute('aria-hidden', 'true');

  const video = document.createElement('video');
  video.className = 'scene-video-el';
  video.autoplay = true;
  video.loop = true;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.controls = false;
  video.setAttribute('autoplay', '');
  video.setAttribute('loop', '');
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.setAttribute('disableremoteplayback', '');
  try { video.disablePictureInPicture = true; } catch (e) { /* ignore */ }
  video.addEventListener('error', () => {
    sceneVideoBg.shown = false;
    sceneVideoBg.canvas?.classList.remove('is-ready');
  });

  host.appendChild(video);
  root.appendChild(canvas);
  if (radio?.parentNode) radio.parentNode.insertBefore(root, radio);
  else document.body.appendChild(root);
  document.body.appendChild(host);

  sceneVideoBg.root = root;
  sceneVideoBg.video = video;
  sceneVideoBg.canvas = canvas;
  sceneVideoBg.ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  return root;
}

function startSceneVideoBg(theme) {
  if (!theme?.videoBg) return;
  const root = ensureSceneVideoDom();
  const video = sceneVideoBg.video;
  sceneVideoBg.active = true;
  /* Poster sul layer finché il canvas non ha un fotogramma vero. Mai sul <video>. */
  if (theme.image) {
    root.style.backgroundImage = `url("${theme.image}")`;
  } else {
    root.style.backgroundImage = '';
  }
  try { video.removeAttribute('poster'); } catch (e) { /* ignore */ }
  root.classList.add('is-on');
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playbackRate = 1;
  const nextSrc = `${theme.videoBg}?v=${APP_VERSION}`;
  if (sceneVideoBg.src !== nextSrc) {
    sceneVideoBg.src = nextSrc;
    sceneVideoBg.shown = false;
    sceneVideoBg.canvas?.classList.remove('is-ready');
    video.src = nextSrc;
    try { video.load(); } catch (e) { /* ignore */ }
  }
  kickSceneVideoPaint();
  if (document.visibilityState !== 'hidden') {
    const p = video.play();
    if (p) p.catch(() => {});
  }
}

function stopSceneVideoBg() {
  sceneVideoBg.active = false;
  sceneVideoBg.gen += 1;
  if (sceneVideoBg.root) {
    sceneVideoBg.root.classList.remove('is-on');
    sceneVideoBg.root.style.transform = '';
    sceneVideoBg.root.style.transformOrigin = '';
  }
  if (sceneVideoBg.video) {
    try { sceneVideoBg.video.pause(); } catch (e) { /* ignore */ }
  }
}

/* ——— Sfondo fotografico con zoom interattivo (es. Scaffale legno noce / panoramico) ——— */
const scenePhotoZoom = {
  active: false,
  src: '',
  root: null
};

function ensureScenePhotoDom() {
  if (scenePhotoZoom.root?.isConnected) return scenePhotoZoom.root;
  const root = document.createElement('div');
  root.id = 'scenePhotoLayer';
  root.className = 'scene-photo-layer';
  root.setAttribute('aria-hidden', 'true');
  if (radio?.parentNode) radio.parentNode.insertBefore(root, radio);
  else document.body.appendChild(root);
  scenePhotoZoom.root = root;
  return root;
}

function startScenePhotoBg(theme) {
  if (!theme?.image) return;
  const root = ensureScenePhotoDom();
  scenePhotoZoom.active = true;
  if (scenePhotoZoom.src !== theme.image) {
    scenePhotoZoom.src = theme.image;
    root.style.backgroundImage = `url("${theme.image}")`;
  }
  root.classList.add('is-on');
}

function stopScenePhotoBg() {
  scenePhotoZoom.active = false;
  if (scenePhotoZoom.root) {
    scenePhotoZoom.root.classList.remove('is-on');
    scenePhotoZoom.root.style.transform = '';
    scenePhotoZoom.root.style.transformOrigin = '';
  }
}

const VIDEO_CAM_START_HOLD_MS = 1400;
const VIDEO_CAM_SLOW_ZOOM_MS = 6800;
const VIDEO_CAM_END_HOLD_MS = 5000;
const VIDEO_CAM_FAST_ZOOM_MAX_MS = 1100;
const VIDEO_CAM_FAST_ZOOM_MIN_MS = 420;
const VIDEO_CAM_KNOB_ZOOM_MAX_MS = 1450;
const VIDEO_CAM_KNOB_ZOOM_MIN_MS = 550;

/* Pulsanti diretti: cliccandoli NON scatta lo zoom ma si attiva subito il comando richiesto. */
const CAM_DIRECT_BTN_SEL = '#btnPower, #btnStop, #btnChDown, #btnChUp, .key-well:has(> #btnChDown), .key-well:has(> #btnChUp)';
/* Regolatori Volume/Tuning: congelano la camera finché li tieni premuti, poi al rilascio va allo zoom. */
const CAM_KNOB_CONTROL_SEL = '#volKnob, .vol-well, #volNums, #tuneKnob, .tune-well';

const CAM_KNOB_RELEASE_HOLD_MS = 2000;

const camKnobHold = {
  active: false,
  pointerId: null,
  kind: '', /* 'video' | '3d' */
  resumeTimer: 0
};

function clearKnobResumeTimer() {
  if (camKnobHold.resumeTimer) {
    window.clearTimeout(camKnobHold.resumeTimer);
    camKnobHold.resumeTimer = 0;
  }
}

function clearCamKnobHold() {
  camKnobHold.active = false;
  camKnobHold.pointerId = null;
  camKnobHold.kind = '';
}

let videoApproachRaf = 0;
let videoApproachCancel = null;
let videoApproachSuppressClickUntil = 0;

const videoCamLoop = {
  active: false,
  mode: 'video-loop', /* 'video-loop' | 'click-zoom' */
  themeId: '',
  theme: null,
  gen: 0,
  skinId: '',
  vw: 0,
  vh: 0,
  metrics: null,
  p: 0,
  phase: 'idle', /* 'idle-far' | 'hold-start' | 'move' | 'fast-zoom' | 'hold-near' | 'hold-far' */
  fastZoomGentle: false,
  fromP: 0,
  toP: 1,
  phaseElapsed: 0,
  phaseDuration: 0,
  lastNow: 0,
  onComplete: null,
  completedOnce: false
};

let videoRadio3dHandle = null;
let videoRadio3dGen = 0;
let balloAvantiLockQuad = null;

function videoRadioScreenRect(which) {
  const metrics = videoCamLoop.metrics;
  if (!metrics) return null;
  /* Classic e Vintage: lo stesso rettangolo già disegnato dal CSS a riposo lontano.
     Così il 3D non sposta la radio una seconda volta. Mini 50 tiene la nicchia. */
  if (which === 'far' && radioSkinId !== 'mini50' && radioSkinId !== 'sonora' && metrics.nearBox && metrics.scale > 0) {
    const farFit = Number(videoCamLoop.theme?.videoFarFit);
    const s = (Number.isFinite(farFit) ? farFit : 0.88) / metrics.scale;
    const w = metrics.nearBox.w * s;
    const h = metrics.nearBox.h * s;
    if (w > 40 && h > 30) {
      return {
        left: metrics.farCx - w / 2,
        top: metrics.farCy - h / 2,
        width: w,
        height: h
      };
    }
  }
  const box = which === 'far' ? metrics.farBox : metrics.nearBox;
  if (!box || box.w < 40 || box.h < 30) return null;
  return { left: box.left, top: box.top, width: box.w, height: box.h };
}

function videoPlateIsFlat(theme = videoCamLoop.theme) {
  const tilt = Math.abs(Number(theme?.videoPlateTilt) || 0);
  const yaw = Math.abs(Number(theme?.videoPlateYaw) || 0);
  return tilt < 0.001 && yaw < 0.001;
}

function stopVideoRadio3d() {
  videoRadio3dGen += 1;
  const handle = videoRadio3dHandle;
  videoRadio3dHandle = null;
  try { handle?.stop?.(); } catch (e) { /* ignore */ }
  if (handle) {
    try { clearClassicLive3dFace(); } catch (e) { /* ignore */ }
  }
}

function startVideoRadio3d(theme) {
  if (!theme?.videoRadio3d || !theme.videoBg) return;
  /* Radio piatta sul video: la facciata 3D (matrix) ritaglia la 70/80 all’avvio e dopo lo standby. */
  if (videoPlateIsFlat(theme)) {
    stopVideoRadio3d();
    try { clearClassicLive3dFace(); } catch (e) { /* ignore */ }
    return;
  }
  const myGen = ++videoRadio3dGen;
  const prev = videoRadio3dHandle;
  videoRadio3dHandle = null;
  try { prev?.stop?.(); } catch (e) { /* ignore */ }
  if (prev) {
    try { clearClassicLive3dFace(); } catch (e) { /* ignore */ }
  }
  const modelPath = approachModelForTheme(theme, {});
  if (!modelPath) return;
  import(`./scene-approach-3d.js?v=${APP_VERSION}`).then((mod) => {
    if (myGen !== videoRadio3dGen || bgThemeId !== theme.id) return;
    const handle = mod.playApproach3D({
      modelUrl: `${modelPath}?v=${APP_VERSION}`,
      videoPlate: true,
      plateTilt: videoPlateAmount('videoPlateTilt', 0.11),
      plateYaw: videoPlateAmount('videoPlateYaw', 0),
      plateFixed: Boolean(theme.videoPlateFixed),
      plateHoldFar: Boolean(theme.videoPlateHoldFar),
      finish: classicTextureMode(),
      pose: Number.isFinite(theme.videoModelYaw) ? { rotY: theme.videoModelYaw } : null,
      targetEl: chassis,
      initialT: videoCamLoop.p,
      getFarRect: () => videoRadioScreenRect('far'),
      getNearRect: () => videoRadioScreenRect('near'),
      liveDomFace: skinSupportsLive3dFace(theme),
      getFace: readGameplayFaceState,
      onFaceQuad: (quad) => {
        try {
          /* Salotto avanti: il modello non deve riposizionare la radio all’arrivo.
             Resta sulla prima posa, poi la segue solo mentre la camera è già in viaggio. */
          if (!theme.videoCameraOnly && videoApproachLocksFarPose(theme) && balloAvantiLockQuad) {
            const pNow = videoCamLoop.p;
            if (videoCamLoop.phase === 'hold-start' || pNow < 0.03) {
              applyClassicLive3dQuad(balloAvantiLockQuad);
              return;
            }
            if (pNow < 0.2) {
              applyClassicLive3dQuad(blendScreenQuad(
                balloAvantiLockQuad,
                quad,
                (pNow - 0.03) / 0.17
              ));
              return;
            }
          }
          applyClassicLive3dQuad(quad);
        } catch (e) { /* ignore */ }
      },
      durationMs: 80,
      onReady: () => {
        if (myGen !== videoRadio3dGen || bgThemeId !== theme.id) {
          try { handle.stop?.(); } catch (e) { /* ignore */ }
          return;
        }
        videoRadio3dHandle = handle;
        try { handle.setT?.(videoCamLoop.p); } catch (e) { /* ignore */ }
      },
      onFail: () => {
        if (myGen !== videoRadio3dGen) return;
        videoRadio3dHandle = null;
      }
    });
  }).catch(() => { /* la faccia piatta resta */ });
}

function stopVideoApproach(opts = {}) {
  if (videoApproachRaf) {
    cancelAnimationFrame(videoApproachRaf);
    videoApproachRaf = 0;
  }
  const fn = videoApproachCancel;
  videoApproachCancel = null;
  clearCamKnobHold();
  videoCamLoop.active = false;
  videoCamLoop.mode = 'video-loop';
  videoCamLoop.themeId = '';
  videoCamLoop.theme = null;
  videoCamLoop.metrics = null;
  videoCamLoop.phase = 'idle';
  videoCamLoop.onComplete = null;
  videoCamLoop.completedOnce = false;
  balloAvantiLockQuad = null;
  try { stopVideoRadio3d(); } catch (e) { /* ignore */ }
  radio?.classList.remove('is-video-approaching');
  if (typeof fn === 'function' && !opts.silent) {
    try { fn(); } catch (e) { /* ignore */ }
  }
}

function getCameraBackdropEl(theme) {
  if (theme?.videoBg) return sceneVideoBg.root;
  if (theme?.clickZoom) return scenePhotoZoom.root;
  return null;
}

function refreshVideoCameraMetrics() {
  if (!videoCamLoop.active || !videoCamLoop.theme || videoCamLoop.themeId !== bgThemeId) return;
  if (skinSlide || radio?.classList.contains('is-skin-sliding')) return;
  if (radio?.classList.contains('is-portrait-stereo')) return;
  const m = computeVideoCameraMetrics(videoCamLoop.theme, radioSkinId);
  if (!m) return;
  videoCamLoop.metrics = m;
  videoCamLoop.skinId = radioSkinId;
  videoCamLoop.vw = window.innerWidth || 0;
  videoCamLoop.vh = window.innerHeight || 0;
  applyVideoCameraFrame(m, videoCamLoop.p, { bgEl: getCameraBackdropEl(videoCamLoop.theme) });
}

function computeVideoCameraMetrics(theme, skinId = radioSkinId) {
  if (!radio || !chassis || (!theme?.videoBg && !theme?.clickZoom)) return null;
  const farBox = computeThemeNicheRect(theme, skinId);
  if (!farBox || farBox.w < 40 || farBox.h < 30) return null;
  const hadNiche = radio.classList.contains('is-scene-niche');
  const hadUiScale = radio.classList.contains('is-classic-niche-uiscale');
  const hadLive = radio.classList.contains('is-live-3d-face');
  const prevTf = chassis.style.transform;
  const prevTr = chassis.style.transition;
  const prevOr = chassis.style.transformOrigin;
  const prevW = chassis.style.getPropertyValue('width');
  const prevWPrio = chassis.style.getPropertyPriority('width');
  const prevH = chassis.style.getPropertyValue('height');
  const prevHPrio = chassis.style.getPropertyPriority('height');
  if (hadNiche) radio.classList.remove('is-scene-niche');
  if (hadUiScale) radio.classList.remove('is-classic-niche-uiscale');
  /* La faccia 3D è position:fixed. Senza toglierla la misura “vicino” finisce in alto a sinistra
     e la radio viene piazzata una seconda volta. */
  if (hadLive) radio.classList.remove('is-live-3d-face');
  chassis.style.transition = 'none';
  chassis.style.transform = 'none';
  chassis.style.transformOrigin = 'center center';
  chassis.style.removeProperty('width');
  chassis.style.removeProperty('height');
  try { applyPhoneRadioSizeClasses(radio); } catch (e) { /* ignore */ }
  void chassis.offsetWidth;
  const r = chassis.getBoundingClientRect();
  if (prevTf) chassis.style.transform = prevTf;
  else chassis.style.removeProperty('transform');
  chassis.style.transition = prevTr;
  chassis.style.transformOrigin = prevOr;
  if (prevW) chassis.style.setProperty('width', prevW, prevWPrio);
  else chassis.style.removeProperty('width');
  if (prevH) chassis.style.setProperty('height', prevH, prevHPrio);
  else chassis.style.removeProperty('height');
  if (hadNiche) radio.classList.add('is-scene-niche');
  if (hadUiScale) radio.classList.add('is-classic-niche-uiscale');
  if (hadLive) radio.classList.add('is-live-3d-face');
  if (!r || r.width < 60 || r.height < 40) return null;
  const nearBox = { left: r.left, top: r.top, w: r.width, h: r.height };
  const farAr = farBox.w / Math.max(1, farBox.h);
  const nearAr = nearBox.w / Math.max(1, nearBox.h);
  const ratioW = nearBox.w / farBox.w;
  const ratioH = nearBox.h / farBox.h;
  const scale = Math.abs(nearAr - farAr) > 0.25
    ? Math.max(1.08, Math.min(ratioW, ratioH))
    : Math.max(1.02, ratioW);
  return {
    farBox,
    nearBox,
    farCx: farBox.left + farBox.w / 2,
    farCy: farBox.top + farBox.h / 2,
    nearCx: nearBox.left + nearBox.w / 2,
    nearCy: nearBox.top + nearBox.h / 2,
    scale
  };
}

function videoPlateAmount(key, fallback) {
  const n = Number(videoCamLoop.theme?.[key]);
  return Number.isFinite(n) ? n : fallback;
}

/* Stessa curva della camera 3D: poca inclinazione, spalmata su tutto il viaggio. A fine corsa è zero. */
function videoPlateTiltRad(t) {
  const u = 1 - Math.max(0, Math.min(1, t));
  return videoPlateAmount('videoPlateTilt', 0.11) * u;
}

function videoPlateYawRad(t) {
  const u = 1 - Math.max(0, Math.min(1, t));
  return videoPlateAmount('videoPlateYaw', 0) * u;
}

function videoApproachLocksFarPose(theme = videoCamLoop.theme) {
  return Boolean(theme?.videoRadio3d && theme.approachVideo !== 'out' && radioSkinId !== 'mini50' && radioSkinId !== 'sonora');
}

/* Scala della radio rispetto al gameplay, alla stessa posa della camera. A fine corsa è 1. */
function videoChassisScale(t, skinId = radioSkinId) {
  const scale = videoCamLoop.metrics && videoCamLoop.metrics.scale > 1.001
    ? videoCamLoop.metrics.scale
    : 1;
  const u = Math.max(0, Math.min(1, Number(t) || 0));
  const sBase = scale > 1.001 ? Math.pow(scale, u) / scale : 1;
  if (skinId === 'mini50' || skinId === 'sonora' || videoPlateIsFlat()) return sBase;
  const ease = 0.72 * u + 0.28 * u * u * (3 - 2 * u);
  return sBase * (0.88 + 0.12 * ease);
}

/* Rettangolo frontale → trapezio della camera alzata, così il modello non sposta la radio. */
function videoPlateTiltedQuad(rect, tilt, yaw = 0) {
  if (!rect || !(rect.width > 40) || !(rect.height > 30)) return null;
  const vw = Math.max(1, window.innerWidth || 1);
  const vh = Math.max(1, window.innerHeight || 1);
  const fov = 32 * Math.PI / 180;
  const tanH = Math.tan(fov * 0.5);
  const aspect = vw / vh;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const D = 1;
  const toWorld = (px, py) => {
    const ndcX = ((px - cx) / vw) * 2;
    const ndcY = -((py - cy) / vh) * 2;
    return { x: ndcX * D * tanH * aspect, y: ndcY * D * tanH, z: 0 };
  };
  const world = [
    toWorld(rect.left, rect.top),
    toWorld(rect.left + rect.width, rect.top),
    toWorld(rect.left, rect.top + rect.height),
    toWorld(rect.left + rect.width, rect.top + rect.height)
  ];
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cam0 = { x: 0, y: Math.sin(tilt) * D, z: Math.cos(tilt) * D };
  const cam = {
    x: cam0.x * cyaw + cam0.z * syaw,
    y: cam0.y,
    z: -cam0.x * syaw + cam0.z * cyaw
  };
  const blen = Math.hypot(cam.x, cam.y, cam.z) || 1;
  const back = { x: cam.x / blen, y: cam.y / blen, z: cam.z / blen };
  let rx = back.z;
  let ry = 0;
  let rz = -back.x;
  const rlen = Math.hypot(rx, ry, rz) || 1;
  rx /= rlen;
  ry /= rlen;
  rz /= rlen;
  const ux = back.y * rz - back.z * ry;
  const uy = back.z * rx - back.x * rz;
  const uz = back.x * ry - back.y * rx;
  const project = (p) => {
    const relx = p.x - cam.x;
    const rely = p.y - cam.y;
    const relz = p.z - cam.z;
    const x = relx * rx + rely * ry + relz * rz;
    const y = relx * ux + rely * uy + relz * uz;
    const depth = -(relx * back.x + rely * back.y + relz * back.z);
    if (!(depth > 0.05)) return null;
    const ndcX = x / (depth * tanH * aspect);
    const ndcY = y / (depth * tanH);
    return {
      x: (ndcX * 0.5 + 0.5) * vw + (cx - vw / 2),
      y: (-ndcY * 0.5 + 0.5) * vh + (cy - vh / 2)
    };
  };
  const pts = world.map(project);
  if (pts.some((p) => !p)) return null;
  return { tl: pts[0], tr: pts[1], bl: pts[2], br: pts[3] };
}

function blendScreenQuad(a, b, k) {
  const u = Math.max(0, Math.min(1, k));
  const mix = (p, q) => ({
    x: p.x + (q.x - p.x) * u,
    y: p.y + (q.y - p.y) * u
  });
  return {
    tl: mix(a.tl, b.tl),
    tr: mix(a.tr, b.tr),
    bl: mix(a.bl, b.bl),
    br: mix(a.br, b.br)
  };
}

function applyVideoCameraFrame(metrics, p, opts = {}) {
  const bgEl = opts.bgEl || getCameraBackdropEl(videoCamLoop.theme) || sceneVideoBg.root;
  if (!metrics || !bgEl || !chassis) return;
  const t = clamp(p, 0, 1);
  const sVid = Math.pow(metrics.scale, t);
  const u = metrics.scale > 1.001 ? (sVid - 1) / (metrics.scale - 1) : t;
  const cx = metrics.farCx + (metrics.nearCx - metrics.farCx) * u;
  const cy = metrics.farCy + (metrics.nearCy - metrics.farCy) * u;
  const vx = cx - metrics.farCx * sVid;
  const vy = cy - metrics.farCy * sVid;
  bgEl.style.transformOrigin = '0 0';
  bgEl.style.transform = t <= 0.0005
    ? 'none'
    : `translate3d(${vx.toFixed(2)}px, ${vy.toFixed(2)}px, 0) scale(${sVid.toFixed(5)})`;
  if (opts.videoOnly) return;
  if (videoRadio3dHandle) {
    try { videoRadio3dHandle.setT(t); } catch (e) { /* ignore */ }
    if (classicVideoPortraitHold()) {
      showClassicStereoFullscreen();
      return;
    }
    if (!videoPlateIsFlat()) return;
  }
  if (classicVideoPortraitHold()) {
    showClassicStereoFullscreen();
    return;
  }
  if (
    videoApproachLocksFarPose(videoCamLoop.theme)
    && balloAvantiLockQuad
    && (videoCamLoop.phase === 'hold-start' || t < 0.03)
  ) {
    applyClassicLive3dQuad(balloAvantiLockQuad);
    return;
  }
  /* Stessa scala del modello 3D: su salotto avanti la radio nasce già alla misura lontana. */
  const videoFarShrink = Boolean(videoCamLoop.theme?.videoRadio3d && radioSkinId !== 'mini50' && radioSkinId !== 'sonora');
  const sCh = videoCamLoop.theme?.videoRadio3d
    ? videoChassisScale(t, radioSkinId)
    : (sVid / metrics.scale);
  /* La matrix CSS piega la faccia come un cartone. Natale la lascia alla telecamera 3D. */
  if (videoFarShrink && !videoCamLoop.theme?.videoCameraOnly) {
      const tilt = videoPlateTiltRad(t);
      const yaw = videoPlateYawRad(t);
      if (tilt > 0.001 || Math.abs(yaw) > 0.001) {
        const w = metrics.nearBox.w * sCh;
        const h = metrics.nearBox.h * sCh;
        const rect = { left: cx - w / 2, top: cy - h / 2, width: w, height: h };
        const quad = videoPlateTiltedQuad(rect, tilt, yaw);
        if (quad) {
          if (videoApproachLocksFarPose(videoCamLoop.theme) && !balloAvantiLockQuad) {
            balloAvantiLockQuad = quad;
          }
        applyClassicLive3dQuad(quad);
        return;
      }
    } else if (radio?.classList.contains('is-live-3d-face')) {
      clearClassicLive3dFace();
    }
  }
  const dx = cx - metrics.nearCx;
  const dy = cy - metrics.nearCy;
  chassis.style.transformOrigin = 'center center';
  chassis.style.transform = t >= 0.9995
    ? ''
    : `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sCh.toFixed(5)})`;
}

function syncSceneVideoRestPose(theme = null) {
  const t = theme || BG_THEMES.find((x) => x.id === bgThemeId);
  if (!sceneVideoBg.root) return;
  if (!t?.videoBg) {
    sceneVideoBg.root.style.transform = '';
    sceneVideoBg.root.style.transformOrigin = '';
    return;
  }
  if (t.videoRestPose === 'near') {
    const metrics = computeVideoCameraMetrics(t, radioSkinId);
    if (metrics) applyVideoCameraFrame(metrics, 1, { videoOnly: true, bgEl: sceneVideoBg.root });
  } else {
    sceneVideoBg.root.style.transform = 'none';
    sceneVideoBg.root.style.transformOrigin = '0 0';
  }
}

function syncVideoCamClassesForPose(p, moving) {
  if (!radio) return;
  const needGpu = moving || p < 0.995;
  radio.classList.toggle('is-video-approaching', needGpu);
}

function triggerVideoFastZoomToNear(opts = {}) {
  if (!videoCamLoop.active || videoCamLoop.themeId !== bgThemeId) return false;
  const gentle = Boolean(opts.gentle);
  /* Se già fermo allo zoom in primo piano: lascia passare il click ai controlli radio e resetta i 5s di sosta. */
  if ((videoCamLoop.phase === 'hold-near' || videoCamLoop.phase === 'hold-start') && videoCamLoop.p >= 0.995) {
    videoCamLoop.phase = 'hold-near';
    videoCamLoop.phaseElapsed = 0;
    videoCamLoop.phaseDuration = VIDEO_CAM_END_HOLD_MS;
    videoCamLoop.p = 1;
    return false;
  }
  /* Se è già in fast-zoom verso 1: se era dolce (manopola) e ora clicco fuori, accelera; altrimenti lascia finire. */
  if (videoCamLoop.phase === 'fast-zoom') {
    if (videoCamLoop.fastZoomGentle && !gentle) {
      const dist = Math.max(0.05, 1 - clamp(videoCamLoop.p, 0, 1));
      videoCamLoop.fromP = clamp(videoCamLoop.p, 0, 1);
      videoCamLoop.toP = 1;
      videoCamLoop.phaseElapsed = 0;
      videoCamLoop.phaseDuration = Math.max(
        VIDEO_CAM_FAST_ZOOM_MIN_MS,
        Math.round(VIDEO_CAM_FAST_ZOOM_MAX_MS * Math.pow(dist, 0.72))
      );
      videoCamLoop.fastZoomGentle = false;
      videoCamLoop.lastNow = performance.now();
    }
    return true;
  }
  /* Bypassa pause (5s o partenza o fermo distante) e movimento lento: telecamera torna allo zoom (p -> 1). */
  const dist = Math.max(0.05, 1 - clamp(videoCamLoop.p, 0, 1));
  const maxMs = gentle ? VIDEO_CAM_KNOB_ZOOM_MAX_MS : VIDEO_CAM_FAST_ZOOM_MAX_MS;
  const minMs = gentle ? VIDEO_CAM_KNOB_ZOOM_MIN_MS : VIDEO_CAM_FAST_ZOOM_MIN_MS;
  const dur = Math.max(minMs, Math.round(maxMs * Math.pow(dist, 0.72)));
  videoCamLoop.phase = 'fast-zoom';
  videoCamLoop.fastZoomGentle = gentle;
  videoCamLoop.fromP = clamp(videoCamLoop.p, 0, 1);
  videoCamLoop.toP = 1;
  videoCamLoop.phaseElapsed = 0;
  videoCamLoop.phaseDuration = dur;
  videoCamLoop.lastNow = performance.now();
  if (chassis) chassis.style.transition = 'none';
  syncVideoCamClassesForPose(videoCamLoop.p, true);
  return true;
}

function startInteractiveCameraEngine(theme, opts = {}) {
  const isClickZoom = opts.mode === 'click-zoom';
  if (!radio || !chassis) return;
  if (isClickZoom ? !theme?.clickZoom : !theme?.videoBg) return;

  stopVideoApproach({ silent: true });
  cancelBootParkedSceneWorld();
  stopWorld3dBg();
  stopSceneApproach({ keepDom: false, keepHidden: false, keepChassisPin: false });
  const myGen = ++approachGen;
  sceneApproachArmedAt = performance.now();

  const isOut = !isClickZoom && theme.approachVideo === 'out';
  const animStartNear = isClickZoom && Boolean(opts.animStartNear);
  const startZoomedForSettings = !isClickZoom && settingsPinnedOnRadio();
  const startP = (isOut || animStartNear || startZoomedForSettings) ? 1 : 0;
  const firstTargetP = (isOut || animStartNear || startZoomedForSettings) ? 0 : 1;

  radio.classList.remove('has-scene-bg', 'has-real-bg', 'has-world-3d-bg', 'is-fit-fullscreen');
  radio.style.removeProperty('--scene-bg');
  radio.style.removeProperty('--scene-bg-size');
  radio.style.removeProperty('--scene-bg-pos');
  syncThemeStateOnRadio(theme, { keepLiveFace: false });
  clearSceneNicheState(radio);
  if (isClickZoom) {
    radio.classList.add('has-photo-zoom-bg');
    startScenePhotoBg(theme);
  } else {
    radio.classList.add('has-video-bg');
    startSceneVideoBg(theme);
  }
  applyRadioSkin({ light: true });
  releaseClassicPortraitStereo();

  const bgEl = getCameraBackdropEl(theme);
  const metrics = computeVideoCameraMetrics(theme, radioSkinId);
  if (!metrics || !bgEl) {
    radio.classList.remove('is-video-approaching');
    if (!isClickZoom) applySceneBg();
    try { opts.onComplete?.(); } catch (e) { /* ignore */ }
    return;
  }

  chassis.style.transition = 'none';
  chassis.style.opacity = '1';
  chassis.style.filter = 'none';

  videoCamLoop.active = true;
  videoCamLoop.mode = isClickZoom ? 'click-zoom' : 'video-loop';
  videoCamLoop.themeId = theme.id;
  videoCamLoop.theme = theme;
  videoCamLoop.gen = myGen;
  videoCamLoop.skinId = radioSkinId;
  videoCamLoop.vw = window.innerWidth || 0;
  videoCamLoop.vh = window.innerHeight || 0;
  videoCamLoop.metrics = metrics;
  videoCamLoop.p = startP;
  videoCamLoop.phase = isClickZoom
    ? (animStartNear ? 'hold-start' : 'idle-far')
    : (startZoomedForSettings ? 'hold-near' : 'hold-start');
  videoCamLoop.fromP = startP;
  videoCamLoop.toP = firstTargetP;
  videoCamLoop.phaseElapsed = 0;
  videoCamLoop.phaseDuration = isClickZoom
    ? (animStartNear ? 1800 : 0)
    : (startZoomedForSettings ? VIDEO_CAM_END_HOLD_MS : VIDEO_CAM_START_HOLD_MS);
  videoCamLoop.lastNow = performance.now();
  videoCamLoop.onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
  videoCamLoop.completedOnce = false;

  applyVideoCameraFrame(metrics, startP, { bgEl });
  syncVideoCamClassesForPose(startP, false);
  /* Classic 70/80: la linea TUNING→FM va misurata subito, anche da lontano. */
  try { placeTuneBridge(); } catch (e) { /* ignore */ }
  requestAnimationFrame(() => {
    if (!videoCamLoop.active || videoCamLoop.gen !== myGen) return;
    try { placeTuneBridge(); } catch (e) { /* ignore */ }
  });
  if (startP >= 0.9995 && chassis && !theme.videoRadio3d) {
    chassis.style.transition = '';
    chassis.style.transform = '';
    chassis.style.transformOrigin = '';
  }

  const notifyOnce = () => {
    if (videoCamLoop.completedOnce) return;
    videoCamLoop.completedOnce = true;
    const cb = videoCamLoop.onComplete;
    videoCamLoop.onComplete = null;
    if (typeof cb === 'function') {
      try { cb(); } catch (e) { /* ignore */ }
    }
  };

  videoApproachCancel = () => {
    notifyOnce();
  };

  if (theme.videoRadio3d) startVideoRadio3d(theme);

  const easeInOutQuad = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

  const enterNearHold = () => {
    videoCamLoop.p = 1;
    videoCamLoop.phase = 'hold-near';
    videoCamLoop.phaseElapsed = 0;
    videoCamLoop.phaseDuration = VIDEO_CAM_END_HOLD_MS;
    applyVideoCameraFrame(videoCamLoop.metrics, 1, { bgEl: getCameraBackdropEl(videoCamLoop.theme) });
    syncVideoCamClassesForPose(1, false);
    if (chassis && !videoRadio3dHandle && !videoCamLoop.theme?.videoRadio3d) {
      chassis.style.transition = '';
      chassis.style.transform = '';
      chassis.style.transformOrigin = '';
    }
    requestAnimationFrame(() => {
      try { placeTuneBridge(); scheduleMarqueeSync(); } catch (e) { /* ignore */ }
    });
    notifyOnce();
  };

  const enterFarHold = () => {
    videoCamLoop.p = 0;
    videoCamLoop.phase = isClickZoom ? 'idle-far' : 'hold-far';
    videoCamLoop.phaseElapsed = 0;
    videoCamLoop.phaseDuration = isClickZoom ? 0 : VIDEO_CAM_END_HOLD_MS;
    applyVideoCameraFrame(videoCamLoop.metrics, 0, { bgEl: getCameraBackdropEl(videoCamLoop.theme) });
    syncVideoCamClassesForPose(0, false);
    notifyOnce();
  };

  const startSlowMove = (fromP, toP) => {
    videoCamLoop.phase = 'move';
    videoCamLoop.fromP = fromP;
    videoCamLoop.toP = toP;
    videoCamLoop.phaseElapsed = 0;
    videoCamLoop.phaseDuration = VIDEO_CAM_SLOW_ZOOM_MS;
    if (chassis) chassis.style.transition = 'none';
    syncVideoCamClassesForPose(videoCamLoop.p, true);
  };

  const tick = (now) => {
    if (!videoCamLoop.active || videoCamLoop.gen !== myGen || bgThemeId !== theme.id) {
      videoApproachRaf = 0;
      return;
    }
    const prevNow = videoCamLoop.lastNow || now;
    videoCamLoop.lastNow = now;
    const paused = document.hidden
      || Boolean(skinSlide?.armed)
      || radio?.classList.contains('is-skin-sliding')
      || camKnobHold.active;
    if (paused) {
      /* Volume/Tuning premuti: congela la camera esattamente dove si trova (niente avanzamento). */
      if (camKnobHold.active && videoCamLoop.metrics) {
        applyVideoCameraFrame(videoCamLoop.metrics, videoCamLoop.p, {
          bgEl: getCameraBackdropEl(videoCamLoop.theme)
        });
      }
      videoApproachRaf = requestAnimationFrame(tick);
      return;
    }
    const classicPortrait = radioSkinId === ''
      && videoCamLoop.theme?.videoRadio3d
      && classicVideoPortraitHold();
    if (classicPortrait) showClassicStereoFullscreen();
    else if (classicPortraitStereoOn || radio?.classList.contains('is-portrait-stereo')) {
      releaseClassicPortraitStereo();
    }
    const vw = window.innerWidth || 0;
    const vh = window.innerHeight || 0;
    const orientFlip = (videoCamLoop.vh > videoCamLoop.vw) !== (vh > vw);
    if (orientFlip || radio?.classList.contains('is-portrait-stereo')) {
      videoCamLoop.vw = vw;
      videoCamLoop.vh = vh;
    }
    const viewChanged = !orientFlip
      && !radio?.classList.contains('is-portrait-stereo')
      && (
        videoCamLoop.skinId !== radioSkinId
        || viewportChangeMatters(videoCamLoop.vw, videoCamLoop.vh, vw, vh)
      );
    if (viewChanged) {
      const skinChanged = videoCamLoop.skinId !== radioSkinId;
      refreshVideoCameraMetrics();
      if (skinChanged && videoCamLoop.theme?.videoRadio3d && !pendingSkinCommitCleanup) {
        startVideoRadio3d(videoCamLoop.theme);
      }
      else if (videoRadio3dHandle) {
        try { videoRadio3dHandle.recalibrate?.(); } catch (e) { /* ignore */ }
      }
    }
    const dt = Math.min(2500, Math.max(0, now - prevNow));
    const curBgEl = getCameraBackdropEl(videoCamLoop.theme);
    if (videoCamLoop.theme?.id === 'ballo-salotto-out' && state.power && state.stopped) {
      try { pauseSceneVideoBg(); } catch (e) { /* ignore */ }
      if (videoCamLoop.p >= 0.995) {
        videoCamLoop.p = 1;
        videoCamLoop.phase = 'hold-near';
        videoCamLoop.phaseElapsed = 0;
        videoCamLoop.phaseDuration = VIDEO_CAM_END_HOLD_MS;
        applyVideoCameraFrame(videoCamLoop.metrics, 1, { bgEl: curBgEl });
        syncVideoCamClassesForPose(1, false);
        videoApproachRaf = requestAnimationFrame(tick);
        return;
      }
      if (videoCamLoop.phase !== 'fast-zoom') triggerVideoFastZoomToNear();
    }
    const settingsOpen = settingsPinnedOnRadio();

    if (settingsOpen) {
      if (!isClickZoom) {
        /* Impostazioni aperte sul tema video: la radio resta zoommata in gameplay e non si allontana. */
        if (videoCamLoop.phase !== 'fast-zoom') {
          if (videoCamLoop.p < 0.995) {
            triggerVideoFastZoomToNear();
          } else {
            videoCamLoop.p = 1;
            videoCamLoop.phase = 'hold-near';
            videoCamLoop.phaseElapsed = 0;
            videoCamLoop.phaseDuration = VIDEO_CAM_END_HOLD_MS;
            applyVideoCameraFrame(videoCamLoop.metrics, 1, { bgEl: curBgEl });
            syncVideoCamClassesForPose(1, false);
            videoApproachRaf = requestAnimationFrame(tick);
            return;
          }
        }
      } else {
        /* Impostazioni aperte su scaffale: non far partire/continuare movimenti finché restano aperte. */
        if (videoCamLoop.phase === 'hold-near') {
          videoCamLoop.phaseElapsed = 0;
          videoApproachRaf = requestAnimationFrame(tick);
          return;
        }
        if (videoCamLoop.phase === 'move' || videoCamLoop.phase === 'hold-start' || videoCamLoop.phase === 'idle-far') {
          videoApproachRaf = requestAnimationFrame(tick);
          return;
        }
      }
    }

    videoCamLoop.phaseElapsed += dt;

    if (videoCamLoop.phase === 'idle-far') {
      /* Scaffale legno noce / panoramico a riposo distante: aspetta il click dell'utente. */
      applyVideoCameraFrame(videoCamLoop.metrics, 0, { bgEl: curBgEl });
    } else if (videoCamLoop.phase === 'hold-start') {
      applyVideoCameraFrame(videoCamLoop.metrics, videoCamLoop.p, { bgEl: curBgEl });
      if (videoCamLoop.phaseElapsed >= videoCamLoop.phaseDuration) {
        startSlowMove(startP, firstTargetP);
      }
    } else if (videoCamLoop.phase === 'hold-knob') {
      /* Dopo il rilascio di Volume/Tuning: resta fermo 2s, poi va allo zoom a velocità normale. */
      applyVideoCameraFrame(videoCamLoop.metrics, videoCamLoop.p, { bgEl: curBgEl });
      if (videoCamLoop.phaseElapsed >= videoCamLoop.phaseDuration) {
        const from = clamp(videoCamLoop.p, 0, 1);
        const dist = Math.max(0, 1 - from);
        if (dist < 0.004) {
          enterNearHold();
        } else {
          videoCamLoop.phase = 'move';
          videoCamLoop.fromP = from;
          videoCamLoop.toP = 1;
          videoCamLoop.phaseElapsed = 0;
          videoCamLoop.phaseDuration = Math.max(400, Math.round(VIDEO_CAM_SLOW_ZOOM_MS * dist));
          if (chassis) chassis.style.transition = 'none';
          syncVideoCamClassesForPose(from, true);
        }
      }
    } else if (videoCamLoop.phase === 'hold-near') {
      if (videoCamLoop.phaseElapsed >= videoCamLoop.phaseDuration) {
        startSlowMove(1, 0);
      }
    } else if (videoCamLoop.phase === 'hold-far') {
      applyVideoCameraFrame(videoCamLoop.metrics, 0, { bgEl: curBgEl });
      if (videoCamLoop.phaseElapsed >= videoCamLoop.phaseDuration) {
        startSlowMove(0, 1);
      }
    } else if (videoCamLoop.phase === 'move' || videoCamLoop.phase === 'fast-zoom') {
      const u = videoCamLoop.phaseDuration > 0
        ? Math.min(1, videoCamLoop.phaseElapsed / videoCamLoop.phaseDuration)
        : 1;
      const slowEase = videoCamLoop.theme?.id === 'ballo-salotto-out' ? easeInOutCubic : easeInOutQuad;
      const e = videoCamLoop.phase === 'fast-zoom' ? easeOutCubic(u) : slowEase(u);
      videoCamLoop.p = videoCamLoop.fromP + (videoCamLoop.toP - videoCamLoop.fromP) * e;
      applyVideoCameraFrame(videoCamLoop.metrics, videoCamLoop.p, { bgEl: curBgEl });
      if (u >= 1) {
        if (videoCamLoop.toP >= 0.5) enterNearHold();
        else enterFarHold();
      }
    }

    videoApproachRaf = requestAnimationFrame(tick);
  };

  videoApproachRaf = requestAnimationFrame(tick);
}

function playSceneApproachVideo(theme, opts = {}) {
  startInteractiveCameraEngine(theme, { ...opts, mode: 'video-loop' });
}

function playSceneApproachClickZoom(theme, opts = {}) {
  startInteractiveCameraEngine(theme, { ...opts, mode: 'click-zoom', animStartNear: true });
}

function startSceneClickZoom(theme) {
  startInteractiveCameraEngine(theme, { mode: 'click-zoom', animStartNear: false });
}

/* Tap/click su Ballo salotto, scaffali e animazioni 3D (Soggiorno radio, Banco falegname):
   - su Power, Pausa, CH−, CH+: nessun zoom, parte subito il pulsante;
   - su Volume o Tuning: l'animazione si ferma finché tieni premuto; al rilascio resta ferma 2s, poi va allo zoom a velocità normale;
   - altrove (fuori impostazioni): zoom fluido più rapido verso la radio. */
window.addEventListener('pointerdown', (event) => {
  if (event.target?.closest?.('.monitor-settings, .bg-theme-item, .settings-btn')) return;

  const isVideoOrShelf = Boolean(videoCamLoop.active && videoCamLoop.themeId === bgThemeId);
  const is3dApproach = Boolean(
    !isVideoOrShelf
    && sceneApproach3dHandle?.setPaused
    && (radio?.classList.contains('is-scene-approaching') || approachInFlight)
  );
  if (!isVideoOrShelf && !is3dApproach) return;
  if (performance.now() - sceneApproachArmedAt < 220) return;

  /* 1. Pulsanti diretti (Power, Pausa, CH−, CH+): nessun zoom, esegue subito il comando. */
  if (event.target?.closest?.(CAM_DIRECT_BTN_SEL)) {
    if (isVideoOrShelf && videoCamLoop.phase === 'hold-near' && videoCamLoop.p >= 0.995) {
      videoCamLoop.phaseElapsed = 0;
    }
    return;
  }

  /* 2. Volume / Tuning: congela subito. Lo zoom parte solo 2s dopo il rilascio, a velocità normale. */
  if (event.target?.closest?.(CAM_KNOB_CONTROL_SEL)) {
    clearKnobResumeTimer();
    if (isVideoOrShelf) {
      camKnobHold.active = true;
      camKnobHold.pointerId = event.pointerId ?? null;
      camKnobHold.kind = 'video';
      if (videoCamLoop.phase === 'hold-near' && videoCamLoop.p >= 0.995) {
        videoCamLoop.phaseElapsed = 0;
      }
    } else if (is3dApproach) {
      camKnobHold.active = true;
      camKnobHold.pointerId = event.pointerId ?? null;
      camKnobHold.kind = '3d';
      try { sceneApproach3dHandle.setPaused?.(true); } catch (e) { /* ignore */ }
    }
    return;
  }

  /* 3. Click da qualsiasi altra parte: zoom affrettato fluido (non istantaneo) verso la radio. */
  if (isVideoOrShelf) {
    const intercepted = triggerVideoFastZoomToNear({ gentle: false });
    if (intercepted) {
      videoApproachSuppressClickUntil = performance.now() + 380;
      try { event.preventDefault(); event.stopImmediatePropagation(); } catch (e) { /* ignore */ }
    }
  } else if (is3dApproach) {
    clearKnobResumeTimer();
    let accelerated = false;
    try { sceneApproach3dHandle.setPaused?.(false); } catch (e) { /* ignore */ }
    try { accelerated = Boolean(sceneApproach3dHandle.accelerate({ gentle: false, maxMs: 1050, minMs: 380 })); } catch (e) { /* ignore */ }
    if (accelerated) {
      videoApproachSuppressClickUntil = performance.now() + 380;
      try { event.preventDefault(); event.stopImmediatePropagation(); } catch (e) { /* ignore */ }
    }
  }
}, { capture: true });

function releaseCamKnobHold(event) {
  if (camKnobHold.active) {
    if (camKnobHold.pointerId != null && event?.pointerId != null && event.pointerId !== camKnobHold.pointerId) return;
    const kind = camKnobHold.kind;
    clearCamKnobHold();
    if (kind === 'video' && videoCamLoop.active && videoCamLoop.themeId === bgThemeId) {
      videoCamLoop.lastNow = performance.now();
      if (videoCamLoop.p >= 0.995) {
        videoCamLoop.phase = 'hold-near';
        videoCamLoop.phaseElapsed = 0;
        videoCamLoop.phaseDuration = VIDEO_CAM_END_HOLD_MS;
      } else {
        videoCamLoop.phase = 'hold-knob';
        videoCamLoop.phaseElapsed = 0;
        videoCamLoop.phaseDuration = CAM_KNOB_RELEASE_HOLD_MS;
        applyVideoCameraFrame(videoCamLoop.metrics, videoCamLoop.p, {
          bgEl: getCameraBackdropEl(videoCamLoop.theme)
        });
      }
    } else if (kind === '3d' && sceneApproach3dHandle) {
      clearKnobResumeTimer();
      camKnobHold.resumeTimer = window.setTimeout(() => {
        camKnobHold.resumeTimer = 0;
        try { sceneApproach3dHandle?.setPaused?.(false); } catch (e) { /* ignore */ }
      }, CAM_KNOB_RELEASE_HOLD_MS);
    }
    return;
  }
  if (!videoCamLoop.active || videoCamLoop.themeId !== bgThemeId) return;
  if (videoCamLoop.phase === 'hold-near' && videoCamLoop.p >= 0.995) {
    videoCamLoop.phaseElapsed = 0;
  }
}

window.addEventListener('pointerup', releaseCamKnobHold, { passive: true, capture: true });
window.addEventListener('pointercancel', releaseCamKnobHold, { passive: true, capture: true });

window.addEventListener('click', (event) => {
  if (performance.now() < videoApproachSuppressClickUntil) {
    try { event.preventDefault(); event.stopPropagation(); } catch (e) { /* ignore */ }
  }
}, { capture: true });

function pauseSceneVideoBg() {
  if (!sceneVideoBg.active || !sceneVideoBg.video) return;
  try { sceneVideoBg.video.pause(); } catch (e) { /* ignore */ }
}

function balloOutRadioPaused() {
  return bgThemeId === 'ballo-salotto-out' && state.power && state.stopped;
}

function resumeSceneVideoBg() {
  if (!sceneVideoBg.active || !sceneVideoBg.video) return;
  if (document.visibilityState === 'hidden') return;
  if (balloOutRadioPaused()) return;
  sceneVideoBg.video.muted = true;
  kickSceneVideoPaint();
  if (sceneVideoBg.video.paused) {
    const p = sceneVideoBg.video.play();
    if (p) p.catch(() => {});
  }
}

function scheduleFullscreenFit() {
  window.clearTimeout(fitLayoutTimer);
  fitLayoutTimer = window.setTimeout(() => {
    layoutFullscreenFit();
    layoutSceneNiche();
  }, 40);
}

/* ——— Sfondo Real: fotocamera posteriore live → fermo immagine a risparmio batteria, riattivata dal movimento ——— */
const REAL_BG_WARMUP_MS = 1800;
const REAL_BG_STILL_MS = 2200;
const REAL_BG_POST_SNAP_GRACE_MS = 380;
const REAL_BG_ROT_THRESH = 14;       /* deg/s giroscopio */
const REAL_BG_ACC_THRESH = 0.85;     /* m/s² accelerazione lineare */
const REAL_BG_ACC_G_DELTA = 0.78;    /* m/s² variazione accelerazione con gravità */
const REAL_BG_ORI_STEP_DEG = 2.0;    /* deg step tra due letture orientamento */
const REAL_BG_ORI_ANCHOR_DEG = 3.2;  /* deg spostamento cumulativo dalla posa dello scatto */

const realBg = {
  active: false,
  gen: 0,
  root: null,
  canvas: null,
  video: null,
  hintBtn: null,
  stream: null,
  starting: false,
  live: false,
  hasStill: false,
  liveSince: 0,
  lastMoveAt: 0,
  lastSnapAt: 0,
  snapTimer: 0,
  motionBound: false,
  motionPermState: '',
  gestureUnlockBound: false,
  lastAccG: null,
  lastOri: null,
  snapOri: null,
  warnedNoCam: false,
  lastOrientKey: ''
};

function realBgAngleDiffDeg(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  if (d < -180) d += 360;
  return Math.abs(d);
}

function setRealBgHint(text) {
  ensureRealBgDom();
  const btn = realBg.hintBtn;
  if (!btn) return;
  if (!text) {
    btn.hidden = true;
    btn.textContent = '';
    return;
  }
  btn.textContent = String(text);
  btn.hidden = false;
}

function ensureRealBgDom() {
  if (realBg.root?.isConnected) return realBg.root;
  const root = document.createElement('div');
  root.id = 'realBgLayer';
  root.className = 'real-bg-layer';
  root.setAttribute('aria-hidden', 'true');

  const canvas = document.createElement('canvas');
  canvas.className = 'real-bg-still';

  const video = document.createElement('video');
  video.className = 'real-bg-video';
  video.autoplay = true;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute('autoplay', '');
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');

  root.append(canvas, video);
  if (radio?.parentNode) radio.parentNode.insertBefore(root, radio);
  else document.body.appendChild(root);

  let hintBtn = document.getElementById('realBgHint');
  if (!hintBtn) {
    hintBtn = document.createElement('button');
    hintBtn.id = 'realBgHint';
    hintBtn.type = 'button';
    hintBtn.className = 'real-bg-hint';
    hintBtn.hidden = true;
    hintBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (!realBg.active) return;
      realBg.warnedNoCam = false;
      setRealBgHint('');
      startRealBgCamera({ reason: 'retry' });
    });
    document.body.appendChild(hintBtn);
  }

  realBg.root = root;
  realBg.canvas = canvas;
  realBg.video = video;
  realBg.hintBtn = hintBtn;
  return root;
}

function clearRealBgSnapTimer() {
  if (realBg.snapTimer) {
    window.clearTimeout(realBg.snapTimer);
    realBg.snapTimer = 0;
  }
}

function stopRealBgStreamOnly() {
  clearRealBgSnapTimer();
  realBg.starting = false;
  realBg.live = false;
  const s = realBg.stream;
  realBg.stream = null;
  if (s) {
    try { s.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* ignore */ } }); } catch (e) { /* ignore */ }
  }
  if (realBg.video) {
    try { realBg.video.pause(); } catch (e) { /* ignore */ }
    try { realBg.video.srcObject = null; } catch (e) { /* ignore */ }
  }
}

function onRealBgMotionDetected() {
  if (!realBg.active || document.hidden) return;
  const now = performance.now();
  if (!realBg.live && !realBg.starting && (now - realBg.lastSnapAt) < REAL_BG_POST_SNAP_GRACE_MS) {
    return;
  }
  realBg.lastMoveAt = now;
  if (!realBg.live && !realBg.starting) {
    startRealBgCamera({ reason: 'motion' });
  } else {
    scheduleRealBgSnap();
  }
}

function handleRealBgDeviceMotion(ev) {
  if (!realBg.active || document.hidden) return;
  let moved = false;
  const rr = ev?.rotationRate;
  if (rr) {
    const rA = Number(rr.alpha) || 0;
    const rB = Number(rr.beta) || 0;
    const rG = Number(rr.gamma) || 0;
    if (Math.hypot(rA, rB, rG) >= REAL_BG_ROT_THRESH) moved = true;
  }
  const acc = ev?.acceleration;
  if (!moved && acc) {
    const ax = Number(acc.x) || 0;
    const ay = Number(acc.y) || 0;
    const az = Number(acc.z) || 0;
    if (Math.hypot(ax, ay, az) >= REAL_BG_ACC_THRESH) moved = true;
  }
  const accG = ev?.accelerationIncludingGravity;
  if (accG) {
    const gx = Number(accG.x);
    const gy = Number(accG.y);
    const gz = Number(accG.z);
    if (Number.isFinite(gx) && Number.isFinite(gy) && Number.isFinite(gz)) {
      if (!moved && realBg.lastAccG) {
        const d = Math.hypot(gx - realBg.lastAccG.x, gy - realBg.lastAccG.y, gz - realBg.lastAccG.z);
        if (d >= REAL_BG_ACC_G_DELTA) moved = true;
      }
      realBg.lastAccG = { x: gx, y: gy, z: gz };
    }
  }
  if (moved) onRealBgMotionDetected();
}

function handleRealBgDeviceOrientation(ev) {
  if (!realBg.active || document.hidden) return;
  const a = Number(ev?.alpha);
  const b = Number(ev?.beta);
  const g = Number(ev?.gamma);
  if (!Number.isFinite(a) && !Number.isFinite(b) && !Number.isFinite(g)) return;
  const cur = {
    a: Number.isFinite(a) ? a : 0,
    b: Number.isFinite(b) ? b : 0,
    g: Number.isFinite(g) ? g : 0
  };
  let moved = false;
  if (realBg.lastOri) {
    const step = Math.max(
      realBgAngleDiffDeg(cur.a, realBg.lastOri.a),
      Math.abs(cur.b - realBg.lastOri.b),
      Math.abs(cur.g - realBg.lastOri.g)
    );
    if (step >= REAL_BG_ORI_STEP_DEG) moved = true;
  }
  if (!moved && !realBg.live && realBg.snapOri) {
    const drift = Math.max(
      realBgAngleDiffDeg(cur.a, realBg.snapOri.a),
      Math.abs(cur.b - realBg.snapOri.b),
      Math.abs(cur.g - realBg.snapOri.g)
    );
    if (drift >= REAL_BG_ORI_ANCHOR_DEG) moved = true;
  }
  realBg.lastOri = cur;
  if (moved) onRealBgMotionDetected();
}

function handleRealBgOrientationResize() {
  if (!realBg.active || document.hidden) return;
  const key = `${window.innerWidth > window.innerHeight ? 'L' : 'P'}`;
  if (realBg.lastOrientKey && realBg.lastOrientKey !== key) {
    realBg.lastOrientKey = key;
    onRealBgMotionDetected();
  } else {
    realBg.lastOrientKey = key;
  }
}

function bindRealBgMotionListeners() {
  if (realBg.motionBound) return;
  realBg.motionBound = true;
  realBg.lastAccG = null;
  realBg.lastOri = null;
  realBg.lastOrientKey = window.innerWidth > window.innerHeight ? 'L' : 'P';
  window.addEventListener('devicemotion', handleRealBgDeviceMotion, { passive: true });
  window.addEventListener('deviceorientation', handleRealBgDeviceOrientation, { passive: true });
  window.addEventListener('orientationchange', handleRealBgOrientationResize, { passive: true });
  window.addEventListener('resize', handleRealBgOrientationResize, { passive: true });
}

function unbindRealBgMotionListeners() {
  if (!realBg.motionBound) return;
  realBg.motionBound = false;
  window.removeEventListener('devicemotion', handleRealBgDeviceMotion);
  window.removeEventListener('deviceorientation', handleRealBgDeviceOrientation);
  window.removeEventListener('orientationchange', handleRealBgOrientationResize);
  window.removeEventListener('resize', handleRealBgOrientationResize);
  realBg.lastAccG = null;
  realBg.lastOri = null;
  realBg.snapOri = null;
}

function needsIosMotionPermission() {
  try {
    return (
      (typeof window.DeviceMotionEvent !== 'undefined' && typeof window.DeviceMotionEvent.requestPermission === 'function')
      || (typeof window.DeviceOrientationEvent !== 'undefined' && typeof window.DeviceOrientationEvent.requestPermission === 'function')
    );
  } catch (e) {
    return false;
  }
}

/** Va chiamato sincronamente dentro un gesto utente su iOS 13+ per sbloccare i sensori. */
function requestRealBgMotionPermission() {
  try {
    if (realBg.motionPermState === 'granted') {
      if (realBg.active) bindRealBgMotionListeners();
      return;
    }
    const reqs = [];
    if (typeof window.DeviceMotionEvent !== 'undefined' && typeof window.DeviceMotionEvent.requestPermission === 'function') {
      reqs.push(window.DeviceMotionEvent.requestPermission().catch(() => 'denied'));
    }
    if (typeof window.DeviceOrientationEvent !== 'undefined' && typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      reqs.push(window.DeviceOrientationEvent.requestPermission().catch(() => 'denied'));
    }
    if (!reqs.length) {
      realBg.motionPermState = 'granted';
      if (realBg.active) bindRealBgMotionListeners();
      return;
    }
    Promise.all(reqs).then((results) => {
      if (results.some((r) => r === 'granted')) {
        realBg.motionPermState = 'granted';
        if (realBg.active) bindRealBgMotionListeners();
      } else {
        realBg.motionPermState = 'denied';
      }
    }).catch(() => {});
  } catch (e) { /* ignore */ }
}

function handleRealBgGestureUnlock() {
  if (!realBg.active) {
    unbindRealBgGestureUnlock();
    return;
  }
  if (realBg.video && realBg.stream && realBg.video.paused) {
    try { realBg.video.play().catch(() => {}); } catch (e) { /* ignore */ }
  }
  /* Prima che parta la camera, non aprire il prompt motion iOS in conflitto con quello fotocamera. */
  if (realBg.live || realBg.hasStill) {
    unbindRealBgGestureUnlock();
    requestRealBgMotionPermission();
  } else if (!realBg.starting) {
    startRealBgCamera({ reason: 'gesture' });
  }
}

function bindRealBgGestureUnlock() {
  if (realBg.gestureUnlockBound) return;
  realBg.gestureUnlockBound = true;
  window.addEventListener('pointerdown', handleRealBgGestureUnlock, { passive: true, capture: true });
}

function unbindRealBgGestureUnlock() {
  if (!realBg.gestureUnlockBound) return;
  realBg.gestureUnlockBound = false;
  window.removeEventListener('pointerdown', handleRealBgGestureUnlock, true);
}

function scheduleRealBgSnap() {
  clearRealBgSnapTimer();
  if (!realBg.active || !realBg.live || document.hidden) return;
  const now = performance.now();
  const waitMove = REAL_BG_STILL_MS - (now - realBg.lastMoveAt);
  const waitWarm = REAL_BG_WARMUP_MS - (now - realBg.liveSince);
  const delay = Math.max(120, Math.round(Math.max(waitMove, waitWarm)));
  realBg.snapTimer = window.setTimeout(() => {
    realBg.snapTimer = 0;
    snapRealBgAndSleepCamera();
  }, delay);
}

function captureRealBgFrameToCanvas() {
  const video = realBg.video;
  const canvas = realBg.canvas;
  if (!video || !canvas) return false;
  const vw = video.videoWidth || 0;
  const vh = video.videoHeight || 0;
  if (vw < 8 || vh < 8 || video.readyState < 2) return false;
  try {
    if (canvas.width !== vw || canvas.height !== vh) {
      canvas.width = vw;
      canvas.height = vh;
    }
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return false;
    ctx.drawImage(video, 0, 0, vw, vh);
    realBg.hasStill = true;
    canvas.classList.add('is-ready');
    return true;
  } catch (e) {
    return false;
  }
}

function snapRealBgAndSleepCamera() {
  if (!realBg.active || !realBg.live) return;
  const now = performance.now();
  if ((now - realBg.lastMoveAt) < (REAL_BG_STILL_MS - 100)) {
    scheduleRealBgSnap();
    return;
  }
  const ok = captureRealBgFrameToCanvas();
  if (!ok) {
    /* Video non ancora pronto: riprova tra poco */
    realBg.snapTimer = window.setTimeout(() => {
      realBg.snapTimer = 0;
      snapRealBgAndSleepCamera();
    }, 260);
    return;
  }
  realBg.lastSnapAt = performance.now();
  realBg.snapOri = realBg.lastOri ? { ...realBg.lastOri } : null;
  const snapGen = realBg.gen;
  /* Aspetta 1 frame così il canvas è già compositato sotto il video → zero stacco / zero flash. */
  window.requestAnimationFrame(() => {
    if (snapGen !== realBg.gen) return;
    if (realBg.video) {
      realBg.video.classList.add('is-instant');
      realBg.video.classList.remove('is-live');
      void realBg.video.offsetWidth;
    }
    stopRealBgStreamOnly();
  });
}

function realBgPromiseTimeout(promise, ms, errCode) {
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => {
      const e = new Error(errCode || 'TIMEOUT');
      e.name = errCode || 'TimeoutError';
      reject(e);
    }, ms);
    Promise.resolve(promise).then(
      (v) => { window.clearTimeout(t); resolve(v); },
      (e) => { window.clearTimeout(t); reject(e); }
    );
  });
}

async function openRealBgCameraStream() {
  const md = navigator?.mediaDevices;
  const legacyGum = navigator?.getUserMedia || navigator?.webkitGetUserMedia || navigator?.mozGetUserMedia;
  const getGum = (constraints) => {
    if (md && typeof md.getUserMedia === 'function') {
      return md.getUserMedia(constraints);
    }
    if (typeof legacyGum === 'function') {
      return new Promise((res, rej) => legacyGum.call(navigator, constraints, res, rej));
    }
    const e = new Error('NO_CAMERA_API');
    e.name = 'NoCameraApi';
    return Promise.reject(e);
  };

  /* Vincoli leggeri prima (evita OverconstrainedError/freeze su tablet Android e iPad). */
  const attempts = [
    { video: { facingMode: { ideal: 'environment' } }, audio: false },
    { video: { facingMode: 'environment' }, audio: false }
  ];

  /* Se disponibile, aggiungi deviceId della camera posteriore reale come fallback. */
  try {
    if (md?.enumerateDevices) {
      const devs = await md.enumerateDevices();
      const rear = devs.find((d) => d.kind === 'videoinput' && /back|rear|environment|posteriore|world/i.test(d.label || ''));
      if (rear?.deviceId) {
        attempts.push({ video: { deviceId: { exact: rear.deviceId } }, audio: false });
      }
    }
  } catch (e) { /* ignore */ }

  attempts.push({ video: true, audio: false });

  let lastErr = null;
  for (const constraints of attempts) {
    try {
      return await realBgPromiseTimeout(getGum(constraints), 9000, 'CameraTimeout');
    } catch (err) {
      lastErr = err;
      /* Permesso negato o API assente: inutile ritentare con altri vincoli. */
      if (
        err?.name === 'NotAllowedError'
        || err?.name === 'PermissionDeniedError'
        || err?.name === 'NoCameraApi'
      ) break;
    }
  }
  throw lastErr || new Error('CAMERA_FAILED');
}

function realBgErrorLabel(err) {
  const name = String(err?.name || err?.message || '');
  if (/NotAllowed|PermissionDenied/i.test(name)) {
    const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
    return isNative
      ? 'Aggiorna APK per permesso fotocamera'
      : 'Permesso fotocamera negato · Tocca per riprovare';
  }
  if (/NotFound|DevicesNotFound/i.test(name)) return 'Fotocamera non trovata';
  if (/NotReadable|TrackStart/i.test(name)) return 'Fotocamera occupata · Tocca per riprovare';
  if (/NoCameraApi/i.test(name)) {
    return window.isSecureContext
      ? 'Fotocamera non supportata dal browser'
      : 'Fotocamera richiede HTTPS';
  }
  if (/Timeout/i.test(name)) return 'Fotocamera non risponde · Tocca per riprovare';
  return 'Attiva fotocamera · Tocca qui';
}

async function startRealBgCamera(opts = {}) {
  if (!realBg.active || document.hidden) return;
  if (realBg.live || realBg.starting) {
    realBg.lastMoveAt = performance.now();
    scheduleRealBgSnap();
    return;
  }
  ensureRealBgDom();
  realBg.root?.classList.add('is-on');
  setRealBgHint('');
  realBg.starting = true;
  const myGen = ++realBg.gen;
  try {
    const stream = await openRealBgCameraStream();
    if (!realBg.active || document.hidden || myGen !== realBg.gen) {
      try { stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
      if (myGen === realBg.gen) realBg.starting = false;
      return;
    }
    realBg.stream = stream;
    stream.getVideoTracks().forEach((track) => {
      track.addEventListener('ended', () => {
        if (realBg.stream !== stream) return;
        if (realBg.live) captureRealBgFrameToCanvas();
        if (realBg.video) {
          realBg.video.classList.add('is-instant');
          realBg.video.classList.remove('is-live');
        }
        stopRealBgStreamOnly();
      }, { once: true });
    });

    const video = realBg.video;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.srcObject = stream;
    /* Prima volta senza foto: mostra subito il <video> prima di play() (su iPadOS/Android WebView
       un video con opacity:0 può non decodificare alcun frame e restare nero). */
    if (!realBg.hasStill) {
      video.classList.add('is-instant', 'is-live');
      void video.offsetWidth;
    }
    try {
      await video.play();
    } catch (playErr) {
      /* Autoplay bloccato: riprova al primo tocco */
      if (realBg.active && myGen === realBg.gen) {
        setRealBgHint('Tocca per avviare la fotocamera');
        bindRealBgGestureUnlock();
      }
    }
    if (!realBg.active || document.hidden || myGen !== realBg.gen) {
      stopRealBgStreamOnly();
      return;
    }

    /* Attendi che il primo fotogramma reale sia decodificato prima di armare il timer foto. */
    const readyStart = performance.now();
    await new Promise((resolve) => {
      const check = () => {
        if (!realBg.active || myGen !== realBg.gen) { resolve(); return; }
        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          resolve();
          return;
        }
        if ((performance.now() - readyStart) > 3500) { resolve(); return; }
        window.requestAnimationFrame(check);
      };
      check();
    });
    if (!realBg.active || document.hidden || myGen !== realBg.gen) {
      stopRealBgStreamOnly();
      return;
    }

    await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));
    if (!realBg.active || document.hidden || myGen !== realBg.gen) {
      stopRealBgStreamOnly();
      return;
    }

    realBg.starting = false;
    realBg.live = true;
    realBg.liveSince = performance.now();
    realBg.lastMoveAt = realBg.liveSince;
    setRealBgHint('');
    video.classList.toggle('is-instant', !realBg.hasStill);
    void video.offsetWidth;
    video.classList.add('is-live');
    scheduleRealBgSnap();
  } catch (err) {
    if (myGen === realBg.gen) {
      realBg.starting = false;
      realBg.live = false;
    }
    if (realBg.active) {
      const msg = realBgErrorLabel(err);
      setRealBgHint(msg);
      if (!realBg.warnedNoCam && !opts.silent) {
        realBg.warnedNoCam = true;
        window.setTimeout(() => {
          if (realBg.active && !realBg.live && !realBg.hasStill) flash(msg, true);
        }, 320);
      }
    }
  }
}

function startRealBgTheme(opts = {}) {
  ensureRealBgDom();
  realBg.root?.classList.add('is-on');
  const alreadyActive = realBg.active;
  realBg.active = true;
  if (!alreadyActive) {
    realBg.warnedNoCam = false;
    realBg.lastSnapAt = 0;
    realBg.snapOri = null;
  }
  bindRealBgMotionListeners();
  if (needsIosMotionPermission() && realBg.motionPermState !== 'granted') {
    bindRealBgGestureUnlock();
  }
  if (!realBg.live && !realBg.starting && (!alreadyActive || !realBg.hasStill)) {
    startRealBgCamera({ reason: 'start', silent: Boolean(opts.silent) });
  }
}

function stopRealBgTheme() {
  realBg.active = false;
  realBg.gen += 1;
  unbindRealBgMotionListeners();
  unbindRealBgGestureUnlock();
  stopRealBgStreamOnly();
  realBg.hasStill = false;
  realBg.lastSnapAt = 0;
  realBg.warnedNoCam = false;
  if (realBg.hintBtn) realBg.hintBtn.hidden = true;
  if (realBg.video) {
    realBg.video.classList.add('is-instant');
    realBg.video.classList.remove('is-live');
  }
  if (realBg.canvas) {
    realBg.canvas.classList.remove('is-ready');
    try {
      const ctx = realBg.canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, realBg.canvas.width || 0, realBg.canvas.height || 0);
    } catch (e) { /* ignore */ }
  }
  realBg.root?.classList.remove('is-on');
}

function pauseRealBgForHidden() {
  if (!realBg.active) return;
  if (realBg.live) {
    captureRealBgFrameToCanvas();
    if (realBg.video) {
      realBg.video.classList.add('is-instant');
      realBg.video.classList.remove('is-live');
    }
  }
  realBg.gen += 1;
  stopRealBgStreamOnly();
}

function resumeRealBgFromVisible() {
  if (!realBg.active || document.hidden) return;
  bindRealBgMotionListeners();
  if (!realBg.hasStill && !realBg.live && !realBg.starting) {
    startRealBgCamera({ reason: 'resume', silent: true });
  }
}

function applySceneBg(opts = {}) {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId) || BG_THEMES[0];
  /* Cambiando sfondo, il ghost pre-caldo di Vintage 50 può avere nicchia/misure del vecchio tema: scartalo. */
  try { discardVintageWarm(); } catch (e) { /* ignore */ }
  /* Tieni il world SOLO se è ancora vivo ed è dello STESSO tema (mai salone soggiorno sotto un altro sfondo). */
  const keepWorld = Boolean(
    themeUsesParked3dBg(theme)
    && world3dBgAlive()
    && sceneWorldBgThemeId === theme.id
  );
  /* Con keepBg non buttare via lo screenshot/world: l'animazione lo farà a onReady. */
  if (!keepWorld && !opts.keepBg) {
    cancelBootParkedSceneWorld();
    stopWorld3dBg();
  }
  const isReal = Boolean(theme?.realCam);
  const isVideoBg = Boolean(theme?.videoBg) && !keepWorld && !isReal;
  const isPhotoZoomBg = Boolean(theme?.clickZoom && theme?.image) && !keepWorld && !isReal && !isVideoBg;
  const has = Boolean(theme?.image) && !keepWorld && !isReal && !isVideoBg && !isPhotoZoomBg;
  const fitFs = theme?.fit === 'fullscreen';
  if (!radio) return;
  radio.classList.toggle('has-real-bg', isReal);
  radio.classList.toggle('has-video-bg', isVideoBg);
  radio.classList.toggle('has-photo-zoom-bg', isPhotoZoomBg);
  radio.classList.toggle('has-scene-bg', has);
  radio.classList.toggle('has-world-3d-bg', keepWorld);
  radio.classList.toggle('is-fit-fullscreen', fitFs);
  /* Nicchia effettiva: layoutSceneNiche (anche solo nicheMini50 / Vintage / Classic) */
  radio.classList.toggle('is-scene-niche', Boolean(theme?.niche && theme?.videoRestPose !== 'near' && !theme?.clickZoom));
  syncThemeStateOnRadio(theme, { keepLiveFace: Boolean(keepWorld || opts.keepBg) });
  applyRadioSkin();
  if (isReal && !opts.keepBg) {
    radio.style.removeProperty('--scene-bg');
    radio.style.removeProperty('--scene-bg-size');
    radio.style.removeProperty('--scene-bg-pos');
    try { startRealBgTheme({ silent: Boolean(opts.silent) }); } catch (e) { /* ignore */ }
  } else if (isVideoBg && !opts.keepBg) {
    radio.style.removeProperty('--scene-bg');
    radio.style.removeProperty('--scene-bg-size');
    radio.style.removeProperty('--scene-bg-pos');
    try { startSceneVideoBg(theme); } catch (e) { /* ignore */ }
    if (theme.approachVideo && (!videoCamLoop.active || videoCamLoop.themeId !== theme.id)) {
      if (radioSkinId === 'mini50') {
        requestAnimationFrame(() => {
          if (bgThemeId === theme.id && (!videoCamLoop.active || videoCamLoop.themeId !== theme.id)) {
            try { playSceneApproachVideo(theme); } catch (e) { /* ignore */ }
          }
        });
      } else {
        try { playSceneApproachVideo(theme); } catch (e) { /* ignore */ }
      }
    }
  } else if (isPhotoZoomBg && !opts.keepBg) {
    radio.style.removeProperty('--scene-bg');
    radio.style.removeProperty('--scene-bg-size');
    radio.style.removeProperty('--scene-bg-pos');
    try { startScenePhotoBg(theme); } catch (e) { /* ignore */ }
    if (!videoCamLoop.active || videoCamLoop.themeId !== theme.id) {
      try { startSceneClickZoom(theme); } catch (e) { /* ignore */ }
      if (!videoCamLoop.active) {
        requestAnimationFrame(() => {
          if (bgThemeId === theme.id && (!videoCamLoop.active || videoCamLoop.themeId !== theme.id)) {
            try { startSceneClickZoom(theme); } catch (e) { /* ignore */ }
          }
        });
      }
    }
  } else if (has && !opts.keepBg) {
    if (theme.id === 'banco-falegname') {
      /* Sempre HQ/freeze gameplay con radio: mai banco-falegname-vuoto. */
      applyFalegGameplayBg();
      try { warmFalegnameBgMemory(); } catch (e) { /* ignore */ }
    } else if (theme.approachWorld) {
      /* Mai la JPG “vuoto/lontana” come gameplay: solo freeze all’arrivo (e radio sempre visibile). */
      applyStableApproachBridge(theme);
    } else {
      radio.style.setProperty('--scene-bg', `url("${theme.image}")`);
      const saved = readApproach3dPose(theme.id);
      if (saved?.bgSize) {
        radio.style.setProperty('--scene-bg-size', saved.bgSize);
        radio.style.setProperty('--scene-bg-pos', saved.bgPos || 'center');
      } else {
        radio.style.removeProperty('--scene-bg-size');
        radio.style.removeProperty('--scene-bg-pos');
      }
    }
    try {
      const bg = new Image();
      bg.decoding = 'sync';
      bg.src = theme.id === 'banco-falegname'
        ? (falegBgMem.hq || falegBgHttp('hq'))
        : theme.image;
    } catch (e) { /* ignore */ }
  } else if (!has && !opts.keepBg) {
    radio.style.removeProperty('--scene-bg');
  }
  if (theme.id !== 'banco-falegname' && falegBgMem.freezeOn) {
    clearFalegFreeze();
  }
  layoutFullscreenFit();
  layoutSceneNiche();
}

function paintBgThemeList() {
  const list = document.getElementById('bgThemeList');
  if (!list) return;
  list.innerHTML = '';
  let visibleIdx = 0;
  BG_THEMES.forEach((theme) => {
    if (!bgThemeAllowedForCurrentSkin(theme.id)) return;
    const off = Boolean(theme.disabled);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bg-theme-item' + (off ? ' is-disabled' : '');
    btn.dataset.id = theme.id;
    btn.setAttribute('role', 'option');
    if (off) {
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
    }
    if (!off && theme.id === bgThemeId) {
      btn.classList.add('is-active');
      bgThemeFocus = visibleIdx;
    }
    const thumb = document.createElement('span');
    const thumbExtra = theme.thumbClass ? ` ${theme.thumbClass}` : '';
    thumb.className = 'bg-theme-thumb' + (theme.thumb || theme.thumbClass ? '' : ' is-none') + thumbExtra;
    thumb.setAttribute('aria-hidden', 'true');
    if (theme.thumb) thumb.style.backgroundImage = `url("${theme.thumb}?v=${APP_VERSION}")`;
    const name = document.createElement('span');
    name.className = 'bg-theme-name';
    name.textContent = theme.name;
    btn.append(thumb, name);
    list.append(btn);
    visibleIdx += 1;
  });
  const items = [...list.querySelectorAll('.bg-theme-item')];
  if (!items.length) return;
  if (bgThemeFocus < 0 || bgThemeFocus >= items.length) {
    const active = items.findIndex((el) => el.classList.contains('is-active'));
    bgThemeFocus = active >= 0 ? active : 0;
  }
  paintBgThemeFocus();
}

function paintBgThemeFocus() {
  const items = [...document.querySelectorAll('#bgThemeList .bg-theme-item')];
  items.forEach((el, i) => {
    el.classList.toggle('is-focus', i === bgThemeFocus);
    el.setAttribute('aria-selected', String(i === bgThemeFocus));
  });
  items[bgThemeFocus]?.scrollIntoView?.({ block: 'nearest' });
}

function stopSceneApproach(opts = {}) {
  if (!opts.keepGen) approachGen += 1;
  approachInFlight = false;
  stopVideoApproach({ silent: true });
  window.clearTimeout(sceneApproachTimer);
  window.clearTimeout(sceneApproachMidTimer);
  sceneApproachTimer = 0;
  sceneApproachMidTimer = 0;
  try { sceneApproach3dHandle?.stop?.(); } catch (e) { /* ignore */ }
  sceneApproach3dHandle = null;
  if (opts.killWorldBg) {
    stopWorld3dBg();
    clearPoseNicheLock();
  }
  /*
   * keepChassisPin: non sganciare settle/pin e non chiamare applyV50Zoom
   * (quello micro-spostava la radio a destra PRIMA della carrellata).
   */
  if (!opts.keepChassisPin) {
    clearClassicLive3dFace();
  }
  radio?.classList.remove('is-scene-approaching', 'is-scene-arriving', 'is-video-approaching');
  if (chassis) {
    chassis.style.transition = 'none';
    chassis.style.transform = '';
    chassis.style.transformOrigin = '';
    /* Mai lasciare opacity vuota dopo un hide: la radio gameplay spariva. */
    if (!opts.keepChassisPin) {
      chassis.style.opacity = opts.keepHidden ? '0' : '1';
      chassis.style.filter = 'none';
      try { applyV50Zoom(); } catch (e) { /* ignore */ }
    } else if (!opts.keepHidden) {
      chassis.style.opacity = '1';
      chassis.style.filter = 'none';
    }
  }
  if (sceneApproachEl) {
    sceneApproachEl.classList.remove('is-run', 'is-mid', 'is-end');
    if (!opts.keepDom && sceneApproachEl.parentNode) {
      sceneApproachEl.parentNode.removeChild(sceneApproachEl);
      sceneApproachEl = null;
    }
  }
}

function ensureSceneApproachEl() {
  if (sceneApproachEl?.isConnected) return sceneApproachEl;
  const root = document.createElement('div');
  root.className = 'scene-approach';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML =
    '<div class="scene-approach-viewport">' +
      '<div class="scene-approach-stage">' +
        '<div class="scene-approach-layer is-far"></div>' +
        '<div class="scene-approach-layer is-near"></div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(root);
  sceneApproachEl = root;
  return root;
}

function clearChassisApproachPin() {
  if (!chassis) return;
  [
    'position', 'left', 'top', 'right', 'bottom', 'width', 'height',
    'max-width', 'max-height', 'margin', 'z-index', 'transform', 'transform-origin'
  ].forEach((k) => chassis.style.removeProperty(k));
}

function beginSceneApproachHideRadio(inPlace = false) {
  radio.classList.add('is-scene-approaching');
  radio.classList.remove('is-scene-arriving');
  if (chassis) {
    chassis.style.transition = 'none';
    /* In modalità TV mantieni opacity minima (0.001) così il decoder <video> resta attivo a 30fps per lo schermo 3D */
    chassis.style.opacity = (isTvMode() && state.power) ? '0.001' : '0';
    chassis.style.transform = inPlace ? '' : 'translate3d(0, 10%, 0) scale(0.82)';
    chassis.style.filter = inPlace ? 'blur(0.8px) brightness(0.97) saturate(0.96)' : 'blur(3px)';
  }
}

function revealOfficialRadioFromApproach(inPlace = false) {
  radio.classList.remove('is-scene-approaching');
  radio.classList.add('is-scene-arriving');
  if (!chassis) return;
  clearChassisApproachPin();
  void chassis.offsetWidth;
  const falegHq = inPlace && radio.classList.contains('is-falegname-play');
  chassis.style.transition = inPlace
    ? (falegHq
      ? 'opacity 520ms cubic-bezier(0.22, 1, 0.36, 1), filter 700ms ease, contrast 700ms ease'
      : 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1), filter 520ms ease')
    : 'opacity 900ms cubic-bezier(0.22, 1, 0.36, 1), transform 980ms cubic-bezier(0.22, 1, 0.36, 1), filter 720ms ease';
  if (falegHq) {
    /* Accenno di miglioramento qualità (gameplay più nitido), niente blur. */
    chassis.style.filter = 'contrast(0.94) saturate(0.96) brightness(0.98)';
    chassis.style.opacity = '1';
    chassis.style.transform = '';
    requestAnimationFrame(() => {
      chassis.style.filter = 'contrast(1.04) saturate(1.02) brightness(1)';
      window.setTimeout(() => {
        if (chassis) chassis.style.filter = 'none';
      }, 720);
    });
  } else {
    chassis.style.opacity = '1';
    chassis.style.transform = '';
    chassis.style.filter = 'none';
  }
  try { syncV50PaintSize(); } catch (e) { /* ignore */ }
  try { applyV50Zoom(); } catch (e) { /* ignore */ }
  try { scheduleFullscreenFit(); } catch (e) { /* ignore */ }
}

let approachGen = 0;
let sceneApproachArmedAt = 0;
let poseNicheLock = false;

function pinChassisToApproachRect(rect) {
  if (!radio || !rect || rect.width < 80 || rect.height < 48) return;
  poseNicheLock = true;
  radio.classList.add('is-scene-niche');
  radio.style.setProperty('--niche-left', `${Math.round(rect.left)}px`);
  radio.style.setProperty('--niche-top', `${Math.round(rect.top)}px`);
  radio.style.setProperty('--niche-w', `${Math.round(rect.width)}px`);
  radio.style.setProperty('--niche-h', `${Math.round(rect.height)}px`);
  /* Approach 3D: non riusare la uiScale delle nicchie scaffale (altro tema = altre misure). */
  clearClassicNicheUiScale(radio);
}

function clearPoseNicheLock() {
  poseNicheLock = false;
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (theme && !theme.niche && !theme.nicheMini50 && !theme.nicheVintage50 && !theme.nicheClassic) {
    try { clearSceneNicheState(radio); } catch (e) { /* ignore */ }
  }
}

function readGameplayFaceState() {
  const spec = bandSpec();
  const freq = currentFreq();
  const tune01 = clamp((freq - spec.min) / (spec.max - spec.min), 0, 1);
  /* Lettura puramente passiva dei livelli già renderizzati sulle 10 barre dello spettro */
  const specBars = new Array(10);
  const specPeaks = new Array(10);
  for (let i = 0; i < 10; i++) {
    let lv = 0.04;
    const tf = fills[i]?.style?.transform || '';
    const m = /scaleY\(([^)]+)\)/.exec(tf);
    if (m) {
      const n = parseFloat(m[1]);
      if (Number.isFinite(n)) lv = clamp(n, 0, 1);
    }
    specBars[i] = lv;
    specPeaks[i] = clamp(Number(peaks[i]) || lv, 0, 1);
  }
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const colonOn = (now.getSeconds() % 2) === 0;
  const isVideo = Boolean(supportsVideoSkin() && glass?.classList.contains('is-video') && !videoPanel?.hidden);
  const videoCorsOk = stationVideo?.dataset?.cors !== '0';
  const videoEl = isVideo && videoCorsOk && stationVideo && stationVideo.readyState >= 2 && stationVideo.videoWidth > 0 && !stationVideo.paused
    ? stationVideo : null;
  const videoPaused = Boolean(isVideo && (state.stopped || videoWell?.classList.contains('is-paused')));
  const videoNoSignal = Boolean(isVideo && videoWell?.classList.contains('no-signal'));
  const videoHasSignal = Boolean(isVideo && videoWell?.classList.contains('has-signal'));
  const crtHudText = isVideo && crtHud && !crtHud.hidden ? String(crtHud.textContent || '').trim() : '';
  const hasVideo = Boolean(supportsVideoSkin() && btnViewMode?.classList.contains('has-video'));
  const waLit = Boolean(dialWaIco?.classList.contains('is-lit'));
  const waCount = dialWaCount && !dialWaCount.hidden ? String(dialWaCount.textContent || '').trim() : '';
  const alarmArmed = Boolean(alarmSettings?.enabled);
  const castActive = Boolean(btnCast?.classList.contains('is-lit'));
  const isLocked = Boolean(radio?.classList.contains('is-locked'));
  const isNoise = Boolean(radio?.classList.contains('is-noise'));
  const isOffline = Boolean(radio?.classList.contains('is-offline'));
  const albumImg = document.getElementById('albumArtImg');
  const albumWrap = document.getElementById('albumArt');
  const albumEl = (albumWrap && !albumWrap.hidden && albumImg && albumImg.complete && albumImg.naturalWidth > 0)
    ? albumImg : null;
  const albumSrc = (albumWrap && !albumWrap.hidden && albumImg)
    ? String(albumImg.getAttribute('src') || '').trim() : '';
  const logoSrc = (stationLogo && !stationLogo.hidden)
    ? String(stationLogo.getAttribute('src') || stationLogo.dataset?.src || '').trim() : '';
  const stationGold = Boolean(document.getElementById('stationName')?.classList.contains('is-gold'));
  const sig01 = clamp(sMeterSmooth, 0, 1);
  return {
    power: Boolean(state.power),
    stopped: Boolean(state.stopped),
    tuneDeg: tuneAngle(),
    tune01,
    signal01: sig01,
    signalDeg: -45.8 + sig01 * 91.6,
    volDeg: -150 + (state.volume / 10) * 300,
    volume01: clamp((Number(state.volume) || 0) / 10, 0, 1),
    tone01: clamp(Number(mini50Tone) || 0, 0, 1),
    chDownPressed: Boolean(btnChDown?.closest?.('.key-well')?.classList?.contains('is-ch-flash') || btnChDown?.closest?.('.key-well')?.classList?.contains('is-pressed')),
    chUpPressed: Boolean(btnChUp?.closest?.('.key-well')?.classList?.contains('is-ch-flash') || btnChUp?.closest?.('.key-well')?.classList?.contains('is-pressed')),
    am: state.band === 'am',
    freqFm: String(document.getElementById('freqFm')?.textContent || '').trim(),
    freqAm: String(document.getElementById('freqAm')?.textContent || '').trim(),
    stereo: Boolean(state.stereo),
    locked: isLocked,
    noise: isNoise,
    offline: isOffline,
    manual: !state.auto,
    preset: Boolean(document.getElementById('btnPreset')?.classList.contains('is-down')),
    stationName: String(document.getElementById('nameSegA')?.textContent || '').trim(),
    stationGold,
    stationLogoSrc: logoSrc,
    artist: String(document.getElementById('artistSegA')?.textContent || '').trim(),
    track: String(document.getElementById('trackSegA')?.textContent || '').trim(),
    albumEl,
    albumSrc,
    modeTag: String(modeTag?.textContent || (isVideo ? 'TV' : 'RADIO')).trim(),
    wxCity: String(document.getElementById('wxCity')?.textContent || '').trim(),
    wxCond: String(document.getElementById('wxCond')?.textContent || '').trim(),
    wxDate: String(document.getElementById('wxDate')?.textContent || '').trim(),
    wxSvg: String(document.getElementById('wxGlyph')?.innerHTML || ''),
    wxHidden: Boolean(document.getElementById('localeWx')?.hidden),
    waLit,
    waCount,
    alarmArmed,
    castActive,
    isVideo,
    hasVideo,
    videoEl,
    videoPaused,
    videoNoSignal,
    videoHasSignal,
    crtHudText,
    specBars,
    specPeaks,
    clockTheme: String(clockThemeId || 'casio'),
    clockDigits: `${hh}${mm}`,
    clockSecs: ss,
    clockMs: now.getMilliseconds(),
    clockColon: colonOn,
    clockDate: String(document.getElementById('digitalClockDate')?.textContent || '').trim(),
    clockCity: String(document.getElementById('digitalClockCity')?.textContent || '').trim(),
    clockTemp: String(document.getElementById('digitalTemp')?.textContent || '').trim(),
    coronaDate: String(document.getElementById('coronaClockDate')?.textContent || '').trim(),
    clockTint: String(radioClockSlot?.dataset?.clockTint || 'cyan')
  };
}

function approachModelForTheme(theme, opts = {}) {
  if (!theme) return '';
  if (radioSkinId === 'sonora' && (theme.approach3d || theme.videoRadio3d || theme.approachModel || theme.approachModelClassic)) {
    return '/img/skins/sonora.glb';
  }
  if (radioSkinId === 'mini50' && theme.approachModelMini50) {
    return theme.approachModelMini50;
  }
  if (radioSkinId !== 'vintage50' && theme.approachModelClassic) {
    return theme.approachModelClassic;
  }
  const nativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
  const usingFull = !opts.forceLite && nativeApp && theme.approachModelFull
    && theme.approachModelFull !== theme.approachModel;
  return usingFull ? theme.approachModelFull : (theme.approachModel || '');
}

function yieldToPaint() {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

async function playSceneApproach3D(theme, opts = {}) {
  /* Salotto 3D: niente JPG dietro. Non toccare tema/sfondo/layout correnti prima di onReady! */
  cancelBootParkedSceneWorld();
  const gen = ++approachGen;
  approachInFlight = true;
  let ready = false;
  let settled = false;
  if (theme.id === 'banco-falegname') {
    try { await warmFalegnameBgMemory(); } catch (e) { /* ignore */ }
    if (gen !== approachGen) return;
  }
  const nativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
  const usingFull = radioSkinId === 'vintage50' && !opts.forceLite && nativeApp && theme.approachModelFull
    && theme.approachModelFull !== theme.approachModel;
  const modelPath = approachModelForTheme(theme, opts);
  const hasWorld = Boolean(theme.approachWorld);
  const useLiveDomFace = skinSupportsLive3dFace(theme);
  /* Tema e radio attuali restano completamente fermi e intatti finché il 3D non è pronto a onReady. */
  await yieldToPaint();
  if (gen !== approachGen) return;
  const finish = (info = null) => {
    if (settled || gen !== approachGen) return;
    settled = true;
    approachInFlight = false;
    window.clearTimeout(giveUp);
    if (!theme?.niche) clearSceneNicheState(radio);
    if (info?.parked && sceneApproach3dHandle) {
      parkWorld3dBgHandle(sceneApproach3dHandle, theme.id);
      sceneApproach3dHandle = null;
      radio?.classList.add('has-world-3d-bg');
      radio?.classList.remove('has-scene-bg', 'is-scene-approaching', 'is-scene-arriving');
      radio?.style.removeProperty('--scene-bg');
      /* Handoff breve, poi SEMPRE layout CSS naturale (come gli altri temi).
         Prima restava il pin del quad 3D → radio spesso più piccola. */
      if (useLiveDomFace) settleClassicFaceAfterApproach();
      else clearClassicLive3dFace();
      if (chassis) {
        chassis.style.transition = 'none';
        chassis.style.opacity = '1';
        chassis.style.filter = 'none';
      }
      if (hasWorld) {
        const parkedHandle = sceneWorldBgHandle;
        window.setTimeout(() => {
          if (sceneWorldBgHandle !== parkedHandle || bgThemeId !== theme.id) return;
          try { captureWorldParkFreeze(parkedHandle); } catch (e) { /* ignore */ }
        }, 150);
      }
      scheduleStableGameplayPose(40);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          try { ensureStableGameplayPose(); } catch (e) { /* ignore */ }
        });
      });
      try { opts.onComplete?.(); } catch (e) { /* ignore */ }
      return;
    }
    clearClassicLive3dFace();
    if (chassis) {
      chassis.style.transition = 'none';
      chassis.style.opacity = '1';
      chassis.style.filter = 'none';
    }
    radio?.classList.remove('is-scene-approaching', 'is-scene-arriving');
    try { sceneApproach3dHandle?.stop?.(); } catch (e) { /* ignore */ }
    sceneApproach3dHandle = null;
    stopSceneApproach({ keepGen: true });
    try { applyV50Zoom(); } catch (e) { /* ignore */ }
    scheduleStableGameplayPose(40);
    try { opts.onComplete?.(); } catch (e) { /* ignore */ }
  };
  const failToStableGameplay = () => {
    if (settled || gen !== approachGen) return;
    clearClassicLive3dFace();
    if (!ready && usingFull) {
      settled = true;
      approachInFlight = false;
      window.clearTimeout(giveUp);
      try { sceneApproach3dHandle?.stop?.(); } catch (e) { /* ignore */ }
      sceneApproach3dHandle = null;
      playSceneApproach3D(theme, { ...opts, forceLite: true });
      return;
    }
    if (ready || settled) return;
    settled = true;
    approachInFlight = false;
    window.clearTimeout(giveUp);
    try { sceneApproach3dHandle?.stop?.(); } catch (e) { /* ignore */ }
    sceneApproach3dHandle = null;
    stopSceneApproach({ keepDom: false, keepGen: true });
    syncThemeStateOnRadio(theme, { keepLiveFace: false });
    revealBootWorldChassis();
    /* Mai fallback alle JPG “vuoto” senza radio: vai subito al gameplay stabile. */
    applyStableApproachBridge(theme);
    if (theme.approachWorld) {
      try { bootParkedSceneWorld({ keepChassisVisible: true }); } catch (e) { /* ignore */ }
    }
    try { opts.onComplete?.(); } catch (e) { /* ignore */ }
  };
  const failToPhotos = failToStableGameplay;
  const giveUp = window.setTimeout(() => {
    failToPhotos();
  }, usingFull ? 45000 : 20000);
  try {
    const mod = await import(`./scene-approach-3d.js?v=${APP_VERSION}`);
    if (gen !== approachGen || settled || ready) return;
    const v = `?v=${APP_VERSION}`;
    const handle = mod.playApproach3D({
      modelUrl: `${modelPath}${v}`,
      worldUrl: theme.approachWorld ? `${theme.approachWorld}${v}` : '',
      roomEmptyUrl: theme.approachRoomEmpty ? `${theme.approachRoomEmpty}${v}` : '',
      roomHqUrl: theme.id === 'banco-falegname' ? falegBgUrl('hq') : '',
      roomDetailUrl: theme.id === 'banco-falegname' ? falegBgUrl('detail') : '',
      roomWallUrl: theme.approachRoomWall ? `${theme.approachRoomWall}${v}` : '',
      targetEl: chassis,
      durationMs: 5200,
      pose: theme.id === 'banco-falegname' ? null : readApproach3dPose(theme.id),
      preset: theme.approachPreset || 'soggiorno',
      photoAspect: theme.approachPhotoAspect || 0,
      finish: classicTextureMode(),
      getFace: readGameplayFaceState,
      liveDomFace: useLiveDomFace,
      onFaceQuad: useLiveDomFace ? (q) => {
        if (gen !== approachGen || settled) return;
        applyClassicLive3dQuad(q);
      } : null,
      onReady: () => {
        if (gen !== approachGen || settled) {
          try { handle?.stop?.(); } catch (e) { /* ignore */ }
          return;
        }
        ready = true;
        window.clearTimeout(giveUp);
        const prevWorld = sceneWorldBgHandle;
        /* Passaggio ATOMICO dal tema precedente all'animazione 3D già renderizzata:
           prima di questo istante il vecchio tema non è stato alterato, ora si accende il 3D pulito. */
        if (theme.preferSkin && theme.preferSkin !== radioSkinId) {
          try { selectRadioSkin(theme.preferSkin, { silent: true, keepSettings: true, light: true }); } catch (e) { /* ignore */ }
        }
        syncThemeStateOnRadio(theme, { keepLiveFace: true });
        if (!theme?.niche) clearSceneNicheState(radio);
        radio?.classList.remove('is-fit-fullscreen', 'is-boot-world-pending');
        radio?.classList.add('is-scene-approaching');
        if (useLiveDomFace) {
          /* Sgancio pin/nicchia + misura naturale + recalibrate + quad live nello stesso tick. */
          try {
            releaseClassicPortraitStereo();
            clearClassicLive3dFace();
            void chassis?.offsetWidth;
            classicLive3dRef = measureClassicLive3dRef();
            handle?.recalibrate?.();
          } catch (e) { /* ignore */ }
          const q = handle?.getFaceScreenQuad?.();
          if (q) applyClassicLive3dQuad({ ...q, parked: false });
          if ((hasWorld || theme.id === 'banco-falegname') && radio) {
            radio.classList.add('has-world-3d-bg');
            radio.classList.remove('has-scene-bg');
            radio.style.removeProperty('--scene-bg');
          }
          /* Vecchio canvas solo al frame dopo: il nuovo approach è già a schermo. */
          window.requestAnimationFrame(() => {
            if (prevWorld && prevWorld !== sceneApproach3dHandle && prevWorld !== handle) {
              try { prevWorld.stop?.(); } catch (e) { /* ignore */ }
            }
            if (sceneWorldBgHandle === prevWorld) parkWorld3dBgHandle(null, '');
          });
        } else {
          beginSceneApproachHideRadio(true);
          if ((hasWorld || theme.id === 'banco-falegname') && radio) {
            radio.classList.add('has-world-3d-bg');
            radio.classList.remove('has-scene-bg');
            radio.style.removeProperty('--scene-bg');
          }
          window.requestAnimationFrame(() => {
            if (prevWorld && prevWorld !== sceneApproach3dHandle && prevWorld !== handle) {
              try { prevWorld.stop?.(); } catch (e) { /* ignore */ }
            }
            if (sceneWorldBgHandle === prevWorld) parkWorld3dBgHandle(null, '');
          });
        }
      },
      onArrive: async (info) => {
        if (gen !== approachGen || settled) return;
        /* Falegname live: tieni ancora il quad fino a onDone/finish (handoff CSS lì, atomico). */
        if (info?.liveDomFace && info?.parked && !hasWorld) {
          if (info?.freezeFrame) {
            try { writeFalegFreezeSaved(info.freezeFrame); } catch (e) { /* ignore */ }
          }
          radio?.classList.remove('is-scene-approaching');
          radio?.classList.add('is-scene-arriving');
          return;
        }
        /* Falegname non-live: prima HQ in RAM + framing, poi rivela (niente ricarica ritaglio). */
        if (!hasWorld && theme.id === 'banco-falegname' && info?.freezeFrame) {
          try { await applyFalegFreezeFrame(info.freezeFrame); } catch (e) { /* ignore */ }
        }
        if (gen !== approachGen || settled) return;
        if (info?.liveDomFace && hasWorld) {
          radio?.classList.remove('is-scene-approaching');
          radio?.classList.add('is-scene-arriving');
          return;
        }
        if (useLiveDomFace) clearClassicLive3dFace();
        revealOfficialRadioFromApproach(true);
      },
      onDone: (info) => {
        if (gen !== approachGen) {
          try { handle?.stop?.(); } catch (e) { /* ignore */ }
          return;
        }
        finish(info || null);
      },
      onFail: () => {
        if (gen !== approachGen) {
          try { handle?.stop?.(); } catch (e) { /* ignore */ }
          return;
        }
        worldGpuCooldownUntil = performance.now() + 20000;
        /* WebGL perso a schermo off / standby: non lasciare marrone trasparente */
        if (radio?.classList.contains('has-world-3d-bg') || sceneWorldBgHandle) {
          approachInFlight = false;
          stopWorld3dBg({ keepLiveFace: true });
          sceneApproach3dHandle = null;
          try { ensureSceneBgAfterResume(); } catch (e) {
            try { applyStableApproachBridge(theme); } catch (err) { /* ignore */ }
          }
          return;
        }
        if (ready) finish();
        else failToPhotos();
      }
    });
    if (gen !== approachGen || settled) {
      try { handle?.stop?.(); } catch (e) { /* ignore */ }
      return;
    }
    sceneApproach3dHandle = handle;
  } catch (e) {
    failToPhotos();
  }
}

function playSceneApproachPhotos(theme, opts = {}) {
  const farUrl = `${theme.approachFar || theme.image}`;
  const nearUrl = `${theme.approachNear || theme.image}`;
  [farUrl, nearUrl].forEach((url) => {
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
    } catch (e) { /* ignore */ }
  });

  const root = ensureSceneApproachEl();
  const far = root.querySelector('.scene-approach-layer.is-far');
  const near = root.querySelector('.scene-approach-layer.is-near');
  if (far) far.style.backgroundImage = `url("${farUrl}")`;
  if (near) near.style.backgroundImage = `url("${nearUrl}")`;

  beginSceneApproachHideRadio();
  root.classList.remove('is-run', 'is-mid', 'is-end');
  void root.offsetWidth;
  requestAnimationFrame(() => {
    root.classList.add('is-run');
    sceneApproachMidTimer = window.setTimeout(() => {
      root.classList.add('is-mid');
    }, 1680);
  });

  sceneApproachTimer = window.setTimeout(() => {
    root.classList.add('is-end');
    revealOfficialRadioFromApproach();
    sceneApproachTimer = window.setTimeout(() => {
      stopSceneApproach();
      radio?.classList.remove('is-scene-arriving');
      try { opts.onComplete?.(); } catch (e) { /* ignore */ }
    }, 1000);
  }, 3800);
}

function playSceneApproach(theme, opts = {}) {
  if (!radio || (!theme?.approach && !theme?.clickZoom)) return;
  if (opts.fromAuto && isMonitorSettingsOpen()) {
    try { opts.onComplete?.(); } catch (e) { /* ignore */ }
    return;
  }
  clearPoseNicheLock();
  sceneApproachArmedAt = performance.now();
  /* Dal telecomando le impostazioni restano sul telefono: sulla radio si nascondono solo in vista. */
  try {
    if (isMonitorSettingsOpen()) {
      if (settingsMirror.active) radio?.classList.add('is-settings-offscreen');
      else openMonitorSettings(false);
    }
  } catch (e) { /* ignore */ }

  if (theme.approachVideo && theme.videoBg) {
    playSceneApproachVideo(theme, opts);
    return;
  }

  if (theme.clickZoom && theme.image) {
    /* In animazione (carosello o timer): parte zoommato in primo piano e poi torna lentamente alla posizione distante. */
    if (!opts.fromCarousel && videoCamLoop.active && videoCamLoop.themeId === theme.id && videoCamLoop.p < 0.5) {
      /* Già su questo scaffale distante: zoom fluido avanti -> sosta -> ritorno lento indietro. */
      videoCamLoop.onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
      videoCamLoop.completedOnce = false;
      triggerVideoFastZoomToNear();
    } else {
      playSceneApproachClickZoom(theme, opts);
    }
    return;
  }

  /* Animazione 3D: NON cambiare tema, sfondo, nicchia o visibilità radio prima che il 3D
     abbia renderizzato il 1° frame (onReady). Così parte direttamente l'animazione per com'è! */
  if (theme.approach3d && theme.approachModel) {
    window.clearTimeout(sceneApproachTimer);
    window.clearTimeout(sceneApproachMidTimer);
    sceneApproachTimer = 0;
    sceneApproachMidTimer = 0;
    try { sceneApproach3dHandle?.stop?.(); } catch (e) { /* ignore */ }
    sceneApproach3dHandle = null;
    playSceneApproach3D(theme, opts);
    return;
  }

  /* Senza 3D: niente carrellata su JPG vuote — vai al gameplay stabile con radio. */
  syncThemeStateOnRadio(theme, { keepLiveFace: false });
  stopSceneApproach({ keepDom: false, keepHidden: false, keepChassisPin: false });
  if (theme.preferSkin && theme.preferSkin !== radioSkinId) {
    try { selectRadioSkin(theme.preferSkin, { silent: true, keepSettings: true }); } catch (e) { /* ignore */ }
  }
  revealBootWorldChassis();
  applyStableApproachBridge(theme);
  if (theme.approachWorld) {
    try { bootParkedSceneWorld({ keepChassisVisible: true }); } catch (e) { /* ignore */ }
  }
  try { opts.onComplete?.(); } catch (e) { /* ignore */ }
}

function selectBgTheme(id, opts = {}) {
  if (id && BG_THEMES.some((t) => t.id === id) && !bgThemeSelectable(id)) return;
  clearPoseNicheLock();
  /* Cambio manuale di tema: interrompi eventuale carosello automatico in corso senza riportare alla home. */
  if (bgAnimCarouselRunning || bgAnimCarouselTimer || bgAnimApproachFinish) {
    bgAnimCarouselHomeId = null;
    try { abortBgAnimCarousel(); } catch (e) { /* ignore */ }
  }
  const next = resolveBgThemeIdForSkin(id);
  const theme = BG_THEMES.find((t) => t.id === next);
  const skipApproach = Boolean(opts.skipApproach);
  bgThemeId = next;
  persistBgThemeId();
  try { discardVintageWarm(); } catch (e) { /* ignore */ }
  /* Telecomando girato sulle impostazioni: la radio mostra lo sfondo, il telefono tiene il pannello. */
  try {
    if (settingsMirror.active && isMonitorSettingsOpen()) radio?.classList.add('is-settings-offscreen');
  } catch (e) { /* ignore */ }
  if (!theme?.approach || skipApproach) {
    cancelBootParkedSceneWorld();
    /* Skip-approach (swipe temi): SEMPRE spegni il world precedente.
       Altrimenti il salone 3D vuoto di soggiorno resta a schermo sotto banco/scaffali. */
    stopSceneApproach({ killWorldBg: true });
    applySceneBg();
    paintBgThemeList();
    scheduleRemoteState();
    if (!opts.silent) flash(next ? (theme?.name || 'SFONDO') : 'SFONDO OFF', true);
    syncBgAnimationSchedule({ reset: true });
    if (theme?.approach && skipApproach) {
      try { preloadApproach3DAssets(); } catch (e) { /* ignore */ }
      if (theme.approachWorld) {
        try { bootParkedSceneWorld({ keepChassisVisible: true }); } catch (e) { /* ignore */ }
      } else if (theme.id === 'banco-falegname') {
        try { applyFalegGameplayBg(); } catch (e) { /* ignore */ }
      }
    }
    return;
  }
  /* Tema con animazione: NON cambiare visivamente il tema prima che parta il 3D (onReady)! */
  paintBgThemeList();
  scheduleRemoteState();
  if (!opts.silent) flash(next ? (theme?.name || 'SFONDO') : 'SFONDO OFF', true);
  syncBgAnimationSchedule({ reset: true });
  if (theme.approachWorld || theme.approachModel) {
    try { preloadApproach3DAssets(); } catch (e) { /* ignore */ }
  }
  playSceneApproach(theme);
}

let approach3dPreloaded = false;
function preloadApproach3DAssets() {
  /* iPhone: non decodificare tutti i GLB in anticipo. Il salotto da solo è ~23 MB
     e, sommato agli altri modelli, Safari rallenta tutta l’app. */
  if (isIOS) return;
  if (approach3dPreloaded) return;
  approach3dPreloaded = true;
  try { warmFalegnameBgMemory(); } catch (e) { /* ignore */ }
  const themes = BG_THEMES.filter((t) => t.approach3d && t.approachModel);
  if (!themes.length) return;
  const v = `?v=${APP_VERSION}`;
  const urls = new Set();
  themes.forEach((theme) => {
    [theme.approachRoomEmpty, theme.approachRoomWall, theme.approachNear].forEach((u) => {
      if (u) urls.add(u);
    });
  });
  urls.add('/img/bg/banco-falegname-hq.jpg');
  urls.add('/img/bg/banco-falegname-detail-hd.jpg');
  urls.forEach((u) => {
    try { fetch(`${u}${v}`, { credentials: 'same-origin' }).catch(() => {}); } catch (e) { /* ignore */ }
  });
  import(`./scene-approach-3d.js?v=${APP_VERSION}`)
    .then((m) => {
      const nativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
      const models = new Set();
      themes.forEach((t) => {
        const curModel = approachModelForTheme(t);
        if (curModel) models.add(curModel);
        const v50Model = (nativeApp && t.approachModelFull) || t.approachModel;
        if (v50Model) models.add(v50Model);
        if (t.approachModelClassic) models.add(t.approachModelClassic);
        if (t.approachModelMini50) models.add(t.approachModelMini50);
        /* Soggiorno: precache anche la stanza, altrimenti resta fermo in attesa del GLB. */
        if (t.approachWorld) models.add(t.approachWorld);
      });
      models.forEach((u) => m.preloadModel3D?.(`${u}${v}`));
    })
    .catch(() => {});
}

function openBgPane(on, opts = {}) {
  const pane = document.getElementById('monitorBgPane');
  if (!pane) return;
  if (on) {
    paintBgThemeList();
    preloadApproach3DAssets();
    showSettingsPage('bg', { dir: opts.dir || 'forward', instant: opts.instant });
  } else {
    showSettingsPage('home', { dir: opts.dir || 'back', instant: opts.instant });
  }
  scheduleRemoteState();
}

function readRadioSkinId() {
  /* Al momento: avvio sempre Classic 70/80 (ignora eventuali skin salvate) */
  try { localStorage.setItem(RADIO_SKIN_KEY, ''); } catch (e) { /* ignore */ }
  return '';
}

/* ——— Vintage 50: ritocco faccia (disabilitato momentaneamente) ——— */
const V50_FACE_EDIT_ENABLED = false;
const V50_PAINT_KEY = 'mytuner-v50-paint-v2';
const v50Paint = document.getElementById('v50Paint');
const btnFaceEdit = document.getElementById('btnFaceEdit');
const v50EditBar = document.getElementById('v50EditBar');
const v50EditUndo = document.getElementById('v50EditUndo');
const v50ColorSwatch = document.getElementById('v50ColorSwatch');
const v50EditDone = document.getElementById('v50EditDone');
let v50EditOn = false;
let v50Color = 'rgb(196, 165, 116)';
let v50Drawing = false; /* true solo dopo un piccolo drag */
let v50StrokeActive = false;
let v50Moved = false;
let v50Last = null;
let v50DownPt = null;
let v50Zoom = 1;
let v50PanX = 0;
let v50PanY = 0;
let v50Pinch = null;
let v50FaceImg = null;
let v50FaceReady = false;
let v50SaveTimer = 0;
let v50UndoStack = [];
const V50_UNDO_MAX = 40;
const v50PaintCtx = v50Paint?.getContext?.('2d', { willReadFrequently: true }) || null;
const v50SampleCanvas = document.createElement('canvas');
const v50SampleCtx = v50SampleCanvas.getContext('2d', { willReadFrequently: true });

function loadV50FaceImage() {
  if (v50FaceImg) return;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    v50FaceImg = img;
    v50FaceReady = true;
  };
  img.onerror = () => { v50FaceReady = false; };
  img.src = `img/skins/vintage-50-face.jpg?v=${APP_VERSION}`;
}

function syncV50UndoBtn() {
  if (!v50EditUndo) return;
  v50EditUndo.disabled = v50UndoStack.length === 0;
}

function pushV50Undo() {
  if (!v50Paint || !v50PaintCtx) return;
  try {
    const snap = v50PaintCtx.getImageData(0, 0, v50Paint.width, v50Paint.height);
    v50UndoStack.push(snap);
    if (v50UndoStack.length > V50_UNDO_MAX) v50UndoStack.shift();
  } catch (e) { /* ignore */ }
  syncV50UndoBtn();
}

function undoV50Paint() {
  if (!v50Paint || !v50PaintCtx || !v50UndoStack.length) return;
  const snap = v50UndoStack.pop();
  v50PaintCtx.setTransform(1, 0, 0, 1, 0, 0);
  v50PaintCtx.putImageData(snap, 0, 0);
  persistV50Paint();
  syncV50UndoBtn();
  flash('UNDO', true);
}

function syncV50PaintSize() {
  if (!v50Paint || !chassis) return;
  const w = Math.max(1, Math.round(chassis.clientWidth * (window.devicePixelRatio || 1)));
  const h = Math.max(1, Math.round(chassis.clientHeight * (window.devicePixelRatio || 1)));
  if (v50Paint.width !== w || v50Paint.height !== h) {
    const prev = document.createElement('canvas');
    prev.width = v50Paint.width;
    prev.height = v50Paint.height;
    try { prev.getContext('2d').drawImage(v50Paint, 0, 0); } catch (e) { /* ignore */ }
    v50Paint.width = w;
    v50Paint.height = h;
    v50UndoStack = [];
    syncV50UndoBtn();
    if (v50PaintCtx && prev.width && prev.height) {
      v50PaintCtx.setTransform(1, 0, 0, 1, 0, 0);
      v50PaintCtx.clearRect(0, 0, w, h);
      v50PaintCtx.drawImage(prev, 0, 0, w, h);
    }
  }
  applyV50Zoom();
}

function applyV50Zoom() {
  if (!chassis || classicLive3dActive) return;
  if (videoCamLoop.active && videoCamLoop.themeId === bgThemeId && videoCamLoop.p < 0.999) return;
  if (!v50EditOn || radioSkinId !== 'vintage50') {
    chassis.style.transform = '';
    return;
  }
  chassis.style.transform = `translate(${v50PanX}px, ${v50PanY}px) scale(${v50Zoom})`;
}

function persistV50Paint() {
  if (!v50Paint) return;
  window.clearTimeout(v50SaveTimer);
  v50SaveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(V50_PAINT_KEY, v50Paint.toDataURL('image/png'));
    } catch (e) { /* ignore */ }
  }, 280);
}

function restoreV50Paint() {
  if (!v50Paint || !v50PaintCtx) return;
  let url = '';
  try { url = localStorage.getItem(V50_PAINT_KEY) || ''; } catch (e) { /* ignore */ }
  if (!url) return;
  const img = new Image();
  img.onload = () => {
    syncV50PaintSize();
    v50PaintCtx.setTransform(1, 0, 0, 1, 0, 0);
    v50PaintCtx.clearRect(0, 0, v50Paint.width, v50Paint.height);
    v50PaintCtx.drawImage(img, 0, 0, v50Paint.width, v50Paint.height);
  };
  img.src = url;
}

function wipeV50Paint() {
  if (v50Paint && v50PaintCtx) {
    v50PaintCtx.setTransform(1, 0, 0, 1, 0, 0);
    v50PaintCtx.clearRect(0, 0, v50Paint.width, v50Paint.height);
  }
  v50UndoStack = [];
  try { localStorage.removeItem(V50_PAINT_KEY); } catch (e) { /* ignore */ }
  try { localStorage.removeItem('mytuner-v50-paint-v1'); } catch (e) { /* ignore */ }
  syncV50UndoBtn();
}

function setFaceEditMode(on) {
  if (!V50_FACE_EDIT_ENABLED) on = false;
  v50EditOn = Boolean(on) && radioSkinId === 'vintage50';
  radio?.classList.toggle('is-face-edit', v50EditOn);
  btnFaceEdit?.classList.toggle('is-on', v50EditOn);
  btnFaceEdit?.setAttribute('aria-pressed', String(v50EditOn));
  if (v50EditBar) v50EditBar.hidden = !v50EditOn;
  if (!v50EditOn) {
    v50Drawing = false;
    v50StrokeActive = false;
    v50Moved = false;
    v50Last = null;
    v50DownPt = null;
    v50Pinch = null;
    v50Zoom = 1;
    v50PanX = 0;
    v50PanY = 0;
    applyV50Zoom();
    return;
  }
  loadV50FaceImage();
  syncV50PaintSize();
  syncV50UndoBtn();
  if (v50ColorSwatch) v50ColorSwatch.style.background = v50Color;
}

function v50CanvasPoint(clientX, clientY) {
  if (!v50Paint) return null;
  const rect = v50Paint.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  return {
    x: ((clientX - rect.left) / rect.width) * v50Paint.width,
    y: ((clientY - rect.top) / rect.height) * v50Paint.height
  };
}

function sampleV50Color(clientX, clientY) {
  const pt = v50CanvasPoint(clientX, clientY);
  if (!pt || !v50Paint || !v50PaintCtx) return v50Color;
  const x = Math.max(0, Math.min(v50Paint.width - 1, Math.round(pt.x)));
  const y = Math.max(0, Math.min(v50Paint.height - 1, Math.round(pt.y)));
  /* 1) ritocco sopra, se presente */
  try {
    const p = v50PaintCtx.getImageData(x, y, 1, 1).data;
    if (p[3] > 12) return `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
  } catch (e) { /* ignore */ }
  /* 2) pixel esatto della foto (stesso stretch 100%×100% del chassis) */
  if (v50FaceReady && v50FaceImg && v50SampleCtx) {
    const fx = Math.max(0, Math.min(v50FaceImg.naturalWidth - 1, Math.floor((x / v50Paint.width) * v50FaceImg.naturalWidth)));
    const fy = Math.max(0, Math.min(v50FaceImg.naturalHeight - 1, Math.floor((y / v50Paint.height) * v50FaceImg.naturalHeight)));
    if (v50SampleCanvas.width !== 1 || v50SampleCanvas.height !== 1) {
      v50SampleCanvas.width = 1;
      v50SampleCanvas.height = 1;
    }
    v50SampleCtx.setTransform(1, 0, 0, 1, 0, 0);
    v50SampleCtx.clearRect(0, 0, 1, 1);
    v50SampleCtx.drawImage(v50FaceImg, fx, fy, 1, 1, 0, 0, 1, 1);
    const d = v50SampleCtx.getImageData(0, 0, 1, 1).data;
    if (d[3] >= 8) return `rgb(${d[0]}, ${d[1]}, ${d[2]})`;
  }
  return v50Color;
}

function v50BrushRadius() {
  return Math.max(2.5, Math.min(v50Paint?.width || 800, v50Paint?.height || 400) * 0.011);
}

function paintV50Stroke(from, to) {
  if (!v50PaintCtx || !to) return;
  const r = v50BrushRadius();
  v50PaintCtx.save();
  v50PaintCtx.globalCompositeOperation = 'source-over';
  v50PaintCtx.lineCap = 'round';
  v50PaintCtx.lineJoin = 'round';
  v50PaintCtx.lineWidth = r * 2;
  v50PaintCtx.strokeStyle = v50Color;
  v50PaintCtx.beginPath();
  if (from) v50PaintCtx.moveTo(from.x, from.y);
  else v50PaintCtx.moveTo(to.x, to.y);
  v50PaintCtx.lineTo(to.x, to.y);
  v50PaintCtx.stroke();
  v50PaintCtx.restore();
}

function onV50PaintPointerDown(event) {
  if (!v50EditOn || !v50Paint) return;
  if (event.target.closest?.('.v50-edit-bar, .face-edit-btn, .settings-btn')) return;
  event.preventDefault();
  event.stopPropagation();
  v50Paint.setPointerCapture?.(event.pointerId);
  const pt = v50CanvasPoint(event.clientX, event.clientY);
  if (!pt) return;
  /* Tap: solo campiona colore esatto. Drag: disegna. */
  v50Color = sampleV50Color(event.clientX, event.clientY);
  if (v50ColorSwatch) v50ColorSwatch.style.background = v50Color;
  v50StrokeActive = true;
  v50Drawing = false;
  v50Moved = false;
  v50DownPt = pt;
  v50Last = pt;
}

function onV50PaintPointerMove(event) {
  if (!v50StrokeActive) return;
  event.preventDefault();
  const pt = v50CanvasPoint(event.clientX, event.clientY);
  if (!pt || !v50DownPt) return;
  const dx = pt.x - v50DownPt.x;
  const dy = pt.y - v50DownPt.y;
  const dist = Math.hypot(dx, dy);
  if (!v50Drawing && dist < 3.5) return;
  if (!v50Drawing) {
    v50Drawing = true;
    v50Moved = true;
    pushV50Undo();
    paintV50Stroke(null, v50DownPt);
  }
  paintV50Stroke(v50Last, pt);
  v50Last = pt;
}

function onV50PaintPointerUp(event) {
  if (!v50StrokeActive) return;
  v50StrokeActive = false;
  if (v50Drawing) persistV50Paint();
  v50Drawing = false;
  v50Moved = false;
  v50Last = null;
  v50DownPt = null;
  try { v50Paint?.releasePointerCapture?.(event.pointerId); } catch (e) { /* ignore */ }
}

function onV50Wheel(event) {
  if (!v50EditOn || radioSkinId !== 'vintage50') return;
  if (event.target.closest?.('.v50-edit-bar')) return;
  if (!event.target.closest?.('.chassis, #radio')) return;
  event.preventDefault();
  v50Zoom = clamp(v50Zoom * (event.deltaY < 0 ? 1.08 : 0.92), 1, 3.2);
  if (v50Zoom <= 1.02) {
    v50Zoom = 1;
    v50PanX = 0;
    v50PanY = 0;
  }
  applyV50Zoom();
}

function onV50TouchStart(event) {
  if (!v50EditOn || event.touches.length !== 2) return;
  if (event.target.closest?.('.v50-edit-bar')) return;
  const [a, b] = event.touches;
  v50Pinch = {
    dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    zoom: v50Zoom,
    panX: v50PanX,
    panY: v50PanY,
    midX: (a.clientX + b.clientX) / 2,
    midY: (a.clientY + b.clientY) / 2
  };
  v50StrokeActive = false;
  v50Drawing = false;
}

function onV50TouchMove(event) {
  if (!v50EditOn || !v50Pinch || event.touches.length !== 2) return;
  event.preventDefault();
  const [a, b] = event.touches;
  const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  const midX = (a.clientX + b.clientX) / 2;
  const midY = (a.clientY + b.clientY) / 2;
  v50Zoom = clamp(v50Pinch.zoom * (dist / Math.max(1, v50Pinch.dist)), 1, 3.2);
  v50PanX = v50Pinch.panX + (midX - v50Pinch.midX);
  v50PanY = v50Pinch.panY + (midY - v50Pinch.midY);
  if (v50Zoom <= 1.02) {
    v50Zoom = 1;
    v50PanX = 0;
    v50PanY = 0;
  }
  applyV50Zoom();
}

function onV50TouchEnd(event) {
  if (!v50Pinch) return;
  if (event.touches && event.touches.length >= 2) return;
  v50Pinch = null;
}

btnFaceEdit?.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  if (!V50_FACE_EDIT_ENABLED || radioSkinId !== 'vintage50') return;
  setFaceEditMode(!v50EditOn);
  flash(v50EditOn ? 'MODIFICA ON' : 'MODIFICA OFF', true);
});
v50EditDone?.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  event.stopPropagation();
});
v50EditDone?.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  setFaceEditMode(false);
  flash('MODIFICA OFF', true);
});
v50EditUndo?.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  event.stopPropagation();
});
v50EditUndo?.addEventListener('click', (event) => {
  event.preventDefault();
  event.stopPropagation();
  undoV50Paint();
});
v50EditBar?.addEventListener('pointerdown', (event) => {
  event.stopPropagation();
});
v50Paint?.addEventListener('pointerdown', onV50PaintPointerDown);
v50Paint?.addEventListener('pointermove', onV50PaintPointerMove);
v50Paint?.addEventListener('pointerup', onV50PaintPointerUp);
v50Paint?.addEventListener('pointercancel', onV50PaintPointerUp);
window.addEventListener('wheel', onV50Wheel, { passive: false });
radio?.addEventListener('touchstart', onV50TouchStart, { passive: true });
radio?.addEventListener('touchmove', onV50TouchMove, { passive: false });
radio?.addEventListener('touchend', onV50TouchEnd, { passive: true });
window.addEventListener('resize', () => {
  if (radioSkinId === 'vintage50') syncV50PaintSize();
});
/* Modifica faccia spenta: scarta ritocchi e non ripristinarli */
wipeV50Paint();
setFaceEditMode(false);
if (btnFaceEdit) btnFaceEdit.hidden = true;
if (v50EditBar) v50EditBar.hidden = true;

/** Allinea subito facciata/metalli del chassis live alla skin (niente frame sbagliato sotto il ghost). */
function applyLiveChassisFace(skinId = radioSkinId) {
  if (!chassis) return;
  const metalBits = chassis.querySelectorAll('.metal, .sheen, .vignette, .bezel-lip, .speaker-grille');
  if (skinId === 'mini50') {
    chassis.style.setProperty('background-color', 'transparent', 'important');
    chassis.style.setProperty('background-image', 'url("/img/skins/mini50-face.webp?v=488")', 'important');
    chassis.style.setProperty('background-size', '100% 100%', 'important');
    chassis.style.setProperty('background-position', 'center', 'important');
    chassis.style.setProperty('background-repeat', 'no-repeat', 'important');
    metalBits.forEach((el) => el.style.setProperty('display', 'none', 'important'));
  } else if (skinId === 'vintage50') {
    chassis.style.setProperty('background-color', '#140e0a', 'important');
    chassis.style.setProperty('background-image', `url("${V50_FACE_SLIDE_URL}")`, 'important');
    chassis.style.setProperty('background-size', '100% 100%', 'important');
    chassis.style.setProperty('background-position', 'center', 'important');
    chassis.style.setProperty('background-repeat', 'no-repeat', 'important');
    metalBits.forEach((el) => el.style.setProperty('display', 'none', 'important'));
  } else if (skinId === 'sonora') {
    chassis.style.setProperty('background-color', 'transparent', 'important');
    chassis.style.setProperty('background-image', 'url("/img/skins/sonora-face.png?v=731")', 'important');
    chassis.style.setProperty('background-size', '100% 100%', 'important');
    chassis.style.setProperty('background-position', 'center', 'important');
    chassis.style.setProperty('background-repeat', 'no-repeat', 'important');
    metalBits.forEach((el) => el.style.setProperty('display', 'none', 'important'));
  } else {
    chassis.style.removeProperty('background-color');
    chassis.style.removeProperty('background-image');
    chassis.style.removeProperty('background-size');
    chassis.style.removeProperty('background-position');
    chassis.style.removeProperty('background-repeat');
    metalBits.forEach((el) => el.style.removeProperty('display'));
  }
}

function classicTextureMode() {
  return radioSkinId === '' && classicTexture === 'wood' ? 'wood' : 'black';
}

function paintTextureList() {
  document.querySelectorAll('#monitorTexturePane [data-texture]').forEach((btn) => {
    const on = (btn.dataset.texture || '') === classicTexture;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}

function applyClassicTexture() {
  const wood = classicTextureMode() === 'wood';
  radio?.classList.toggle('texture-wood', wood);
  const mode = wood ? 'wood' : 'black';
  const btn = document.getElementById('btnTextureSettings');
  if (btn) btn.hidden = radioSkinId !== '';
  paintTextureList();
  const push = (handle) => { try { handle?.setFinish?.(mode); } catch (e) { /* ignore */ } };
  push(sceneApproach3dHandle);
  push(sceneWorldBgHandle);
  push(videoRadio3dHandle);
  try { classicFinishExtra(mode); } catch (e) { /* ignore */ }
}

function setClassicTexture(mode) {
  if (radioSkinId !== '') return;
  classicTexture = mode === 'wood' ? 'wood' : 'black';
  try { localStorage.setItem(CLASSIC_TEXTURE_KEY, classicTexture); } catch (e) { /* ignore */ }
  applyClassicTexture();
  flash(classicTexture === 'wood' ? 'MARRONE' : 'METAL BLACK', true);
}

function openTexturePane(on, opts = {}) {
  if (radioSkinId !== '') return;
  if (on) {
    applyClassicTexture();
    showSettingsPage('texture', { dir: opts.dir || 'forward', instant: opts.instant });
    paintSettingsFocus();
  } else {
    showSettingsPage('home2', { dir: opts.dir || 'back', instant: opts.instant });
    paintSettingsFocus();
  }
  scheduleRemoteState();
}

let sonoraBound = false;

function sonoraInfo() {
  const spec = bandSpec();
  const freq = currentFreq();
  const span = spec.max - spec.min || 1;
  const p = clamp((freq - spec.min) / span, 0, 1);
  const freqText = state.band === 'fm'
    ? `FM  ${freq.toFixed(1)} MHz`
    : `AM  ${Math.round(freq)} kHz`;
  let line2 = '';
  if (state.power) {
    const track = [currentTrackArtist, currentTrackTitle].filter(Boolean).join(' · ');
    const name = state.locked?.name || '';
    if (state.stopped) line2 = 'PAUSA';
    else if (track) line2 = track;
    else if (name) line2 = name;
    else line2 = 'IN ONDA';
  }
  return { power: state.power, stopped: state.stopped, volume: state.volume, p, freqText, line2 };
}

function sonoraApi() {
  return {
    getInfo: sonoraInfo,
    onTuneDelta(delta) {
      remoteTuneLeave = null;
      const spec = bandSpec();
      const full = (300 * Math.PI) / 180;
      setFreq(currentFreq() + (delta / full) * (spec.max - spec.min) * 0.16, { drag: true });
    },
    onTuneEnd() {
      remoteTuneLeave = null;
      settleTune();
    },
    onVolumeDelta(delta) {
      const before = state.volume;
      const full = (300 * Math.PI) / 180;
      state.volume = clamp(before + (delta / full) * 10, 0, 10);
      if (state.volume === before) return;
      paintVolume({ animate: false });
      if (videoAudioLatched) setStationVideoGain();
      if (castUi.casting) {
        muteTabletAudio(true);
        setCastVolume(state.volume / 10);
      } else if (iosBgHandoff) {
        audio.volume = clamp(state.volume / 10, 0, 1);
      } else if (!videoAudioLatched) {
        engine.setVolume(state.volume / 10);
      }
    },
    onVolumeEnd() { persistFace(); },
    onKey(role) {
      playKeyClick();
      if (role === 'power') setPower(!state.power);
      else if (!state.power) return;
      else if (role === 'play') toggleStop();
      else if (role === 'band') setBand(state.band === 'fm' ? 'am' : 'fm');
      else if (role === 'prev') stepStation(-1);
      else if (role === 'next') stepStation(1);
    }
  };
}

function paintSonoraFace() {
  const root = document.getElementById('sonoraUi');
  if (!root || radioSkinId !== 'sonora') return;
  const info = sonoraInfo();
  const freq = document.getElementById('sonoraFreq');
  const status = document.getElementById('sonoraStatus');
  const needle = document.getElementById('sonoraNeedle');
  const volImg = document.querySelector('#sonoraVol img');
  const tuneImg = document.querySelector('#sonoraTune img');
  root.classList.toggle('is-on', info.power);
  if (freq) freq.textContent = info.power ? info.freqText : '';
  if (status) status.textContent = info.power ? info.line2 : '';
  if (needle) needle.style.transform = `rotate(${-56 + info.p * 112}deg)`;
  if (volImg) volImg.style.transform = `rotate(${volumeAngleForSkin('sonora')}deg)`;
  if (tuneImg) tuneImg.style.transform = `rotate(${tuneAngleForSkin('sonora')}deg)`;
  const vol = document.getElementById('sonoraVol');
  if (vol) vol.setAttribute('aria-valuenow', state.volume.toFixed(1));
}

function bindSonoraKnob(el, onDelta, onEnd) {
  if (!el) return;
  let last = 0;
  let pid = null;
  const ang = (e) => {
    const r = el.getBoundingClientRect();
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.button != null && e.button !== 0) return;
    pid = e.pointerId;
    last = ang(e);
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    e.preventDefault();
    e.stopPropagation();
  });
  el.addEventListener('pointermove', (e) => {
    if (pid !== e.pointerId) return;
    const a = ang(e);
    let d = a - last;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    last = a;
    if (Math.abs(d) > 0.0001) onDelta(d);
    e.stopPropagation();
  });
  const up = (e) => {
    if (pid !== e.pointerId) return;
    pid = null;
    onEnd?.();
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}

function bindSonoraControls() {
  if (sonoraBound) return;
  const root = document.getElementById('sonoraUi');
  if (!root) return;
  sonoraBound = true;
  const api = sonoraApi();
  root.querySelectorAll('[data-sonora]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      api.onKey(btn.dataset.sonora);
    });
  });
  bindSonoraKnob(document.getElementById('sonoraVol'), api.onVolumeDelta, api.onVolumeEnd);
  bindSonoraKnob(document.getElementById('sonoraTune'), api.onTuneDelta, api.onTuneEnd);
  const tone = document.getElementById('sonoraTone');
  if (!tone) return;
  const saved = Number(localStorage.getItem('mytuner-sonora-tone-v1'));
  const setTone = (v) => {
    const x = Math.max(-1, Math.min(1, v));
    tone.style.transform = `translate(-50%, -50%) translateX(${x * 18}px)`;
    try { localStorage.setItem('mytuner-sonora-tone-v1', String(x)); } catch (e) { /* ignore */ }
  };
  setTone(Number.isFinite(saved) ? saved : 0);
  let tonePid = null;
  let origin = 0;
  let originX = 0;
  tone.addEventListener('pointerdown', (e) => {
    tonePid = e.pointerId;
    origin = Number(localStorage.getItem('mytuner-sonora-tone-v1')) || 0;
    originX = e.clientX;
    try { tone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    e.preventDefault();
    e.stopPropagation();
  });
  tone.addEventListener('pointermove', (e) => {
    if (tonePid !== e.pointerId) return;
    setTone(origin + (e.clientX - originX) / 36);
    e.stopPropagation();
  });
  const endTone = (e) => {
    if (tonePid !== e.pointerId) return;
    tonePid = null;
  };
  tone.addEventListener('pointerup', endTone);
  tone.addEventListener('pointercancel', endTone);
}

function syncSonoraRadio() {
  bindSonoraControls();
  paintSonoraFace();
}

function applyRadioSkin(opts = {}) {
  try {
    if (!radio) return;
    const light = Boolean(opts.light);
    radio.classList.remove('skin-newvintage50');
    const v50 = radioSkinId === 'vintage50';
    const m50 = radioSkinId === 'mini50';
    const sonora = radioSkinId === 'sonora';
    radio.classList.toggle('skin-vintage50', v50);
    radio.classList.toggle('skin-mini50', m50);
    radio.classList.toggle('skin-sonora', sonora);
    try { syncSonoraRadio(); } catch (e) { /* ignore */ }
    try { applyLiveChassisFace(radioSkinId); } catch (e) { /* ignore */ }
    try { applyClassicTexture(); } catch (e) { /* ignore */ }
    if ((v50 || m50 || sonora) && state.viewMode === 'video') {
      try { if (panelZoomMode === 'tv') setPanelZoom(''); } catch (e) { /* ignore */ }
      try { toggleViewMode({ silent: true, restoreSettings: false }); } catch (e) { /* ignore */ }
    }
    if (btnFaceEdit) btnFaceEdit.hidden = !V50_FACE_EDIT_ENABLED || !v50;
    if (!light) setFaceEditMode(false);
    if (v50 && V50_FACE_EDIT_ENABLED && !light) syncV50PaintSize();
    /* Baia sempre allineata alla skin; in light non si tocca il resto del layout scena. */
    try { applyV50SettingsBayRect(); } catch (e) { /* ignore */ }
    if (v50) {
      try { buildV50OdoAssets(); } catch (e) { /* ignore */ }
      paintV50Odo(new Date(), true);
    }
    setNeedlePosition(needlePctForBand(state.band), { animate: false });
    setTuneRotation(tuneAngle(), { animate: false });
    paintVolume({ animate: false });
    paintMini50Tone();
    paintModes();
    paintTuneIndicated();
    if (v50LampFm) v50LampFm.classList.toggle('is-lit', state.power && state.band === 'fm');
    if (v50LampAm) v50LampAm.classList.toggle('is-lit', state.power && state.band === 'am');
    paintV50DialWx();
    try { paintDialAlarmIco(); } catch (e) { /* ignore */ }
    applySMeterNeedles(sMeterSmooth);
    try { paintStereoPilot(); } catch (e) { /* ignore */ }
    if (!light) {
      try { layoutFullscreenFit(); } catch (e) { /* ignore */ }
      try { layoutSceneNiche(); } catch (e) { /* ignore */ }
      try { syncDisplayEditUi(); } catch (e) { /* ignore */ }
    }
  } catch (e) { /* ignore */ }
}

function paintRadioSkinList() {
  document.querySelectorAll('#monitorRadiosBody .monitor-set-ico-btn').forEach((btn) => {
    const on = (btn.dataset.radio || '') === radioSkinId;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}

function selectRadioSkin(id, opts = {}) {
  /* Se un commit precedente era ancora nei 2 frame finali, chiudilo prima */
  if (!opts.light) flushPendingSkinCommit();
  /* Congela tutte le transizioni dei tasti/levette durante lo switch (anche da menu Impostazioni) */
  const managedCommit = Boolean(radio?.classList.contains('is-skin-commit'));
  if (!managedCommit && radio) radio.classList.add('is-skin-commit');
  radioSkinId = RADIO_SKIN_IDS.has(id) ? id : '';
  try { localStorage.setItem(RADIO_SKIN_KEY, radioSkinId); } catch (e) { /* ignore */ }
  /* Cambiando radio, sgancia l’eventuale proiezione/pin live 3D della skin precedente */
  if (classicLive3dActive || classicFaceSettled) {
    clearClassicLive3dFace();
  }
  /* Su soggiorno/falegname: radio DOM sempre visibile sopra il world (mai stanza vuota). */
  revealBootWorldChassis();
  /* Gameplay soggiorno: la radio 3D (spesso la Classic caricata all'avvio) non resta dietro Mini o Sonora. */
  setParkedWorldModelVisible(false);
  /* Il video è esclusivo della Classic 70/80: passando ad altre radio torna subito al segnale radio normale */
  if (!supportsVideoSkin() && state.viewMode === 'video') {
    try { if (panelZoomMode === 'tv') setPanelZoom(''); } catch (e) { /* ignore */ }
    try { toggleViewMode({ silent: true, restoreSettings: false }); } catch (e) { /* ignore */ }
  }
  applyRadioSkin({ light: Boolean(opts.light) });
  if (!managedCommit && radio) {
    void chassis?.offsetWidth;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (!skinSlide) radio?.classList.remove('is-skin-commit');
      });
    });
  }
  paintRadioSkinList();
  /* Mini 50: salta subito gli sfondi non adatti (schermo intero / laccata / acciaio). */
  if (!opts.skipBgCompat) {
    try { ensureBgThemeCompatibleWithSkin({ silent: true }); } catch (e) { /* ignore */ }
  } else {
    try { paintBgThemeList(); } catch (e) { /* ignore */ }
  }
  const label = radioSkinId === 'vintage50'
    ? 'VINTAGE 50'
    : (radioSkinId === 'mini50' ? 'MINI RADIO 50' : (radioSkinId === 'sonora' ? 'SONORA' : 'CLASSIC 70/80'));
  if (!opts.silent) flash(label, true);
  if (!opts.keepSettings) {
    try {
      if (settingsMirror.active && isMonitorSettingsOpen()) radio?.classList.add('is-settings-offscreen');
      else openMonitorSettings(false);
    } catch (e) { /* ignore */ }
  }
  if (!opts.light) {
    try { syncDisplayEditUi(); } catch (e) { /* ignore */ }
    try { syncEdit3dUi(); } catch (e) { /* ignore */ }
    try { syncAnimationUi(); } catch (e) { /* ignore */ }
    try { syncBgAnimationSchedule(); } catch (e) { /* ignore */ }
  }
  scheduleRemoteState();
}

/* ——— Swipe bordo: carosello radio fluido (preload immagini, niente gemello caldo) ——— */
const RADIO_SKIN_ORDER = ['', 'vintage50', 'mini50', 'sonora'];
const SKIN_SLIDE_EDGE = 44;
const SKIN_SLIDE_COMMIT = 72;
const SKIN_SLIDE_MS = 340;
/* Solo scaffali / ambienti con nicchia: la radio uscente fa più strada e più in fretta. */
const SKIN_SLIDE_WIDE_EXIT_THEMES = new Set(['scaffale-panoramico', 'scaffale-legno-noce', 'ballo-salotto', 'ballo-salotto-out']);

function skinSlideUsesWideExit() {
  return SKIN_SLIDE_WIDE_EXIT_THEMES.has(String(bgThemeId || ''));
}
let skinSlide = null;
let pendingSkinCommitCleanup = null;

function flushPendingSkinCommit() {
  const fn = pendingSkinCommitCleanup;
  pendingSkinCommitCleanup = null;
  if (typeof fn === 'function') {
    try { fn(); } catch (e) { /* ignore */ }
  }
}

const RADIO_SKIN_PRELOAD_URLS = [
  '/img/skins/sonora-thumb.jpg',
  '/img/skins/mini50-face.webp?v=488',
  '/img/skins/mini50-vol-spin.png?v=488',
  '/img/skins/mini50-tune-spin.png?v=488',
  '/img/skins/mini50-tone-spin.png?v=488',
  '/img/skins/mini50-tone-thumb.png?v=488',
  '/img/skins/mini50-mono-lever.png?v=488',
  '/img/skins/mini50-btn-power.png?v=488',
  '/img/skins/mini50-btn-pause.png?v=488',
  '/img/skins/mini50-btn-fm.png?v=488',
  '/img/skins/mini50-btn-am.png?v=488',
  '/img/skins/mini50-btn-chdown.png?v=488',
  '/img/skins/mini50-btn-chup.png?v=488',
  '/img/skins/mini50-btn-cast.png?v=488',
  '/img/skins/vintage-50-face.jpg?v=270',
  '/img/skins/vintage-50-face.jpg',
  '/img/skins/vintage-50-speaker.jpg',
  '/img/skins/vintage-50-crown.png?v=262',
  '/img/skins/vintage-50-spin.png?v=262',
  '/img/skins/vintage-50-vol-crown.png?v=261',
  '/img/skins/vintage-50-vol-spin.png?v=261',
  '/img/skins/vintage-50-mono-track.png?v=261',
  '/img/skins/vintage-50-mono-knob.png?v=260',
  '/img/skins/vintage-50-auto-track.png?v=261',
  '/img/skins/vintage-50-auto-knob.png?v=260',
  '/img/skins/vintage-50-fm-up.png?v=265',
  '/img/skins/vintage-50-fm-down.png?v=266',
  '/img/skins/vintage-50-preset-up.png?v=235',
  '/img/skins/vintage-50-preset-down.png?v=235',
  '/img/skins/vintage-50-power.png?v=265',
  '/img/skins/vintage-50-power-on.png?v=265',
  '/img/skins/vintage-50-pause.png?v=265',
  '/img/skins/vintage-50-chdown-off.png?v=235',
  '/img/skins/vintage-50-chdown-on.png?v=235',
  '/img/skins/vintage-50-chup-off.png?v=235',
  '/img/skins/vintage-50-chup-on.png?v=235',
  '/img/skins/vintage-50-cast-off.png?v=235',
  '/img/skins/vintage-50-cast-on.png?v=235',
  '/img/skins/v50-lit-fm.png?v=265',
  '/img/skins/v50-lit-am.png?v=265',
  '/img/skins/v50-lit-sr.png?v=265',
  '/img/skins/v50-lit-ct.png?v=265',
  '/img/skins/v50-lit-ag.png?v=265',
  '/img/skins/v50-lit-sun.png?v=265',
  '/img/skins/v50-lit-moon.png?v=265',
  '/img/skins/v50-lit-cloud.png?v=265',
  '/img/skins/v50-lit-rain.png?v=265',
  `/img/skins/classic-7080-thumb.jpg?v=${APP_VERSION}`,
  `/img/skins/vintage-50-thumb.jpg?v=${APP_VERSION}`,
  `/img/skins/mini50-thumb.jpg?v=${APP_VERSION}`
];

function neighborRadioSkin(dir) {
  const n = RADIO_SKIN_ORDER.length;
  let i = RADIO_SKIN_ORDER.indexOf(radioSkinId);
  if (i < 0) i = 0;
  const step = dir === 'left' ? 1 : -1;
  return RADIO_SKIN_ORDER[(i + step + n * 8) % n];
}

function skinSlideBlocked(opts = {}) {
  if (!radio || !chassis) return true;
  if (skinSlide?.busy) return true;
  if (typeof v50EditOn !== 'undefined' && v50EditOn) return true;
  if (radio.classList.contains('is-face-edit')) return true;
  if (edit3dOn || radio.classList.contains('is-edit-3d')) return true;
  if (radio.classList.contains('is-panel-zooming') || radio.classList.contains('is-tv-zoom')) return true;
  /* Con swipe dal bordo display: non bloccare per finger-drag impostazioni (si può cambiare radio a menu aperto). */
  if (!opts.allowWithSettings) {
    if (document.getElementById('monitorSettings')?.classList.contains('is-finger-drag')) return true;
    if (document.getElementById('monitorSettings')?.classList.contains('is-finger-snap')) return true;
  }
  const mc = document.getElementById('monitorCast');
  if (mc && !mc.classList.contains('is-hidden')) return true;
  return false;
}

function skinSlideClearChassisMotion() {
  if (!chassis) return;
  chassis.style.transition = 'none';
  chassis.style.transform = '';
  chassis.style.opacity = '';
  chassis.style.filter = '';
  chassis.style.removeProperty('width');
  chassis.style.removeProperty('height');
  chassis.style.removeProperty('max-width');
  chassis.style.removeProperty('max-height');
  chassis.style.removeProperty('left');
  chassis.style.removeProperty('top');
  chassis.style.removeProperty('position');
  chassis.style.removeProperty('margin');
  try { applyV50Zoom(); } catch (e) { /* ignore */ }
}

function preloadSkinImage(url) {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.decoding = 'async';
      const finish = () => {
        if (typeof img.decode === 'function') img.decode().then(resolve, resolve);
        else resolve();
      };
      img.onload = finish;
      img.onerror = () => resolve();
      img.src = url;
    } catch (e) {
      resolve();
    }
  });
}

const V50_CRITICAL_URLS = [
  '/img/skins/vintage-50-face.jpg?v=270',
  '/img/skins/vintage-50-crown.png?v=262',
  '/img/skins/vintage-50-spin.png?v=262',
  '/img/skins/vintage-50-vol-crown.png?v=261',
  '/img/skins/vintage-50-vol-spin.png?v=261',
  '/img/skins/vintage-50-fm-up.png?v=265',
  '/img/skins/vintage-50-fm-down.png?v=266',
  '/img/skins/vintage-50-power.png?v=265',
  '/img/skins/vintage-50-pause.png?v=265'
];

function prepareRadioSkinCarousel() {
  try { loadV50FaceImage(); } catch (e) { /* ignore */ }
  const urls = new Set(RADIO_SKIN_PRELOAD_URLS);
  RADIO_SKIN_PRELOAD_URLS.forEach((u) => {
    const base = u.split('?')[0];
    urls.add(base);
    urls.add(`${base}?v=${APP_VERSION}`);
  });
  V50_CRITICAL_URLS.forEach((u) => urls.add(u));
  /* Face, tuning, volume e FM decodificati prima che la Vintage 50 entri in scena */
  Promise.all(V50_CRITICAL_URLS.map(preloadSkinImage)).catch(() => {});
  Promise.all([...urls].map(preloadSkinImage)).catch(() => {});
}

const V50_FACE_SLIDE_URL = '/img/skins/vintage-50-face.jpg?v=270';

function syncSkinGhostPower(ghost, ghostChassis, nextId = '') {
  if (!ghost) return;
  const targetSkin = RADIO_SKIN_IDS.has(nextId) ? nextId : '';
  const on = Boolean(state.power);
  const isAm = state.band === 'am';
  ghost.classList.toggle('is-on', on);
  ghost.classList.toggle('is-stopped', Boolean(state.stopped));
  ghost.classList.toggle('is-stereo', Boolean(state.stereo));
  ghost.classList.toggle('band-fm', !isAm);
  ghost.classList.toggle('band-am', isAm);
  ghost.classList.remove('is-power-anim');
  if (!ghostChassis) return;

  /* 1. Tasti, selettori e spie: stessa identica posizione della radio live (niente scatti/aggiornamenti al commit) */
  const gBtnBand = ghostChassis.querySelector('#btnBand');
  const gBtnMono = ghostChassis.querySelector('#btnMono');
  const gBtnAuto = ghostChassis.querySelector('#btnAuto');
  const gBtnPreset = ghostChassis.querySelector('#btnPreset');
  const gBtnPower = ghostChassis.querySelector('#btnPower');
  const gBtnStop = ghostChassis.querySelector('#btnStop');
  const gBtnCast = ghostChassis.querySelector('#btnCast');
  const gMiniFm = ghostChassis.querySelector('#mini50BtnFm');
  const gMiniAm = ghostChassis.querySelector('#mini50BtnAm');

  gBtnBand?.classList.toggle('is-right', isAm);
  gBtnMono?.classList.toggle('is-right', Boolean(state.stereo));
  gBtnAuto?.classList.toggle('is-right', !state.auto);
  if (gBtnPreset && btnPreset) gBtnPreset.className = btnPreset.className;
  if (gBtnPower && btnPower) gBtnPower.className = btnPower.className;
  if (gBtnStop && btnStop) gBtnStop.className = btnStop.className;
  if (gBtnCast && btnCast) gBtnCast.className = btnCast.className;
  gMiniFm?.classList.toggle('is-down', !isAm);
  gMiniAm?.classList.toggle('is-down', isAm);

  const gLblBand = ghostChassis.querySelector('#lblBand');
  const gLblStereo = ghostChassis.querySelector('#lblStereo');
  const gLblAuto = ghostChassis.querySelector('#lblAuto');
  if (gLblBand) markActive(gLblBand, isAm ? 'am' : 'fm');
  if (gLblStereo) markActive(gLblStereo, state.stereo ? 'st' : 'mo');
  if (gLblAuto) markActive(gLblAuto, state.auto ? 'auto' : 'man');

  /* 2. Manopole Tuning, Volume, Tono e Ago sintonia: angoli ESATTI della skin di destinazione */
  const tuneDeg = tuneAngleForSkin(targetSkin);
  const gTuneRotor = ghostChassis.querySelector('#tuneSpin') || ghostChassis.querySelector('#tuneKnob');
  if (gTuneRotor) {
    gTuneRotor.style.transition = 'none';
    gTuneRotor.style.transform = `rotate(${tuneDeg}deg)`;
  }

  const volDeg = volumeAngleForSkin(targetSkin);
  const gVolSpin = ghostChassis.querySelector('#volSpin');
  if (gVolSpin) {
    gVolSpin.style.transition = 'none';
    gVolSpin.style.transform = `rotate(${volDeg}deg)`;
  }

  const pad = targetSkin === 'vintage50' ? 0.8 : (targetSkin === 'mini50' ? 2.0 : (SCALE_PAD_L / SCALE_VB) * 100);
  const needleTo = clamp(needlePctForBand(state.band, targetSkin), pad, 100 - pad);
  const needleStr = `${needleTo}%`;
  const gDialNeedle = ghostChassis.querySelector('#dialNeedle');
  const gVintageNeedle = ghostChassis.querySelector('#vintageNeedle');
  const gMiniNeedle = ghostChassis.querySelector('#mini50Needle');
  if (gDialNeedle) gDialNeedle.style.left = needleStr;
  if (gVintageNeedle) gVintageNeedle.style.left = needleStr;
  if (gMiniNeedle) gMiniNeedle.style.top = needleStr;

  const toneDeg = -135 + mini50Tone * 270;
  const gToneSpin = ghostChassis.querySelector('#mini50ToneSpin');
  const gToneThumb = ghostChassis.querySelector('#mini50ToneThumb');
  if (gToneSpin) gToneSpin.style.transform = `rotate(${toneDeg.toFixed(2)}deg)`;
  if (gToneThumb) gToneThumb.style.bottom = `${(mini50Tone * 100).toFixed(2)}%`;

  /* 3. Frequenze, banda, tacca indicata e luci dial */
  const gFreqFm = ghostChassis.querySelector('#freqFm');
  const gFreqAm = ghostChassis.querySelector('#freqAm');
  if (gFreqFm) gFreqFm.textContent = state.fm.toFixed(1).padStart(5, ' ');
  if (gFreqAm) gFreqAm.textContent = String(Math.round(state.am)).padStart(4, ' ');
  ghostChassis.querySelector('#bandFm')?.classList.toggle('is-active', on && !isAm);
  ghostChassis.querySelector('#bandAm')?.classList.toggle('is-active', on && isAm);
  ghostChassis.querySelector('#v50LampFm')?.classList.toggle('is-lit', on && !isAm);
  ghostChassis.querySelector('#v50LampAm')?.classList.toggle('is-lit', on && isAm);

  const liveTuneNums = document.getElementById('tuneNums');
  const gTuneNums = ghostChassis.querySelector('#tuneNums');
  if (liveTuneNums && gTuneNums) {
    const liveLabs = liveTuneNums.querySelectorAll('.tune-lab');
    const gLabs = gTuneNums.querySelectorAll('.tune-lab');
    for (let i = 0; i < gLabs.length && i < liveLabs.length; i += 1) {
      gLabs[i].classList.toggle('is-indicated', liveLabs[i].classList.contains('is-indicated'));
    }
  }

  /* Luci dial: copia stato live (già acceso = già lit, niente fade). */
  ['v50CitySr', 'v50CityCt', 'v50CityAg', 'v50WxSun', 'v50WxMoon', 'v50WxCloud', 'v50WxRain', 'v50AlarmLamp'].forEach((id) => {
    const live = document.getElementById(id);
    const node = ghostChassis.querySelector(`#${id}`);
    if (node && live) node.classList.toggle('is-lit', live.classList.contains('is-lit'));
  });
  const livePilot = document.getElementById('stereoLamp') || document.querySelector('.stereo-lamp');
  const gPilot = ghostChassis.querySelector('#stereoLamp') || ghostChassis.querySelector('.stereo-lamp');
  if (gPilot && livePilot) gPilot.className = livePilot.className;

  /* SIGNAL già al livello live: non riparte da zero sulla gesture. */
  applySMeterNeedles(sMeterSmooth);
  const gSNeedle = ghostChassis.querySelector('#sNeedle');
  if (gSNeedle && sNeedle) gSNeedle.style.transform = sNeedle.style.transform;
  const ghostNeedle = ghostChassis.querySelector('#v50SignalNeedle');
  if (ghostNeedle && v50SignalNeedle) {
    ghostNeedle.style.transform = v50SignalNeedle.style.transform;
    ghostNeedle.style.height = v50SignalNeedle.style.height;
  }
  const ghostLed = ghostChassis.querySelector('#v50SignalLed');
  if (ghostLed && v50SignalLed) {
    ghostLed.className = v50SignalLed.className;
  }
  const liveMiniLed = document.getElementById('mini50SignalLed');
  const gMiniLed = ghostChassis.querySelector('#mini50SignalLed');
  if (gMiniLed && liveMiniLed) gMiniLed.className = liveMiniLed.className;
}

/** Orologio V50 già composto sul ghost (niente canvas vuoto → paint al commit). */
function paintGhostV50Odo(ghostChassis) {
  if (!ghostChassis) return;
  const canvas = ghostChassis.querySelector('.v50-odo-canvas');
  if (!canvas) return;
  try { buildV50OdoAssets(); } catch (e) { return; }
  if (!v50OdoAssets) return;
  const w = (v50OdoCanvas && v50OdoCanvas.width) || 556;
  const h = (v50OdoCanvas && v50OdoCanvas.height) || 184;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const now = new Date();
  const hh = now.getHours();
  const mm = now.getMinutes();
  const ss = now.getSeconds();
  const target = [
    Math.floor(hh / 10), hh % 10,
    Math.floor(mm / 10), mm % 10,
    Math.floor(ss / 10), ss % 10
  ];
  const prev = v50OdoCtx;
  v50OdoCtx = ctx;
  try { drawV50OdoFrame(target); } finally { v50OdoCtx = prev; }
}

/**
 * Copia visuale delle impostazioni nel riquadro della radio ghost.
 * Se aperte sul live: già aperte nella baia destinazione (stessa pagina).
 * Nessun overlay fisso a schermo; ID rimossi sul clone per non rompere getElementById.
 */
function prepareGhostSettings(ghostChassis) {
  if (!ghostChassis) return;
  const panel = ghostChassis.querySelector('.monitor-settings');
  const cast = ghostChassis.querySelector('.monitor-cast');
  const swipe = ghostChassis.querySelector('.settings-swipe-zone');
  const open = settingsPinnedOnRadio();

  if (!open) {
    [panel, cast, swipe].forEach((el) => {
      if (!el) return;
      el.classList.add('is-hidden');
      try { el.innerHTML = ''; } catch (e) { /* ignore */ }
    });
    return;
  }

  if (!panel) return;
  panel.classList.remove('is-hidden');
  cast?.classList.add('is-hidden');
  swipe?.classList.add('is-hidden');

  const pageKey = SETTINGS_PAGES[settingsPage] ? settingsPage : 'home';
  Object.keys(SETTINGS_PAGES).forEach((key) => {
    const id = SETTINGS_PAGES[key];
    const el = ghostChassis.querySelector(`#${id}`);
    if (!el) return;
    clearSettingsPageAnimClasses(el);
    if (key === pageKey) el.classList.add('is-on');
  });

  panel.style.transition = 'none';
  panel.style.transform = '';
  panel.classList.remove('is-finger-drag', 'is-finger-snap', 'is-peek-open');
  panel.querySelectorAll('.settings-page').forEach((p) => {
    p.style.transition = 'none';
  });

  [panel, cast, swipe].forEach((root) => {
    if (!root) return;
    root.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    if (root.id) root.removeAttribute('id');
  });
}

/** Ghost già nell’aspetto della skin di destinazione (niente 70/80→50 a metà gesture). */
function decorateSkinGhost(ghost, ghostChassis, nextId) {
  if (!ghost || !ghostChassis) return;
  const v50 = nextId === 'vintage50';
  const m50 = nextId === 'mini50';
  const sonora = nextId === 'sonora';
  ghost.classList.toggle('skin-vintage50', v50);
  ghost.classList.toggle('skin-mini50', m50);
  ghost.classList.toggle('skin-sonora', sonora);
  /* Classic legno: la radio in arrivo è già della texture scelta, non metal che poi cambia. */
  ghost.classList.toggle('texture-wood', !v50 && !m50 && !sonora && classicTexture === 'wood');
  ghost.classList.toggle('is-display-edit', Boolean((v50 || m50) && displayEditOn));
  if (v50 || m50 || sonora) {
    ghostChassis.querySelectorAll('.glass').forEach((el) => el.classList.remove('is-video'));
    ghostChassis.querySelectorAll('.video-panel').forEach((el) => {
      el.hidden = true;
      el.style.setProperty('display', 'none', 'important');
    });
  }
  if (v50) {
    ghostChassis.style.setProperty('background-color', '#140e0a', 'important');
    ghostChassis.style.setProperty('background-image', `url("${V50_FACE_SLIDE_URL}")`, 'important');
    ghostChassis.style.setProperty('background-size', '100% 100%', 'important');
    ghostChassis.style.setProperty('background-position', 'center', 'important');
    ghostChassis.style.setProperty('background-repeat', 'no-repeat', 'important');
    ghostChassis.querySelectorAll('.metal, .sheen, .vignette, .bezel-lip, .speaker-grille').forEach((el) => {
      el.style.setProperty('display', 'none', 'important');
    });
  } else if (m50) {
    ghostChassis.style.setProperty('background-color', 'transparent', 'important');
    ghostChassis.style.setProperty('background-image', 'url("/img/skins/mini50-face.webp?v=488")', 'important');
    ghostChassis.style.setProperty('background-size', '100% 100%', 'important');
    ghostChassis.style.setProperty('background-position', 'center', 'important');
    ghostChassis.style.setProperty('background-repeat', 'no-repeat', 'important');
    ghostChassis.querySelectorAll('.metal, .sheen, .vignette, .bezel-lip, .speaker-grille').forEach((el) => {
      el.style.setProperty('display', 'none', 'important');
    });
  } else if (sonora) {
    ghostChassis.style.setProperty('background-color', 'transparent', 'important');
    ghostChassis.style.setProperty('background-image', 'url("/img/skins/sonora-face.png?v=731")', 'important');
    ghostChassis.style.setProperty('background-size', '100% 100%', 'important');
    ghostChassis.style.setProperty('background-position', 'center', 'important');
    ghostChassis.style.setProperty('background-repeat', 'no-repeat', 'important');
    ghostChassis.querySelectorAll('.metal, .sheen, .vignette, .bezel-lip, .speaker-grille').forEach((el) => {
      el.style.setProperty('display', 'none', 'important');
    });
  } else {
    ghostChassis.style.removeProperty('background-color');
    ghostChassis.style.removeProperty('background-image');
    ghostChassis.style.removeProperty('background-size');
    ghostChassis.style.removeProperty('background-position');
    ghostChassis.style.removeProperty('background-repeat');
    ghostChassis.querySelectorAll('.metal, .sheen, .vignette, .bezel-lip, .speaker-grille').forEach((el) => {
      el.style.removeProperty('display');
    });
  }
  syncSkinGhostPower(ghost, ghostChassis, nextId);
  /* Smartphone: la radio in arrivo nasce già alla misura Standard/Full (niente ridimensionamento al commit). */
  applyPhoneRadioSizeClasses(ghost);
  /* Classic: linea TUNING→FM già misurata sul ghost (niente ricomposizione al commit). */
  if (!v50 && !m50 && !sonora) {
    void ghostChassis.offsetWidth;
    try { placeTuneBridge(ghostChassis); } catch (e) { /* ignore */ }
  }
}

function buildRadioSkinGhost(nextId) {
  const clip = document.createElement('div');
  clip.className = 'radio-slide-clip is-slide-active';
  clip.setAttribute('aria-hidden', 'true');

  const ghost = document.createElement('div');
  ghost.className = 'radio radio-slide-ghost';
  ghost.dataset.bgTheme = radio?.dataset?.bgTheme || '';
  ['is-fit-fullscreen', 'has-scene-bg', 'has-real-bg', 'has-video-bg', 'skin-acciaio'].forEach((cls) => {
    if (radio.classList.contains(cls)) ghost.classList.add(cls);
  });
  try {
    if (document.documentElement.classList.contains('is-ios')) ghost.classList.add('is-ios');
    if (document.documentElement.classList.contains('is-android')) ghost.classList.add('is-android');
  } catch (e) { /* ignore */ }
  const scene = radio.style.getPropertyValue('--scene-bg');
  if (scene) ghost.style.setProperty('--scene-bg', scene);
  ['--fit-w', '--fit-h', '--fit-pad'].forEach((prop) => {
    const val = radio.style.getPropertyValue(prop);
    if (val) ghost.style.setProperty(prop, val);
  });

  /* Nicchia/formato PROPRI della radio in arrivo sul TEMA corrente */
  const nicheSkin = nextId === 'vintage50' ? 'vintage50' : (nextId === 'mini50' ? 'mini50' : (nextId === 'sonora' ? 'sonora' : 'classic'));
  const nicheSkinId = nicheSkin === 'classic' ? '' : nicheSkin;
  /* Video (Natale): la nicchia lontana rimpicciolirebbe la radio in arrivo, poi il commit la riallargherebbe. */
  const videoDrivesSize = Boolean(videoCamLoop.active && videoCamLoop.themeId === bgThemeId);
  const niche = videoDrivesSize ? null : computeNicheLayout(nicheSkinId);
  const themeNow = BG_THEMES.find((t) => t.id === bgThemeId);
  const nicheParams = themeNow ? nicheParamsForSkin(themeNow, nicheSkinId) : null;
  if (niche) {
    ghost.classList.add('is-scene-niche');
    ghost.style.setProperty('--niche-left', `${niche.left}px`);
    ghost.style.setProperty('--niche-top', `${niche.top}px`);
    ghost.style.setProperty('--niche-w', `${niche.w}px`);
    ghost.style.setProperty('--niche-h', `${niche.h}px`);
    if (nicheSkin === 'classic' && nicheParams?.uiScale) {
      ghost.classList.add('is-classic-niche-uiscale');
    } else {
      clearClassicNicheUiScale(ghost);
    }
  }
  const clone = chassis.cloneNode(true);
  clone.querySelectorAll('video, audio').forEach((el) => el.remove());
  clone.querySelectorAll('canvas').forEach((el) => {
    /* Orologio V50: non svuotare — lo ridipingo subito dopo già composto. */
    if (el.classList.contains('v50-odo-canvas') || el.id === 'v50OdoCanvas') return;
    try {
      const ctx = el.getContext?.('2d');
      if (ctx) ctx.clearRect(0, 0, el.width || 0, el.height || 0);
    } catch (e) { /* ignore */ }
  });
  clone.style.cssText = '';
  clone.style.transition = 'none';
  clone.style.transform = '';
  clone.style.opacity = '1';
  clone.style.filter = '';
  ghost.appendChild(clone);
  clip.appendChild(ghost);
  document.body.appendChild(clip);
  /* Prima skin class, poi baia: così Mini/Vintage precaticano la grandezza salvata (Modifica display). */
  decorateSkinGhost(ghost, clone, nextId);
  const ghostBay = clone.querySelector('.settings-bay');
  if (ghostBay) {
    const baySkin = nextId === 'vintage50' || nextId === 'mini50' ? nextId : '';
    applySettingsBayLayoutTo(ghostBay, baySkin);
    ghostBay.querySelector('.settings-bay-rimodula')?.classList.add('is-hidden');
    ghostBay.querySelectorAll('.settings-bay-handle').forEach((h) => h.classList.add('is-hidden'));
  }
  /* Impostazioni aperte: già visibili nel riquadro della radio in arrivo (niente overlay a schermo). */
  prepareGhostSettings(clone);
  if (nextId === 'vintage50') {
    try { paintGhostV50Odo(clone); } catch (e) { /* ignore */ }
  }
  void clone.offsetWidth;
  return {
    clip,
    ghost,
    ghostChassis: clone,
    bgThemeId,
    vw: window.innerWidth || 0,
    vh: window.innerHeight || 0
  };
}

let vintageWarm = null;

function discardVintageWarm() {
  if (vintageWarm?.clip?.parentNode) {
    try { vintageWarm.clip.parentNode.removeChild(vintageWarm.clip); } catch (e) { /* ignore */ }
  }
  vintageWarm = null;
}

function parkVintageWarm(built) {
  if (!built?.clip) return;
  built.clip.style.visibility = 'hidden';
  built.clip.classList.remove('is-slide-active');
  if (built.ghostChassis) built.ghostChassis.style.transform = 'translate3d(120vw, 0, 0)';
  built.bgThemeId = bgThemeId;
  built.vw = window.innerWidth || 0;
  built.vh = window.innerHeight || 0;
  vintageWarm = built;
}

function takeVintageWarm() {
  let built = vintageWarm?.clip?.isConnected ? vintageWarm : null;
  vintageWarm = null;
  /* Ricostruisci sempre fresco se tema, viewport o impostazioni sono cambiati (evita scostamenti tra scaffali). */
  const needFresh = isMonitorSettingsOpen()
    || !built?.ghost?.classList.contains('skin-vintage50')
    || !built?.ghostChassis
    || built.bgThemeId !== bgThemeId
    || (built.ghost.dataset.bgTheme || '') !== (radio?.dataset?.bgTheme || '')
    || built.vw !== (window.innerWidth || 0)
    || built.vh !== (window.innerHeight || 0);
  if (needFresh) {
    if (built?.clip?.parentNode) {
      try { built.clip.parentNode.removeChild(built.clip); } catch (e) { /* ignore */ }
    }
    built = buildRadioSkinGhost('vintage50');
  } else {
    built.ghostChassis.style.removeProperty('width');
    built.ghostChassis.style.removeProperty('height');
    built.ghostChassis.style.removeProperty('max-width');
    built.ghostChassis.style.removeProperty('max-height');
    decorateSkinGhost(built.ghost, built.ghostChassis, 'vintage50');
    const warmBay = built.ghostChassis.querySelector('.settings-bay');
    if (warmBay) applySettingsBayLayoutTo(warmBay, 'vintage50');
    prepareGhostSettings(built.ghostChassis);
    try { paintGhostV50Odo(built.ghostChassis); } catch (e) { /* ignore */ }
  }
  built.clip.style.visibility = '';
  built.clip.classList.add('is-slide-active');
  return built;
}

function warmVintageSkin() {
  try { prepareRadioSkinCarousel(); } catch (e) { /* ignore */ }
  try { buildV50OdoAssets(); } catch (e) { /* ignore */ }
  if (vintageWarm?.clip?.isConnected || !chassis) return;
  try { parkVintageWarm(buildRadioSkinGhost('vintage50')); } catch (e) { /* ignore */ }
}

function skinSlideChassisFilter(skinId) {
  /* Mini 50 e Sonora: tenere il drop-shadow (filter:none → lampo di tono al passaggio). */
  if (skinId === 'mini50' || skinId === 'sonora') {
    const niche = radio?.classList.contains('is-scene-niche');
    return niche
      ? 'drop-shadow(0 6px 10px rgba(0, 0, 0, 0.42))'
      : 'drop-shadow(0 18px 24px rgba(0, 0, 0, 0.58))';
  }
  return 'none';
}

function skinSlideSetOffsets(dxOut, dxIn, settling, opts = {}) {
  if (!skinSlide || !chassis) return;
  const outMs = Number.isFinite(opts.outMs) ? opts.outMs : SKIN_SLIDE_MS;
  const inMs = Number.isFinite(opts.inMs) ? opts.inMs : SKIN_SLIDE_MS;
  /* Uscente: un filo più snappy sugli scaffali (esce prima dallo schermo). */
  const outEase = settling
    ? `transform ${outMs}ms cubic-bezier(${opts.outSnap ? '0.2, 0.9, 0.2, 1' : '0.22, 1, 0.36, 1'})`
    : 'none';
  const inEase = settling
    ? `transform ${inMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
    : 'none';
  const liveSkin = radioSkinId === 'mini50' ? 'mini50' : (radioSkinId === 'sonora' ? 'sonora' : (radioSkinId === 'vintage50' ? 'vintage50' : ''));
  const ghostSkin = skinSlide.nextId === 'mini50' ? 'mini50' : (skinSlide.nextId === 'sonora' ? 'sonora' : (skinSlide.nextId === 'vintage50' ? 'vintage50' : ''));
  chassis.style.transition = outEase;
  chassis.style.transform = `translate3d(${dxOut}px, 0, 0)`;
  chassis.style.opacity = '1';
  chassis.style.filter = skinSlideChassisFilter(liveSkin);
  if (skinSlide.ghostChassis) {
    skinSlide.ghostChassis.style.transition = inEase;
    skinSlide.ghostChassis.style.transform = `translate3d(${dxIn}px, 0, 0)`;
    skinSlide.ghostChassis.style.opacity = '1';
    skinSlide.ghostChassis.style.filter = skinSlideChassisFilter(ghostSkin);
  }
}

function skinSlideTeardown() {
  if (skinSlide?.safetyTimer) {
    window.clearTimeout(skinSlide.safetyTimer);
    skinSlide.safetyTimer = 0;
  }
  if (skinSlide?.nextId === 'vintage50' && skinSlide.clip) {
    parkVintageWarm({
      clip: skinSlide.clip,
      ghost: skinSlide.ghost,
      ghostChassis: skinSlide.ghostChassis
    });
  } else if (skinSlide?.clip?.parentNode) {
    skinSlide.clip.parentNode.removeChild(skinSlide.clip);
  }
  radio?.classList.remove('is-skin-sliding', 'is-skin-commit');
  skinSlideClearChassisMotion();
  skinSlide = null;
  resumeParkedWorldAfterSkinSlide();
  resumeVideoRadioAfterSkinSlide();
}

/**
 * Passaggio radio ripristinato (pre-clone uscente):
 * entrambe scorrono insieme; solo a fine animazione si applica la skin live.
 */
function finishRadioSkinSlide(commit) {
  if (!skinSlide || skinSlide.busy) return;
  skinSlide.busy = true;
  const { dir, nextId, width } = skinSlide;
  const vw = window.innerWidth || 0;
  const gap = Math.round(Math.max(width, vw * 0.55) * 0.06);
  const spanIn = Math.max(width, vw * 0.55) + gap;
  /* Scaffale panoramico / legno noce: uscente fa più strada (fuori viewport), non “si ferma” in nicchia. */
  const wideExit = skinSlideUsesWideExit();
  const spanOut = wideExit
    ? Math.round(Math.max(vw + width * 0.95, spanIn * 1.7))
    : spanIn;
  const outEnd = dir === 'left' ? -spanOut : spanOut;
  const inStart = dir === 'left' ? spanIn : -spanIn;
  const outMs = wideExit ? Math.round(SKIN_SLIDE_MS * 0.68) : SKIN_SLIDE_MS;
  const inMs = SKIN_SLIDE_MS;
  const settleMs = Math.max(outMs, inMs);

  if (!commit) {
    skinSlideSetOffsets(0, inStart, true);
    window.setTimeout(() => { skinSlideTeardown(); }, SKIN_SLIDE_MS + 16);
    return;
  }

  /* Se si passa dalla Classic 70/80 in TV a Vintage 50 o Mini 50: avvia subito lo stream radio
     dentro il gesto touch così la musica continua senza interruzioni né blocchi autoplay */
  if (nextId !== '' && state.viewMode === 'video') {
    try { if (panelZoomMode === 'tv') setPanelZoom(''); } catch (e) { /* ignore */ }
    try { toggleViewMode({ silent: true, restoreSettings: false }); } catch (e) { /* ignore */ }
  }

  const keepSettings = isMonitorSettingsOpen();
  const keepPage = settingsPage;
  const parkedGhost = {
    clip: skinSlide.clip,
    ghost: skinSlide.ghost,
    ghostChassis: skinSlide.ghostChassis,
    nextId
  };
  skinSlideSetOffsets(outEnd, 0, true, { outMs, inMs, outSnap: wideExit });
  const commitToken = skinSlide;
  if (skinSlide.safetyTimer) window.clearTimeout(skinSlide.safetyTimer);
  skinSlide.safetyTimer = window.setTimeout(() => {
    /* Recovery se il commit resta appeso (transition interrupta / tab in background). */
    if (skinSlide === commitToken) skinSlideTeardown();
  }, settleMs + 900);
  window.setTimeout(() => {
    if (skinSlide !== commitToken) return;
    const target = nextId;
    if (chassis) chassis.style.transition = 'none';
    radio?.classList.add('is-skin-commit');
    /* Live sotto il ghost ancora visibile: niente frame scoperto. */
    selectRadioSkin(target, { silent: true, keepSettings: true, light: true, skipBgCompat: true });
    try { applyLiveChassisFace(target); } catch (e) { /* ignore */ }
    try { layoutFullscreenFit(); } catch (e) { /* ignore */ }
    try { layoutSceneNiche(); } catch (e) { /* ignore */ }
    /* Cambio sfondo (se Mini 50 esclude il tema) ancora sotto il ghost: niente lampo. */
    try { ensureBgThemeCompatibleWithSkin({ silent: true }); } catch (e) { /* ignore */ }
    try { layoutFullscreenFit(); } catch (e) { /* ignore */ }
    try { layoutSceneNiche(); } catch (e) { /* ignore */ }
    try { syncDisplayEditUi(); } catch (e) { /* ignore */ }
    try {
      setNeedlePosition(needlePctForBand(state.band), { animate: false });
      if (dialNeedle) {
        dialNeedle.style.transition = 'none';
        dialNeedle.style.left = dialNeedle.style.left || `${needlePctForBand(state.band)}%`;
      }
    } catch (e) { /* ignore */ }
    try { placeTuneBridge(); } catch (e) { /* ignore */ }
    if (target === 'vintage50') {
      try { buildV50OdoAssets(); } catch (e) { /* ignore */ }
      stopV50OdoAnim();
      v50OdoPrev = '';
      paintV50Odo(new Date(), true);
    }
    if (keepSettings) {
      /* Nicchia già ricalcolata: riapplica subito la grandezza salvata (niente salto al CSS default). */
      try { applyV50SettingsBayRect(); } catch (e) { /* ignore */ }
      const panel = document.getElementById('monitorSettings');
      if (panel) {
        panel.classList.remove('is-hidden', 'is-finger-drag', 'is-finger-snap', 'is-peek-open');
        panel.style.transition = 'none';
        panel.style.transform = '';
        panel.querySelectorAll('.settings-page').forEach((p) => { p.style.transition = 'none'; });
        if (settingsPage !== keepPage || !settingsPageEl(keepPage)?.classList.contains('is-on')) {
          showSettingsPage(keepPage, { instant: true });
        }
      }
    }
    radio?.classList.remove('is-skin-sliding');
    skinSlideClearChassisMotion();
    try { applyLiveChassisFace(target); } catch (e) { /* ignore */ }
    try { layoutFullscreenFit(); } catch (e) { /* ignore */ }
    try { layoutSceneNiche(); } catch (e) { /* ignore */ }
    void chassis?.offsetWidth;
    try { placeTuneBridge(); } catch (e) { /* ignore */ }
    try { setNeedlePosition(needlePctForBand(state.band), { animate: false }); } catch (e) { /* ignore */ }
    if (target === 'vintage50') paintV50Odo(new Date(), true);
    if (skinSlide?.safetyTimer) {
      window.clearTimeout(skinSlide.safetyTimer);
      skinSlide.safetyTimer = 0;
    }
    skinSlide = null;
    /* Due frame: live dipinta sotto, poi togli il ghost (niente lampeggio). */
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (pendingSkinCommitCleanup === cleanup) pendingSkinCommitCleanup = null;
      if (parkedGhost.nextId === 'vintage50' && parkedGhost.clip) {
        parkVintageWarm({
          clip: parkedGhost.clip,
          ghost: parkedGhost.ghost,
          ghostChassis: parkedGhost.ghostChassis
        });
      } else if (parkedGhost.clip?.parentNode) {
        parkedGhost.clip.parentNode.removeChild(parkedGhost.clip);
        discardVintageWarm();
        window.setTimeout(() => { try { warmVintageSkin(); } catch (e) { /* ignore */ } }, 160);
      }
      radio?.classList.remove('is-skin-commit');
      resumeParkedWorldAfterSkinSlide();
      resumeVideoRadioAfterSkinSlide();
      if (keepSettings) {
        const panel = document.getElementById('monitorSettings');
        panel?.querySelectorAll('.settings-page').forEach((p) => { p.style.transition = ''; });
        if (panel) panel.style.transition = '';
      }
      flash(
        target === 'vintage50'
          ? 'VINTAGE 50'
          : (target === 'mini50' ? 'MINI RADIO 50' : (target === 'sonora' ? 'SONORA' : 'CLASSIC 70/80')),
        true
      );
    };
    pendingSkinCommitCleanup = cleanup;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(cleanup);
    });
    window.setTimeout(cleanup, 90);
  }, settleMs + 16);
}

/** Controlli interattivi: qui lo swipe carosello NON deve partire.
 *  edgeSwipe=true (bordo display): ignora overlay impostazioni/swipe-zone così si può cambiare radio a menu aperto. */
function skinSlideHitIsControl(hit, opts = {}) {
  const core =
    'button, a, input, select, textarea, .knob, .key-well, .vol-wrap, .tune-bridge, .monitor-cast, .settings-btn, .face-edit-btn, .v50-edit-bar, .m50-tone-knob, .m50-tone-slider, .m50-band-btn, #volKnob, #tuneKnob, #btnMono, .spec-eq-curtain';
  const withSettings = opts.edgeSwipe
    ? core
    : `${core}, .monitor-settings, #settingsSwipeZone`;
  return Boolean(hit?.closest?.(withSettings));
}

/** Se lo swipe radio parte dal bordo: rilascia lock residui del pannello impostazioni. */
function skinSlideReleaseSettingsGesture() {
  try {
    const panel = document.getElementById('monitorSettings');
    panel?.classList.remove('is-finger-drag', 'is-finger-snap');
  } catch (e) { /* ignore */ }
  try { settingsSwipeLock = false; } catch (e) { /* ignore */ }
}

/**
 * Fascia sopra/sotto per lo swipe carosello.
 * Mini Radio 50 è altissima (~88dvh): la fascia sotto lo schermo finisce SOPRA il chassis,
 * quindi bisogna accettare anche il bordo inferiore/superiore della cassa (fuori dai tasti).
 */
function skinSlideIsBgBand(clientY, hit) {
  if (skinSlideHitIsControl(hit)) return false;
  const h = window.innerHeight || 800;
  const band = Math.max(96, Math.round(h * 0.18));
  if (clientY <= band || clientY >= h - band) return true;
  if (!chassis) return false;
  try {
    const r = chassis.getBoundingClientRect();
    if (!Number.isFinite(r.top)) return false;
    if (clientY < r.top - 1 || clientY > r.bottom + 1) return true;
    /* Bordo basso/alto della cassa: zona “sotto/sopra” anche se il hit è sul .chassis */
    const edge = Math.max(64, Math.round(r.height * (radioSkinId === 'mini50' ? 0.14 : 0.10)));
    return clientY >= (r.bottom - edge) || clientY <= (r.top + edge);
  } catch (e) {
    return false;
  }
}

function onSkinSlidePointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  /* Auto-recovery se uno slide precedente è rimasto appeso (pointer perso / cambio tab). */
  if (skinSlide && (performance.now() - (skinSlide.startedAt || 0)) > 1800) {
    skinSlideTeardown();
  }
  if (skinSlide?.busy) {
    /* Non interrompere un commit in corso: aspetta il safety timer. */
    return;
  }
  flushPendingSkinCommit();
  if (skinSlide && !skinSlide.armed) {
    skinSlide = null;
  }
  /* Recovery: classe residua dopo un commit interrotto */
  if (!skinSlide && radio?.classList.contains('is-skin-sliding')) {
    radio.classList.remove('is-skin-sliding', 'is-skin-commit');
    skinSlideClearChassisMotion();
  }
  if (!videoCamLoop.active && (radio?.classList.contains('is-scene-approaching') || radio?.classList.contains('is-scene-arriving'))) {
    const born = performance.now() - sceneApproachArmedAt;
    const onControl = event.target?.closest?.('button, a, input, select, textarea, .monitor-settings, .bg-theme-item, .knob, .key-well, .vol-wrap, .tune-bridge');
    /* Swipe/tap a metà carrellata: su Soggiorno radio zoom affrettato fluido; altrove torna allo sfondo fermo. */
    if (born > 250 && !onControl) {
      if (bgThemeId === 'soggiorno-radio' && sceneApproach3dHandle?.accelerate) {
        try { sceneApproach3dHandle.accelerate({ gentle: false, maxMs: 1050, minMs: 380 }); } catch (e) { /* ignore */ }
        return;
      }
      try { abortSceneApproachToStable(); } catch (e) { /* ignore */ }
    } else if (onControl) {
      return;
    }
  }
  if (RADIO_SKIN_ORDER.length < 2) return;
  const hit = event.target;
  const x = event.clientX;
  const y = event.clientY;
  const w = window.innerWidth || document.documentElement.clientWidth || 0;
  const onEdge = x <= SKIN_SLIDE_EDGE || x >= (w - SKIN_SLIDE_EDGE);
  if (skinSlideBlocked({ allowWithSettings: onEdge })) return;
  if (skinSlideHitIsControl(hit, { edgeSwipe: onEdge })) return;
  let dir = '';
  if (x >= w - SKIN_SLIDE_EDGE) dir = 'left';
  else if (x <= SKIN_SLIDE_EDGE) dir = 'right';
  else if (skinSlideIsBgBand(y, hit)) {
    dir = 'pending';
  } else return;

  if (onEdge) skinSlideReleaseSettingsGesture();

  skinSlide = {
    dir,
    nextId: dir === 'pending' ? '' : neighborRadioSkin(dir),
    pointerId: event.pointerId,
    startedAt: performance.now(),
    startX: event.clientX,
    startY: event.clientY,
    lastX: event.clientX,
    lastT: performance.now(),
    vx: 0,
    armed: false,
    busy: false,
    width: 0,
    clip: null,
    ghost: null,
    ghostChassis: null,
    safetyTimer: 0
  };
}

function onSkinSlidePointerMove(event) {
  if (!skinSlide || skinSlide.busy) return;
  if (event.pointerId !== skinSlide.pointerId) return;
  const dx = event.clientX - skinSlide.startX;
  const dy = event.clientY - skinSlide.startY;
  const now = performance.now();
  const dt = Math.max(1, now - skinSlide.lastT);
  skinSlide.vx = (event.clientX - skinSlide.lastX) / dt;
  skinSlide.lastX = event.clientX;
  skinSlide.lastT = now;

  if (!skinSlide.armed) {
    if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      skinSlide = null;
      return;
    }
    if (skinSlide.dir === 'pending') {
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.05) return;
      skinSlide.dir = dx < 0 ? 'left' : 'right';
      skinSlide.nextId = neighborRadioSkin(skinSlide.dir);
    }
    const going =
      (skinSlide.dir === 'left' && dx < -12) ||
      (skinSlide.dir === 'right' && dx > 12);
    if (!going) return;
    if (skinSlide.nextId === radioSkinId) {
      skinSlide = null;
      return;
    }
    skinSlide.armed = true;
    radio.classList.add('is-skin-sliding');
    /* Soggiorno gameplay: nascondi canvas/modello 3D (niente radio 3D di sottofondo durante lo switch). */
    suspendParkedWorldForSkinSlide();
    /* Congela SOLO la radio uscente (misura attuale, prima di staccare il 3D). */
    const liveRect = chassis.getBoundingClientRect();
    suspendVideoRadioForSkinSlide();
    chassis.style.setProperty('width', `${Math.round(liveRect.width)}px`, 'important');
    chassis.style.setProperty('height', `${Math.round(liveRect.height)}px`, 'important');
    chassis.style.setProperty('max-width', 'none', 'important');
    chassis.style.setProperty('max-height', 'none', 'important');
    const built = skinSlide.nextId === 'vintage50'
      ? takeVintageWarm()
      : buildRadioSkinGhost(skinSlide.nextId);
    skinSlide.clip = built.clip;
    skinSlide.ghost = built.ghost;
    skinSlide.ghostChassis = built.ghostChassis;
    /* Congela anche la radio in arrivo (già skin giusta): niente ridimensionamenti a metà gesto. */
    const videoDrivesSize = Boolean(videoCamLoop.active && videoCamLoop.themeId === bgThemeId);
    if (videoDrivesSize && built.ghost) {
      built.ghost.classList.remove('is-scene-niche', 'is-classic-niche-uiscale');
      ['--niche-left', '--niche-top', '--niche-w', '--niche-h', '--classic-niche-scale'].forEach((prop) => {
        built.ghost.style.removeProperty(prop);
      });
      built.ghostChassis.style.removeProperty('width');
      built.ghostChassis.style.removeProperty('height');
      built.ghostChassis.style.removeProperty('max-width');
      built.ghostChassis.style.removeProperty('max-height');
    }
    void built.ghostChassis.offsetWidth;
    const ghostRect = built.ghostChassis.getBoundingClientRect();
    const poseScale = videoDrivesSize ? videoChassisScale(videoCamLoop.p, skinSlide.nextId) : 1;
    const ghostW = Math.round((ghostRect.width || liveRect.width) * poseScale);
    const ghostH = Math.round((ghostRect.height || liveRect.height) * poseScale);
    built.ghostChassis.style.setProperty('width', `${ghostW}px`, 'important');
    built.ghostChassis.style.setProperty('height', `${ghostH}px`, 'important');
    built.ghostChassis.style.setProperty('max-width', 'none', 'important');
    built.ghostChassis.style.setProperty('max-height', 'none', 'important');
    /* Classic: linea già a misura sulla scocca congelata (prima che scorra in vista). */
    if (skinSlide.nextId !== 'vintage50' && skinSlide.nextId !== 'mini50' && skinSlide.nextId !== 'sonora') {
      void built.ghostChassis.offsetWidth;
      try { placeTuneBridge(built.ghostChassis); } catch (e) { /* ignore */ }
    }
    skinSlide.width = Math.max(liveRect.width, ghostW, window.innerWidth * 0.55);
    const gap = Math.round(skinSlide.width * 0.06);
    const inStart = skinSlide.dir === 'left' ? (skinSlide.width + gap) : -(skinSlide.width + gap);
    skinSlideSetOffsets(0, inStart, false);
    try { window.setPointerCapture?.(event.pointerId); } catch (e) { /* ignore */ }
    try { document.body?.setPointerCapture?.(event.pointerId); } catch (e) { /* ignore */ }
  }

  const gap = Math.round(skinSlide.width * 0.06);
  const max = skinSlide.width + gap;
  let pulled = skinSlide.dir === 'left' ? Math.min(0, dx) : Math.max(0, dx);
  pulled = Math.max(-max, Math.min(max, pulled));
  const dxIn = skinSlide.dir === 'left' ? (max + pulled) : (-max + pulled);
  skinSlideSetOffsets(pulled, dxIn, false);
  try { event.preventDefault(); } catch (e) { /* ignore */ }
}

function onSkinSlidePointerUp(event) {
  if (!skinSlide || event.pointerId !== skinSlide.pointerId) return;
  if (!skinSlide.armed) {
    skinSlide = null;
    return;
  }
  if (skinSlide.busy) return;
  const dx = event.clientX - skinSlide.startX;
  const pulled = skinSlide.dir === 'left' ? -dx : dx;
  const flick =
    (skinSlide.dir === 'left' && skinSlide.vx < -0.45) ||
    (skinSlide.dir === 'right' && skinSlide.vx > 0.45);
  const commit = pulled >= SKIN_SLIDE_COMMIT || flick;
  finishRadioSkinSlide(commit);
}

window.addEventListener('pointerdown', onSkinSlidePointerDown, { passive: true, capture: true });
window.addEventListener('pointermove', onSkinSlidePointerMove, { passive: false, capture: true });
window.addEventListener('pointerup', onSkinSlidePointerUp, { passive: true, capture: true });
window.addEventListener('pointercancel', onSkinSlidePointerUp, { passive: true, capture: true });

/* ——— Swipe verticale sui BORDI SINISTRO/DESTRO DEL DISPLAY → cambio sfondo istantaneo ——— */
const BG_SWIPE_EDGE = 110;
const BG_SWIPE_COMMIT = 0.24;
let bgSideSwipe = null;

function bgSwipeReset() {
  if (bgSideSwipe?.safetyTimer) {
    window.clearTimeout(bgSideSwipe.safetyTimer);
    bgSideSwipe.safetyTimer = 0;
  }
  bgSwipeHideHint();
  bgSideSwipe = null;
}

function neighborBgThemeId(step) {
  const n = BG_THEMES.length;
  if (n < 2) return bgThemeId;
  let i = BG_THEMES.findIndex((t) => t.id === bgThemeId);
  if (i < 0) i = 0;
  const dir = step < 0 ? -1 : 1;
  for (let k = 0; k < n; k += 1) {
    i = (i + dir + n * 8) % n;
    const id = BG_THEMES[i].id;
    if (bgThemeSelectable(id)) return id;
  }
  return bgThemeId;
}

function bgSideSwipeBlocked() {
  if (!radio || !chassis) return true;
  /* Auto-recovery se un gesto precedente è rimasto appeso (pointer perso / cambio tab). */
  if (bgSideSwipe && (performance.now() - (bgSideSwipe.startedAt || 0)) > 1600) {
    bgSwipeReset();
  }
  if (skinSlide && (performance.now() - (skinSlide.startedAt || 0)) > 1800) {
    skinSlideTeardown();
  }
  if (bgSideSwipe?.busy) return true;
  if (skinSlide?.busy || skinSlide?.armed) return true;
  if (typeof v50EditOn !== 'undefined' && v50EditOn) return true;
  if (radio.classList.contains('is-face-edit')) return true;
  if (edit3dOn || radio.classList.contains('is-edit-3d')) return true;
  if (panelZoomMode || panelZoomBusy) return true;
  if (radio.classList.contains('is-panel-zooming') || radio.classList.contains('is-tv-zoom')) return true;
  if (specEqOpen || specEqDragging) return true;
  if (typeof isCastPickerOpen === 'function' && isCastPickerOpen()) return true;
  if (typeof alarmRinging !== 'undefined' && alarmRinging) return true;
  /* Consentito SEMPRE: anche a impostazioni aperte e anche durante le animazioni 3D. */
  return false;
}

/** Bordi sinistro/destro del DISPLAY (viewport): anche a impostazioni aperte.
 *  Restituisce 'left' | 'right' | false. */
function bgSideSwipeHitZone(clientX, clientY, hit) {
  const w = window.innerWidth || document.documentElement.clientWidth || 0;
  const h = window.innerHeight || document.documentElement.clientHeight || 0;
  if (w < 80 || h < 80) return false;
  /* Fascia più ampia (~20% per lato, max 110px) per partire più facilmente */
  const edge = Math.max(64, Math.min(BG_SWIPE_EDGE, Math.round(w * 0.20)));
  let side = null;
  if (clientX <= edge) side = 'left';
  else if (clientX >= w - edge) side = 'right';
  else return false;
  if (clientY < 8 || clientY > h - 8) return false;
  if (hit?.closest?.('input, select, textarea, .knob, .vol-wrap, .tune-bridge, .alarm-ring-panel')) return false;
  return side;
}

function ensureBgSwipeHint() {
  let hint = document.getElementById('bgSwipeHint');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'bgSwipeHint';
    hint.className = 'bg-swipe-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.innerHTML = `
      <div class="bg-swipe-pull">
        <span class="bg-swipe-shaft" aria-hidden="true"></span>
        <i class="bg-swipe-chevron" aria-hidden="true"></i>
      </div>`;
    document.body.appendChild(hint);
  }
  return {
    hint,
    pull: hint.querySelector('.bg-swipe-pull'),
    shaft: hint.querySelector('.bg-swipe-shaft')
  };
}

function ensureBgSwipeBlur() {
  let veil = document.getElementById('bgSwipeBlur');
  if (!veil) {
    veil = document.createElement('div');
    veil.id = 'bgSwipeBlur';
    veil.className = 'bg-swipe-blur';
    veil.setAttribute('aria-hidden', 'true');
    document.body.appendChild(veil);
  }
  return veil;
}

function bgSwipeHideHint() {
  const hint = document.getElementById('bgSwipeHint');
  if (!hint) return;
  hint.classList.remove('is-on', 'is-from-top', 'is-from-bottom', 'is-side-left', 'is-side-right', 'is-ready');
  const pull = hint.querySelector('.bg-swipe-pull');
  if (pull) {
    pull.style.height = '';
    pull.style.opacity = '';
  }
}

function bgSwipeArmHint(d, step) {
  d.step = step;
  d.nextId = neighborBgThemeId(step);
  d.vh = Math.max(320, window.innerHeight || document.documentElement.clientHeight || 700);
  const dom = ensureBgSwipeHint();
  d.hint = dom.hint;
  d.pull = dom.pull;
  /* Swipe giù → freccia dall'alto che si tira verso il basso.
     Swipe su → freccia dal basso che si tira verso l'alto.
     Hint sul bordo da cui è partito il gesto (sinistra o destra). */
  d.hint.classList.add('is-on');
  d.hint.classList.toggle('is-from-top', step > 0);
  d.hint.classList.toggle('is-from-bottom', step < 0);
  d.hint.classList.toggle('is-side-right', d.side === 'right');
  d.hint.classList.toggle('is-side-left', d.side !== 'right');
  d.hint.classList.remove('is-ready');
  if (d.pull) {
    d.pull.style.transition = 'none';
    d.pull.style.height = '36px';
    d.pull.style.opacity = '0.55';
  }
  void d.hint.offsetWidth;
}

function bgSwipeSetProgress(d, progress) {
  const p = Math.max(0, Math.min(1.15, progress));
  d.progress = p;
  if (d.pull) {
    const h = 36 + p * 110;
    d.pull.style.height = `${h.toFixed(1)}px`;
    d.pull.style.opacity = String(0.45 + Math.min(1, p) * 0.55);
  }
  d.hint?.classList.toggle('is-ready', p >= BG_SWIPE_COMMIT);
}

function bgSwipeSnapWithBlur(nextId) {
  const veil = ensureBgSwipeBlur();
  veil.classList.remove('is-out');
  void veil.offsetWidth;
  veil.classList.add('is-on');
  window.requestAnimationFrame(() => {
    try { selectBgTheme(nextId, { skipApproach: true }); } catch (e) { /* ignore */ }
    window.setTimeout(() => {
      veil.classList.add('is-out');
      veil.classList.remove('is-on');
      window.setTimeout(() => veil.classList.remove('is-out'), 340);
    }, 70);
  });
}

function bgSwipeFinish(d, commit) {
  if (!d || d.busy) return;
  d.busy = true;
  const nextId = d.nextId;
  const doCommit = Boolean(commit && nextId != null && nextId !== bgThemeId);
  if (d.pull) d.pull.style.transition = 'height 0.22s ease, opacity 0.22s ease';
  bgSwipeSetProgress(d, doCommit ? Math.max(d.progress, 1) : 0);
  if (d.safetyTimer) window.clearTimeout(d.safetyTimer);
  d.safetyTimer = window.setTimeout(() => {
    if (bgSideSwipe === d) bgSwipeReset();
  }, 650);
  window.setTimeout(() => {
    if (d.safetyTimer) {
      window.clearTimeout(d.safetyTimer);
      d.safetyTimer = 0;
    }
    bgSwipeHideHint();
    if (bgSideSwipe === d) bgSideSwipe = null;
    if (doCommit) bgSwipeSnapWithBlur(nextId);
  }, doCommit ? 80 : 180);
}

function onBgSideSwipePointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (bgSideSwipe && !bgSideSwipe.armed && !bgSideSwipe.busy) bgSideSwipe = null;
  if (bgSideSwipeBlocked()) return;
  const side = bgSideSwipeHitZone(event.clientX, event.clientY, event.target);
  if (!side) return;
  bgSideSwipe = {
    id: event.pointerId,
    startedAt: performance.now(),
    x0: event.clientX,
    y0: event.clientY,
    lastY: event.clientY,
    lastT: performance.now(),
    vy: 0,
    side,
    armed: false,
    busy: false,
    step: 0,
    nextId: '',
    progress: 0,
    vh: 0,
    hint: null,
    pull: null,
    safetyTimer: 0
  };
}

function onBgSideSwipePointerMove(event) {
  const d = bgSideSwipe;
  if (!d || d.busy || event.pointerId !== d.id) return;
  if (skinSlide?.armed || skinSlide?.busy) {
    if (d.armed) bgSwipeFinish(d, false);
    else bgSideSwipe = null;
    return;
  }
  const dx = event.clientX - d.x0;
  const dy = event.clientY - d.y0;
  const now = performance.now();
  const dt = Math.max(1, now - d.lastT);
  d.vy = (event.clientY - d.lastY) / dt;
  d.lastY = event.clientY;
  d.lastT = now;

  if (!d.armed) {
    if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.12) {
      bgSideSwipe = null;
      return;
    }
    if (Math.abs(dy) < 22 || Math.abs(dy) < Math.abs(dx) * 1.08) return;
    if (skinSlide && !skinSlide.armed && !skinSlide.busy) skinSlide = null;
    skinSlideReleaseSettingsGesture();
    bgSwipeArmHint(d, dy < 0 ? -1 : 1);
    d.armed = true;
  }

  const pulled = d.step < 0 ? -dy : dy;
  const progress = Math.max(0, pulled) / Math.max(160, d.vh * 0.42);
  bgSwipeSetProgress(d, progress);
  try { event.preventDefault(); } catch (e) { /* ignore */ }
}

function onBgSideSwipePointerUp(event) {
  const d = bgSideSwipe;
  if (!d || event.pointerId !== d.id) return;
  if (!d.armed) {
    bgSideSwipe = null;
    return;
  }
  if (d.busy) return;
  const flickOk = (d.step < 0 && d.vy < -0.30) || (d.step > 0 && d.vy > 0.30);
  const commit = (d.progress >= BG_SWIPE_COMMIT) || (flickOk && d.progress > 0.12);
  bgSwipeFinish(d, commit);
}

window.addEventListener('pointerdown', onBgSideSwipePointerDown, { passive: true, capture: true });
window.addEventListener('pointermove', onBgSideSwipePointerMove, { passive: false, capture: true });
window.addEventListener('pointerup', onBgSideSwipePointerUp, { passive: true, capture: true });
window.addEventListener('pointercancel', onBgSideSwipePointerUp, { passive: true, capture: true });
window.addEventListener('blur', () => {
  if (bgSideSwipe) bgSwipeReset();
  if (skinSlide && !skinSlide.busy) skinSlideTeardown();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (bgSideSwipe) bgSwipeReset();
    if (skinSlide && !skinSlide.busy) skinSlideTeardown();
    try { pauseRealBgForHidden(); } catch (e) { /* ignore */ }
  } else {
    try { resumeRealBgFromVisible(); } catch (e) { /* ignore */ }
  }
});

function openHome2Pane(on, opts = {}) {
  const pane = document.getElementById('monitorHome2Body');
  if (!pane) return;
  if (on) {
    showSettingsPage('home2', { dir: opts.dir || 'up', instant: opts.instant });
    paintSettingsFocus();
  } else {
    showSettingsPage('home', { dir: opts.dir || 'down', instant: opts.instant });
    paintSettingsFocus();
  }
  scheduleRemoteState();
}

function openRadiosPane(on, opts = {}) {
  const pane = document.getElementById('monitorRadiosBody');
  if (!pane) return;
  if (on) {
    paintRadioSkinList();
    showSettingsPage('radios', { dir: opts.dir || 'forward', instant: opts.instant });
    paintSettingsFocus();
  } else {
    showSettingsPage('home2', { dir: opts.dir || 'back', instant: opts.instant });
    paintSettingsFocus();
  }
  scheduleRemoteState();
}

/* ——— Modifica display (Vintage 50 + Mini 50): sposta / ridimensiona baia impostazioni ——— */
const DISPLAY_EDIT_KEY = 'mytuner-display-edit-on';
const V50_SETTINGS_BAY_KEY = 'mytuner-v50-settings-bay';
const M50_SETTINGS_BAY_KEY = 'mytuner-m50-settings-bay';
const V50_SETTINGS_BAY_DEFAULT = { left: 55.54, top: 10.78, width: 36.62, height: 43.73 };
const M50_SETTINGS_BAY_DEFAULT = { left: 20.0, top: 28.5, width: 43.5, height: 44.5 };
let displayEditOn = false;
let bayMarqueeMode = false;
let bayDrag = null;

function canEditDisplaySkin(skinId = radioSkinId) {
  return skinId === 'vintage50' || skinId === 'mini50';
}

function settingsBayStorageKey(skinId = radioSkinId) {
  return skinId === 'mini50' ? M50_SETTINGS_BAY_KEY : V50_SETTINGS_BAY_KEY;
}

function settingsBayDefault(skinId = radioSkinId) {
  return skinId === 'mini50'
    ? { ...M50_SETTINGS_BAY_DEFAULT }
    : { ...V50_SETTINGS_BAY_DEFAULT };
}

function readDisplayEditOn() {
  try { return localStorage.getItem(DISPLAY_EDIT_KEY) === '1'; } catch (e) { return false; }
}
function writeDisplayEditOn(on) {
  try { localStorage.setItem(DISPLAY_EDIT_KEY, on ? '1' : '0'); } catch (e) { /* ignore */ }
}
function readSettingsBayRect(skinId = radioSkinId) {
  const fallback = settingsBayDefault(skinId);
  try {
    const raw = localStorage.getItem(settingsBayStorageKey(skinId));
    if (!raw) return fallback;
    const o = JSON.parse(raw);
    if (!o || typeof o.left !== 'number') return fallback;
    return {
      left: clamp(o.left, 0, 95),
      top: clamp(o.top, 0, 95),
      width: clamp(o.width, 12, 100),
      height: clamp(o.height, 12, 100)
    };
  } catch (e) {
    return fallback;
  }
}
function writeSettingsBayRect(rect, skinId = radioSkinId) {
  try { localStorage.setItem(settingsBayStorageKey(skinId), JSON.stringify(rect)); } catch (e) { /* ignore */ }
}
/* Compat: chiamate legacy Vintage */
function readV50SettingsBayRect() { return readSettingsBayRect('vintage50'); }
function writeV50SettingsBayRect(rect) { writeSettingsBayRect(rect, 'vintage50'); }

function clearSettingsBayInline(bay) {
  if (!bay) return;
  bay.classList.remove('has-custom-rect');
  ['left', 'top', 'width', 'height', 'right', 'bottom'].forEach((prop) => {
    bay.style.removeProperty(prop);
  });
}

function applySettingsBayLayoutTo(bay, skinId) {
  if (!bay) return;
  bay.classList.remove('is-screen-frozen');
  bay.style.position = '';
  bay.style.zIndex = '';
  if (!canEditDisplaySkin(skinId)) {
    clearSettingsBayInline(bay);
    return;
  }
  const r = readSettingsBayRect(skinId);
  bay.classList.add('has-custom-rect');
  /* Mini 50 ha regole CSS con !important: serve setProperty important */
  const important = skinId === 'mini50' ? 'important' : undefined;
  bay.style.setProperty('left', `${r.left}%`, important);
  bay.style.setProperty('top', `${r.top}%`, important);
  bay.style.setProperty('width', `${r.width}%`, important);
  bay.style.setProperty('height', `${r.height}%`, important);
  bay.style.setProperty('right', 'auto', important);
  bay.style.setProperty('bottom', 'auto', important);
}

function applyV50SettingsBayRect() {
  applySettingsBayLayoutTo(document.getElementById('settingsBay'), radioSkinId);
}

function glassRectForBay() {
  const glass = document.getElementById('glass');
  return glass?.getBoundingClientRect?.() || null;
}

function bayRectToPercent(leftPx, topPx, widthPx, heightPx) {
  const g = glassRectForBay();
  if (!g || g.width < 8 || g.height < 8) return null;
  return {
    left: clamp((leftPx - g.left) / g.width * 100, 0, 100),
    top: clamp((topPx - g.top) / g.height * 100, 0, 100),
    width: clamp(widthPx / g.width * 100, 8, 100),
    height: clamp(heightPx / g.height * 100, 8, 100)
  };
}

function saveBayFromElement() {
  const bay = document.getElementById('settingsBay');
  const g = glassRectForBay();
  if (!bay || !g || !canEditDisplaySkin()) return;
  const r = bay.getBoundingClientRect();
  const pct = bayRectToPercent(r.left, r.top, r.width, r.height);
  if (!pct) return;
  /* Evita overflow oltre il glass */
  if (pct.left + pct.width > 100) pct.width = 100 - pct.left;
  if (pct.top + pct.height > 100) pct.height = 100 - pct.top;
  writeSettingsBayRect(pct);
  applyV50SettingsBayRect();
}

function syncDisplayEditUi() {
  const banner = document.getElementById('displayEditBanner');
  const toggle = document.getElementById('btnEditDisplayToggle');
  const lab = document.getElementById('editDisplayToggleLab');
  const hint = document.getElementById('editDisplayHint');
  const rim = document.getElementById('btnSettingsBayRimodula');
  const bay = document.getElementById('settingsBay');
  const canEdit = canEditDisplaySkin();
  const active = Boolean(displayEditOn);

  banner?.classList.toggle('is-hidden', !active);
  radio?.classList.toggle('is-display-edit', active && canEdit);
  radio?.classList.toggle('is-bay-marquee', Boolean(bayMarqueeMode && active && canEdit));

  if (toggle) {
    toggle.setAttribute('aria-pressed', active ? 'true' : 'false');
    toggle.classList.toggle('is-disabled', !canEdit && !active);
  }
  if (lab) lab.textContent = active ? 'DISATTIVA' : 'ATTIVA';
  if (hint) {
    const skinLab = radioSkinId === 'mini50' ? 'Mini 50' : 'Vintage 50';
    hint.textContent = canEdit
      ? (active
        ? 'Sposta dal centro, ridimensiona dagli angoli, o tocca RIMODULA per ridisegnare il riquadro.'
        : `Attiva per spostare e ridimensionare il riquadro impostazioni sulla ${skinLab}.`)
      : 'Disponibile su Vintage 50 e Mini 50.';
  }

  const showChrome = active && canEdit && isMonitorSettingsOpen();
  rim?.classList.toggle('is-hidden', !showChrome);
  bay?.querySelectorAll('.settings-bay-handle').forEach((h) => {
    h.classList.toggle('is-hidden', !showChrome);
  });
}

function setDisplayEditOn(on) {
  const want = Boolean(on);
  if (want && !canEditDisplaySkin()) {
    flash('SOLO VINTAGE / MINI 50', true);
    syncDisplayEditUi();
    return;
  }
  displayEditOn = want;
  writeDisplayEditOn(displayEditOn);
  if (!displayEditOn) {
    bayMarqueeMode = false;
    const mq = document.getElementById('settingsBayMarquee');
    mq?.classList.add('is-hidden');
  } else {
    applyV50SettingsBayRect();
  }
  syncDisplayEditUi();
  scheduleRemoteState();
}

function openEditDisplayPane(on, opts = {}) {
  const pane = document.getElementById('monitorEditDisplayPane');
  if (!pane) return;
  if (on) {
    syncDisplayEditUi();
    syncEdit3dUi();
    showSettingsPage('editDisplay', { dir: opts.dir || 'forward', instant: opts.instant });
    paintSettingsFocus();
  } else {
    showSettingsPage('home2', { dir: opts.dir || 'back', instant: opts.instant });
    paintSettingsFocus();
  }
  scheduleRemoteState();
}

/* ——— Modifica 3D: posa radio nell’animazione del tema scelto ——— */
const APPROACH3D_POSE_KEY = 'mytuner-approach3d-pose-v1';
let edit3dOn = false;
let edit3dHandle = null;
classicFinishExtra = (mode) => { try { edit3dHandle?.setFinish?.(mode); } catch (e) { /* ignore */ } };
let edit3dThemeId = '';
let edit3dPoseDraft = null;

function readAllApproach3dPoses() {
  try {
    const raw = localStorage.getItem(APPROACH3D_POSE_KEY);
    if (!raw) return {};
    const o = JSON.parse(raw);
    return o && typeof o === 'object' ? o : {};
  } catch (e) {
    return {};
  }
}

function readApproach3dPose(themeId) {
  if (!themeId) return null;
  const all = readAllApproach3dPoses();
  const p = all[themeId];
  if (!p || typeof p !== 'object') return null;
  const bg = {};
  if (p.bgSize) {
    bg.bgSize = String(p.bgSize);
    bg.bgPos = String(p.bgPos || 'center');
  }
  if (p.abs) {
    return {
      abs: 1,
      x: Number.isFinite(Number(p.x)) ? Number(p.x) : 0,
      y: Number.isFinite(Number(p.y)) ? Number(p.y) : 0,
      z: Number.isFinite(Number(p.z)) ? Number(p.z) : 0,
      rotY: Number.isFinite(Number(p.rotY)) ? Number(p.rotY) : 0,
      sx: Number(p.sx) > 0.05 ? Number(p.sx) : 1,
      sy: Number(p.sy) > 0.05 ? Number(p.sy) : 1,
      sz: Number(p.sz) > 0.05 ? Number(p.sz) : 1,
      camX: Number.isFinite(Number(p.camX)) ? Number(p.camX) : undefined,
      camY: Number.isFinite(Number(p.camY)) ? Number(p.camY) : undefined,
      camZ: Number.isFinite(Number(p.camZ)) ? Number(p.camZ) : undefined,
      bench: Number(p.bench) === 2 ? 2 : undefined,
      ...bg
    };
  }
  return {
    x: Number(p.x) || 0,
    y: Number(p.y) || 0,
    z: Number(p.z) || 0,
    rotY: Number(p.rotY) || 0,
    scale: Number(p.scale) > 0.05 ? Number(p.scale) : 1,
    ...bg
  };
}

function writeApproach3dPose(themeId, pose) {
  if (!themeId || !pose) return;
  const all = readAllApproach3dPoses();
  const prev = all[themeId] && typeof all[themeId] === 'object' ? all[themeId] : {};
  const next = (pose.abs || (pose.sx != null && pose.sy != null))
    ? {
      abs: 1,
      x: Number.isFinite(Number(pose.x)) ? Number(pose.x) : 0,
      y: Number.isFinite(Number(pose.y)) ? Number(pose.y) : 0,
      z: Number.isFinite(Number(pose.z)) ? Number(pose.z) : 0,
      rotY: Number.isFinite(Number(pose.rotY)) ? Number(pose.rotY) : 0,
      sx: Number(pose.sx) > 0.05 ? Number(pose.sx) : 1,
      sy: Number(pose.sy) > 0.05 ? Number(pose.sy) : 1,
      sz: Number(pose.sz) > 0.05 ? Number(pose.sz) : 1,
      camX: Number.isFinite(Number(pose.camX)) ? Number(pose.camX) : undefined,
      camY: Number.isFinite(Number(pose.camY)) ? Number(pose.camY) : undefined,
      camZ: Number.isFinite(Number(pose.camZ)) ? Number(pose.camZ) : undefined,
      bench: Number(pose.bench) === 2 ? 2 : undefined
    }
    : {
      x: Number(pose.x) || 0,
      y: Number(pose.y) || 0,
      z: Number(pose.z) || 0,
      rotY: Number(pose.rotY) || 0,
      scale: Number(pose.scale) > 0.05 ? Number(pose.scale) : 1
    };
  if (prev.bgSize && themeId !== 'banco-falegname') {
    next.bgSize = prev.bgSize;
    next.bgPos = prev.bgPos || 'center';
  }
  all[themeId] = next;
  try { localStorage.setItem(APPROACH3D_POSE_KEY, JSON.stringify(all)); } catch (e) { /* ignore */ }
}

function writeApproachBgFrame(themeId, bg) {
  if (!themeId || !bg?.bgSize) return;
  const all = readAllApproach3dPoses();
  const cur = all[themeId] && typeof all[themeId] === 'object' ? all[themeId] : { abs: 1 };
  cur.bgSize = bg.bgSize;
  cur.bgPos = bg.bgPos || 'center';
  all[themeId] = cur;
  try { localStorage.setItem(APPROACH3D_POSE_KEY, JSON.stringify(all)); } catch (e) { /* ignore */ }
}

function currentEditable3dTheme() {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (theme?.approach3d && theme.approachModel) return theme;
  return null;
}

function syncEdit3dUi() {
  const banner = document.getElementById('edit3dBanner');
  const toggle = document.getElementById('btnEdit3dToggle');
  const lab = document.getElementById('edit3dToggleLab');
  const hint = document.getElementById('edit3dHint');
  const theme = currentEditable3dTheme();
  const can = Boolean(theme);
  banner?.classList.toggle('is-hidden', !edit3dOn);
  radio?.classList.toggle('is-edit-3d', edit3dOn);
  if (toggle) {
    toggle.setAttribute('aria-pressed', edit3dOn ? 'true' : 'false');
    toggle.classList.toggle('is-disabled', false);
  }
  if (lab) lab.textContent = edit3dOn ? 'IN CORSO…' : 'ATTIVA';
  if (hint) {
    hint.textContent = !can
      ? 'Serve un tema 3D in Sfondi (Soggiorno / Falegname).'
      : (edit3dOn
        ? `«${theme.name}»: in alto SALVA per confermare ed uscire.`
        : `Attiva: apre l’inizio animazione di «${theme.name}» per posizionare la radio. La posa resta salvata.`);
  }
}

async function startEdit3dSession() {
  const theme = currentEditable3dTheme();
  if (!theme) {
    flash('SCEGLI TEMA 3D', true);
    return false;
  }
  abortBgAnimCarousel();
  clearBgAnimationTimer();
  stopWorld3dBg();
  try { stopSceneApproach({ keepDom: false, killWorldBg: true }); } catch (e) { /* ignore */ }
  try { openMonitorSettings(false); } catch (e) { /* ignore */ }
  if (chassis) {
    chassis.style.transition = 'none';
    chassis.style.opacity = (isTvMode() && state.power) ? '0.001' : '0';
  }
  edit3dThemeId = theme.id;
  edit3dPoseDraft = readApproach3dPose(theme.id);
  const v = `?v=${APP_VERSION}`;
  const modelPath = approachModelForTheme(theme);
  /* freezeAt numerico = modalità editor (niente tick); la vista è quella di arrivo posa */
  const freezeAt = 1;
  try {
    const mod = await import(`./scene-approach-3d.js?v=${APP_VERSION}`);
    edit3dHandle = mod.playApproach3D({
      modelUrl: `${modelPath}${v}`,
      worldUrl: theme.approachWorld ? `${theme.approachWorld}${v}` : '',
      roomEmptyUrl: theme.approachRoomEmpty ? `${theme.approachRoomEmpty}${v}` : '',
      roomWallUrl: theme.approachRoomWall ? `${theme.approachRoomWall}${v}` : '',
      targetEl: chassis,
      freezeAt,
      editPose: true,
      pose: edit3dPoseDraft,
      preset: theme.approachPreset || 'soggiorno',
      photoAspect: theme.approachPhotoAspect || 0,
      finish: classicTextureMode(),
      onPoseChange: (p) => { edit3dPoseDraft = p; },
      getFace: readGameplayFaceState,
      onFail: () => {
        flash('3D NON DISPONIBILE', true);
        setEdit3dOn(false);
      }
    });
    flash(`MODIFICA 3D · ${String(theme.name || '').toUpperCase()}`, true);
    return true;
  } catch (e) {
    flash('3D NON DISPONIBILE', true);
    return false;
  }
}

function stopEdit3dSession(save) {
  if (save && edit3dThemeId) {
    const pose = edit3dHandle?.getPose?.() || edit3dPoseDraft;
    if (pose) {
      writeApproach3dPose(edit3dThemeId, pose);
      flash('POSA 3D SALVATA', true);
    }
  }
  try { edit3dHandle?.stop?.(); } catch (e) { /* ignore */ }
  edit3dHandle = null;
  edit3dThemeId = '';
  edit3dPoseDraft = null;
  if (chassis) {
    chassis.style.opacity = '1';
    chassis.style.filter = 'none';
  }
  try { applySceneBg(); } catch (e) { /* ignore */ }
}

function setEdit3dOn(on) {
  const want = Boolean(on);
  if (want === edit3dOn) {
    syncEdit3dUi();
    return;
  }
  if (want) {
    if (!currentEditable3dTheme()) {
      flash('SCEGLI TEMA 3D', true);
      syncEdit3dUi();
      return;
    }
    if (displayEditOn) setDisplayEditOn(false);
    edit3dOn = true;
    syncEdit3dUi();
    startEdit3dSession().then((ok) => {
      if (!ok) {
        edit3dOn = false;
        syncEdit3dUi();
      }
    });
    return;
  }
  stopEdit3dSession(true);
  edit3dOn = false;
  syncEdit3dUi();
  scheduleRemoteState();
}

document.getElementById('btnEdit3dToggle')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  setEdit3dOn(!edit3dOn);
});

document.getElementById('btnEdit3dSave')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  if (!edit3dOn) return;
  setEdit3dOn(false);
});

document.getElementById('btnEditDisplayToggle')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  if (!displayEditOn && !canEditDisplaySkin()) {
    flash('SOLO VINTAGE / MINI 50', true);
    return;
  }
  setDisplayEditOn(!displayEditOn);
});

/* ——— Animazione sfondi 3D (solo Vintage 50 + temi approach3d) ——— */
const BG_ANIMATION_KEY = 'mytuner-bg-animation-on';
const BG_ANIM_SEC_KEY = 'mytuner-bg-animation-sec';
const BG_ANIM_CAROUSEL_KEY = 'mytuner-bg-animation-carousel';
const BG_ANIM_CAROUSEL_SEC_KEY = 'mytuner-bg-animation-carousel-sec';
const BG_ANIM_SEC_OPTIONS = [15, 30, 60, 90];
const BG_ANIM_CAROUSEL_SEC_OPTIONS = [3, 5, 10, 15, 20];
const BG_ANIM_RETRY_MS = 12000;
let bgAnimationOn = false;
let bgAnimationSec = 90;
let bgAnimCarouselOn = false;
let bgAnimCarouselSec = 5;
let bgAnimationTimer = 0;
let bgAnimCarouselTimer = 0;
let bgAnimCarouselRunning = false;
let bgAnimCarouselAbort = false;
let bgAnimCarouselHomeId = null;
let bgAnimIgnoreActivityUntil = 0;
let bgAnimApproachFinish = null;
let bgAnimGapResolve = null;

function readBgAnimationOn() {
  try { return localStorage.getItem(BG_ANIMATION_KEY) === '1'; } catch (e) { return false; }
}
function writeBgAnimationOn(on) {
  try { localStorage.setItem(BG_ANIMATION_KEY, on ? '1' : '0'); } catch (e) { /* ignore */ }
}
function readBgAnimationSec() {
  try {
    const n = Number(localStorage.getItem(BG_ANIM_SEC_KEY));
    if (BG_ANIM_SEC_OPTIONS.includes(n)) return n;
  } catch (e) { /* ignore */ }
  return 90;
}
function writeBgAnimationSec(sec) {
  try { localStorage.setItem(BG_ANIM_SEC_KEY, String(sec)); } catch (e) { /* ignore */ }
}
function readBgAnimCarouselOn() {
  try { return localStorage.getItem(BG_ANIM_CAROUSEL_KEY) === '1'; } catch (e) { return false; }
}
function writeBgAnimCarouselOn(on) {
  try { localStorage.setItem(BG_ANIM_CAROUSEL_KEY, on ? '1' : '0'); } catch (e) { /* ignore */ }
}
function readBgAnimCarouselSec() {
  try {
    const n = Number(localStorage.getItem(BG_ANIM_CAROUSEL_SEC_KEY));
    if (BG_ANIM_CAROUSEL_SEC_OPTIONS.includes(n)) return n;
  } catch (e) { /* ignore */ }
  return 5;
}
function writeBgAnimCarouselSec(sec) {
  try { localStorage.setItem(BG_ANIM_CAROUSEL_SEC_KEY, String(sec)); } catch (e) { /* ignore */ }
}
function bgAnimationIntervalMs() {
  return Math.max(15, bgAnimationSec || 90) * 1000;
}
function bgAnimCarouselGapMs() {
  return Math.max(3, bgAnimCarouselSec || 5) * 1000;
}

const CAROUSEL_PREFERRED_ORDER = [
  'soggiorno-radio',
  'ballo-salotto',
  'scaffale-legno-noce',
  'banco-falegname',
  'ballo-salotto-out',
  'scaffale-panoramico'
];

function isAnimatableTheme(t) {
  if (!t || t.disabled) return false;
  if (t.approach && ((t.approach3d && t.approachModel) || (t.approachVideo && t.videoBg))) return true;
  if (t.clickZoom && t.image) return true;
  return false;
}

function approach3dThemes() {
  const eligible = BG_THEMES.filter((t) => isAnimatableTheme(t) && bgThemeSelectable(t.id));
  /* Ordina secondo la sequenza intervallata: i due temi video ballo NON sono mai adiacenti. */
  const byId = new Map(eligible.map((t) => [t.id, t]));
  const ordered = [];
  CAROUSEL_PREFERRED_ORDER.forEach((id) => {
    const t = byId.get(id);
    if (t) {
      ordered.push(t);
      byId.delete(id);
    }
  });
  byId.forEach((t) => ordered.push(t));
  return ordered;
}

function currentApproach3dTheme() {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  return isAnimatableTheme(theme) ? theme : null;
}

function canRunBgAnimationIdle() {
  if (!bgAnimationOn) return false;
  if (edit3dOn) return false;
  /* Mai animazioni a schermo nascosto, in standby o con impostazioni aperte. */
  if (document.hidden || radio?.classList.contains('is-idle-standby') || isMonitorSettingsOpen()) return false;
  return approach3dThemes().length > 0;
}

function clearBgAnimationTimer() {
  window.clearTimeout(bgAnimationTimer);
  bgAnimationTimer = 0;
}

function clearBgAnimCarouselTimer() {
  window.clearTimeout(bgAnimCarouselTimer);
  bgAnimCarouselTimer = 0;
}

function restoreBgAnimCarouselHome() {
  if (bgAnimCarouselHomeId === null) return;
  const home = bgAnimCarouselHomeId;
  bgAnimCarouselHomeId = null;
  clearPoseNicheLock();
  clearClassicLive3dFace();
  if (home === bgThemeId) {
    applySceneBg();
    return;
  }
  bgThemeId = home;
  try { persistBgThemeId(); } catch (e) { /* ignore */ }
  applySceneBg();
  try { paintBgThemeList(); } catch (e) { /* ignore */ }
}

function abortBgAnimCarousel() {
  if (!bgAnimCarouselRunning && !bgAnimCarouselTimer && !bgAnimApproachFinish) return;
  bgAnimCarouselAbort = true;
  clearBgAnimCarouselTimer();
  bgAnimCarouselRunning = false;
  try { stopSceneApproach(); } catch (e) { /* ignore */ }
  radio?.classList.remove('is-scene-arriving');
  try { bgAnimApproachFinish?.(); } catch (e) { /* ignore */ }
  if (bgAnimGapResolve) {
    const r = bgAnimGapResolve;
    bgAnimGapResolve = null;
    try { r(); } catch (e) { /* ignore */ }
  }
  restoreBgAnimCarouselHome();
}

function noteBgAnimationActivity() {
  if (!bgAnimationOn) return;
  if (Date.now() < bgAnimIgnoreActivityUntil) return;
  /* Un tocco durante la sequenza NON deve saltare al tema successivo:
     resta su questo tema e il tempo di attesa ricomincia da capo. */
  stayOnCurrentThemeAfterTouch();
}

/* Interrompe solo il passaggio al tema successivo. L'animazione del tema corrente resta dov'è. */
function stayOnCurrentThemeAfterTouch() {
  const sequencing = Boolean(
    bgAnimCarouselRunning || bgAnimCarouselTimer || bgAnimGapResolve || bgAnimApproachFinish
  );
  if (sequencing) {
    bgAnimCarouselAbort = true;
    bgAnimCarouselHomeId = null;
    clearBgAnimCarouselTimer();
    if (bgAnimGapResolve) {
      const resume = bgAnimGapResolve;
      bgAnimGapResolve = null;
      try { resume(); } catch (e) { /* ignore */ }
    }
    bgAnimCarouselRunning = false;
  }
  if (canRunBgAnimationIdle()) scheduleBgAnimation(bgAnimationIntervalMs());
  else clearBgAnimationTimer();
}

function scheduleBgAnimation(delayMs) {
  clearBgAnimationTimer();
  if (!canRunBgAnimationIdle()) return;
  if (bgAnimCarouselRunning) return;
  bgAnimationTimer = window.setTimeout(() => {
    bgAnimationTimer = 0;
    runScheduledBgAnimation();
  }, Number.isFinite(delayMs) ? delayMs : bgAnimationIntervalMs());
}

function syncBgAnimationSchedule(opts = {}) {
  if (!canRunBgAnimationIdle()) {
    clearBgAnimationTimer();
    if (!bgAnimationOn) abortBgAnimCarousel();
    return;
  }
  if (bgAnimCarouselRunning) return;
  if (opts.reset || !bgAnimationTimer) scheduleBgAnimation(bgAnimationIntervalMs());
}

function waitBgAnimCarouselGap(ms) {
  return new Promise((resolve) => {
    clearBgAnimCarouselTimer();
    bgAnimGapResolve = resolve;
    bgAnimCarouselTimer = window.setTimeout(() => {
      bgAnimCarouselTimer = 0;
      bgAnimGapResolve = null;
      resolve();
    }, ms);
  });
}

function playSceneApproachAsync(theme, extraOpts = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (bgAnimApproachFinish === finish) bgAnimApproachFinish = null;
      resolve();
    };
    bgAnimApproachFinish = finish;
    try {
      playSceneApproach(theme, { ...extraOpts, onComplete: finish });
    } catch (e) {
      try { stopSceneApproach(); } catch (err) { /* ignore */ }
      if (chassis) {
        chassis.style.opacity = '1';
        chassis.style.filter = 'none';
      }
      finish();
      return;
    }
    /* Safety: sblocca la sequenza se un 3D resta appeso (soggiorno / falegname). */
    window.setTimeout(() => {
      if (done) return;
      try { sceneApproach3dHandle?.stop?.(); } catch (e) { /* ignore */ }
      try { stopSceneApproach(); } catch (e) { /* ignore */ }
      radio?.classList.remove('is-scene-approaching', 'is-scene-arriving');
      if (chassis) {
        chassis.style.opacity = '1';
        chassis.style.filter = 'none';
      }
      finish();
    }, theme?.approach3d ? 28000 : 18000);
  });
}

function orderedCarouselThemes() {
  const all = approach3dThemes();
  if (!all.length) return [];
  const curIdx = all.findIndex((t) => t.id === bgThemeId);
  /* Sempre dal SUCCESSIVO: non rifare subito lo stesso tema. */
  const start = curIdx < 0 ? 0 : (curIdx + 1) % all.length;
  const seq = all.slice(start).concat(all.slice(0, start));
  /* Guardia extra: mai due temi video ballo consecutivi nella sequenza (anche se alcuni temi sono filtrati). */
  for (let i = 0; i < seq.length - 1; i += 1) {
    if (seq[i]?.approachVideo && seq[i + 1]?.approachVideo) {
      const swapIdx = seq.findIndex((t, idx) => idx > i + 1 && !t?.approachVideo);
      if (swapIdx > 0) {
        const tmp = seq[i + 1];
        seq[i + 1] = seq[swapIdx];
        seq[swapIdx] = tmp;
      }
    }
  }
  /* Evita anche che il primo elemento della carrellata sia un video ballo subito dopo un video ballo corrente. */
  const curTheme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (curTheme?.approachVideo && seq[0]?.approachVideo) {
    const swapIdx = seq.findIndex((t, idx) => idx > 0 && !t?.approachVideo);
    if (swapIdx > 0) {
      const tmp = seq[0];
      seq[0] = seq[swapIdx];
      seq[swapIdx] = tmp;
    }
  }
  return seq;
}

async function runBgAnimCarousel() {
  if (isMonitorSettingsOpen()) {
    scheduleBgAnimation(BG_ANIM_RETRY_MS);
    return;
  }
  const themes = orderedCarouselThemes();
  if (!themes.length) {
    scheduleBgAnimation(bgAnimationIntervalMs());
    return;
  }
  bgAnimCarouselRunning = true;
  bgAnimCarouselAbort = false;
  bgAnimCarouselHomeId = bgThemeId;
  bgAnimIgnoreActivityUntil = Date.now() + 400;

  for (let i = 0; i < themes.length; i += 1) {
    if (bgAnimCarouselAbort || !bgAnimationOn || isMonitorSettingsOpen()) break;
    const theme = themes[i];
    bgThemeId = theme.id;
    bgAnimIgnoreActivityUntil = Date.now() + 500;
    await playSceneApproachAsync(theme, { fromAuto: true, fromCarousel: true });
    if (bgAnimCarouselAbort || !bgAnimationOn || isMonitorSettingsOpen()) break;
    if (i < themes.length - 1) {
      if (chassis) {
        chassis.style.transition = 'none';
        chassis.style.opacity = '1';
        chassis.style.filter = 'none';
      }
      radio?.classList.remove('is-scene-approaching', 'is-scene-arriving');
      await waitBgAnimCarouselGap(bgAnimCarouselGapMs());
    }
  }

  bgAnimCarouselRunning = false;
  clearBgAnimCarouselTimer();
  if (!bgAnimCarouselAbort) {
    /* Fine sequenza: resta l’ultimo sfondo della carrellata */
    bgAnimCarouselHomeId = null;
    try { persistBgThemeId(); } catch (e) { /* ignore */ }
    try { paintBgThemeList(); } catch (e) { /* ignore */ }
    try { scheduleRemoteState(); } catch (e) { /* ignore */ }
    if (bgAnimationOn && canRunBgAnimationIdle()) {
      scheduleBgAnimation(bgAnimationIntervalMs());
    }
  }
}

function runScheduledBgAnimation() {
  if (!canRunBgAnimationIdle()) return;
  const busy =
    approachInFlight ||
    Boolean(radio?.classList.contains('is-scene-approaching')) ||
    Boolean(radio?.classList.contains('is-scene-arriving')) ||
    Boolean(videoCamLoop.active && (videoCamLoop.phase === 'move' || videoCamLoop.phase === 'fast-zoom' || videoCamLoop.phase === 'hold-knob' || videoCamLoop.phase === 'hold-start')) ||
    isMonitorSettingsOpen() ||
    displayEditOn ||
    bgAnimCarouselRunning;
  if (busy) {
    scheduleBgAnimation(BG_ANIM_RETRY_MS);
    return;
  }

  /* Animazioni ON: sempre tutta la sequenza (ballo avanti/indietro mai di fila,
     banco falegname, soggiorno radio, i due scaffali). */
  if (approach3dThemes().length > 0) {
    runBgAnimCarousel();
    return;
  }
}

function syncAnimationUi() {
  const toggle = document.getElementById('btnAnimationToggle');
  const lab = document.getElementById('animationToggleLab');
  const carToggle = document.getElementById('btnAnimCarouselToggle');
  const carLab = document.getElementById('animCarouselToggleLab');
  const hint = document.getElementById('animationHint');
  const active = Boolean(bgAnimationOn);
  const has3d = Boolean(currentApproach3dTheme());
  const any3d = approach3dThemes().length > 0;

  if (toggle) toggle.setAttribute('aria-pressed', active ? 'true' : 'false');
  if (lab) lab.textContent = active ? 'ON' : 'OFF';
  if (carToggle) carToggle.setAttribute('aria-pressed', bgAnimCarouselOn ? 'true' : 'false');
  if (carLab) carLab.textContent = bgAnimCarouselOn ? 'ON' : 'OFF';
  document.querySelectorAll('#animIntervalRow .anim-interval-btn').forEach((btn) => {
    const on = Number(btn.dataset.sec) === bgAnimationSec;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('#animCarouselSecRow .anim-interval-btn').forEach((btn) => {
    const on = Number(btn.dataset.sec) === bgAnimCarouselSec;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (hint) {
    if (!active) {
      hint.textContent = 'OFF. Con ON scorrono: Ballo avanti, Scaffale noce, Falegname, Ballo indietro, Scaffale panoramico, Soggiorno radio.';
    } else if (any3d) {
      const gap = bgAnimCarouselOn ? bgAnimCarouselSec : 5;
      hint.textContent = `ON: tutte le scene, ${gap}s tra una e l’altra. Un tocco resta su questo tema e riazzera l’attesa (${bgAnimationSec}s).`;
    } else {
      hint.textContent = 'ON: nessuna scena animata disponibile per questa radio.';
    }
  }
}

function setBgAnimationOn(on) {
  bgAnimationOn = Boolean(on);
  writeBgAnimationOn(bgAnimationOn);
  syncAnimationUi();
  if (bgAnimationOn) scheduleBgAnimation(bgAnimationIntervalMs());
  else {
    abortBgAnimCarousel();
    clearBgAnimationTimer();
  }
  scheduleRemoteState();
}

function setBgAnimationSec(sec) {
  const n = Number(sec);
  bgAnimationSec = BG_ANIM_SEC_OPTIONS.includes(n) ? n : 90;
  writeBgAnimationSec(bgAnimationSec);
  syncAnimationUi();
  if (bgAnimationOn && !bgAnimCarouselRunning) scheduleBgAnimation(bgAnimationIntervalMs());
  scheduleRemoteState();
}

function setBgAnimCarouselOn(on) {
  bgAnimCarouselOn = Boolean(on);
  writeBgAnimCarouselOn(bgAnimCarouselOn);
  syncAnimationUi();
  if (bgAnimationOn && !bgAnimCarouselRunning) scheduleBgAnimation(bgAnimationIntervalMs());
  scheduleRemoteState();
}

function setBgAnimCarouselSec(sec) {
  const n = Number(sec);
  bgAnimCarouselSec = BG_ANIM_CAROUSEL_SEC_OPTIONS.includes(n) ? n : 5;
  writeBgAnimCarouselSec(bgAnimCarouselSec);
  syncAnimationUi();
  scheduleRemoteState();
}

function openAnimationPane(on, opts = {}) {
  const pane = document.getElementById('monitorAnimationPane');
  if (!pane) return;
  if (on) {
    syncAnimationUi();
    showSettingsPage('animation', { dir: opts.dir || 'forward', instant: opts.instant });
    paintSettingsFocus();
  } else {
    showSettingsPage('home2', { dir: opts.dir || 'back', instant: opts.instant });
    paintSettingsFocus();
  }
  scheduleRemoteState();
}

let sysVolUi = 0.5; /* 0–1, volume totale (dispositivo o radio) */
let sysVolNative = false;

function applyAppMasterVolume(level01) {
  const before = state.volume;
  state.volume = clamp(Number(level01) * 10, 0, 10);
  if (state.volume === before) return;
  paintVolume({ animate: false });
  if (videoAudioLatched) setStationVideoGain();
  if (castUi.casting) {
    muteTabletAudio(true);
    setCastVolume(state.volume / 10);
  } else if (iosBgHandoff) {
    audio.volume = clamp(state.volume / 10, 0, 1);
  } else if (!videoAudioLatched) {
    try { engine.start(); } catch (_) { /* ignore */ }
    engine.setVolume(state.volume / 10);
  }
  persistFace();
}

function paintSysVolUi() {
  const slider = document.getElementById('sysVolSlider');
  const readout = document.getElementById('sysVolReadout');
  const pct = Math.round(clamp(sysVolUi, 0, 1) * 100);
  if (slider && Number(slider.value) !== pct) slider.value = String(pct);
  if (readout) readout.textContent = `${pct}%`;
}

async function refreshSysVolFromDevice() {
  try {
    const native = window.MyTunerNative;
    if (native?.isNative?.() && native.getSystemVolume) {
      const res = await native.getSystemVolume();
      if (res && Number.isFinite(res.level)) {
        sysVolNative = true;
        sysVolUi = clamp(res.level, 0, 1);
        paintSysVolUi();
        return;
      }
    }
  } catch (_) { /* ignore */ }
  sysVolNative = false;
  sysVolUi = clamp(state.volume / 10, 0, 1);
  paintSysVolUi();
}

async function setSysVolUi(level01, opts = {}) {
  const next = clamp(Number(level01) || 0, 0, 1);
  sysVolUi = next;
  paintSysVolUi();
  if (sysVolNative) {
    try {
      const res = await window.MyTunerNative?.setSystemVolume?.(next, { showUi: Boolean(opts.showUi) });
      if (res && Number.isFinite(res.level)) sysVolUi = clamp(res.level, 0, 1);
      paintSysVolUi();
    } catch (_) { /* ignore */ }
  } else {
    applyAppMasterVolume(next);
  }
  if (opts.preview) {
    try { playKeyClick(); } catch (_) { /* ignore */ }
  }
}

function paintUiFxPane() {
  const slider = document.getElementById('uiFxVolSlider');
  const readout = document.getElementById('uiFxVolReadout');
  /* UI 0–100 = uiFxVol; l’audio usa uiFxLevel() (50% = volume originale) */
  const pct = Math.round(clamp(uiFxVol, 0, 1) * 100);
  if (slider && Number(slider.value) !== pct) slider.value = String(pct);
  if (readout) readout.textContent = `${pct}%`;
  paintSysVolUi();
  refreshSysVolFromDevice();
}

function openUiFxPane(on, opts = {}) {
  const pane = document.getElementById('monitorUiFxPane');
  if (!pane) return;
  if (on) {
    paintUiFxPane();
    showSettingsPage('sounds', { dir: opts.dir || 'forward', instant: opts.instant });
    paintSettingsFocus();
  } else {
    showSettingsPage('home2', { dir: opts.dir || 'back', instant: opts.instant });
    paintSettingsFocus();
  }
  scheduleRemoteState();
}

(() => {
  const slider = document.getElementById('uiFxVolSlider');
  const minus = document.getElementById('btnUiFxMinus');
  const plus = document.getElementById('btnUiFxPlus');
  if (slider && slider.dataset.bound !== '1') {
    slider.dataset.bound = '1';
    slider.addEventListener('input', () => {
      setUiFxVol(Number(slider.value) / 100, { quiet: true });
    });
    slider.addEventListener('change', () => {
      setUiFxVol(Number(slider.value) / 100, { preview: true });
    });
  }
  const stepFx = (delta) => {
    const next = Math.round(clamp(uiFxVol, 0, 1) * 100) + delta;
    setUiFxVol(clamp(next, 0, 100) / 100, { preview: true });
  };
  if (minus && minus.dataset.bound !== '1') {
    minus.dataset.bound = '1';
    minus.addEventListener('click', (event) => {
      event.stopPropagation();
      stepFx(-1);
    });
  }
  if (plus && plus.dataset.bound !== '1') {
    plus.dataset.bound = '1';
    plus.addEventListener('click', (event) => {
      event.stopPropagation();
      stepFx(1);
    });
  }

  const sysSlider = document.getElementById('sysVolSlider');
  const sysMinus = document.getElementById('btnSysVolMinus');
  const sysPlus = document.getElementById('btnSysVolPlus');
  if (sysSlider && sysSlider.dataset.bound !== '1') {
    sysSlider.dataset.bound = '1';
    sysSlider.addEventListener('input', () => {
      setSysVolUi(Number(sysSlider.value) / 100, { quiet: true });
    });
    sysSlider.addEventListener('change', () => {
      setSysVolUi(Number(sysSlider.value) / 100, { showUi: true, preview: true });
    });
  }
  const stepSys = (delta) => {
    const next = Math.round(clamp(sysVolUi, 0, 1) * 100) + delta;
    setSysVolUi(clamp(next, 0, 100) / 100, { showUi: true, preview: true });
  };
  if (sysMinus && sysMinus.dataset.bound !== '1') {
    sysMinus.dataset.bound = '1';
    sysMinus.addEventListener('click', (event) => {
      event.stopPropagation();
      stepSys(-1);
    });
  }
  if (sysPlus && sysPlus.dataset.bound !== '1') {
    sysPlus.dataset.bound = '1';
    sysPlus.addEventListener('click', (event) => {
      event.stopPropagation();
      stepSys(1);
    });
  }
})();

document.getElementById('btnAnimationToggle')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  setBgAnimationOn(!bgAnimationOn);
});

document.getElementById('animIntervalRow')?.addEventListener('click', (event) => {
  const btn = event.target.closest?.('.anim-interval-btn');
  if (!btn) return;
  event.stopPropagation();
  playKeyClick();
  setBgAnimationSec(Number(btn.dataset.sec));
});

document.getElementById('btnAnimCarouselToggle')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  setBgAnimCarouselOn(!bgAnimCarouselOn);
});

document.getElementById('animCarouselSecRow')?.addEventListener('click', (event) => {
  const btn = event.target.closest?.('.anim-interval-btn');
  if (!btn) return;
  event.stopPropagation();
  playKeyClick();
  setBgAnimCarouselSec(Number(btn.dataset.sec));
});

document.getElementById('btnSettingsBayRimodula')?.addEventListener('click', (event) => {
  event.stopPropagation();
  playKeyClick();
  if (!displayEditOn || !canEditDisplaySkin()) return;
  bayMarqueeMode = true;
  flash('DISEGNA RIQUADRO', true);
  syncDisplayEditUi();
});

(function bindSettingsBayEditGestures() {
  const bay = document.getElementById('settingsBay');
  const panel = document.getElementById('monitorSettings');
  const marquee = document.getElementById('settingsBayMarquee');
  if (!bay || !panel) return;

  function canManipulate() {
    return displayEditOn && canEditDisplaySkin() && isMonitorSettingsOpen() && !bayMarqueeMode;
  }

  function onBayPointerDown(event) {
    if (!canManipulate()) return;
    if (event.target.closest?.('#btnSettingsBayRimodula')) return;
    const handle = event.target.closest?.('.settings-bay-handle');
    const mode = handle ? (handle.getAttribute('data-handle') || 'se') : 'move';
    if (!handle && !event.target.closest?.('.monitor-settings')) return;
    event.preventDefault();
    event.stopPropagation();
    const r = bay.getBoundingClientRect();
    bayDrag = {
      mode,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      orig: { left: r.left, top: r.top, width: r.width, height: r.height }
    };
    try { bay.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    settingsSwipeLock = true;
  }

  function onBayPointerMove(event) {
    if (!bayDrag || event.pointerId !== bayDrag.pointerId) return;
    const dx = event.clientX - bayDrag.startX;
    const dy = event.clientY - bayDrag.startY;
    const o = bayDrag.orig;
    let left = o.left;
    let top = o.top;
    let width = o.width;
    let height = o.height;
    const minW = 72;
    const minH = 72;
    const g = glassRectForBay();
    if (bayDrag.mode === 'move') {
      left = o.left + dx;
      top = o.top + dy;
    } else {
      const m = bayDrag.mode;
      if (m.includes('e')) width = Math.max(minW, o.width + dx);
      if (m.includes('s')) height = Math.max(minH, o.height + dy);
      if (m.includes('w')) {
        width = Math.max(minW, o.width - dx);
        left = o.left + (o.width - width);
      }
      if (m.includes('n')) {
        height = Math.max(minH, o.height - dy);
        top = o.top + (o.height - height);
      }
    }
    if (g) {
      left = clamp(left, g.left, g.right - minW);
      top = clamp(top, g.top, g.bottom - minH);
      width = clamp(width, minW, g.right - left);
      height = clamp(height, minH, g.bottom - top);
    }
    const pct = bayRectToPercent(left, top, width, height);
    if (!pct) return;
    const important = radioSkinId === 'mini50' ? 'important' : undefined;
    bay.style.setProperty('left', `${pct.left}%`, important);
    bay.style.setProperty('top', `${pct.top}%`, important);
    bay.style.setProperty('width', `${pct.width}%`, important);
    bay.style.setProperty('height', `${pct.height}%`, important);
  }

  function onBayPointerUp(event) {
    if (!bayDrag || event.pointerId !== bayDrag.pointerId) return;
    bayDrag = null;
    settingsSwipeLock = false;
    saveBayFromElement();
  }

  bay.addEventListener('pointerdown', onBayPointerDown, true);
  bay.addEventListener('pointermove', onBayPointerMove, true);
  bay.addEventListener('pointerup', onBayPointerUp, true);
  bay.addEventListener('pointercancel', onBayPointerUp, true);

  /* Rimodula: selezione a rettangolo (come mouse destro Windows) */
  let mq = null;
  function onMarqueeDown(event) {
    if (!bayMarqueeMode || !displayEditOn || !canEditDisplaySkin()) return;
    if (event.target.closest?.('#btnSettingsBayRimodula, .settings-bay-handle, .monitor-settings button')) return;
    const g = glassRectForBay();
    if (!g) return;
    event.preventDefault();
    event.stopPropagation();
    mq = {
      pointerId: event.pointerId,
      x0: clamp(event.clientX, g.left, g.right),
      y0: clamp(event.clientY, g.top, g.bottom)
    };
    marquee?.classList.remove('is-hidden');
    if (marquee) {
      marquee.style.left = `${mq.x0}px`;
      marquee.style.top = `${mq.y0}px`;
      marquee.style.width = '0px';
      marquee.style.height = '0px';
    }
    settingsSwipeLock = true;
  }
  function onMarqueeMove(event) {
    if (!mq || event.pointerId !== mq.pointerId || !marquee) return;
    const g = glassRectForBay();
    if (!g) return;
    const x1 = clamp(event.clientX, g.left, g.right);
    const y1 = clamp(event.clientY, g.top, g.bottom);
    const left = Math.min(mq.x0, x1);
    const top = Math.min(mq.y0, y1);
    marquee.style.left = `${left}px`;
    marquee.style.top = `${top}px`;
    marquee.style.width = `${Math.abs(x1 - mq.x0)}px`;
    marquee.style.height = `${Math.abs(y1 - mq.y0)}px`;
  }
  function onMarqueeUp(event) {
    if (!mq || event.pointerId !== mq.pointerId) return;
    const g = glassRectForBay();
    const x1 = event.clientX;
    const y1 = event.clientY;
    const left = Math.min(mq.x0, x1);
    const top = Math.min(mq.y0, y1);
    const width = Math.abs(x1 - mq.x0);
    const height = Math.abs(y1 - mq.y0);
    mq = null;
    settingsSwipeLock = false;
    marquee?.classList.add('is-hidden');
    bayMarqueeMode = false;
    if (g && width >= 48 && height >= 48) {
      const pct = bayRectToPercent(
        clamp(left, g.left, g.right),
        clamp(top, g.top, g.bottom),
        width,
        height
      );
      if (pct) {
        writeSettingsBayRect(pct);
        applyV50SettingsBayRect();
        flash('RIQUADRO SALVATO', true);
      }
    }
    syncDisplayEditUi();
  }

  window.addEventListener('pointerdown', onMarqueeDown, true);
  window.addEventListener('pointermove', onMarqueeMove, true);
  window.addEventListener('pointerup', onMarqueeUp, true);
  window.addEventListener('pointercancel', onMarqueeUp, true);
})();

radioSkinId = readRadioSkinId();
displayEditOn = readDisplayEditOn();
bgAnimationOn = readBgAnimationOn();
bgAnimationSec = readBgAnimationSec();
bgAnimCarouselOn = readBgAnimCarouselOn();
bgAnimCarouselSec = readBgAnimCarouselSec();
applyRadioSkin();
applyV50SettingsBayRect();
syncDisplayEditUi();
syncAnimationUi();
prepareRadioSkinCarousel();
window.setTimeout(() => { try { warmVintageSkin(); } catch (e) { /* ignore */ } }, 500);

bgThemeId = resolveBgThemeIdForSkin(readBgThemeId());
try { persistBgThemeId(); } catch (e) { /* ignore */ }
loadFalegFreezeFromStorage();
try { warmFalegnameBgMemory(); } catch (e) { /* ignore */ }
/* Avvio: freeze fisso all’arrivo (+ radio), poi upgrade 3D. Animazione solo dal timer. */
loadSoggiornoFreezeFromStorage();
applySceneBg();
try { paintBgThemeList(); } catch (e) { /* ignore */ }
{
  const bootTheme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (bootTheme?.approachWorld) {
    /* Radio sempre visibile anche al primo boot: mai salone vuoto senza radio. */
    applyStableApproachBridge(bootTheme);
    /* Non rubare banda a salotto.glb durante il boot: preload altri sfondi dopo. */
    try { bootParkedSceneWorld({ keepChassisVisible: true }); } catch (e) { /* ignore */ }
    if (!isIOS) {
      window.setTimeout(() => { try { preloadApproach3DAssets(); } catch (e) { /* ignore */ } }, 3500);
    }
  }
}
/* Dopo decode HQ: riapplica il framing di fine-animazione (non il vuoto intero). */
warmFalegnameBgMemory()
  .catch(() => {})
  .then(() => {
    if (bgThemeId === 'banco-falegname') {
      try { restoreFalegFreezeCss(); } catch (e) { /* ignore */ }
    }
  });
syncBgAnimationSchedule();
window.addEventListener('resize', scheduleFullscreenFit, { passive: true });
window.addEventListener('orientationchange', scheduleFullscreenFit, { passive: true });
if (window.visualViewport) {
  let vvW = 0;
  let vvH = 0;
  const onVisualViewport = () => {
    const w = Math.round(window.visualViewport.width);
    const h = Math.round(window.visualViewport.height);
    if (w === vvW && h === vvH) return;
    vvW = w;
    vvH = h;
    scheduleFullscreenFit();
  };
  window.visualViewport.addEventListener('resize', onVisualViewport, { passive: true });
  window.visualViewport.addEventListener('scroll', onVisualViewport, { passive: true });
}

/* ——— Smartphone landscape: dimensione radio Standard / Full (tutte le skin) ——— */
function phoneRadioSizeApplies(el) {
  if (!el || !phoneLandscapeMq.matches) return false;
  const c = el.classList;
  return !c.contains('is-fit-fullscreen') && !c.contains('is-scene-niche');
}

/* Durante carrellata / facciata 3D / pin post-arrivo la misura non cambia. */
function phoneRadioSizeFrozen(el) {
  const c = el?.classList;
  return Boolean(
    classicFaceSettled
    || (c && (c.contains('is-scene-approaching') || c.contains('is-scene-arriving') || c.contains('is-live-3d-face')))
  );
}

/** Classi di dimensione per una radio (live o ghost dello slide): sincrono, niente ricalcolo dopo. */
function applyPhoneRadioSizeClasses(el) {
  if (!el || phoneRadioSizeFrozen(el)) return false;
  const on = phoneRadioSizeApplies(el);
  const isClassic = !el.classList.contains('skin-vintage50') && !el.classList.contains('skin-mini50') && !el.classList.contains('skin-sonora');
  const small = on && phoneRadioSize === 'standard' && isClassic;
  const full = on && phoneRadioSize === 'full';
  const changed = el.classList.contains('is-classic-phone-small') !== small
    || el.classList.contains('is-phone-full') !== full;
  if (changed) {
    el.classList.toggle('is-classic-phone-small', small);
    el.classList.toggle('is-phone-full', full);
  }
  return changed;
}

function syncPhoneRadioSize() {
  if (!radio || !applyPhoneRadioSizeClasses(radio)) return;
  try { placeTuneBridge(); } catch (e) { /* ignore */ }
  requestAnimationFrame(() => {
    try { placeTuneBridge(); scheduleMarqueeSync(); } catch (e) { /* ignore */ }
  });
  scheduleStableGameplayPose(60);
}

function setPhoneRadioSize(next) {
  phoneRadioSize = next === 'full' ? 'full' : 'standard';
  try { localStorage.setItem(PHONE_RADIO_SIZE_KEY, phoneRadioSize); } catch (e) { /* ignore */ }
  syncPhoneRadioSize();
}

let phoneSizePopEl = null;
function closePhoneSizePop() {
  phoneSizePopEl?.classList.add('is-hidden');
}
function openPhoneSizePop() {
  if (!phoneSizePopEl) {
    phoneSizePopEl = document.createElement('div');
    phoneSizePopEl.className = 'classic-size-pop is-hidden';
    phoneSizePopEl.innerHTML = `
      <div class="classic-size-pop-card" role="dialog" aria-label="Dimensione radio">
        <div class="classic-size-pop-title">Dimensione radio</div>
        <button type="button" class="classic-size-pop-btn" data-size="standard">Standard</button>
        <button type="button" class="classic-size-pop-btn" data-size="full">Full</button>
      </div>`;
    phoneSizePopEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-size]');
      if (btn) setPhoneRadioSize(btn.dataset.size);
      closePhoneSizePop();
    });
    document.body.appendChild(phoneSizePopEl);
  }
  phoneSizePopEl.querySelectorAll('[data-size]').forEach((b) => {
    b.classList.toggle('is-on', b.dataset.size === phoneRadioSize);
  });
  phoneSizePopEl.classList.remove('is-hidden');
}

(function initPhoneRadioSize() {
  if (!radio) return;
  new MutationObserver(syncPhoneRadioSize).observe(radio, { attributes: true, attributeFilter: ['class'] });
  phoneLandscapeMq.addEventListener?.('change', syncPhoneRadioSize);
  window.addEventListener('resize', syncPhoneRadioSize, { passive: true });
  syncPhoneRadioSize();

  const SKIP = 'button, input, select, textarea, a, [role="slider"], .knob, .knob-slot, .vol-wrap, .band-body, .key-well, .lamp, .spec, .monitor-settings, .monitor-cast, .settings-bay, .alarm-ring-panel, .classic-size-pop';
  let holdTimer = 0;
  let sx = 0;
  let sy = 0;
  let swallowClick = false;
  const cancel = () => { window.clearTimeout(holdTimer); holdTimer = 0; };
  document.addEventListener('pointerdown', (event) => {
    cancel();
    if (!phoneRadioSizeApplies(radio) || phoneRadioSizeFrozen(radio) || radio.classList.contains('is-skin-sliding')) return;
    if (event.target?.closest?.(SKIP)) return;
    sx = event.clientX;
    sy = event.clientY;
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      if (radio.classList.contains('is-skin-sliding')) return;
      swallowClick = true;
      openPhoneSizePop();
    }, 650);
  }, true);
  document.addEventListener('pointermove', (event) => {
    if (holdTimer && Math.hypot(event.clientX - sx, event.clientY - sy) > 10) cancel();
  }, true);
  const release = () => {
    cancel();
    if (swallowClick) window.setTimeout(() => { swallowClick = false; }, 400);
  };
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', release, true);
  /* Il click del rilascio dopo la pressione lunga non deve chiudere il popup né toccare la radio */
  document.addEventListener('click', (event) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.stopPropagation();
    event.preventDefault();
  }, true);
})();

function hideSettingsSubpanes() {
  showSettingsPage('home', { instant: true });
}

function paintSettingsFocus() {
  const buttons = settingsIconButtons();
  if (!buttons.length) return;
  settingsFocus = ((settingsFocus % buttons.length) + buttons.length) % buttons.length;
  /* Cerchio focus solo con telecomando collegato (navigazione da remote) */
  const showRing = Boolean(remoteLinked);
  buttons.forEach((btn, i) => {
    const on = showRing && i === settingsFocus;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}

function openMonitorSettings(on, opts = {}) {
  const panel = document.getElementById('monitorSettings');
  const btn = document.getElementById('btnSpecSettings');
  if (!panel) return;
  const preservePage = Boolean(opts.preservePage);
  if (on) radio?.classList.remove('is-settings-offscreen');
  if (on) {
    try { openCastPicker(false); } catch (e) { /* ignore */ }
    /* Nuova apertura manuale: non ripristinare una sospensione video */
    if (!preservePage) settingsSuspendedForVideo = false;
  }
  /* Pulisci eventuali residui della gesture di apertura/chiusura */
  if (!opts.keepPeek) {
    panel.classList.remove('is-finger-drag', 'is-finger-snap', 'is-peek-open');
    panel.style.transition = '';
    panel.style.transform = '';
  }
  panel.classList.toggle('is-hidden', !on);
  btn?.classList.toggle('is-open', Boolean(on));
  if (on) {
    /* Impostazioni aperte: nessuna animazione deve partire o continuare; su tema video resta in zoom gameplay. */
    clearBgAnimationTimer();
    if (bgAnimCarouselRunning || bgAnimCarouselTimer || bgAnimApproachFinish) {
      try { abortBgAnimCarousel(); } catch (e) { /* ignore */ }
    }
    if (videoCamLoop.active && videoCamLoop.themeId === bgThemeId) {
      if (videoCamLoop.mode === 'video-loop') {
        if (videoCamLoop.p < 0.995) {
          try { triggerVideoFastZoomToNear(); } catch (e) { /* ignore */ }
        } else {
          videoCamLoop.phase = 'hold-near';
          videoCamLoop.phaseElapsed = 0;
          videoCamLoop.phaseDuration = VIDEO_CAM_END_HOLD_MS;
        }
      } else if (videoCamLoop.phase === 'hold-near') {
        videoCamLoop.phaseElapsed = 0;
      }
    }
    if (!preservePage) {
      settingsFocus = 0;
      settingsTrail = false;
      showSettingsPage('home', { instant: true });
    }
    paintDeviceNameLabel();
    paintSettingsFocus();
  } else {
    if (!preservePage) {
      settingsTrail = false;
      showSettingsPage('home', { instant: true });
    }
    if (videoCamLoop.active && videoCamLoop.themeId === bgThemeId) {
      videoCamLoop.lastNow = performance.now();
      if (videoCamLoop.phase === 'hold-near' || videoCamLoop.phase === 'hold-start') {
        videoCamLoop.phaseElapsed = 0;
      }
    }
    try { syncBgAnimationSchedule({ reset: true }); } catch (e) { /* ignore */ }
  }
  try { syncDisplayEditUi(); } catch (e) { /* ignore */ }
  scheduleRemoteState();
}

function appendDeviceNameChar(ch) {
  const input = document.getElementById('deviceNameInput');
  if (!input) return;
  const max = Number(input.maxLength) > 0 ? Number(input.maxLength) : 48;
  const cur = String(input.value || '');
  if (cur.length >= max) return;
  input.value = cur + ch;
}

function deleteDeviceNameChar() {
  const input = document.getElementById('deviceNameInput');
  if (!input) return;
  input.value = String(input.value || '').slice(0, -1);
}

function paintDeviceKbShift() {
  const kb = document.getElementById('deviceNameKb');
  if (!kb) return;
  kb.querySelectorAll('[data-key]').forEach((btn) => {
    const key = btn.getAttribute('data-key') || '';
    if (key === 'shift') {
      btn.classList.toggle('is-shift-on', deviceKbShift);
      return;
    }
    if (key.length === 1 && /[a-z]/i.test(key)) {
      btn.textContent = deviceKbShift ? key.toUpperCase() : key.toLowerCase();
    }
  });
}

function bindDeviceNameKeyboard() {
  const kb = document.getElementById('deviceNameKb');
  const input = document.getElementById('deviceNameInput');
  if (!kb || kb.dataset.bound === '1') return;
  kb.dataset.bound = '1';

  const rows = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'back'],
    ['space']
  ];
  kb.innerHTML = '';
  rows.forEach((row) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'device-kb-row';
    row.forEach((key) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'device-kb-key';
      btn.dataset.key = key;
      if (key === 'shift') {
        btn.classList.add('util');
        btn.textContent = '⇧';
        btn.setAttribute('aria-label', 'Maiuscolo');
      } else if (key === 'back') {
        btn.classList.add('util', 'back');
        btn.textContent = '⌫';
        btn.setAttribute('aria-label', 'Cancella');
      } else if (key === 'space') {
        btn.classList.add('space');
        btn.textContent = 'spazio';
        btn.setAttribute('aria-label', 'Spazio');
      } else {
        btn.textContent = key;
      }
      rowEl.appendChild(btn);
    });
    kb.appendChild(rowEl);
  });

  const press = (btn) => {
    const key = btn?.dataset?.key;
    if (!key) return;
    if (key === 'shift') {
      deviceKbShift = !deviceKbShift;
      paintDeviceKbShift();
      return;
    }
    if (key === 'back') {
      deleteDeviceNameChar();
      return;
    }
    if (key === 'space') {
      appendDeviceNameChar(' ');
      return;
    }
    const ch = deviceKbShift ? key.toUpperCase() : key.toLowerCase();
    appendDeviceNameChar(ch);
    if (deviceKbShift) {
      deviceKbShift = false;
      paintDeviceKbShift();
    }
  };

  /* Tap vs swipe: il tasto scatta solo se il dito non ha percorso lo schermo */
  let keyPending = null;
  kb.addEventListener('pointerdown', (event) => {
    const btn = event.target.closest('.device-kb-key');
    if (!btn || !kb.contains(btn)) return;
    if (settingsSwipeLock) return;
    event.preventDefault();
    keyPending = {
      id: event.pointerId,
      btn,
      x: event.clientX,
      y: event.clientY,
      cancelled: false
    };
    btn.classList.add('is-down');
  });
  kb.addEventListener('pointermove', (event) => {
    if (!keyPending || event.pointerId !== keyPending.id) return;
    const dx = event.clientX - keyPending.x;
    const dy = event.clientY - keyPending.y;
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) {
      keyPending.cancelled = true;
      keyPending.btn.classList.remove('is-down');
    }
  });
  const liftKey = (event) => {
    if (!keyPending || (event.pointerId != null && event.pointerId !== keyPending.id)) {
      kb.querySelectorAll('.device-kb-key.is-down').forEach((el) => el.classList.remove('is-down'));
      return;
    }
    const pending = keyPending;
    keyPending = null;
    pending.btn.classList.remove('is-down');
    if (pending.cancelled || settingsSwipeLock) return;
    playKeyClick();
    press(pending.btn);
  };
  kb.addEventListener('pointerup', liftKey);
  kb.addEventListener('pointercancel', liftKey);

  if (input) {
    input.addEventListener('focus', () => {
      /* Niente tastiera di sistema: restiamo sulla custom */
      try { input.blur(); } catch (e) { /* ignore */ }
    });
    input.addEventListener('keydown', (event) => {
      event.preventDefault();
    });
  }
  paintDeviceKbShift();
}

function openDeviceNameEditor(on, opts = {}) {
  const editor = document.getElementById('monitorNameEditor');
  const input = document.getElementById('deviceNameInput');
  if (!editor) return;
  if (on) {
    bindDeviceNameKeyboard();
    deviceKbShift = false;
    paintDeviceKbShift();
    if (input) input.value = guessDeviceName();
    showSettingsPage('user', { dir: opts.dir || 'forward', instant: opts.instant });
  } else {
    showSettingsPage('home', { dir: opts.dir || 'back', instant: opts.instant });
  }
  scheduleRemoteState();
}

let stationsPickMode = null; /* null | 'browse' | 'alarm' */
let stationsFocus = 0;
let alarmWheelFocus = 0;
let alarmFocusTimer = 0;
let alarmDraft = { enabled: false, time: '07:00', mode: 'sound', soundId: 'leggera', stationKey: '' };

function flashAlarmWheelFocus(idx) {
  alarmWheelFocus = Math.max(0, Math.min(3, idx | 0));
  document.querySelectorAll('.alarm-wheel').forEach((el) => {
    const i = Number(el.getAttribute('data-idx') || -1);
    el.classList.toggle('is-focus', i === alarmWheelFocus);
  });
  window.clearTimeout(alarmFocusTimer);
  alarmFocusTimer = window.setTimeout(() => {
    document.querySelectorAll('.alarm-wheel.is-focus').forEach((el) => el.classList.remove('is-focus'));
  }, 500);
}

function alarmDigitsFromTime(time) {
  const m = String(time || '07:00').match(/^(\d{1,2}):(\d{2})$/);
  let hh = m ? Number(m[1]) : 7;
  let mm = m ? Number(m[2]) : 0;
  hh = Math.max(0, Math.min(23, hh | 0));
  mm = Math.max(0, Math.min(59, mm | 0));
  return [
    Math.floor(hh / 10),
    hh % 10,
    Math.floor(mm / 10),
    mm % 10
  ];
}

function alarmTimeFromDigits(d) {
  const digits = d.slice();
  let hh = digits[0] * 10 + digits[1];
  let mm = digits[2] * 10 + digits[3];
  if (hh > 23) {
    digits[0] = 2;
    digits[1] = Math.min(digits[1], 3);
    hh = digits[0] * 10 + digits[1];
  }
  if (digits[2] > 5) digits[2] = 5;
  mm = digits[2] * 10 + digits[3];
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function alarmDigitMax(idx, digits) {
  if (idx === 0) return 2;
  if (idx === 1) return digits[0] === 2 ? 3 : 9;
  if (idx === 2) return 5;
  return 9;
}

function stepAlarmDigitValue(idx, digits, dir) {
  const next = digits.slice();
  const step = dir < 0 ? -1 : 1;
  const max = alarmDigitMax(idx, next);
  next[idx] = (next[idx] + step + (max + 1)) % (max + 1);
  if (idx === 0 && next[0] === 2 && next[1] > 3) next[1] = 3;
  if (idx === 1 && next[0] === 2 && next[1] > 3) next[1] = 3;
  return next;
}

function alarmDigitNeighbor(idx, dir) {
  const digits = alarmDigitsFromTime(alarmDraft.time);
  return stepAlarmDigitValue(idx, digits, dir)[idx];
}

function paintAlarmWheelStrip(idx, { keepOffset = false } = {}) {
  const digits = alarmDigitsFromTime(alarmDraft.time);
  const strip = document.getElementById(`alarmStrip${idx}`);
  const wheel = document.querySelector(`.alarm-wheel[data-idx="${idx}"]`);
  if (!strip || !wheel) return;
  const prev = strip.querySelector('[data-slot="prev"]');
  const cur = strip.querySelector('[data-slot="cur"]');
  const next = strip.querySelector('[data-slot="next"]');
  if (prev) prev.textContent = String(alarmDigitNeighbor(idx, -1));
  if (cur) cur.textContent = String(digits[idx]);
  if (next) next.textContent = String(alarmDigitNeighbor(idx, 1));
  if (!keepOffset) {
    wheel.classList.remove('is-rolling', 'is-snapping');
    strip.style.transform = '';
  }
}

function paintAlarmWheels() {
  for (let i = 0; i < 4; i += 1) paintAlarmWheelStrip(i);
  const power = document.getElementById('alarmPowerBtn');
  power?.classList.toggle('is-on', Boolean(alarmDraft.enabled));
  power?.setAttribute('aria-pressed', alarmDraft.enabled ? 'true' : 'false');
}

function paintAlarmStationChip() {
  const chip = document.getElementById('alarmStationChip');
  if (!chip) return;
  const st = findStationByKey(alarmDraft.stationKey);
  if (alarmDraft.mode !== 'music' || !st) {
    chip.classList.add('is-hidden');
    chip.innerHTML = '';
    return;
  }
  const label = st.name || 'Stazione';
  const mhz = st.band === 'am' ? `${Math.round(st.freq)} kHz` : `${Number(st.freq).toFixed(1)} MHz`;
  chip.innerHTML = '';
  const ico = document.createElement('span');
  ico.className = 'alarm-station-logo-wrap';
  ico.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  img.className = 'alarm-station-logo';
  img.alt = '';
  img.decoding = 'async';
  img.width = 44;
  img.height = 44;
  ico.appendChild(img);
  bindStationLogo(img, ico, st, label);
  const meta = document.createElement('div');
  meta.className = 'alarm-station-meta';
  const nameEl = document.createElement('div');
  nameEl.className = 'alarm-station-name';
  nameEl.textContent = label;
  const freqEl = document.createElement('div');
  freqEl.className = 'alarm-station-freq';
  freqEl.textContent = mhz;
  meta.appendChild(nameEl);
  meta.appendChild(freqEl);
  chip.appendChild(ico);
  chip.appendChild(meta);
  chip.classList.remove('is-hidden');
}

function syncAlarmModeUi() {
  const mode = alarmDraft.mode === 'music' ? 'music' : 'sound';
  for (const el of document.querySelectorAll('input[name="alarmMode"]')) {
    el.checked = el.value === mode;
  }
  document.getElementById('alarmSoundWrap')?.classList.toggle('is-hidden', mode !== 'sound');
  paintAlarmStationChip();
}

function nudgeAlarmDigit(idx, dir, opts = {}) {
  const i = Math.max(0, Math.min(3, idx | 0));
  const digits = stepAlarmDigitValue(i, alarmDigitsFromTime(alarmDraft.time), dir);
  alarmDraft.time = alarmTimeFromDigits(digits);
  paintAlarmWheelStrip(i, { keepOffset: Boolean(opts.keepOffset) });
  if (i === 0) paintAlarmWheelStrip(1, { keepOffset: Boolean(opts.keepOffset) });
  if (!opts.silent) commitAlarmDraft({ quiet: true });
}

function bindAlarmWheelInteractions() {
  const wheels = document.getElementById('alarmWheels');
  if (!wheels || wheels.dataset.bound === '1') return;
  wheels.dataset.bound = '1';
  let drag = null;

  function stripHeight(wheel) {
    const vp = wheel?.querySelector('.alarm-wheel-viewport');
    const h = vp?.getBoundingClientRect().height || 0;
    if (h > 8) return h;
    const raw = getComputedStyle(wheel).getPropertyValue('--alarm-digit-h').trim();
    const px = Number.parseFloat(raw);
    return Math.max(40, Number.isFinite(px) ? px : 56);
  }

  function applyStripOffset(wheel, offsetY) {
    const strip = wheel?.querySelector('.alarm-wheel-strip');
    if (!strip) return;
    const h = stripHeight(wheel);
    strip.style.transform = `translate3d(0, ${-h + offsetY}px, 0)`;
  }

  function stepOnce(dragState, dir) {
    nudgeAlarmDigit(dragState.idx, dir, { keepOffset: true, silent: true });
    playKeyClick();
    paintAlarmWheelStrip(dragState.idx, { keepOffset: true });
  }

  const detachWin = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };

  const onMove = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    event.preventDefault();
    if (!drag.axis) {
      const adx = Math.abs(event.clientX - drag.x);
      const ady = Math.abs(event.clientY - drag.y);
      if (adx < 6 && ady < 6) return;
      drag.axis = ady >= adx * 0.85 ? 'y' : 'x';
      if (drag.axis === 'x') {
        /* Lascia lo swipe orizzontale del menu */
        const wheel = drag.wheel;
        drag = null;
        detachWin();
        wheel?.classList.remove('is-rolling');
        applyStripOffset(wheel, 0);
        return;
      }
    }
    if (drag.axis !== 'y') return;

    const now = performance.now();
    const dy = event.clientY - drag.lastY; /* giù = + → diminuisce; su = − → aumenta */
    const dt = Math.max(8, now - (drag.lastT || now));
    drag.lastY = event.clientY;
    drag.lastT = now;
    drag.offset += dy;
    drag.h = stripHeight(drag.wheel);
    /* Quasi un’intera cifra per tick: meno salti per scorrimento corto */
    const step = Math.max(36, drag.h * 0.88);
    /* Normale = 1 cifra; gesto veloce (~0.55 px/ms) = max 2 */
    const speed = Math.abs(dy) / dt;
    const maxSteps = speed >= 0.55 ? 2 : 1;
    let stepped = 0;

    while (drag.offset >= step && stepped < maxSteps) {
      drag.offset -= step;
      drag.moved = true;
      stepped += 1;
      stepOnce(drag, -1);
    }
    while (drag.offset <= -step && stepped < maxSteps) {
      drag.offset += step;
      drag.moved = true;
      stepped += 1;
      stepOnce(drag, 1);
    }
    /* Scarta l’eccesso: niente burst di 5–6 cifre al frame successivo */
    if (drag.offset >= step) drag.offset = step * 0.45;
    if (drag.offset <= -step) drag.offset = -step * 0.45;
    /* Limita l’offset visuale a ±step così si vedono sempre due cifre */
    const visual = Math.max(-step, Math.min(step, drag.offset));
    applyStripOffset(drag.wheel, visual * (drag.h / step));
  };

  const onUp = (event) => {
    if (!drag || (event.pointerId != null && event.pointerId !== drag.id)) return;
    const cur = drag;
    drag = null;
    detachWin();
    const wheel = cur.wheel;
    const strip = wheel?.querySelector('.alarm-wheel-strip');
    const h = stripHeight(wheel);
    const step = Math.max(36, h * 0.88);
    if (cur.axis === 'y' && Math.abs(cur.offset) >= step * 0.35) {
      stepOnce(cur, cur.offset > 0 ? -1 : 1);
    }
    if (cur.moved || cur.axis === 'y') commitAlarmDraft({ quiet: true });
    wheel?.classList.remove('is-rolling');
    wheel?.classList.add('is-snapping');
    if (strip) {
      strip.style.transition = '';
      strip.style.transform = `translate3d(0, ${-h}px, 0)`;
    }
    window.setTimeout(() => {
      wheel?.classList.remove('is-snapping');
      paintAlarmWheelStrip(cur.idx);
    }, 180);
  };

  wheels.addEventListener('pointerdown', (event) => {
    if (event.button != null && event.button !== 0) return;
    const wheel = event.target.closest('.alarm-wheel');
    if (!wheel) return;
    /* Non far partire lo swipe pagine del menu */
    event.preventDefault();
    event.stopPropagation();
    const idx = Number(wheel.getAttribute('data-idx') || 0);
    flashAlarmWheelFocus(idx);
    const strip = wheel.querySelector('.alarm-wheel-strip');
    wheel.classList.remove('is-snapping');
    wheel.classList.add('is-rolling');
    if (strip) {
      strip.style.transition = 'none';
    }
    drag = {
      id: event.pointerId,
      idx,
      x: event.clientX,
      y: event.clientY,
      lastY: event.clientY,
      lastT: performance.now(),
      offset: 0,
      moved: false,
      axis: null,
      wheel,
      h: stripHeight(wheel)
    };
    applyStripOffset(wheel, 0);
    try { wheel.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    detachWin();
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp, { passive: false });
    window.addEventListener('pointercancel', onUp, { passive: false });
  }, { passive: false });
}

function openAlarmEditor(on, opts = {}) {
  const editor = document.getElementById('monitorAlarmEditor');
  if (!editor) return;
  if (on) {
    if (!opts.preserveDraft) {
      stationsPickMode = null;
      alarmSettings = readAlarmSettings();
      alarmDraft = { ...alarmSettings };
      alarmWheelFocus = 0;
    }
    const sound = document.getElementById('alarmSoundSelect');
    if (sound) sound.value = normalizeAlarmSoundId(alarmDraft.soundId);
    bindAlarmWheelInteractions();
    paintAlarmWheels();
    paintAlarmSoundPicker();
    syncAlarmModeUi();
    const dir = opts.dir || (settingsPage === 'stations' ? 'back' : 'forward');
    showSettingsPage('alarm', { dir, instant: opts.instant });
  } else {
    showSettingsPage('home', { dir: opts.dir || 'back', instant: opts.instant });
  }
  scheduleRemoteState();
}

function syncNativeAlarmClock() {
  try {
    if (!window.MyTunerNative?.scheduleAlarmClock) return;
    if (alarmSettings?.enabled && alarmSettings.time) {
      window.MyTunerNative.scheduleAlarmClock({
        enabled: true,
        time: alarmSettings.time
      }).then((res) => {
        if (res && res.canExact === false) {
          flash('CONSENTI SVEGLIE', true);
        }
      }).catch(() => {});
    } else {
      window.MyTunerNative.cancelAlarmClock?.().catch(() => {});
    }
  } catch (e) { /* ignore */ }
}

function commitAlarmDraft(opts = {}) {
  const sound = document.getElementById('alarmSoundSelect');
  const mode = document.querySelector('input[name="alarmMode"]:checked')?.value || alarmDraft.mode || 'sound';
  alarmDraft.mode = mode === 'music' ? 'music' : 'sound';
  alarmDraft.soundId = normalizeAlarmSoundId(sound?.value);
  alarmSettings = { ...alarmDraft };
  try { localStorage.setItem(ALARM_KEY, JSON.stringify(alarmSettings)); } catch (e) { /* ignore */ }
  paintDialAlarmIco();
  syncNativeAlarmClock();
  if (opts.flash) {
    flash(alarmSettings.enabled ? `SVEGLIA ${alarmSettings.time}` : 'SVEGLIA OFF', true);
  }
}

function saveAlarmFromEditor() {
  commitAlarmDraft({ flash: true });
}

function paintDialAlarmIco() {
  const ico = document.getElementById('dialAlarmIco');
  const armed = Boolean(alarmSettings?.enabled);
  if (ico) {
    ico.hidden = false;
    ico.classList.toggle('is-armed', armed);
    if (armed) {
      ico.title = `Sveglia ${alarmSettings.time || ''}`.trim();
      ico.setAttribute('aria-label', `Sveglia attiva ${alarmSettings.time || ''}`.trim());
    } else {
      ico.title = 'Sveglia spenta';
      ico.setAttribute('aria-label', 'Sveglia spenta');
    }
  }
  const v50Alarm = document.getElementById('v50AlarmLamp');
  if (v50Alarm) v50Alarm.classList.toggle('is-lit', armed);
  const alarmTag = document.getElementById('digitalAlarmTag');
  if (alarmTag) {
    alarmTag.classList.toggle('is-armed', armed);
    alarmTag.setAttribute('aria-label', armed
      ? `Sveglia attiva ${alarmSettings.time || ''}`.trim()
      : 'Sveglia spenta');
  }
}

/* One-shot: dopo che ha suonato non ripete. NON cancellare subito AlarmManager:
   altrimenti si annulla l’intent che deve portare l’app a schermo. */
function disarmAlarmAfterRing() {
  if (!alarmSettings?.enabled) {
    paintDialAlarmIco();
    window.setTimeout(() => {
      try { window.MyTunerNative?.cancelAlarmClock?.(); } catch (e) { /* ignore */ }
    }, 12000);
    return;
  }
  alarmSettings = { ...alarmSettings, enabled: false };
  alarmDraft = { ...alarmDraft, enabled: false };
  try { localStorage.setItem(ALARM_KEY, JSON.stringify(alarmSettings)); } catch (e) { /* ignore */ }
  paintDialAlarmIco();
  paintAlarmWheels();
  window.setTimeout(() => {
    try { window.MyTunerNative?.cancelAlarmClock?.(); } catch (e) { /* ignore */ }
  }, 12000);
}

function paintStationsFocus() {
  const items = [...document.querySelectorAll('#settingsStationsGrid .monitor-station-item')];
  items.forEach((el, i) => {
    el.classList.toggle('is-focus', i === stationsFocus);
  });
  const cur = items[stationsFocus];
  if (cur) {
    try { cur.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* ignore */ }
  }
}

function paintSettingsStationsGrid() {
  const grid = document.getElementById('settingsStationsGrid');
  if (!grid) return;
  const list = allCatalogStations();
  const cur = state.locked || nearest().station;
  const highlightKey = stationsPickMode === 'alarm'
    ? alarmDraft.stationKey
    : (cur ? stationKeyOf({ ...cur, band: cur.band || state.band }) : '');
  grid.innerHTML = '';
  list.forEach((st, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'monitor-station-item';
    btn.setAttribute('role', 'option');
    const key = stationKeyOf(st);
    if (key && key === highlightKey) btn.classList.add('is-active');
    const label = st.name || (st.band === 'am' ? `${Math.round(st.freq)}` : Number(st.freq).toFixed(1));
    const ico = document.createElement('span');
    ico.className = 'monitor-station-ico';
    ico.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.className = 'monitor-station-logo';
    img.alt = '';
    img.decoding = 'async';
    img.width = 32;
    img.height = 32;
    ico.appendChild(img);
    bindStationLogo(img, ico, st, label);
    const nameEl = document.createElement('span');
    nameEl.className = 'monitor-station-name';
    nameEl.textContent = label;
    btn.appendChild(ico);
    btn.appendChild(nameEl);
    btn.title = st.name || '';
    btn.dataset.key = key;
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      playKeyClick();
      stationsFocus = i;
      selectSettingsStation(st);
    });
    grid.appendChild(btn);
  });
  if (stationsFocus >= list.length) stationsFocus = 0;
  paintStationsFocus();
}

function selectSettingsStation(st) {
  if (!st) return;
  if (stationsPickMode === 'alarm') {
    alarmDraft.stationKey = stationKeyOf(st);
    alarmDraft.mode = 'music';
    stationsPickMode = null;
    commitAlarmDraft({ quiet: true });
    openAlarmEditor(true, { preserveDraft: true, dir: 'back' });
    return;
  }
  tuneToStation(st);
  openMonitorSettings(false);
}

function openStationsPane(on, mode = 'browse', opts = {}) {
  const pane = document.getElementById('monitorStationsPane');
  if (!pane) return;
  if (on) {
    stationsPickMode = mode === 'alarm' ? 'alarm' : 'browse';
    stationsFocus = 0;
    paintSettingsStationsGrid();
    showSettingsPage('stations', {
      dir: opts.dir || 'forward',
      instant: opts.instant
    });
  } else if (settingsPage === 'stations') {
    stationsPickMode = null;
    showSettingsPage('home', { dir: opts.dir || 'back', instant: opts.instant });
  } else {
    stationsPickMode = null;
  }
  scheduleRemoteState();
}

/* Idle: tempi on/off separati (anche 30s). Standby = spegne schermo, non lo riaccende. */
const IDLE_SETTINGS_KEY = 'mytuner-idle-v2';
const IDLE_SEC_CHOICES = [30, 60, 120, 180, 300, 600, 900, 1200, 1800];
const IDLE_DEFAULTS = {
  on: { dimSec: 120, standbySec: 300 },
  off: { dimSec: 60, standbySec: 300 }
};

function clampIdleSec(sec, fallback) {
  const n = Number(sec);
  return IDLE_SEC_CHOICES.includes(n) ? n : fallback;
}

function normalizeIdlePair(raw, fallback) {
  return {
    dimSec: clampIdleSec(raw?.dimSec ?? (Number(raw?.dimMin) > 0 ? Number(raw.dimMin) * 60 : NaN), fallback.dimSec),
    standbySec: clampIdleSec(raw?.standbySec ?? (Number(raw?.standbyMin) > 0 ? Number(raw.standbyMin) * 60 : NaN), fallback.standbySec)
  };
}

function readIdleSettings() {
  try {
    const v2 = JSON.parse(localStorage.getItem(IDLE_SETTINGS_KEY) || 'null');
    if (v2 && typeof v2 === 'object') {
      return {
        on: normalizeIdlePair(v2.on || v2, IDLE_DEFAULTS.on),
        off: normalizeIdlePair(v2.off || {}, IDLE_DEFAULTS.off)
      };
    }
    const v1 = JSON.parse(localStorage.getItem('mytuner-idle-v1') || 'null');
    if (v1 && typeof v1 === 'object') {
      return {
        on: normalizeIdlePair({
          dimSec: Number(v1.dimMin) * 60,
          standbySec: Number(v1.standbyMin) * 60
        }, IDLE_DEFAULTS.on),
        off: { ...IDLE_DEFAULTS.off }
      };
    }
  } catch (e) { /* ignore */ }
  return {
    on: { ...IDLE_DEFAULTS.on },
    off: { ...IDLE_DEFAULTS.off }
  };
}

function persistIdleSettings() {
  try {
    localStorage.setItem(IDLE_SETTINGS_KEY, JSON.stringify(idleSettings));
  } catch (e) { /* ignore */ }
}

let idleSettings = readIdleSettings();
/* null | 'onDim' | 'onStandby' | 'offDim' | 'offStandby' */
let standbyPickField = null;
let standbyMinsFocus = 0;

function idleSecLabel(sec) {
  const n = Number(sec);
  if (n < 60) return `${n} secondi`;
  const m = n / 60;
  return m === 1 ? '1 minuto' : `${m} minuti`;
}

function activeIdleProfile() {
  return state.power ? idleSettings.on : idleSettings.off;
}

function syncStandbyEditor() {
  const map = {
    btnIdleDim: idleSettings.on.dimSec,
    btnIdleStandby: idleSettings.on.standbySec,
    btnIdleDimOff: idleSettings.off.dimSec,
    btnIdleStandbyOff: idleSettings.off.standbySec
  };
  Object.entries(map).forEach(([id, sec]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = idleSecLabel(sec);
  });
  document.querySelectorAll('.standby-mode-block').forEach((el) => {
    const mode = el.getAttribute('data-idle-mode');
    el.classList.toggle('is-active', state.power ? mode === 'on' : mode === 'off');
  });
  paintIdleCountdowns();
}

function commitIdleSettings(next, opts = {}) {
  idleSettings = {
    on: normalizeIdlePair(next?.on || idleSettings.on, IDLE_DEFAULTS.on),
    off: normalizeIdlePair(next?.off || idleSettings.off, IDLE_DEFAULTS.off)
  };
  persistIdleSettings();
  syncStandbyEditor();
  bumpIdleActivity();
  if (opts.flash) {
    const p = activeIdleProfile();
    flash(`SCURO ${idleSecLabel(p.dimSec)} · STBY ${idleSecLabel(p.standbySec)}`, true);
  }
}

function paintStandbyMinsList() {
  const list = document.getElementById('standbyMinsList');
  if (!list) return;
  let current = idleSettings.on.dimSec;
  if (standbyPickField === 'onStandby') current = idleSettings.on.standbySec;
  else if (standbyPickField === 'offDim') current = idleSettings.off.dimSec;
  else if (standbyPickField === 'offStandby') current = idleSettings.off.standbySec;
  list.innerHTML = '';
  IDLE_SEC_CHOICES.forEach((sec, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'standby-min-item';
    btn.dataset.sec = String(sec);
    btn.setAttribute('role', 'option');
    btn.textContent = idleSecLabel(sec);
    if (sec === current) {
      btn.classList.add('is-active');
      standbyMinsFocus = idx;
    }
    list.append(btn);
  });
  paintStandbyMinsFocus();
}

function paintStandbyMinsFocus() {
  const items = [...document.querySelectorAll('#standbyMinsList .standby-min-item')];
  items.forEach((el, i) => {
    el.classList.toggle('is-focus', i === standbyMinsFocus);
    el.setAttribute('aria-selected', String(i === standbyMinsFocus));
  });
  items[standbyMinsFocus]?.scrollIntoView?.({ block: 'nearest' });
}

function openStandbyEditor(on, opts = {}) {
  const editor = document.getElementById('monitorStandbyEditor');
  if (!editor) return;
  if (on) {
    standbyPickField = null;
    syncStandbyEditor();
    showSettingsPage('standby', { dir: opts.dir || 'forward', instant: opts.instant });
  } else {
    standbyPickField = null;
    showSettingsPage('home', { dir: opts.dir || 'back', instant: opts.instant });
  }
  scheduleRemoteState();
}

function openStandbyMinsPick(field, opts = {}) {
  const ok = ['onDim', 'onStandby', 'offDim', 'offStandby'];
  /* Retrocompat: 'dim' / 'standby' = radio accesa */
  if (field === 'dim') field = 'onDim';
  if (field === 'standby') field = 'onStandby';
  standbyPickField = ok.includes(field) ? field : 'onDim';
  paintStandbyMinsList();
  showSettingsPage('standbyMins', { dir: opts.dir || 'forward', instant: opts.instant });
  scheduleRemoteState();
}

function selectStandbyMin(sec) {
  const value = Number(sec);
  if (!IDLE_SEC_CHOICES.includes(value)) return;
  const next = {
    on: { ...idleSettings.on },
    off: { ...idleSettings.off }
  };
  if (standbyPickField === 'onStandby') next.on.standbySec = value;
  else if (standbyPickField === 'offDim') next.off.dimSec = value;
  else if (standbyPickField === 'offStandby') next.off.standbySec = value;
  else next.on.dimSec = value;
  commitIdleSettings(next, { flash: true });
  standbyPickField = null;
  openStandbyEditor(true, { dir: 'back' });
}

function navStationsGrid(dir) {
  const items = [...document.querySelectorAll('#settingsStationsGrid .monitor-station-item')];
  const n = items.length;
  if (!n) return;
  const cols = 3;
  const d = String(dir || '').toLowerCase();
  let i = stationsFocus;
  if (d === 'left') i = (i - 1 + n) % n;
  else if (d === 'right') i = (i + 1) % n;
  else if (d === 'up') i = (i - cols + n * 4) % n;
  else if (d === 'down') i = (i + cols) % n;
  else return;
  stationsFocus = i;
  paintStationsFocus();
  scheduleRemoteState();
}

function tuneToStation(st, opts = {}) {
  if (!st) return;
  const fromAlarm = Boolean(opts.fromAlarm);
  const band = st.band === 'am' ? 'am' : 'fm';
  if (state.viewMode === 'video') {
    try { /* resta in radio se possibile */ } catch (e) { /* ignore */ }
  }
  if (state.band !== band) setBand(band);
  if (!state.power) setPower(true, { fromAlarm });
  else if (state.stopped) {
    if (fromAlarm) {
      state.stopped = false;
      radio.classList.remove('is-stopped');
      paintTransport();
      cancelAfc();
      armMediaPlaybackSession();
      if (castUi.casting) syncCastMedia(true);
      updateMediaSession();
    } else {
      toggleStop();
    }
  }
  window.setTimeout(() => {
    cancelAfc();
    setFreq(st.freq, { jump: true });
  }, state.band === band ? 40 : 380);
}

function stopAlarmSound() {
  if (!alarmAudioEl) return;
  try {
    alarmAudioEl.pause();
    alarmAudioEl.currentTime = 0;
  } catch (e) { /* ignore */ }
}

function alarmWasInStandbyOrBackground() {
  /* Catturare PRIMA di wakeDisplay/setPower: standby = spenta / wake pending; background = hidden */
  return Boolean(document.hidden || !state.power || pendingDisplayWake);
}

function stopAlarmVolumeRamp() {
  if (alarmVolRampTimer) {
    window.clearInterval(alarmVolRampTimer);
    alarmVolRampTimer = 0;
  }
  alarmVolRampToken += 1;
}

function applyAlarmMusicVolume(unit) {
  const u = clamp(unit, 0, 1);
  state.volume = u * 10;
  paintVolume({ animate: false });
  if (castUi.casting) {
    setCastVolume(u);
  } else if (iosBgHandoff) {
    audio.volume = u;
  } else if (!videoAudioLatched) {
    engine.setVolume(u);
  }
}

function startAlarmVolumeRamp({ mode, onMp3 } = {}) {
  stopAlarmVolumeRamp();
  const token = alarmVolRampToken;
  const from = 0.5;
  const to = 1;
  const durMs = 10000;
  const t0 = performance.now();
  const tick = () => {
    if (token !== alarmVolRampToken || !alarmRinging) {
      stopAlarmVolumeRamp();
      return;
    }
    const p = Math.min(1, (performance.now() - t0) / durMs);
    const unit = from + (to - from) * p;
    if (mode === 'music') applyAlarmMusicVolume(unit);
    else if (onMp3 && alarmAudioEl) alarmAudioEl.volume = unit;
    if (p >= 1) {
      stopAlarmVolumeRamp();
      if (mode === 'music') persistFace();
    }
  };
  if (mode === 'music') applyAlarmMusicVolume(from);
  else if (onMp3 && alarmAudioEl) alarmAudioEl.volume = from;
  alarmVolRampTimer = window.setInterval(tick, 100);
}

function startAlarmMp3Sound({ ramp = false } = {}) {
  stopAlarmSound();
  const id = normalizeAlarmSoundId(alarmSettings.soundId);
  const pack = ALARM_SOUNDS.find((s) => s.id === id) || ALARM_SOUNDS[0];
  if (!pack?.src) return;
  if (!alarmAudioEl) {
    alarmAudioEl = new Audio();
    alarmAudioEl.preload = 'auto';
  }
  alarmAudioEl.loop = true;
  alarmAudioEl.src = pack.src;
  /* Schermo attivo: volume già impostato; standby/bg: parte a 0.5 e sale */
  alarmAudioEl.volume = ramp ? 0.5 : clamp(state.volume / 10, 0, 1);
  const play = () => {
    try {
      const p = alarmAudioEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) { /* ignore */ }
  };
  if (alarmAudioEl.readyState >= 2) play();
  else alarmAudioEl.addEventListener('canplay', play, { once: true });
  try { alarmAudioEl.load(); } catch (e) { /* ignore */ }
  if (ramp) startAlarmVolumeRamp({ mode: 'sound', onMp3: true });
}

function paintAlarmHush(show) {
  const btn = document.getElementById('btnAlarmHush');
  if (!btn) return;
  if (show) {
    try { openMonitorSettings(false); } catch (e) { /* ignore */ }
    try { openCastPicker(false); } catch (e) { /* ignore */ }
    btn.classList.remove('is-out');
    btn.classList.remove('is-hidden');
    return;
  }
  if (btn.classList.contains('is-hidden')) return;
  btn.classList.add('is-out');
  window.setTimeout(() => {
    btn.classList.add('is-hidden');
    btn.classList.remove('is-out');
  }, 280);
}

function forcePauseForAlarm() {
  if (!state.power || state.stopped) return;
  state.stopped = true;
  radio.classList.add('is-stopped');
  paintTransport();
  cancelAfc();
  state.locked = null;
  clearIosBackgroundAudio();
  engine.silence();
  engine.pause();
  if (castUi.casting) {
    try {
      const media = cast.framework.CastContext.getInstance().getCurrentSession()?.getMediaSession();
      media?.stop();
    } catch (e) { /* ignore */ }
  }
  paintStation();
  updateMediaSession();
}

function dismissAlarm() {
  if (!alarmRinging) return;
  alarmRinging = false;
  stopAlarmVolumeRamp();
  stopAlarmSound();
  paintAlarmHush(false);
  scheduleRemoteState();
}

function fireAlarm() {
  if (alarmRinging) return;
  /* Prima di wakeDisplay/setPower: decide se soft-ramp volume */
  const softRamp = alarmWasInStandbyOrBackground();
  alarmRinging = true;
  /* Accendi schermo + riporta l’app in primo piano (notifica silenziosa nativa se in recent) */
  try {
    window.MyTunerNative?.wakeDisplay?.({ reason: 'alarm', reveal: true });
  } catch (e) { /* ignore */ }
  try { window.MyTunerNative?.keepAwake?.(true); } catch (e) { /* ignore */ }
  try { window.focus(); } catch (e) { /* ignore */ }
  flash('SVEGLIA', true);
  if (alarmSettings.mode === 'music') {
    if (softRamp) applyAlarmMusicVolume(0.5);
    const st = findStationByKey(alarmSettings.stationKey) || allCatalogStations()[0];
    if (st) tuneToStation(st, { fromAlarm: true });
    else if (!state.power) setPower(true, { fromAlarm: true });
    if (softRamp) startAlarmVolumeRamp({ mode: 'music' });
  } else {
    /* Suono: accende in pausa — solo la sveglia MP3, niente radio */
    if (!state.power) setPower(true, { fromAlarm: true, quiet: true });
    else forcePauseForAlarm();
    startAlarmMp3Sound({ ramp: softRamp });
  }
  paintAlarmHush(true);
  disarmAlarmAfterRing();
  scheduleRemoteState();
  bumpIdleActivity();
}

function checkAlarmTick() {
  if (!alarmSettings?.enabled || !alarmSettings.time) return;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const stamp = `${hh}:${mm}`;
  if (stamp !== alarmSettings.time) return;
  const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${stamp}`;
  if (alarmLastFiredKey === dayKey) return;
  alarmLastFiredKey = dayKey;
  fireAlarm();
}

window.setInterval(checkAlarmTick, 1000);

/* AlarmManager nativo: apre l’UI e chiede il fire (dedup con alarmLastFiredKey) */
window.addEventListener('mytuner-alarm-fire', () => {
  try {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const stamp = `${hh}:${mm}`;
    const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${stamp}`;
    if (alarmLastFiredKey === dayKey) return;
    alarmLastFiredKey = dayKey;
    fireAlarm();
  } catch (e) { /* ignore */ }
});

try { syncNativeAlarmClock(); } catch (e) { /* ignore */ }

function settingsNav(dir) {
  if (!isMonitorSettingsOpen()) return;
  if (isStationsPaneOpen()) {
    navStationsGrid(dir);
    return;
  }
  if (isStandbyMinsOpen()) {
    const items = [...document.querySelectorAll('#standbyMinsList .standby-min-item')];
    const n = items.length;
    if (!n) return;
    const d = String(dir || '').toLowerCase();
    if (d === 'up' || d === 'left') standbyMinsFocus = (standbyMinsFocus - 1 + n) % n;
    else if (d === 'down' || d === 'right') standbyMinsFocus = (standbyMinsFocus + 1) % n;
    else return;
    paintStandbyMinsFocus();
    scheduleRemoteState();
    return;
  }
  if (isClockPaneOpen()) {
    const items = [...document.querySelectorAll('#clockThemeList .clock-theme-item')];
    const n = items.length;
    if (!n) return;
    const d = String(dir || '').toLowerCase();
    if (d === 'up' || d === 'left') clockThemeFocus = (clockThemeFocus - 1 + n) % n;
    else if (d === 'down' || d === 'right') clockThemeFocus = (clockThemeFocus + 1) % n;
    else return;
    paintClockThemeFocus();
    scheduleRemoteState();
    return;
  }
  if (isBgPaneOpen()) {
    const items = [...document.querySelectorAll('#bgThemeList .bg-theme-item')];
    const n = items.length;
    if (!n) return;
    const d = String(dir || '').toLowerCase();
    const step = (d === 'up' || d === 'left') ? -1 : ((d === 'down' || d === 'right') ? 1 : 0);
    if (!step) return;
    let i = bgThemeFocus;
    for (let k = 0; k < n; k += 1) {
      i = (i + step + n) % n;
      if (!items[i].disabled && !items[i].classList.contains('is-disabled')) {
        bgThemeFocus = i;
        break;
      }
    }
    paintBgThemeFocus();
    scheduleRemoteState();
    return;
  }
  if (isAlarmEditorOpen()) {
    const d = String(dir || '').toLowerCase();
    if (d === 'left') {
      flashAlarmWheelFocus((alarmWheelFocus + 3) % 4);
    } else if (d === 'right') {
      flashAlarmWheelFocus((alarmWheelFocus + 1) % 4);
    } else if (d === 'up') {
      flashAlarmWheelFocus(alarmWheelFocus);
      nudgeAlarmDigit(alarmWheelFocus, 1);
    } else if (d === 'down') {
      flashAlarmWheelFocus(alarmWheelFocus);
      nudgeAlarmDigit(alarmWheelFocus, -1);
    }
    scheduleRemoteState();
    return;
  }
  if (isDeviceNameEditorOpen()) return;
  const n = settingsIconButtons().length;
  if (n <= 0) return;
  const step = String(dir).toLowerCase() === 'right' ? 1 : -1;
  settingsFocus = (settingsFocus + step + n) % n;
  paintSettingsFocus();
  scheduleRemoteState();
}

function settingsNeighbor(dir) {
  const forward = dir === 'forward';
  /* home2: orizzontale avanti no; indietro (sx→dx) esce dal menu */
  if (settingsPage === 'home2') return forward ? null : '__close__';
  if (settingsPage === 'radios' || settingsPage === 'editDisplay' || settingsPage === 'animation' || settingsPage === 'texture' || settingsPage === 'sounds') {
    return forward ? null : 'home2';
  }
  if (forward) {
    if (settingsPage === 'home') return 'user';
    if (settingsPage === 'user') return 'alarm';
    if (settingsPage === 'alarm') return 'stations';
    if (settingsPage === 'stations' && stationsPickMode !== 'alarm') return 'standby';
    if (settingsPage === 'standby') return 'clock';
    if (settingsPage === 'clock') return 'bg';
    return null;
  }
  /* Home / Home2: swipe sx→dx chiude impostazioni */
  if (settingsPage === 'home') return '__close__';
  /* Sottopagine speciali */
  if (settingsPage === 'standbyMins') return 'standby';
  if (settingsPage === 'stations' && stationsPickMode === 'alarm') return 'alarm';
  /* Catena swipe: sempre un passo indietro */
  if (settingsTrail) {
    if (settingsPage === 'bg') return 'clock';
    if (settingsPage === 'clock') return 'standby';
    if (settingsPage === 'standby') return 'stations';
    if (settingsPage === 'stations') return 'alarm';
    if (settingsPage === 'alarm') return 'user';
    if (settingsPage === 'user') return 'home';
  }
  /* Apertura diretta da icona (CLOCK/SFONDI/…): gesture indietro → menu */
  if (settingsPage && settingsPage !== 'home') return 'home';
  return null;
}

function prepareSettingsPeek(id) {
  if (id === 'user') {
    bindDeviceNameKeyboard();
    const input = document.getElementById('deviceNameInput');
    if (input) input.value = guessDeviceName();
    return;
  }
  if (id === 'alarm') {
    if (settingsPage !== 'stations') {
      alarmSettings = readAlarmSettings();
      alarmDraft = { ...alarmSettings };
      alarmWheelFocus = 0;
    }
    const sound = document.getElementById('alarmSoundSelect');
    if (sound) sound.value = normalizeAlarmSoundId(alarmDraft.soundId);
    bindAlarmWheelInteractions();
    paintAlarmWheels();
    paintAlarmSoundPicker();
    syncAlarmModeUi();
    return;
  }
  if (id === 'stations') {
    paintSettingsStationsGrid();
    return;
  }
  if (id === 'standby') {
    syncStandbyEditor();
    return;
  }
  if (id === 'standbyMins') {
    paintStandbyMinsList();
    return;
  }
  if (id === 'clock') {
    paintClockThemeList();
    return;
  }
  if (id === 'bg') paintBgThemeList();
  if (id === 'sounds') {
    paintUiFxPane();
  }
}

function settingsForward(opts = {}) {
  if (!isMonitorSettingsOpen()) return;
  if (settingsPage === 'bg' || settingsPage === 'standbyMins') return;
  const instant = Boolean(opts.instant);
  settingsTrail = true;
  if (settingsPage === 'home') {
    openDeviceNameEditor(true, { dir: 'forward', instant });
    return;
  }
  if (settingsPage === 'user') {
    const input = document.getElementById('deviceNameInput');
    setDeviceName(input?.value || '');
    openAlarmEditor(true, { dir: 'forward', instant });
    return;
  }
  if (settingsPage === 'alarm') {
    commitAlarmDraft({ quiet: true });
    openStationsPane(true, 'browse', { dir: 'forward', instant });
    return;
  }
  if (settingsPage === 'stations') {
    if (stationsPickMode === 'alarm') return;
    stationsPickMode = null;
    openStandbyEditor(true, { dir: 'forward', instant });
    return;
  }
  if (settingsPage === 'standby') {
    openClockPane(true, { dir: 'forward', instant });
    return;
  }
  if (settingsPage === 'clock') {
    openBgPane(true, { dir: 'forward', instant });
  }
}

function settingsBack(opts = {}) {
  if (!isMonitorSettingsOpen()) return;
  const instant = Boolean(opts.instant);

  /* Picker minuti: sempre torna a STANDBY */
  if (settingsPage === 'standbyMins') {
    standbyPickField = null;
    openStandbyEditor(true, { dir: 'back', instant });
    return;
  }

  /* Scelta stazione per sveglia: sempre torna a sveglia */
  if (settingsPage === 'stations' && stationsPickMode === 'alarm') {
    stationsPickMode = null;
    openAlarmEditor(true, { preserveDraft: true, dir: 'back', instant });
    return;
  }

  if (settingsTrail) {
    if (settingsPage === 'bg') {
      openClockPane(true, { dir: 'back', instant });
      return;
    }
    if (settingsPage === 'clock') {
      openStandbyEditor(true, { dir: 'back', instant });
      return;
    }
    if (settingsPage === 'standby') {
      openStationsPane(true, 'browse', { dir: 'back', instant });
      return;
    }
    if (settingsPage === 'stations') {
      stationsPickMode = null;
      openAlarmEditor(true, { dir: 'back', instant });
      return;
    }
    if (settingsPage === 'alarm') {
      openDeviceNameEditor(true, { dir: 'back', instant });
      return;
    }
    if (settingsPage === 'user') {
      settingsTrail = false;
      openDeviceNameEditor(false, { dir: 'back', instant });
      return;
    }
    settingsTrail = false;
    openMonitorSettings(false);
    return;
  }

  /* Apertura diretta da icona: indietro = menu iniziale */
  if (settingsPage === 'user') {
    openDeviceNameEditor(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'alarm') {
    openAlarmEditor(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'stations') {
    stationsPickMode = null;
    showSettingsPage('home', { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'standby') {
    openStandbyEditor(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'clock') {
    openClockPane(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'bg') {
    openBgPane(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'radios') {
    openRadiosPane(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'editDisplay') {
    openEditDisplayPane(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'animation') {
    openAnimationPane(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'sounds') {
    openUiFxPane(false, { dir: 'back', instant });
    return;
  }
  if (settingsPage === 'home2') {
    openHome2Pane(false, { dir: 'down', instant });
    return;
  }
  openMonitorSettings(false);
}

function settingsEnter() {
  if (!isMonitorSettingsOpen()) return;
  if (isDeviceNameEditorOpen()) {
    const input = document.getElementById('deviceNameInput');
    setDeviceName(input?.value || '');
    settingsTrail = false;
    openDeviceNameEditor(false);
    return;
  }
  if (isStationsPaneOpen()) {
    const items = [...document.querySelectorAll('#settingsStationsGrid .monitor-station-item')];
    const btn = items[stationsFocus];
    const key = btn?.dataset?.key || '';
    const st = findStationByKey(key) || allCatalogStations()[stationsFocus];
    if (st) selectSettingsStation(st);
    return;
  }
  if (isStandbyMinsOpen()) {
    const items = [...document.querySelectorAll('#standbyMinsList .standby-min-item')];
    const sec = Number(items[standbyMinsFocus]?.dataset?.sec ?? items[standbyMinsFocus]?.dataset?.min);
    if (Number.isFinite(sec)) selectStandbyMin(sec);
    return;
  }
  if (isClockPaneOpen()) {
    const items = [...document.querySelectorAll('#clockThemeList .clock-theme-item')];
    const id = items[clockThemeFocus]?.dataset?.id;
    if (id) selectClockTheme(id);
    return;
  }
  if (isBgPaneOpen()) {
    const items = [...document.querySelectorAll('#bgThemeList .bg-theme-item')];
    const item = items[bgThemeFocus];
    if (!item || item.disabled || item.classList.contains('is-disabled')) return;
    const id = item.dataset?.id;
    if (id !== undefined) selectBgTheme(id);
    return;
  }
  if (isAlarmEditorOpen()) {
    commitAlarmDraft({ quiet: true });
    settingsTrail = false;
    openAlarmEditor(false);
    return;
  }
  if (isStandbyEditorOpen()) {
    settingsTrail = false;
    openStandbyEditor(false);
    return;
  }
  const btn = settingsIconButtons()[settingsFocus];
  if (!btn) return;
  settingsTrail = false;
  if (btn.dataset.set === 'user') openDeviceNameEditor(true);
  else if (btn.dataset.set === 'alarm') openAlarmEditor(true);
  else if (btn.dataset.set === 'stations') openStationsPane(true, 'browse');
  else if (btn.dataset.set === 'standby') openStandbyEditor(true);
  else if (btn.dataset.set === 'clock') openClockPane(true);
  else if (btn.dataset.set === 'bg') openBgPane(true);
  else if (btn.dataset.set === 'radio') openRadiosPane(true);
  else if (btn.dataset.set === 'editDisplay') openEditDisplayPane(true);
  else if (btn.dataset.set === 'animation') openAnimationPane(true);
  else if (btn.dataset.set === 'texture') openTexturePane(true);
  else if (btn.dataset.set === 'sounds') openUiFxPane(true);
  else if (btn.dataset.texture) setClassicTexture(btn.dataset.texture);
  else if (btn.dataset.radio !== undefined) selectRadioSkin(btn.dataset.radio || '');
}

/* Swipe pagine interattivo: la prossima schermata segue il dito, poi scatta al rilascio */
(function bindSettingsSwipeNav() {
  const panel = document.getElementById('monitorSettings');
  if (!panel) return;
  const SNAP = 0.28;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastT = 0;
  let tracking = false;
  let axis = null;
  let dragging = false;
  let dir = null;
  let peekId = null;
  let width = 1;
  let fromEl = null;
  let toEl = null;
  let snapTimer = 0;

  function clearInline(el) {
    if (!el) return;
    el.style.transition = '';
    el.style.transform = '';
    el.classList.remove('is-drag-peek');
  }

  function stopDragVisual() {
    panel.classList.remove('is-finger-drag', 'is-finger-snap');
    clearInline(fromEl);
    clearInline(toEl);
    fromEl = null;
    toEl = null;
    peekId = null;
    dir = null;
    dragging = false;
  }

  function beginPeek(nextDir) {
    const nextId = settingsNeighbor(nextDir);
    if (!nextId) return false;
    /* Home → spettro: scorre via tutto il pannello impostazioni */
    if (nextId === '__close__') {
      fromEl = panel;
      toEl = null;
      peekId = '__close__';
      dir = nextDir;
      width = Math.max(1, panel.getBoundingClientRect().width || 1);
      panel.classList.add('is-finger-drag');
      window.clearTimeout(settingsSlideTimer);
      panel.style.transition = 'none';
      panel.style.transform = 'translate3d(0,0,0)';
      return true;
    }
    fromEl = settingsPageEl(settingsPage);
    toEl = settingsPageEl(nextId);
    if (!fromEl || !toEl) return false;
    peekId = nextId;
    dir = nextDir;
    width = Math.max(1, panel.getBoundingClientRect().width || 1);
    prepareSettingsPeek(nextId);
    panel.classList.add('is-finger-drag');
    window.clearTimeout(settingsSlideTimer);
    clearSettingsPageAnimClasses(toEl);
    toEl.classList.add('is-drag-peek');
    toEl.style.transform = nextDir === 'forward'
      ? `translate3d(${width}px,0,0)`
      : `translate3d(${-width}px,0,0)`;
    fromEl.style.transform = 'translate3d(0,0,0)';
    return true;
  }

  function applyDrag(dx) {
    if (!dir) return;
    if (peekId === '__close__') {
      const clamped = Math.max(0, Math.min(width, dx));
      panel.style.transform = `translate3d(${clamped}px,0,0)`;
      return;
    }
    if (!fromEl || !toEl) return;
    const clamped = dir === 'forward'
      ? Math.max(-width, Math.min(0, dx))
      : Math.max(0, Math.min(width, dx));
    fromEl.style.transform = `translate3d(${clamped}px,0,0)`;
    toEl.style.transform = dir === 'forward'
      ? `translate3d(${width + clamped}px,0,0)`
      : `translate3d(${-width + clamped}px,0,0)`;
  }

  function finishDrag(commit, dx, velocity) {
    if (!dragging || !dir) {
      stopDragVisual();
      panel.style.transition = '';
      panel.style.transform = '';
      settingsSwipeLock = false;
      return;
    }
    if (peekId === '__close__') {
      const progress = Math.abs(dx) / width;
      const fast = Math.abs(velocity) > 0.55;
      const shouldCommit = commit && (progress >= SNAP || (fast && progress > 0.08));
      panel.classList.remove('is-finger-drag');
      panel.classList.add('is-finger-snap');
      panel.style.transition = 'transform 0.28s cubic-bezier(0.32, 0.72, 0, 1)';
      panel.style.transform = shouldCommit
        ? 'translate3d(100%,0,0)'
        : 'translate3d(0,0,0)';
      window.clearTimeout(snapTimer);
      snapTimer = window.setTimeout(() => {
        panel.classList.remove('is-finger-snap');
        panel.style.transition = '';
        panel.style.transform = '';
        stopDragVisual();
        settingsSwipeLock = false;
        if (shouldCommit) openMonitorSettings(false);
      }, 290);
      return;
    }
    if (!fromEl || !toEl) {
      stopDragVisual();
      settingsSwipeLock = false;
      return;
    }
    const progress = Math.abs(dx) / width;
    const fast = Math.abs(velocity) > 0.85;
    const shouldCommit = commit && (progress >= 0.38 || (fast && progress >= 0.22));
    const goDir = dir;
    const goPeek = peekId;
    panel.classList.remove('is-finger-drag');
    panel.classList.add('is-finger-snap');

    if (shouldCommit) {
      fromEl.style.transform = goDir === 'forward'
        ? 'translate3d(-100%,0,0)'
        : 'translate3d(100%,0,0)';
      toEl.style.transform = 'translate3d(0,0,0)';
    } else {
      fromEl.style.transform = 'translate3d(0,0,0)';
      toEl.style.transform = goDir === 'forward'
        ? 'translate3d(100%,0,0)'
        : 'translate3d(-100%,0,0)';
    }

    window.clearTimeout(snapTimer);
    snapTimer = window.setTimeout(() => {
      const commitNow = shouldCommit;
      stopDragVisual();
      settingsSwipeLock = false;
      if (!commitNow) {
        showSettingsPage(settingsPage, { instant: true });
        return;
      }
      if (goDir === 'forward') settingsForward({ instant: true });
      else settingsBack({ instant: true });
      /* sicurezza: allinea allo stato atteso */
      if (goPeek && settingsPage !== goPeek) {
        /* open* già aggiorna settingsPage */
      }
    }, 290);
  }

  function nudgeHomeIcons(dy) {
    if (Math.abs(dy) < 36) return;
    /* Home → swipe su: seconda home con RADIO */
    if (settingsPage === 'home' && dy < 0) {
      settingsTrail = false;
      openHome2Pane(true, { dir: 'up' });
      return;
    }
    /* Home2 → swipe giù: torna alle 6 icone */
    if (settingsPage === 'home2' && dy > 0) {
      settingsTrail = false;
      openHome2Pane(false, { dir: 'down' });
    }
  }

  function pickAxis(dx, dy) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return null;
    /* Preferisci orizzontale: su CLOCK/SFONDI le liste scrollano in verticale */
    if (Math.abs(dx) >= 10 && Math.abs(dx) >= Math.abs(dy) * 0.75) return 'x';
    if (Math.abs(dy) > Math.abs(dx) * 1.15) return 'y';
    return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
  }

  function onSwipeMove(clientX, clientY, pointerId) {
    if (!tracking) return false;
    const dx = clientX - startX;
    const dy = clientY - startY;
    const now = performance.now();
    const dt = Math.max(1, now - lastT);
    const vx = (clientX - lastX) / dt;
    lastX = clientX;
    lastT = now;

    if (!axis) {
      axis = pickAxis(dx, dy);
      if (!axis) return false;
      if (axis !== 'x') return false;
    }
    if (axis !== 'x') return false;

    const wantDir = dx < 0 ? 'forward' : 'back';
    if (!dragging) {
      if (Math.abs(dx) < 10) return true;
      if (!beginPeek(wantDir)) {
        tracking = false;
        return false;
      }
      dragging = true;
      settingsSwipeLock = true;
      if (pointerId != null) {
        try { panel.setPointerCapture(pointerId); } catch (e) { /* ignore */ }
      }
    } else if (dir && wantDir !== dir && Math.abs(dx) < 12) {
      stopDragVisual();
      if (!beginPeek(wantDir)) {
        tracking = false;
        settingsSwipeLock = false;
        return false;
      }
      dragging = true;
      settingsSwipeLock = true;
    }
    applyDrag(dx);
    panel.dataset.vx = String(vx);
    return true;
  }

  panel.addEventListener('pointerdown', (event) => {
    /* Touch: gestito da touchstart/touchmove (passive:false) per il ritorno gesture */
    if (event.pointerType === 'touch') return;
    if (!isMonitorSettingsOpen()) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (panel.classList.contains('is-finger-snap')) return;
    if (event.target.closest?.('.alarm-wheel, #alarmWheels, #uiFxVolSlider, #sysVolSlider, .ui-fx-slider, .ui-fx-step-btn, .ui-fx-step-row, .ui-fx-track, .ui-fx-block')) return;
    /* Bordo display: lascia passare lo switch radio anche a impostazioni aperte */
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    if (event.clientX <= SKIN_SLIDE_EDGE || event.clientX >= vw - SKIN_SLIDE_EDGE) return;
    tracking = true;
    axis = null;
    dragging = false;
    settingsSwipeLock = false;
    startX = event.clientX;
    startY = event.clientY;
    lastX = event.clientX;
    lastT = performance.now();
  }, { passive: true });

  panel.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    onSwipeMove(event.clientX, event.clientY, event.pointerId);
  }, { passive: true });

  /* touchmove non-passive: blocca lo scroll lista quando il gesto è orizzontale (ritorno) */
  panel.addEventListener('touchstart', (event) => {
    if (!isMonitorSettingsOpen()) return;
    if (panel.classList.contains('is-finger-snap')) return;
    if (event.target.closest?.('.alarm-wheel, #alarmWheels, #uiFxVolSlider, #sysVolSlider, .ui-fx-slider, .ui-fx-step-btn, .ui-fx-step-row, .ui-fx-track, .ui-fx-block')) return;
    const t = event.touches?.[0];
    if (!t) return;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    if (t.clientX <= SKIN_SLIDE_EDGE || t.clientX >= vw - SKIN_SLIDE_EDGE) return;
    tracking = true;
    axis = null;
    dragging = false;
    settingsSwipeLock = false;
    startX = t.clientX;
    startY = t.clientY;
    lastX = t.clientX;
    lastT = performance.now();
  }, { passive: true });

  panel.addEventListener('touchmove', (event) => {
    if (!tracking) return;
    const t = event.touches?.[0];
    if (!t) return;
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    if (!axis) axis = pickAxis(dx, dy);
    if (axis === 'x' || (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 0.85)) {
      event.preventDefault();
      axis = 'x';
      onSwipeMove(t.clientX, t.clientY, null);
    }
  }, { passive: false });

  panel.addEventListener('touchend', (event) => {
    if (!tracking) return;
    const t = event.changedTouches?.[0];
    const dx = t ? t.clientX - startX : 0;
    const velocity = Number(panel.dataset.vx || 0);
    delete panel.dataset.vx;
    const wasDragging = dragging;
    tracking = false;
    if (!wasDragging) {
      if (axis === 'y') nudgeHomeIcons((t ? t.clientY - startY : 0));
      settingsSwipeLock = false;
      axis = null;
      return;
    }
    finishDrag(true, dx, velocity);
    axis = null;
  }, { passive: true });

  panel.addEventListener('touchcancel', () => {
    if (!tracking && !dragging) return;
    tracking = false;
    if (dragging) finishDrag(false, 0, 0);
    else {
      stopDragVisual();
      settingsSwipeLock = false;
    }
    axis = null;
  }, { passive: true });

  const endSwipe = (event) => {
    if (!tracking) return;
    tracking = false;
    const dx = event.clientX - startX;
    const velocity = Number(panel.dataset.vx || 0);
    delete panel.dataset.vx;
    if (!dragging) {
      if (axis === 'y') nudgeHomeIcons(event.clientY - startY);
      settingsSwipeLock = false;
      axis = null;
      return;
    }
    finishDrag(true, dx, velocity);
    axis = null;
  };

  panel.addEventListener('pointerup', endSwipe, { passive: true });
  panel.addEventListener('pointercancel', () => {
    if (!tracking && !dragging) return;
    tracking = false;
    if (dragging) finishDrag(false, 0, 0);
    else {
      stopDragVisual();
      settingsSwipeLock = false;
    }
    axis = null;
  }, { passive: true });
})();

/* Swipe dx→sx: il pannello scorre dentro da destra (stesso feel delle pagine home) */
(function bindSettingsSwipeOpen() {
  const zone = document.getElementById('settingsSwipeZone');
  const panel = document.getElementById('monitorSettings');
  const btn = document.getElementById('btnSpecSettings');
  if (!zone || !panel) return;
  const SNAP = 0.28;
  let tracking = false;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastT = 0;
  let vx = 0;
  let axis = null;
  let width = 1;
  let snapTimer = 0;
  let pointerId = null;

  function canOpen() {
    if (isMonitorSettingsOpen() && !panel.classList.contains('is-peek-open')) return false;
    if (panel.classList.contains('is-finger-snap')) return false;
    const cast = document.getElementById('monitorCast');
    if (cast && !cast.classList.contains('is-hidden')) return false;
    const alarm = document.querySelector('.alarm-ring-panel:not(.is-hidden)');
    if (alarm) return false;
    if (radio?.classList.contains('is-scene-approaching') || radio?.classList.contains('is-scene-arriving')) return false;
    if (radio?.classList.contains('is-face-edit') || radio?.classList.contains('is-skin-sliding')) return false;
    if (typeof v50EditOn !== 'undefined' && v50EditOn) return false;
    if (skinSlide?.busy || skinSlide?.armed) return false;
    return true;
  }

  function beginOpenPeek() {
    if (dragging) return true;
    if (!canOpen()) return false;
    try { openCastPicker(false); } catch (e) { /* ignore */ }
    settingsSuspendedForVideo = false;
    settingsFocus = 0;
    settingsTrail = false;
    showSettingsPage('home', { instant: true });
    paintDeviceNameLabel();
    paintSettingsFocus();

    panel.classList.add('is-peek-open', 'is-finger-drag');
    panel.classList.remove('is-hidden');
    btn?.classList.add('is-open');
    panel.style.transition = 'none';
    panel.style.transform = 'translate3d(100%,0,0)';
    void panel.offsetWidth;
    width = Math.max(1, panel.getBoundingClientRect().width || zone.getBoundingClientRect().width || 1);
    panel.style.transform = `translate3d(${width}px,0,0)`;
    dragging = true;
    settingsSwipeLock = true;
    scheduleRemoteState();
    return true;
  }

  function applyOpenDrag(dx) {
    if (!dragging) return;
    const pulled = Math.max(0, Math.min(width, -dx));
    panel.style.transform = `translate3d(${width - pulled}px,0,0)`;
  }

  function finishOpenDrag(commit, dx) {
    if (!dragging) {
      tracking = false;
      axis = null;
      return;
    }
    const pulled = Math.max(0, Math.min(width, -dx));
    const progress = pulled / width;
    const fast = Math.abs(vx) > 0.55 && vx < 0;
    const shouldCommit = commit && (progress >= SNAP || (fast && progress > 0.08));

    panel.classList.remove('is-finger-drag');
    panel.classList.add('is-finger-snap');
    panel.style.transition = 'transform 0.28s cubic-bezier(0.32, 0.72, 0, 1)';
    panel.style.transform = shouldCommit
      ? 'translate3d(0,0,0)'
      : `translate3d(${width}px,0,0)`;

    window.clearTimeout(snapTimer);
    snapTimer = window.setTimeout(() => {
      panel.classList.remove('is-finger-snap', 'is-peek-open');
      panel.style.transition = '';
      panel.style.transform = '';
      dragging = false;
      tracking = false;
      axis = null;
      settingsSwipeLock = false;
      pointerId = null;
      if (shouldCommit) {
        /* Già visibile: conferma stato aperto senza riflash */
        panel.classList.remove('is-hidden');
        btn?.classList.add('is-open');
        scheduleRemoteState();
      } else {
        openMonitorSettings(false, { keepPeek: false });
      }
    }, 290);
  }

  function onStart(clientX, clientY, id) {
    if (!canOpen()) return;
    if (panel.classList.contains('is-finger-snap')) return;
    tracking = true;
    dragging = false;
    axis = null;
    pointerId = id ?? null;
    startX = clientX;
    startY = clientY;
    lastX = clientX;
    lastT = performance.now();
    vx = 0;
  }

  function onMove(clientX, clientY) {
    if (!tracking) return false;
    const dx = clientX - startX;
    const dy = clientY - startY;
    const now = performance.now();
    const dt = Math.max(1, now - lastT);
    vx = (clientX - lastX) / dt;
    lastX = clientX;
    lastT = now;

    if (!axis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return false;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        tracking = false;
        axis = 'y';
        return false;
      }
      if (dx > -10) return false;
      axis = 'x';
      if (!beginOpenPeek()) {
        tracking = false;
        return false;
      }
    }
    if (axis !== 'x' || !dragging) return false;
    applyOpenDrag(dx);
    return true;
  }

  function onEnd() {
    if (!tracking && !dragging) return;
    const dx = lastX - startX;
    const wasDrag = dragging;
    tracking = false;
    if (!wasDrag) {
      axis = null;
      return;
    }
    finishOpenDrag(true, dx);
  }

  function onCancel() {
    if (!tracking && !dragging) return;
    const dx = lastX - startX;
    tracking = false;
    if (dragging) finishOpenDrag(false, dx);
    else axis = null;
  }

  zone.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    onStart(event.clientX, event.clientY, event.pointerId);
    try { zone.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
  }, { passive: true });

  zone.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    if (pointerId != null && event.pointerId !== pointerId) return;
    onMove(event.clientX, event.clientY);
  }, { passive: true });

  zone.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') return;
    lastX = event.clientX;
    onEnd();
  }, { passive: true });

  zone.addEventListener('pointercancel', () => onCancel(), { passive: true });

  zone.addEventListener('touchstart', (event) => {
    const t = event.touches?.[0];
    if (!t) return;
    onStart(t.clientX, t.clientY, null);
  }, { passive: true });

  zone.addEventListener('touchmove', (event) => {
    if (!tracking && !dragging) return;
    const t = event.touches?.[0];
    if (!t) return;
    if (onMove(t.clientX, t.clientY)) event.preventDefault();
  }, { passive: false });

  zone.addEventListener('touchend', (event) => {
    const t = event.changedTouches?.[0];
    if (t) lastX = t.clientX;
    onEnd();
  }, { passive: true });

  zone.addEventListener('touchcancel', () => onCancel(), { passive: true });
})();

function remoteDeviceId() {
  try {
    let id = localStorage.getItem(REMOTE_ID_KEY);
    if (!id) {
      id = (crypto.randomUUID && crypto.randomUUID()) || `mt-${Date.now().toString(36)}`;
      localStorage.setItem(REMOTE_ID_KEY, id);
    }
    return id;
  } catch (e) {
    return `mt-${Date.now().toString(36)}`;
  }
}

function remoteSkinIdForHub() {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId);
  if (theme?.skin) return String(theme.skin);
  if (radioSkinId === 'vintage50') return 'vintage50';
  if (radioSkinId === 'mini50') return 'mini50';
  return 'classic';
}

/* Alba / giorno / crepuscolo / notte: tint sul chassis del telecomando */
function remoteDayPhase() {
  if (v50WxState.isDay != null) return v50WxState.isDay ? 'day' : 'night';
  const h = new Date().getHours();
  if (h >= 6 && h < 11) return 'dawn';
  if (h >= 11 && h < 17) return 'day';
  if (h >= 17 && h < 21) return 'dusk';
  return 'night';
}

function remoteSnapshot() {
  const theme = BG_THEMES.find((t) => t.id === bgThemeId) || BG_THEMES[0];
  return {
    power: Boolean(state.power || pendingDisplayWake),
    stopped: state.stopped,
    band: state.band,
    fm: state.fm,
    am: state.am,
    volume: state.volume,
    stereo: state.stereo,
    auto: state.auto,
    viewMode: state.viewMode,
    casting: Boolean(castUi.casting),
    castPending: Boolean(castUi.pending),
    castArming: Boolean(castUi.arming || castUi.pickerOpen),
    castPickerOpen: Boolean(castUi.pickerOpen || isCastPickerOpen()),
    castFocus: castUi.focus,
    castCount: castUi.routes.length,
    castListMode: castUi.listMode || 'main',
    /* Lista casse/gruppi per popup telecomando (click diretto) */
    castRoutes: (castUi.routes || []).slice(0, 40).map((r) => ({
      id: String(r?.id || ''),
      name: String(r?.name || 'Cast'),
      description: String(r?.description || ''),
      selected: Boolean(r?.selected),
      connecting: Boolean(r?.connecting),
      group: Boolean(r?.group),
      folder: Boolean(r?.folder),
      more: Boolean(r?.more),
      back: Boolean(r?.back),
      tv: Boolean(!r?.folder && castRouteIsTv(r))
    })),
    settingsOpen: isMonitorSettingsOpen(),
    settingsEditor: isDeviceNameEditorOpen() || isAlarmEditorOpen() || isStationsPaneOpen(),
    settingsFocus,
    panelZoom: panelZoomMode || '',
    displayWakePending: Boolean(pendingDisplayWake),
    alarmRinging: Boolean(alarmRinging),
    station: state.locked?.name || '',
    bgTheme: theme?.id || '',
    skin: remoteSkinIdForHub(),
    dayPhase: remoteDayPhase(),
    standby: Boolean(idleStandbyActive || pendingDisplayWake),
    clockTheme: clockThemeId || 'casio'
  };
}

function publishRemoteState() {
  if (!remoteWs || remoteWs.readyState !== WebSocket.OPEN) return;
  try {
    remoteWs.send(JSON.stringify({ type: 'state', state: remoteSnapshot() }));
  } catch (e) { /* ignore */ }
}

/* Throttle (non debounce): durante tuning continuo il telecomando riceve la frequenza che scorre */
function scheduleRemoteState() {
  if (remoteStateTimer) return;
  remoteStateTimer = window.setTimeout(() => {
    remoteStateTimer = 0;
    publishRemoteState();
  }, 80);
}

let screenWakeLock = null;
let screenWakeGen = 0;
let lastRemoteWakeNotify = 0;
let remoteLinked = false;
let remoteGuardActive = false;
let pendingDisplayWake = false;
let wakeNagTimer = 0;

function idleDimMs() {
  return Math.max(30, Number(activeIdleProfile().dimSec) || 120) * 1000;
}

function idleStandbyAfterDimMs() {
  return Math.max(30, Number(activeIdleProfile().standbySec) || 300) * 1000;
}

let idleDimTimer = 0;
let idleStandbyTimer = 0;
let idleDimmed = false;
let idleDimDeadline = 0;
let idleStandbyDeadline = 0;
let idleCountdownTimer = 0;
/* Standby idle: SOLO schermo (mai setPower off). Radio resta accesa. */
let idleStandbyActive = false;
let idleStandbyWasPlaying = false;
/* TV standby: tieni VIVO l’audio del <video> (stessa canzone), niente salto al canale radio */
let idleStandbyVideoHandoff = false;
let idleStandbyAudioUrl = '';
let idleStandbyHandoffToken = 0;
let idleStandbyAudioKeepTimer = 0;
let idleStandbyVideoPauseBound = false;

function onTvStandbyVideoPause() {
  if (!idleStandbyVideoHandoff || !idleStandbyActive) return;
  if (!state.power || state.stopped || castUi.casting || !isTvMode()) return;
  try {
    if (stationVideo?.dataset?.url) {
      const p = stationVideo.play();
      if (p) p.catch(() => {});
    }
  } catch (e) { /* ignore */ }
}

function bindTvStandbyVideoPause() {
  if (!stationVideo || idleStandbyVideoPauseBound) return;
  stationVideo.addEventListener('pause', onTvStandbyVideoPause);
  idleStandbyVideoPauseBound = true;
}

function unbindTvStandbyVideoPause() {
  if (!stationVideo || !idleStandbyVideoPauseBound) return;
  stationVideo.removeEventListener('pause', onTvStandbyVideoPause);
  idleStandbyVideoPauseBound = false;
}

function stopIdleStandbyAudioKeepAlive() {
  window.clearTimeout(idleStandbyAudioKeepTimer);
  idleStandbyAudioKeepTimer = 0;
}

function keepTvVideoAudioAlive() {
  if (!stationVideo || !isTvMode() || !state.power || state.stopped || castUi.casting) return;
  try {
    muteTabletAudio(true);
    if (engine.ready) engine.silence();
    stationVideo.muted = false;
    setStationVideoGain();
    videoAudioLatched = true;
    try { stationVideo.disablePictureInPicture = true; } catch (e) { /* ignore */ }
    if (stationVideo.paused && stationVideo.dataset.url) {
      try { if (hlsPlayer) hlsPlayer.startLoad(-1); } catch (e) { /* ignore */ }
      const p = stationVideo.play();
      if (p) p.catch(() => {});
    }
    armMediaPlaybackSession();
    updateMediaSession();
    /* Il <video> può riaccendere lo schermo: riafferma nero + keepCpu ogni tick */
    if (idleStandbyActive) assertSoftStandbyScreenOff();
  } catch (e) { /* ignore */ }
}

/* Android: a schermo off riprendi audio — TV = stesso <video>, radio = stream audio */
function startIdleStandbyAudioKeepAlive() {
  window.clearTimeout(idleStandbyAudioKeepTimer);
  idleStandbyAudioKeepTimer = 0;
  const tick = () => {
    if (!idleStandbyActive || !state.power || state.stopped || castUi.casting) {
      stopIdleStandbyAudioKeepAlive();
      return;
    }
    try {
      if (isTvMode()) {
        keepTvVideoAudioAlive();
      } else {
        if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
        const station = state.locked || nearest().station;
        const url = idleStandbyAudioUrl || engine.currentUrl || station?.url;
        if (url && !/\.m3u8(\?|#|$)/i.test(url)) {
          const needPlay = engine.currentUrl !== url || audio.paused || Boolean(audio.error);
          if (needPlay) engine.play(url);
          engine.setMix(1, 0);
          engine.setVolume(state.volume / 10);
        }
        armMediaPlaybackSession();
        updateMediaSession();
      }
    } catch (e) { /* ignore */ }
    idleStandbyAudioKeepTimer = window.setTimeout(tick, isTvMode() ? 700 : 1800);
  };
  idleStandbyAudioKeepTimer = window.setTimeout(tick, 250);
}

function handoffTvAudioForStandby() {
  if (!isTvMode() || !state.power || state.stopped || castUi.casting) return;
  idleStandbyVideoHandoff = true;
  idleStandbyAudioUrl = '';
  idleStandbyHandoffToken += 1;
  /* NON passare al canale radio: continua la stessa canzone dal <video> */
  bindTvStandbyVideoPause();
  keepTvVideoAudioAlive();
  startIdleStandbyAudioKeepAlive();
}

function restoreTvAudioAfterStandby() {
  idleStandbyHandoffToken += 1;
  idleStandbyAudioUrl = '';
  stopIdleStandbyAudioKeepAlive();
  unbindTvStandbyVideoPause();
  if (!idleStandbyVideoHandoff) return;
  idleStandbyVideoHandoff = false;
  if (!isTvMode() || !state.power || state.stopped || castUi.casting) return;
  /* Riprendi/aggancia il video se l’OS l’aveva messo in pausa a schermo off */
  const url = stationVideo?.dataset?.url || stationVideoUrl(state.locked) || holdVideoUrl;
  if (!url) return;
  if (stationVideo?.paused || stationVideo?.ended || stationVideo?.error) {
    playStationVideo(url);
  } else {
    latchVideoAudio(true);
  }
}

function formatIdleCountdown(ms) {
  const total = Math.max(0, Math.ceil(Number(ms) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function paintIdleCountdowns() {
  const dimOnEl = document.getElementById('idleDimCountdown');
  const stbyOnEl = document.getElementById('idleStandbyCountdown');
  const dimOffEl = document.getElementById('idleDimOffCountdown');
  const stbyOffEl = document.getElementById('idleStandbyOffCountdown');
  const dimEl = state.power ? dimOnEl : dimOffEl;
  const stbyEl = state.power ? stbyOnEl : stbyOffEl;
  const otherDim = state.power ? dimOffEl : dimOnEl;
  const otherStby = state.power ? stbyOffEl : stbyOnEl;
  const clearEl = (el) => {
    if (!el) return;
    el.textContent = '—';
    el.classList.remove('is-active');
  };
  clearEl(otherDim);
  clearEl(otherStby);
  document.querySelectorAll('.standby-mode-block').forEach((el) => {
    const mode = el.getAttribute('data-idle-mode');
    el.classList.toggle('is-active', state.power ? mode === 'on' : mode === 'off');
  });
  if (!dimEl && !stbyEl) return;
  const now = Date.now();
  if (pendingDisplayWake || alarmRinging) {
    clearEl(dimEl);
    clearEl(stbyEl);
    return;
  }
  if (idleStandbyActive) {
    if (dimEl) {
      dimEl.textContent = 'ON';
      dimEl.classList.add('is-active');
    }
    if (stbyEl) {
      stbyEl.textContent = 'STBY';
      stbyEl.classList.add('is-active');
    }
    return;
  }
  if (idleDimmed) {
    if (dimEl) {
      dimEl.textContent = 'ON';
      dimEl.classList.add('is-active');
    }
    if (stbyEl) {
      const left = idleStandbyDeadline ? idleStandbyDeadline - now : 0;
      stbyEl.textContent = formatIdleCountdown(left);
      stbyEl.classList.toggle('is-active', left > 0);
    }
    return;
  }
  if (dimEl) {
    const left = idleDimDeadline ? idleDimDeadline - now : 0;
    dimEl.textContent = idleDimDeadline ? formatIdleCountdown(left) : '—';
    dimEl.classList.toggle('is-active', Boolean(idleDimDeadline) && left > 0);
  }
  if (stbyEl) {
    stbyEl.textContent = '—';
    stbyEl.classList.remove('is-active');
  }
}

function startIdleCountdownTick() {
  if (idleCountdownTimer) return;
  idleCountdownTimer = window.setInterval(paintIdleCountdowns, 1000);
  paintIdleCountdowns();
}

function clearIdlePowerTimers() {
  window.clearTimeout(idleDimTimer);
  window.clearTimeout(idleStandbyTimer);
  idleDimTimer = 0;
  idleStandbyTimer = 0;
  idleDimDeadline = 0;
  idleStandbyDeadline = 0;
}

function clearIdleDimUi() {
  idleDimmed = false;
  radio?.classList.remove('is-idle-dim', 'is-idle-dim-sys');
  try { window.MyTunerNative?.restoreBrightness?.(); } catch (e) { /* ignore */ }
}

function assertSoftStandbyScreenOff() {
  /* Schermo nero + via keep-on; keepCpu mantiene l’audio (anche video TV) */
  try { window.MyTunerNative?.keepAwake?.(false); } catch (e) { /* ignore */ }
  try { window.MyTunerNative?.setBrightness?.(0); } catch (e) { /* ignore */ }
  const keepCpu = Boolean(state.power && !state.stopped);
  try { window.MyTunerNative?.allowStandby?.({ keepCpu }); } catch (e) { /* ignore */ }
}

function syncNativeKeepAwake() {
  /* Soft-standby: spegne schermo; keepCpu solo se radio/video ancora in play */
  if (idleStandbyActive && !pendingDisplayWake) {
    assertSoftStandbyScreenOff();
    return;
  }
  /* Tieni schermo acceso durante dim/timer (anche a radio spenta), finché non è standby */
  const hold = Boolean(!idleStandbyActive && !pendingDisplayWake);
  try { window.MyTunerNative?.keepAwake?.(hold); } catch (e) { /* ignore */ }
}

function leaveIdleStandby(opts = {}) {
  if (!idleStandbyActive) return;
  idleStandbyActive = false;
  stopIdleStandbyAudioKeepAlive();
  radio?.classList.remove('is-idle-standby');
  try { window.MyTunerNative?.restoreBrightness?.(); } catch (e) { /* ignore */ }
  syncNativeKeepAwake();
  stopRemoteGuard();
  idleStandbyWasPlaying = false;
  restoreTvAudioAfterStandby();
  try { ensureSceneBgAfterResume(); } catch (e) { /* ignore */ }
  scheduleStableGameplayPose(300);
  if (remoteLinked) syncRemoteWakeLock();
  paintIdleCountdowns();
  scheduleRemoteState();
}

function enterIdleStandby() {
  /* Standby SCHERMO: spegne il display. Radio ON resta in play (niente setPower). */
  if (alarmRinging || idleStandbyActive || pendingDisplayWake) return;
  clearIdlePowerTimers();
  /* NON restoreBrightness qui: era il bug che “riaccendeva” lo schermo */
  idleDimmed = false;
  radio?.classList.remove('is-idle-dim', 'is-idle-dim-sys');
  stopWakeNag();
  idleStandbyWasPlaying = Boolean(state.power && !state.stopped);
  idleStandbyActive = true;
  radio?.classList.add('is-idle-standby');
  try { haltBgAnimationsForStandby(); } catch (e) { /* ignore */ }
  /* PRIMA spegni lo schermo: passa subito all’audio continuo (TV → stream radio gemello) */
  if (state.power && !state.stopped) {
    if (isTvMode()) handoffTvAudioForStandby();
    else if (!castUi.casting) startIdleStandbyAudioKeepAlive();
    if (!idleStandbyVideoHandoff && isTvMode() && !castUi.casting) {
      startIdleStandbyAudioKeepAlive();
    }
  }
  releaseScreenAwake();
  /* Nero pieno + togli keep-on; audio video/radio resta con keepCpu */
  assertSoftStandbyScreenOff();
  syncNativeKeepAwake();
  if (remoteLinked) startRemoteGuard();
  paintIdleCountdowns();
  scheduleRemoteState();
}

function enterIdleDim() {
  if (document.hidden || idleStandbyActive || pendingDisplayWake || alarmRinging) return;
  idleDimmed = true;
  idleDimDeadline = 0;
  radio?.classList.add('is-idle-dim');
  /* APK con setBrightness nativo: luminosità di sistema. Altrimenti CSS fallback. */
  const canSysDim = Boolean(window.Capacitor?.Plugins?.RemoteWake?.setBrightness);
  if (canSysDim) {
    radio?.classList.add('is-idle-dim-sys');
    try { window.MyTunerNative?.setBrightness?.(0.06); } catch (e) { /* ignore */ }
  }
  /* Riafferma keep-screen-on: altrimenti il timeout OS spegne prima dei minuti impostati */
  syncNativeKeepAwake();
  window.clearTimeout(idleStandbyTimer);
  const after = idleStandbyAfterDimMs();
  idleStandbyDeadline = Date.now() + after;
  idleStandbyTimer = window.setTimeout(enterIdleStandby, after);
  paintIdleCountdowns();
}

function bumpIdleActivity() {
  clearIdlePowerTimers();
  if (idleStandbyActive && document.visibilityState === 'visible') {
    leaveIdleStandby();
  }
  if (idleDimmed) clearIdleDimUi();
  try { noteBgAnimationActivity(); } catch (e) { /* ignore */ }
  if (document.hidden || pendingDisplayWake || idleStandbyActive) {
    paintIdleCountdowns();
    return;
  }
  if (alarmRinging) {
    paintIdleCountdowns();
    return;
  }
  syncNativeKeepAwake();
  const wait = idleDimMs();
  idleDimDeadline = Date.now() + wait;
  idleStandbyDeadline = 0;
  idleDimTimer = window.setTimeout(enterIdleDim, wait);
  startIdleCountdownTick();
  paintIdleCountdowns();
}

function shouldHoldRemoteWake() {
  /* Wake Lock web: telecomando + radio; in idle-dim resta acceso (solo più scuro) */
  return Boolean(remoteLinked && state.power && !document.hidden && !idleStandbyActive);
}

function postToServiceWorker(msg) {
  const send = (sw) => {
    try { sw.postMessage(msg); } catch (e) { /* ignore */ }
  };
  if (navigator.serviceWorker?.controller) {
    send(navigator.serviceWorker.controller);
    return;
  }
  if (!navigator.serviceWorker?.ready) return;
  navigator.serviceWorker.ready.then((reg) => {
    if (reg.active) send(reg.active);
  }).catch(() => {});
}

function clearRemoteUiChrome() {
  try { navigator.clearAppBadge?.(); } catch (e) { /* ignore */ }
  postToServiceWorker({ type: 'remote-clear-notes' });
}

function startRemoteGuard() {
  /*
    Standby: NON chiudere il WebSocket pagina (è la presenza Connect).
    Il SW apre solo un ruolo "guard" di backup + notifiche, senza rubare il socket.
  */
  if (!remoteLinked) return;
  if (state.power && !pendingDisplayWake && !idleStandbyActive && document.visibilityState === 'visible') return;
  remoteGuardActive = true;
  askRemoteNotifyPermission(true);
  ensureRemotePushSubscription();
  /* Tieni / ripristina bridge pagina */
  if (!remoteWs || remoteWs.readyState === WebSocket.CLOSED || remoteWs.readyState === WebSocket.CLOSING) {
    connectRemoteBridge();
  } else if (remoteWs.readyState === WebSocket.OPEN) {
    try {
      remoteWs.send(JSON.stringify({
        type: 'state',
        state: {
          ...remoteSnapshot(),
          power: Boolean(state.power),
          standby: Boolean(idleStandbyActive || pendingDisplayWake || !state.power),
          displayWakePending: Boolean(pendingDisplayWake)
        }
      }));
      remoteWs.send(JSON.stringify({
        type: 'ping',
        name: guessDeviceName(),
        kind: guessDeviceKind()
      }));
    } catch (e) { /* ignore */ }
  }
  if (!('serviceWorker' in navigator)) return;
  const payload = {
    type: 'remote-guard-start',
    id: remoteDeviceId(),
    name: guessDeviceName(),
    kind: guessDeviceKind(),
    origin: HUB_ORIGIN
  };
  const go = () => postToServiceWorker(payload);
  if (navigator.serviceWorker.controller) go();
  else navigator.serviceWorker.ready.then(() => go()).catch(() => {});
}

function requestWakeFromStandby(action, value) {
  /* Notifica + focus solo alla riaccensione (unico modo di riaccendere il display dal web) */
  postToServiceWorker({
    type: 'remote-wake-now',
    action: action || 'power',
    value
  });
}

function stopWakeNag() {
  window.clearInterval(wakeNagTimer);
  wakeNagTimer = 0;
}

function startWakeNag() {
  /* Disabilitato: causava loop di notifiche. Una sola push dal hub basta. */
  stopWakeNag();
}

function completeRemotePowerOn(value) {
  /* Solo con display davvero usabile — altrimenti restiamo in pending + presenza SW */
  if (document.visibilityState !== 'visible') {
    requestDisplayWakeAndPower(value);
    return;
  }
  pendingDisplayWake = false;
  idleStandbyActive = false;
  stopWakeNag();
  remoteLinked = true;
  stopRemoteGuard();
  clearRemoteUiChrome();
  try { window.focus(); } catch (e) { /* ignore */ }
  try { window.MyTunerNative?.wakeDisplay?.({ reason: 'complete' }); } catch (e) { /* ignore */ }
  try { window.MyTunerNative?.restoreBrightness?.(); } catch (e) { /* ignore */ }
  try { window.MyTunerNative?.keepAwake?.(true); } catch (e) { /* ignore */ }
  engine.start();
  bumpIdleActivity();
  if (!state.power) setPower(true);
  else {
    leaveIosBackgroundAudio();
    if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
    if (!state.stopped) {
      try { settleTune(); } catch (e) { /* ignore */ }
    }
  }
  syncRemoteWakeLock();
  scheduleRemoteState();
}

function requestDisplayWakeAndPower(value) {
  /*
    Nativo Android (Capacitor): tenta wake schermo reale.
    Web/PWA: non può riaccendere display spento → pending fino a visibile.
  */
  pendingDisplayWake = true;
  remoteLinked = true;
  askRemoteNotifyPermission(true);
  const native = window.MyTunerNative;
  if (native?.isNative?.()) {
    native.wakeDisplay({ reason: 'power' }).then((res) => {
      if (res?.ok && document.visibilityState === 'visible') {
        completeRemotePowerOn(value || 'native');
      }
    }).catch(() => {});
    /* keepAwake solo quando davvero accesa — non bloccare lo standby in pending */
  } else {
    requestWakeFromStandby('power', value);
    startWakeNag();
  }
  startRemoteGuard();
  scheduleRemoteState();
}

function stopRemoteGuard() {
  remoteGuardActive = false;
  postToServiceWorker({ type: 'remote-guard-stop' });
  clearRemoteUiChrome();
  if (!remoteWs || remoteWs.readyState === WebSocket.CLOSED || remoteWs.readyState === WebSocket.CLOSING) {
    connectRemoteBridge();
  }
}

async function ensureScreenAwakeHeld() {
  if (!shouldHoldRemoteWake()) {
    releaseScreenAwake();
    return;
  }
  if (!('wakeLock' in navigator)) return;
  if (screenWakeLock) return;
  const gen = ++screenWakeGen;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (gen !== screenWakeGen || !shouldHoldRemoteWake()) {
      try { await lock.release(); } catch (e) { /* ignore */ }
      return;
    }
    screenWakeLock = lock;
    screenWakeLock.addEventListener('release', () => {
      if (screenWakeLock === lock) screenWakeLock = null;
      /* OS può rilasciare il lock: se ancora collegati+accesi, riprendi appena visibili */
      if (shouldHoldRemoteWake() && document.visibilityState === 'visible') {
        ensureScreenAwakeHeld();
      }
    });
  } catch (e) { /* tab nascosta / policy OS */ }
}

function releaseScreenAwake() {
  /* Invalida richieste async in volo (evita re-lock dopo power off / unlink) */
  screenWakeGen += 1;
  const lock = screenWakeLock;
  screenWakeLock = null;
  if (lock) {
    try { lock.release(); } catch (e) { /* ignore */ }
  }
}

function syncRemoteWakeLock() {
  if (shouldHoldRemoteWake()) ensureScreenAwakeHeld();
  else releaseScreenAwake();
}

function showRemoteNotification(body, tag) {
  /* Wake/telecomando: niente banner. Solo unlink resta (silenzioso). */
  const t = String(tag || '');
  if (t.includes('wake') || t.includes('standby')) {
    clearRemoteUiChrome();
    return;
  }
  if (typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  try {
    const n = new Notification('\u200b', {
      body: body || '\u200b',
      tag: tag || 'mytuner-remote',
      icon: '/icons/icon-192.png',
      badge: '/icons/favicon-32.png',
      renotify: false,
      silent: true
    });
    window.setTimeout(() => {
      try { n.close(); } catch (e) { /* ignore */ }
    }, 200);
    n.onclick = () => {
      try { window.focus(); } catch (e) { /* ignore */ }
      try { n.close(); } catch (e) { /* ignore */ }
      clearRemoteUiChrome();
    };
  } catch (e) { /* ignore */ }
}

function pingRemoteWakeNotification() {
  /* Disabilitato: niente heads-up; FCM/nativo + client focus bastano */
  return;
}

function askRemoteNotifyPermission(forcePrompt) {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') return;
  if (Notification.permission === 'denied') return;
  if (Notification.permission !== 'default' && !forcePrompt) return;
  try { Notification.requestPermission().catch(() => {}); } catch (e) { /* ignore */ }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

let remotePushBusy = false;
function sendFcmTokenToHub(token) {
  if (!token) return;
  const payload = { type: 'fcm_token', token: String(token).slice(0, 4096) };
  if (remoteWs?.readyState === WebSocket.OPEN) {
    try { remoteWs.send(JSON.stringify(payload)); } catch (e) { /* ignore */ }
  } else {
    try { sessionStorage.setItem('mytuner-fcm-token', JSON.stringify(payload)); } catch (e) { /* ignore */ }
  }
}

async function ensureRemotePushSubscription() {
  if (remotePushBusy) return;
  remotePushBusy = true;
  try {
    /* APK Android: token FCM nativo (sveglia schermo senza tap) */
    if (window.MyTunerNative?.isNative?.()) {
      await window.MyTunerNative.registerPushForRemote(sendFcmTokenToHub);
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) { /* ignore */ }
    }
    if (Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      let publicKey = '';
      try {
        const res = await fetch(hubUrl('/api/remote/vapid'), { cache: 'no-store' });
        const data = await res.json();
        publicKey = String(data?.publicKey || '');
      } catch (e) { /* ignore */ }
      if (!publicKey) return;
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
    }
    const json = sub.toJSON();
    if (!json?.endpoint || !json?.keys?.p256dh || !json?.keys?.auth) return;
    const payload = {
      type: 'push_sub',
      subscription: {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth }
      }
    };
    if (remoteWs?.readyState === WebSocket.OPEN) {
      try { remoteWs.send(JSON.stringify(payload)); } catch (e) { /* ignore */ }
    } else {
      try { sessionStorage.setItem('mytuner-push-sub', JSON.stringify(payload)); } catch (e) { /* ignore */ }
    }
  } catch (e) { /* push non disponibile su questo device */ }
  finally {
    remotePushBusy = false;
  }
}

window.addEventListener('mytuner-native-cmd', (event) => {
  const detail = event?.detail;
  if (!detail || detail.type !== 'remote-cmd') return;
  const act = String(detail.action || '');
  remoteLinked = true;
  try { window.MyTunerNative?.wakeDisplay?.({ reason: 'fcm' }); } catch (e) { /* ignore */ }
  /* wake = solo schermo; power = accendi radio */
  if (act === 'wake') {
    wakeFromRemote('wake');
    scheduleRemoteState();
    return;
  }
  if (act === 'power') {
    if (document.visibilityState === 'visible') completeRemotePowerOn(detail.value || 'native-fcm');
    else requestDisplayWakeAndPower(detail.value || 'native-fcm');
    return;
  }
  applyRemoteCommand(act, detail.value);
});

function wakeFromRemote(reason) {
  remoteLinked = true;
  if (isMonitorSettingsOpen()) paintSettingsFocus();
  askRemoteNotifyPermission();
  ensureRemotePushSubscription();
  /* Niente spam notifiche locali: la sveglia vera è FCM (APK) o una push hub */
  syncRemoteWakeLock();
  try {
    window.focus();
    document.documentElement.classList.add('is-remote-nudge');
    window.setTimeout(() => document.documentElement.classList.remove('is-remote-nudge'), 350);
  } catch (e) { /* ignore */ }
  if (!remoteWs || remoteWs.readyState !== WebSocket.OPEN) {
    connectRemoteBridge();
  }
}

function unlinkFromRemote(reason) {
  remoteLinked = false;
  stopRemoteGuard();
  releaseScreenAwake();
  if (!castUi.casting && !castUi.pending) {
    muteTabletAudio(false);
    if (state.power && !state.stopped) settleTune();
  }
  if (isMonitorSettingsOpen()) paintSettingsFocus();
  showRemoteNotification('Telecomando disconnesso', 'mytuner-remote-unlink');
  flash('REMOTE OFF', true);
  scheduleRemoteState();
}

function onTabletResume() {
  if (document.visibilityState !== 'visible') return;
  /* Standby schermo: riprendi senza spegnere/riaccendere */
  if (idleStandbyActive) {
    leaveIdleStandby();
    bumpIdleActivity();
    return;
  }
  /* Anche senza soft-standby: GPU può aver perso lo sfondo 3D → foto */
  try { ensureSceneBgAfterResume(); } catch (e) { /* ignore */ }
  if (pendingDisplayWake) {
    completeRemotePowerOn('visible');
    return;
  }
  if (shouldHoldRemoteWake()) ensureScreenAwakeHeld();
  if (state.power) {
    clearRemoteUiChrome();
    leaveIosBackgroundAudio();
    if (engine.ctx?.state === 'suspended') engine.ctx.resume().catch(() => {});
  }
  /* Standby: tieni bridge pagina + ping SW backup */
  if (remoteGuardActive && !state.power) {
    postToServiceWorker({ type: 'remote-guard-ping' });
  }
  if (remoteGuardActive && state.power && !idleStandbyActive) stopRemoteGuard();
  if (!remoteWs || remoteWs.readyState === WebSocket.CLOSED || remoteWs.readyState === WebSocket.CLOSING) {
    connectRemoteBridge();
  } else if (remoteWs.readyState === WebSocket.OPEN) {
    try {
      remoteWs.send(JSON.stringify({
        type: 'hello',
        name: guessDeviceName(),
        kind: guessDeviceKind()
      }));
    } catch (e) { /* ignore */ }
    publishRemoteState();
  }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'remote-guard-ready') {
      /* Backup SW pronto: la pagina resta primary, non chiudere il bridge */
      remoteGuardActive = true;
      if (!remoteWs || remoteWs.readyState !== WebSocket.OPEN) connectRemoteBridge();
      return;
    }
    if (data.type !== 'remote-cmd') return;
    const act = String(data.action || '');
    remoteLinked = true;
    if (act === 'exit') {
      applyRemoteCommand(act, data.value);
      return;
    }
    if (act === 'wake') {
      try { window.MyTunerNative?.wakeDisplay?.({ reason: 'sw-wake' }); } catch (e) { /* ignore */ }
      wakeFromRemote('wake');
      scheduleRemoteState();
      return;
    }
    if (act === 'power') {
      if (document.visibilityState !== 'visible') {
        requestDisplayWakeAndPower(data.value);
        return;
      }
      completeRemotePowerOn(data.value);
      return;
    }
    /* Qualsiasi altro tasto: sveglia schermo e applica comunque il comando */
    try { window.MyTunerNative?.wakeDisplay?.({ reason: act || 'remote' }); } catch (e) { /* ignore */ }
    if (remoteGuardActive && state.power) stopRemoteGuard();
    applyRemoteCommand(act, data.value);
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    onTabletResume();
    syncNativeKeepAwake();
    bumpIdleActivity();
    return;
  }
  /* Schermo off in TV: aggancia SUBITO lo stream radio (prima di qualsiasi altro lavoro) */
  if (state.power && !state.stopped && !castUi.casting && isTvMode()) {
    try { handoffTvAudioForStandby(); } catch (e) { /* ignore */ }
  }
  /* App in uscita (long-press Power): niente standby schermo, ma guard sì (per riaprirla) */
  const exiting = performance.now() < remoteExitGuardUntil;
  /* Schermo nascosto: passa a standby-schermo (on/off). Non ripristinare luminosità
     se siamo già in standby — altrimenti lo schermo si riaccende. */
  if (exiting) {
    clearIdlePowerTimers();
  } else if (!idleStandbyActive && !pendingDisplayWake && !alarmRinging) {
    enterIdleStandby();
  } else {
    clearIdlePowerTimers();
    if (!idleStandbyActive) clearIdleDimUi();
    /* Già in soft-standby: riafferma keep-alive audio */
    if (idleStandbyActive && state.power && !state.stopped && !castUi.casting) {
      if (isTvMode()) {
        try { handoffTvAudioForStandby(); } catch (e) { /* ignore */ }
      } else {
        startIdleStandbyAudioKeepAlive();
      }
    }
  }
  /* Schermo spento: tieni presenza remote (anche con radio ancora ON in idle-standby) */
  if (remoteLinked && (!state.power || pendingDisplayWake || idleStandbyActive)) {
    startRemoteGuard();
    return;
  }
  if (shouldHoldRemoteWake()) ensureScreenAwakeHeld();
});
window.addEventListener('pageshow', (ev) => {
  /* Al primo caricamento normale ev.persisted è false: evita di rilanciare bootParkedSceneWorld 2 volte. */
  if (ev?.persisted) onTabletResume();
});
window.addEventListener('online', onNetworkOnline);
window.addEventListener('offline', onNetworkOffline);
paintOnlineStatus();

/* Idle dim/standby: qualsiasi interazione locale resetta i timer */
window.addEventListener('pointerdown', bumpIdleActivity, { passive: true, capture: true });
window.addEventListener('keydown', bumpIdleActivity, { capture: true });
window.addEventListener('wheel', bumpIdleActivity, { passive: true, capture: true });

function applyRemoteCommand(action, value) {
  const act = String(action || '');
  bumpIdleActivity();
  if (act === 'unlink' || act === 'disconnect') {
    unlinkFromRemote(value);
    return;
  }
  if (act === 'link') {
    remoteLinked = true;
    if (isMonitorSettingsOpen()) paintSettingsFocus();
    scheduleRemoteState();
    return;
  }
  if (act === 'wake') {
    try { window.MyTunerNative?.wakeDisplay?.({ reason: 'wake' }); } catch (e) { /* ignore */ }
    wakeFromRemote(act);
    scheduleRemoteState();
    return;
  }
  /* Long-press Power telecomando: saluto LED + chiude l’app (Android) */
  if (act === 'exit') {
    beginRemoteExit();
    return;
  }
  /* Power con value on/off esplicito (telecomando) oppure toggle legacy */
  if (act === 'power') {
    const v = String(value ?? '').toLowerCase();
    const forceOff = v === 'off' || v === '0' || v === 'false';
    const forceOn = v === 'on' || v === '1' || v === 'true';
    /* Dopo exit: ignora riaccensioni fantasma dal rilascio dito / FCM in coda */
    if (!forceOff && performance.now() < remoteExitGuardUntil) return;
    const inStandby = Boolean(pendingDisplayWake || idleStandbyActive);
    const turningOff = forceOff || (!forceOn && Boolean(state.power) && !inStandby);
    if (turningOff) {
      /* Spegnimento esplicito: solo radio OFF, schermo normale (niente nero/standby).
         Poi valgono i timer “Radio spenta” (schermo scuro / standby). */
      pendingDisplayWake = false;
      if (idleStandbyActive) leaveIdleStandby();
      idleStandbyActive = false;
      idleStandbyWasPlaying = false;
      stopWakeNag();
      remoteLinked = true;
      setPower(false);
      releaseScreenAwake();
      try { window.MyTunerNative?.restoreBrightness?.(); } catch (e) { /* ignore */ }
      bumpIdleActivity();
      syncNativeKeepAwake();
      startRemoteGuard();
      scheduleRemoteState();
      return;
    }
    /* Idle standby schermo: sveglia display, radio già ON */
    if (idleStandbyActive && state.power) {
      try { window.MyTunerNative?.wakeDisplay?.({ reason: 'power' }); } catch (e) { /* ignore */ }
      leaveIdleStandby();
      bumpIdleActivity();
      scheduleRemoteState();
      return;
    }
    if (document.hidden || pendingDisplayWake) {
      if (document.visibilityState !== 'visible') {
        requestDisplayWakeAndPower(value || 'on');
        return;
      }
      completeRemotePowerOn(value || 'on');
      return;
    }
    completeRemotePowerOn(value || 'on');
    return;
  }
  /* Qualsiasi tasto: togli standby / riaccendi schermo (senza forzare power) */
  if (document.hidden || pendingDisplayWake) {
    try { window.MyTunerNative?.wakeDisplay?.({ reason: act || 'remote' }); } catch (e) { /* ignore */ }
  }
  wakeFromRemote(act);
  engine.start();
  remoteFlashZoomDock(act, value);
  switch (act) {
    case 'zoom_left':
      togglePanelZoom('dial');
      break;
    case 'zoom_right':
      togglePanelZoom(state.viewMode === 'video' ? 'tv' : 'spec');
      break;
    case 'pause':
      /* Sveglia in corso: il centro del telecomando la tacita */
      if (alarmRinging) {
        dismissAlarm();
        break;
      }
      /* In lista Cast: enter sulla cassa selezionata */
      if (isCastPickerOpen()) {
        castPickerEnter();
        break;
      }
      /* Solo play/pausa a radio già accesa; se spenta basta lo wake schermo */
      if (state.power) toggleStop();
      break;
    case 'vol_up':
      state.volume = clamp(state.volume + (Number(value) > 0 ? Number(value) : 0.1), 0, 10);
      paintVolume({ animate: true });
      if (videoAudioLatched) setStationVideoGain();
      else if (!castUi.casting && !iosBgHandoff) engine.setVolume(state.volume / 10);
      if (castUi.casting) setCastVolume(state.volume / 10);
      persistFace();
      break;
    case 'vol_down':
      state.volume = clamp(state.volume - (Number(value) > 0 ? Number(value) : 0.1), 0, 10);
      paintVolume({ animate: true });
      if (videoAudioLatched) setStationVideoGain();
      else if (!castUi.casting && !iosBgHandoff) engine.setVolume(state.volume / 10);
      if (castUi.casting) setCastVolume(state.volume / 10);
      persistFace();
      break;
    case 'vol_set': {
      /* Drag continuo: la rondella segue senza scatti */
      state.volume = clamp(Number(value), 0, 10);
      paintVolume({ animate: false });
      if (videoAudioLatched) setStationVideoGain();
      else if (!castUi.casting && !iosBgHandoff) engine.setVolume(state.volume / 10);
      if (castUi.casting) setCastVolume(state.volume / 10);
      window.clearTimeout(volPersistTimer);
      volPersistTimer = window.setTimeout(() => persistFace(), 220);
      break;
    }
    case 'settings': {
      if (isMonitorSettingsOpen()) openMonitorSettings(false);
      else openMonitorSettings(true);
      break;
    }
    case 'settings_nav':
      settingsNav(value);
      break;
    case 'settings_enter':
      settingsEnter();
      break;
    case 'settings_back':
      settingsBack();
      break;
    case 'settings_forward':
      settingsForward();
      break;
    case 'tune_up':
    case 'tune_down': {
      remoteTuneStep(action === 'tune_up' ? 1 : -1);
      break;
    }
    case 'tune_drag':
      remoteTuneDrag(value);
      break;
    case 'tune_release':
      remoteTuneRelease(value);
      break;
    case 'ch_up':
      stepStation(1);
      break;
    case 'ch_down':
      stepStation(-1);
      break;
    case 'band':
      setBand(state.band === 'fm' ? 'am' : 'fm');
      break;
    case 'stereo':
      engine.setMono(state.stereo);
      paintModes();
      persistFace();
      break;
    case 'auto':
      state.auto = !state.auto;
      paintModes();
      persistFace();
      if (state.power && !state.stopped) {
        if (state.auto) {
          const { station } = nearest();
          if (station) setFreq(station.freq, { jump: true });
          else ensurePlaying();
        } else ensurePlaying();
      }
      break;
    case 'preset':
      cyclePreset();
      break;
    case 'view':
      toggleViewMode();
      break;
    case 'cast':
      openCastFromRemote();
      break;
    case 'cast_select':
      castPickerSelectById(value);
      break;
    case 'tune_station':
      remotePickStation(value);
      break;
    case 'stations_sync':
      sendStationsToRemote();
      break;
    case 'settings_sync':
      sendSettingsToRemote();
      break;
    case 'settings_mirror':
      if (value) {
        if (value?.fresh) settingsMirror.lastHtml = '';
        startSettingsMirror();
      } else {
        stopSettingsMirror();
      }
      break;
    case 'settings_input':
      applySettingsMirrorInput(value);
      break;
    case 'settings_set':
      remoteApplySetting(value);
      break;
    case 'cast_nav': {
      if (isCastPickerOpen()) {
        castPickerNav(value);
        break;
      }
      /* Fallback web Chrome: freccia al dialogo di sistema */
      const dir = String(value || '').toLowerCase();
      const key =
        dir === 'up' ? 'ArrowUp'
          : dir === 'down' ? 'ArrowDown'
            : dir === 'left' ? 'ArrowLeft'
              : dir === 'right' ? 'ArrowRight'
                : '';
      if (key) {
        const opts = { key, code: key, keyCode: key === 'ArrowUp' ? 38 : key === 'ArrowDown' ? 40 : key === 'ArrowLeft' ? 37 : 39, which: key === 'ArrowUp' ? 38 : key === 'ArrowDown' ? 40 : key === 'ArrowLeft' ? 37 : 39, bubbles: true, cancelable: true };
        try {
          window.dispatchEvent(new KeyboardEvent('keydown', opts));
          document.dispatchEvent(new KeyboardEvent('keydown', opts));
          window.dispatchEvent(new KeyboardEvent('keyup', opts));
        } catch (e) { /* ignore */ }
      }
      break;
    }
    default:
      break;
  }
  /* Dopo comandi che possono aver acceso la radio: tieni lo schermo acceso */
  syncRemoteWakeLock();
  scheduleRemoteState();
}

function connectRemoteBridge() {
  /* Sempre permesso: la pagina è la presenza Connect primaria anche in standby */
  if (remoteWs && (remoteWs.readyState === WebSocket.OPEN || remoteWs.readyState === WebSocket.CONNECTING)) return;
  const u = new URL('/api/remote/ws', HUB_ORIGIN);
  u.protocol = HUB_ORIGIN.startsWith('https:') ? 'wss:' : 'ws:';
  u.searchParams.set('role', 'radio');
  u.searchParams.set('id', remoteDeviceId());
  u.searchParams.set('name', guessDeviceName());
  u.searchParams.set('kind', guessDeviceKind());
  try {
    remoteWs = new WebSocket(u.toString());
  } catch (e) {
    window.clearTimeout(remoteWsTimer);
    remoteWsTimer = window.setTimeout(connectRemoteBridge, 2500);
    return;
  }
  remoteWs.addEventListener('open', () => {
    try {
      remoteWs.send(JSON.stringify({
        type: 'hello',
        name: guessDeviceName(),
        kind: guessDeviceKind()
      }));
    } catch (e) { /* ignore */ }
    try {
      const pendingPush = sessionStorage.getItem('mytuner-push-sub');
      if (pendingPush) {
        remoteWs.send(pendingPush);
        sessionStorage.removeItem('mytuner-push-sub');
      }
      const pendingFcm = sessionStorage.getItem('mytuner-fcm-token');
      if (pendingFcm) {
        remoteWs.send(pendingFcm);
        sessionStorage.removeItem('mytuner-fcm-token');
      }
    } catch (e) { /* ignore */ }
    ensureRemotePushSubscription();
    if (remoteGuardActive && !state.power) {
      try {
        remoteWs.send(JSON.stringify({
          type: 'state',
          state: { ...remoteSnapshot(), power: false, standby: true, displayWakePending: Boolean(pendingDisplayWake) }
        }));
      } catch (e) { /* ignore */ }
    } else {
      publishRemoteState();
    }
  });
  remoteWs.addEventListener('message', (event) => {
    let data = null;
    try { data = JSON.parse(String(event.data || '')); } catch (e) { return; }
    if (data?.type === 'cmd') applyRemoteCommand(data.action, data.value);
  });
  remoteWs.addEventListener('close', () => {
    window.clearTimeout(remoteWsTimer);
    remoteWsTimer = window.setTimeout(connectRemoteBridge, 1200);
  });
  remoteWs.addEventListener('error', () => {
    try { remoteWs.close(); } catch (e) { /* ignore */ }
  });
}

window.setTimeout(connectRemoteBridge, 400);
window.setInterval(() => {
  if (remoteWs?.readyState === WebSocket.OPEN) {
    if (remoteGuardActive && !state.power) {
      try {
        remoteWs.send(JSON.stringify({
          type: 'ping',
          name: guessDeviceName(),
          kind: guessDeviceKind()
        }));
        remoteWs.send(JSON.stringify({
          type: 'state',
          state: { ...remoteSnapshot(), power: false, standby: true, displayWakePending: Boolean(pendingDisplayWake) }
        }));
      } catch (e) { /* ignore */ }
    } else {
      publishRemoteState();
    }
  } else if (remoteLinked || remoteGuardActive) {
    connectRemoteBridge();
  }
}, 4000);

/* Apertura da notifica push (?wake=1) */
try {
  const wakeParams = new URLSearchParams(location.search);
  if (wakeParams.get('wake') === '1') {
    remoteLinked = true;
    window.setTimeout(() => {
      if (document.visibilityState === 'visible') completeRemotePowerOn('url-wake');
      else requestDisplayWakeAndPower('url-wake');
    }, 400);
  }
} catch (e) { /* ignore */ }

window.setTimeout(() => ensureRemotePushSubscription(), 1200);

/* =========================================================================
   CLASSIC 70/80 — EQUALIZZATORE GRAFICO A 10 LEVETTE A TENDINA SULLO SPETTRO
   Swipe giù sullo spettro = scende da sopra | Swipe su = sale da sotto.
   Con lo stesso swipe (su o giù) sulle maniglie/bordi si richiude sullo spettro.
   ========================================================================= */
(function initClassicGraphicEq() {
  const specEl = document.getElementById('specPanel');
  const curtain = document.getElementById('specEqCurtain');
  const slidersBox = document.getElementById('specEqSliders');
  const labelsBox = document.getElementById('specEqLabels');
  const readoutEl = document.getElementById('specEqReadout');
  if (!specEl || !curtain || !slidersBox || !labelsBox) return;

  const EQ_STORAGE_KEY = 'mytuner-classic-eq-v1';
  const EQ_MIN = -12;
  const EQ_MAX = 12;
  const EQ_BAND_COUNT = SPEC.length; /* 10 bande: 63Hz..16kHz */

  /* Carica stato persistito (o flat 0 dB) */
  let eqGains = new Array(EQ_BAND_COUNT).fill(0);
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length === EQ_BAND_COUNT) {
        eqGains = arr.map((v) => {
          const n = Number(v);
          if (!Number.isFinite(n)) return 0;
          return Math.max(EQ_MIN, Math.min(EQ_MAX, Math.round(n * 2) / 2));
        });
      }
    }
  } catch (e) { /* ignore */ }

  function saveEqGains() {
    try { localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(eqGains)); } catch (e) { /* ignore */ }
  }

  /* Applica curva al motore tono già presente nel grafo audio (senza alterare il grafo Web Audio) */
  function applyEqToTone() {
    if (radioSkinId !== '') return;
    /* Media pesata basse (63..500Hz) e alte (1k..16kHz) */
    const bassWeights = [0.28, 0.28, 0.22, 0.14, 0.08];
    const trebleWeights = [0.08, 0.16, 0.26, 0.28, 0.22];
    let bassDb = 0;
    let trebleDb = 0;
    for (let i = 0; i < 5; i += 1) {
      bassDb += (eqGains[i] || 0) * bassWeights[i];
      trebleDb += (eqGains[i + 5] || 0) * trebleWeights[i];
    }
    const clampTone = (v) => Math.max(-12, Math.min(12, Math.round(v * 10) / 10));
    state.bass = clampTone(bassDb);
    state.treble = clampTone(trebleDb);
    try { engine.setTone(state.bass, state.treble); } catch (e) { /* ignore */ }
  }

  /* Costruzione 10 colonne slider e 10 etichette allineate 1:1 con #bars / #specLabels */
  const colNodes = [];
  const labelNodes = [];
  slidersBox.innerHTML = '';
  labelsBox.innerHTML = '';

  SPEC.forEach((band, idx) => {
    const col = document.createElement('div');
    col.className = 'eq-col';
    col.dataset.band = String(idx);
    col.setAttribute('role', 'slider');
    col.setAttribute('aria-label', `Banda ${band.label}`);
    col.setAttribute('aria-valuemin', String(EQ_MIN));
    col.setAttribute('aria-valuemax', String(EQ_MAX));
    col.setAttribute('aria-valuenow', String(eqGains[idx]));

    const slot = document.createElement('div');
    slot.className = 'eq-slot';
    const glow = document.createElement('div');
    glow.className = 'eq-glow';
    slot.appendChild(glow);

    const thumb = document.createElement('div');
    thumb.className = 'eq-thumb';
    const led = document.createElement('span');
    led.className = 'eq-thumb-led';
    thumb.appendChild(led);

    col.append(slot, thumb);
    slidersBox.appendChild(col);
    colNodes.push({ col, slot, glow, thumb });

    const lbl = document.createElement('span');
    lbl.textContent = band.label;
    lbl.style.left = `${((idx + 0.5) / EQ_BAND_COUNT) * 100}%`;
    labelsBox.appendChild(lbl);
    labelNodes.push(lbl);
  });

  function paintBand(idx) {
    const node = colNodes[idx];
    if (!node) return;
    const db = eqGains[idx] || 0;
    const norm = (EQ_MAX - db) / (EQ_MAX - EQ_MIN); /* 0 = +12dB top, 0.5 = 0dB center, 1 = -12dB bottom */
    const thumbTopPct = 10 + norm * 80;
    node.thumb.style.top = `${thumbTopPct.toFixed(2)}%`;

    const isBoost = db > 0.25;
    const isCut = db < -0.25;
    node.col.classList.toggle('is-boost', isBoost);
    node.col.classList.toggle('is-cut', isCut);
    node.col.classList.toggle('is-nonflat', isBoost || isCut);
    node.col.setAttribute('aria-valuenow', String(db));

    if (isBoost) {
      const hPct = Math.min(50, (db / EQ_MAX) * 50);
      node.glow.style.top = `${(50 - hPct).toFixed(2)}%`;
      node.glow.style.height = `${hPct.toFixed(2)}%`;
    } else if (isCut) {
      const hPct = Math.min(50, (-db / EQ_MAX) * 50);
      node.glow.style.top = '50%';
      node.glow.style.height = `${hPct.toFixed(2)}%`;
    } else {
      node.glow.style.top = '50%';
      node.glow.style.height = '0%';
    }
  }

  function paintAllBands() {
    for (let i = 0; i < EQ_BAND_COUNT; i += 1) paintBand(i);
  }

  let readoutTimer = 0;
  function showReadout(text) {
    if (!readoutEl) return;
    readoutEl.textContent = text;
    curtain.classList.add('is-show-readout');
    window.clearTimeout(readoutTimer);
    readoutTimer = window.setTimeout(() => {
      curtain.classList.remove('is-show-readout');
    }, 1150);
  }

  function formatDb(db) {
    if (Math.abs(db) < 0.05) return '0dB';
    const s = db > 0 ? '+' : '';
    return `${s}${Number.isInteger(db) ? db : db.toFixed(1)}`;
  }

  function setBandGain(idx, rawDb, withReadout = true) {
    let db = Math.max(EQ_MIN, Math.min(EQ_MAX, rawDb));
    /* Snap morbido al centro 0 dB (detent meccanico vintage) */
    if (Math.abs(db) < 0.62) db = 0;
    else db = Math.round(db * 2) / 2;
    if (eqGains[idx] === db) return;
    eqGains[idx] = db;
    paintBand(idx);
    saveEqGains();
    applyEqToTone();
    if (withReadout) showReadout(formatDb(db));
  }

  function resetAllBands() {
    for (let i = 0; i < EQ_BAND_COUNT; i += 1) eqGains[i] = 0;
    paintAllBands();
    saveEqGains();
    applyEqToTone();
    showReadout('FLAT');
  }

  paintAllBands();
  applyEqToTone();

  /* Verifica se l'EQ a tendina è attivabile sullo spettro Classic 70/80 */
  function eqCanActivate() {
    if (radioSkinId !== '') return false;
    if (state.viewMode === 'video') return false;
    if (typeof isMonitorSettingsOpen === 'function' && isMonitorSettingsOpen()) return false;
    if (typeof isCastPickerOpen === 'function' && isCastPickerOpen()) return false;
    if (typeof alarmRinging !== 'undefined' && alarmRinging) return false;
    if (typeof panelZoomBusy !== 'undefined' && panelZoomBusy) return false;
    if (document.body.classList.contains('scene-approach-active')) return false;
    if (panelZoomMode && panelZoomMode !== 'spec') return false;
    return true;
  }

  function armSuppressClick(ms = 320) {
    specEqSuppressClick = true;
    window.setTimeout(() => { specEqSuppressClick = false; }, ms);
  }

  function openCurtain(origin = 'top') {
    specEqOpen = true;
    specEqDragging = false;
    curtain.classList.remove('is-dragging');
    curtain.classList.toggle('is-from-bottom', origin === 'bottom');
    curtain.style.transform = '';
    curtain.classList.add('is-open');
    curtain.setAttribute('aria-hidden', 'false');
  }

  function closeCurtain(exitDir = 'top', instant = false) {
    specEqOpen = false;
    specEqDragging = false;
    curtain.classList.remove('is-dragging');
    curtain.classList.toggle('is-from-bottom', exitDir === 'bottom');
    curtain.style.transform = '';
    if (instant) {
      curtain.style.transition = 'none';
      curtain.classList.remove('is-open');
      void curtain.offsetWidth;
      curtain.style.transition = '';
    } else {
      curtain.classList.remove('is-open');
    }
    curtain.setAttribute('aria-hidden', 'true');
  }

  /* Chiude la tendina se l'utente passa a TV, cambia skin o apre Impostazioni */
  const syncVisibilityGuard = () => {
    if (!specEqOpen && !specEqDragging) return;
    if (!eqCanActivate()) closeCurtain('top', true);
  };
  const guardObs = new MutationObserver(syncVisibilityGuard);
  const radioNode = document.getElementById('radio');
  const glassNode = document.getElementById('glass');
  const monSetNode = document.getElementById('monitorSettings');
  if (radioNode) guardObs.observe(radioNode, { attributes: true, attributeFilter: ['class'] });
  if (glassNode) guardObs.observe(glassNode, { attributes: true, attributeFilter: ['class'] });
  if (monSetNode) guardObs.observe(monSetNode, { attributes: true, attributeFilter: ['class'] });

  /* ---------- Interazione 10 levette (drag verticale + doppio tap reset + rotella) ---------- */
  let activeFader = null; /* { id, idx, colEl, moved } */
  const lastTapBand = { idx: -1, time: 0 };
  let lastTapSideTime = 0;

  function updateBandFromClientY(idx, colEl, clientY) {
    const r = colEl.getBoundingClientRect();
    if (!r || r.height < 16) return;
    /* Corsa utile tra 10% (+12 dB) e 90% (-12 dB) dell'altezza colonna */
    const yTop = r.top + r.height * 0.10;
    const ySpan = r.height * 0.80;
    const norm = Math.max(0, Math.min(1, (clientY - yTop) / ySpan));
    const db = EQ_MAX - norm * (EQ_MAX - EQ_MIN);
    setBandGain(idx, db, true);
  }

  /* Solo la levetta esposta: tap/drag sulla pista o sopra il selettore NON muove il fader
     (così lo swipe chiude la tendina e torna allo spettro senza spostare i regolatori). */
  function hitEqThumb(colEl, clientX, clientY) {
    const thumb = colEl.querySelector('.eq-thumb');
    if (!thumb) return false;
    const r = thumb.getBoundingClientRect();
    if (!r || r.width < 2 || r.height < 2) return false;
    const padX = Math.max(6, r.width * 0.35);
    const padY = Math.max(5, r.height * 0.28);
    return clientX >= (r.left - padX) && clientX <= (r.right + padX)
      && clientY >= (r.top - padY) && clientY <= (r.bottom + padY);
  }

  slidersBox.addEventListener('pointerdown', (ev) => {
    if (!specEqOpen || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    const colEl = ev.target.closest('.eq-col');
    if (!colEl) return;
    const idx = Number(colEl.dataset.band);
    if (!Number.isInteger(idx) || idx < 0 || idx >= EQ_BAND_COUNT) return;
    if (!hitEqThumb(colEl, ev.clientX, ev.clientY)) return;

    ev.preventDefault();
    ev.stopPropagation();

    const now = performance.now();
    if (lastTapBand.idx === idx && (now - lastTapBand.time) < 340) {
      lastTapBand.idx = -1;
      lastTapBand.time = 0;
      setBandGain(idx, 0, true);
      armSuppressClick(260);
      return;
    }
    lastTapBand.idx = idx;
    lastTapBand.time = now;

    /* Non teletrasportare la levetta al punto di tocco: resta dove è e si muove solo col drag. */
    activeFader = { id: ev.pointerId, idx, colEl, y0: ev.clientY, moved: false };
    colEl.classList.add('is-active');
    labelNodes[idx]?.classList.add('is-active');
    try { colEl.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
  });

  slidersBox.addEventListener('pointermove', (ev) => {
    if (!activeFader || ev.pointerId !== activeFader.id) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (Math.abs(ev.clientY - activeFader.y0) > 4) activeFader.moved = true;
    updateBandFromClientY(activeFader.idx, activeFader.colEl, ev.clientY);
  });

  function endFaderDrag(ev) {
    if (!activeFader || (ev && ev.pointerId !== activeFader.id)) return;
    const { idx, colEl, id } = activeFader;
    activeFader = null;
    colEl.classList.remove('is-active');
    labelNodes[idx]?.classList.remove('is-active');
    try { colEl.releasePointerCapture(id); } catch (e) { /* ignore */ }
    armSuppressClick(260);
  }

  slidersBox.addEventListener('pointerup', endFaderDrag);
  slidersBox.addEventListener('pointercancel', endFaderDrag);

  /* Rotella del mouse sulle singole levette (regolazione fine su desktop) */
  slidersBox.addEventListener('wheel', (ev) => {
    if (!specEqOpen) return;
    const colEl = ev.target.closest('.eq-col');
    if (!colEl) return;
    const idx = Number(colEl.dataset.band);
    if (!Number.isInteger(idx)) return;
    ev.preventDefault();
    ev.stopPropagation();
    const step = ev.deltaY < 0 ? 1 : -1;
    setBandGain(idx, (eqGains[idx] || 0) + step, true);
  }, { passive: false });

  /* ---------- Gesture a tendina bidirezionale (swipe giù da sopra / swipe su da sotto) ---------- */
  let curtainDrag = null;
  /* { id, mode: 'open' | 'close', x0, y0, lastY, lastT, vy, h, origin, locked, gripRole } */

  function pointInSpec(x, y) {
    const r = specEl.getBoundingClientRect();
    return r && r.width > 12 && r.height > 12 &&
      x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  document.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (curtainDrag || activeFader) return;

    /* 1. Tendina CHIUSA → swipe verticale sullo spettro per aprirla da sopra o da sotto */
    if (!specEqOpen) {
      if (!eqCanActivate()) return;
      if (ev.target.closest('#btnSpecSettings, .monitor-settings, .monitor-cast, .alarm-ring-panel')) return;
      if (!pointInSpec(ev.clientX, ev.clientY)) return;
      const r = specEl.getBoundingClientRect();
      curtainDrag = {
        id: ev.pointerId,
        mode: 'open',
        x0: ev.clientX,
        y0: ev.clientY,
        lastY: ev.clientY,
        lastT: performance.now(),
        vy: 0,
        h: Math.max(60, r.height),
        origin: 'top',
        locked: false,
        gripRole: ''
      };
      return;
    }

    /* 2. Tendina APERTA → swipe su/giù su maniglie, etichette, fascia, pista o sfondo
       (solo la levetta `.eq-thumb` blocca lo swipe e regola il guadagno) */
    if (!curtain.contains(ev.target)) return;
    const colHit = ev.target.closest('.eq-col');
    if (colHit && hitEqThumb(colHit, ev.clientX, ev.clientY)) return;
    const gripEl = ev.target.closest('[data-eq-grip]');
    const gripRole = gripEl ? (gripEl.dataset.eqGrip || '') : 'bg';
    const r = specEl.getBoundingClientRect();
    curtainDrag = {
      id: ev.pointerId,
      mode: 'close',
      x0: ev.clientX,
      y0: ev.clientY,
      lastY: ev.clientY,
      lastT: performance.now(),
      vy: 0,
      h: Math.max(60, r.height),
      origin: 'top',
      locked: false,
      gripRole
    };
  }, true);

  document.addEventListener('pointermove', (ev) => {
    const d = curtainDrag;
    if (!d || ev.pointerId !== d.id) return;

    const dx = ev.clientX - d.x0;
    const dy = ev.clientY - d.y0;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.vy = (ev.clientY - d.lastY) / dt; /* px/ms */
    d.lastY = ev.clientY;
    d.lastT = now;

    if (!d.locked) {
      /* Se l'utente sta trascinando orizzontalmente (es. swipe impostazioni), cedi subito */
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.08) {
        curtainDrag = null;
        return;
      }
      if (Math.abs(dy) < 9 || Math.abs(dy) < Math.abs(dx) * 1.15) return;

      d.locked = true;
      specEqDragging = true;
      /* Se lo spettro era in modalità zoom, evita che panelZoomGesture interpreti lo swipe come uscita */
      if (typeof panelZoomGesture !== 'undefined' && panelZoomGesture && panelZoomGesture.mode === 'spec') {
        panelZoomGesture = null;
      }

      if (d.mode === 'open') {
        /* Swipe giù → scende da SOPRA | Swipe su → sale da SOTTO */
        d.origin = dy >= 0 ? 'top' : 'bottom';
        curtain.classList.toggle('is-from-bottom', d.origin === 'bottom');
        curtain.classList.add('is-dragging');
        curtain.setAttribute('aria-hidden', 'false');
      } else {
        curtain.classList.add('is-dragging');
      }
    }

    ev.preventDefault();

    if (d.mode === 'open') {
      if (d.origin === 'top') {
        const yPx = Math.max(-d.h, Math.min(0, -d.h + dy));
        curtain.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
      } else {
        const yPx = Math.max(0, Math.min(d.h, d.h + dy));
        curtain.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
      }
    } else {
      const yPx = Math.max(-d.h, Math.min(d.h, dy));
      curtain.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
    }
  }, { passive: false, capture: true });

  function finishCurtainDrag(ev, canceled = false) {
    const d = curtainDrag;
    if (!d || (ev && ev.pointerId !== d.id)) return;
    curtainDrag = null;

    const dy = ev ? (ev.clientY - d.y0) : 0;

    if (!d.locked) {
      /* Tap semplice quando la tendina è aperta */
      if (!canceled && d.mode === 'close') {
        if (d.gripRole === 'top') {
          closeCurtain('top');
          armSuppressClick(300);
        } else if (d.gripRole === 'bottom') {
          closeCurtain('bottom');
          armSuppressClick(300);
        } else if (d.gripRole === 'side') {
          const now = performance.now();
          if (now - lastTapSideTime < 360) {
            lastTapSideTime = 0;
            resetAllBands();
            armSuppressClick(260);
          } else {
            lastTapSideTime = now;
          }
        }
      }
      return;
    }

    specEqDragging = false;
    curtain.classList.remove('is-dragging');
    armSuppressClick(340);

    if (canceled) {
      if (d.mode === 'open') closeCurtain(d.origin);
      else openCurtain(d.origin);
      return;
    }

    const threshold = d.h * 0.22;
    if (d.mode === 'open') {
      const progress = d.origin === 'top' ? dy : -dy;
      const speedMatch = d.origin === 'top' ? d.vy > 0.26 : d.vy < -0.26;
      if (progress >= threshold || (progress > 14 && speedMatch)) {
        openCurtain(d.origin);
      } else {
        closeCurtain(d.origin);
      }
    } else {
      const absDy = Math.abs(dy);
      const speedMatch = Math.abs(d.vy) > 0.25 && Math.sign(d.vy) === Math.sign(dy);
      if (absDy >= threshold || (absDy > 14 && speedMatch)) {
        /* Esce nella stessa direzione dello swipe: su → esce in alto, giù → esce in basso */
        closeCurtain(dy < 0 ? 'top' : 'bottom');
      } else {
        openCurtain('top');
      }
    }
  }

  document.addEventListener('pointerup', (ev) => finishCurtainDrag(ev, false), true);
  document.addEventListener('pointercancel', (ev) => finishCurtainDrag(ev, true), true);
})();

/* v413-restore */
