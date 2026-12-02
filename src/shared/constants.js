// Shared constants for the main process, the simulator and the GUI.
// All command keywords use Tektronix notation:
// upper case = required short form, lower case = optional long form (e.g. "PEAKdetect").

export const APP_NAME = 'TDS3014 Control Terminal';

/** Baud rates supported by the TDS3000 RS-232 interface. */
export const BAUD_RATES = [1200, 2400, 4800, 9600, 19200, 38400];

/** Line terminators (RS232:TRANsmit:TERMinator). */
export const EOL_MODES = [
  { id: 'LF', label: 'LF (\\n)', chars: '\n' },
  { id: 'CR', label: 'CR (\\r)', chars: '\r' },
  { id: 'CRLF', label: 'CR+LF (\\r\\n)', chars: '\r\n' },
  { id: 'LFCR', label: 'LF+CR (\\n\\r)', chars: '\n\r' }
];

export const CHANNELS = ['CH1', 'CH2', 'CH3', 'CH4'];
export const REFS = ['REF1', 'REF2', 'REF3', 'REF4'];
export const WAVE_SOURCES = [...CHANNELS, 'MATH', ...REFS];

/** Trace colours modelled on the TDS3000 screen colours. */
export const TRACE_COLORS = {
  CH1: '#f2d72b',
  CH2: '#38c6f4',
  CH3: '#f45fb2',
  CH4: '#55e08f',
  MATH: '#ff5c5c',
  REF1: '#e8e8e8',
  REF2: '#c8b4ff',
  REF3: '#ffb36b',
  REF4: '#9ee6e0'
};

/** Vertical scale (V/div), 1-2-5 sequence. 1 MΩ: 1 mV…10 V/div, 50 Ω: 1 mV…1 V/div. */
export const VOLT_SCALES = [
  1e-3, 2e-3, 5e-3, 10e-3, 20e-3, 50e-3, 100e-3, 200e-3, 500e-3, 1, 2, 5, 10
];

/** Time base (s/div). The TDS3014 covers 4 ns…10 s/div in a 1-2-4 sequence. */
export const TIME_SCALES = (() => {
  const out = [4e-9];
  for (let e = -8; e <= 0; e++) {
    for (const m of [1, 2, 4]) {
      const v = Number((m * 10 ** e).toPrecision(3));
      if (v <= 10) out.push(v);
    }
  }
  out.push(10);
  return out;
})();

export const PROBE_FACTORS = [1, 10, 20, 50, 100, 1000];

export const COUPLINGS = ['DC', 'AC', 'GND'];
export const BANDWIDTHS = ['FULl', 'TWEnty'];
export const IMPEDANCES = ['MEG', 'FIFty'];
export const RECORD_LENGTHS = [500, 10000];

export const ACQ_MODES = ['SAMple', 'PEAKdetect', 'AVErage', 'ENVelope'];
export const AVG_COUNTS = [2, 4, 8, 16, 32, 64, 128, 256, 512];
export const ENV_COUNTS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1000, 2000, 'INFInite'];
export const STOP_AFTER = ['RUNSTop', 'SEQuence'];

export const TRIG_MODES = ['AUTO', 'NORMal'];
export const TRIG_TYPES = ['EDGe', 'PULse', 'VIDeo', 'LOGIc'];
// The 4-channel TDS 3014 has no external trigger input (EXT exists on 2-channel models only).
export const TRIG_SOURCES = ['CH1', 'CH2', 'CH3', 'CH4', 'LINE'];
export const VIDEO_STANDARDS = ['NTSc', 'PAL', 'SECAM'];
export const VIDEO_FIELDS = ['ALLFields', 'ALLLines', 'ODD', 'EVEN'];
export const TRIG_SLOPES = ['RISe', 'FALL'];
export const TRIG_COUPLINGS = ['DC', 'AC', 'HFRej', 'LFRej', 'NOISErej'];
export const TRIG_STATES = ['ARMED', 'AUTO', 'READY', 'SAVE', 'TRIGGER'];
export const PULSE_CLASSES = ['WIDth', 'RUNT', 'SLEWrate'];
export const PULSE_WHEN = ['LESSthan', 'MOREthan', 'EQual', 'NOTEqual'];
export const PULSE_POLARITY = ['POSITIVe', 'NEGAtive'];

export const MEAS_TYPES = [
  { id: 'FREQuency', unit: 'Hz' },
  { id: 'PERIod', unit: 's' },
  { id: 'PK2pk', unit: 'V' },
  { id: 'AMPlitude', unit: 'V' },
  { id: 'MEAN', unit: 'V' },
  { id: 'CMEan', unit: 'V' },
  { id: 'RMS', unit: 'V' },
  { id: 'CRMs', unit: 'V' },
  { id: 'MAXimum', unit: 'V' },
  { id: 'MINImum', unit: 'V' },
  { id: 'HIGH', unit: 'V' },
  { id: 'LOW', unit: 'V' },
  { id: 'RISe', unit: 's' },
  { id: 'FALL', unit: 's' },
  { id: 'PWIdth', unit: 's' },
  { id: 'NWIdth', unit: 's' },
  { id: 'PDUty', unit: '%' },
  { id: 'NDUty', unit: '%' },
  { id: 'POVershoot', unit: '%' },
  { id: 'NOVershoot', unit: '%' },
  { id: 'BURst', unit: 's' },
  { id: 'AREa', unit: 'Vs' },
  { id: 'CARea', unit: 'Vs' },
  { id: 'DELay', unit: 's' },
  { id: 'PHAse', unit: '°' }
];

export const CURSOR_FUNCTIONS = ['OFF', 'HBArs', 'VBArs'];
export const CURSOR_VBAR_UNITS = ['SEConds', 'HERtz'];

export const GRATICULES = ['FULl', 'GRId', 'CROSSHair', 'FRAme'];
export const XY_MODES = ['OFF', 'TRIGger', 'GATEdxyz'];
export const XY_YCHANNELS = ['CH2', 'CH3', 'CH4'];
export const BACKLIGHT_LEVELS = ['LOW', 'MEDium', 'HIGH'];
export const PERSISTENCE = ['OFF', 0.5, 1, 2, 5, 10, 'INFInite'];

/** Hard copy formats. preview = can be displayed directly in the app. */
export const HARDCOPY_FORMATS = [
  { id: 'BMPColor', ext: 'bmp', mime: 'image/bmp', preview: true },
  { id: 'BMP', ext: 'bmp', mime: 'image/bmp', preview: true },
  // PNG only exists on newer firmware (TDS3000B/C); the original TDS3014 does not offer it.
  { id: 'PNG', ext: 'png', mime: 'image/png', preview: true, newerFirmware: true },
  { id: 'TIFf', ext: 'tif', mime: 'image/tiff', preview: false },
  { id: 'PCXcolor', ext: 'pcx', mime: 'application/octet-stream', preview: false },
  { id: 'PCX', ext: 'pcx', mime: 'application/octet-stream', preview: false },
  { id: 'RLE', ext: 'rle', mime: 'application/octet-stream', preview: false },
  { id: 'EPSColor', ext: 'eps', mime: 'application/postscript', preview: false },
  { id: 'EPSMono', ext: 'eps', mime: 'application/postscript', preview: false },
  { id: 'INTERLeaf', ext: 'img', mime: 'application/octet-stream', preview: false }
];
export const HARDCOPY_LAYOUTS = ['PORTRait', 'LANdscape'];

/** Approximate hard copy size in bytes (used for transfer time estimates). */
export const HARDCOPY_SIZE_ESTIMATE = {
  BMPColor: 308278,
  BMP: 38462,
  PNG: 20000,
  TIFf: 310000,
  PCXcolor: 60000,
  PCX: 20000,
  RLE: 60000,
  EPSColor: 250000,
  EPSMono: 80000,
  INTERLeaf: 40000
};

export const DATA_ENCODINGS = ['RIBinary', 'ASCIi'];

export const MATH_EXPRESSIONS = ['CH1+CH2', 'CH1-CH2', 'CH1*CH2', 'CH3+CH4', 'CH3-CH4', 'CH3*CH4', 'FFT(CH1)', 'FFT(CH2)'];

/** Value returned by the instrument for invalid measurements. */
export const INVALID_MEASUREMENT = 9.9e37;

/** Frequently used commands for autocompletion in the terminal. */
export const COMMON_COMMANDS = [
  '*IDN?', '*RST', '*CLS', '*ESR?', '*OPC?', '*STB?', '*TST?', '*LRN?', '*WAI',
  'ALLEv?', 'EVMsg?', 'EVENT?', 'BUSY?', 'HEADer OFF', 'VERBose ON', 'SET?',
  'AUTOSet EXECute', 'FACtory', 'LOCk ALL', 'UNLock ALL',
  'ACQuire:STATE RUN', 'ACQuire:STATE STOP', 'ACQuire:STOPAfter SEQuence', 'ACQuire:MODe AVErage', 'ACQuire:NUMAVg 16', 'ACQuire:NUMACq?',
  'CH1:SCAle 1', 'CH1:POSition 0', 'CH1:COUPling DC', 'CH1:BANdwidth TWEnty', 'CH1:INVert OFF', 'CH1:PRObe?', 'CH1?',
  'SELect:CH1 ON', 'SELect:CH2 ON', 'SELect:MATH ON', 'SELect:REF1 ON',
  'HORizontal:MAIn:SCAle 1E-3', 'HORizontal:TRIGger:POSition 50', 'HORizontal:RECOrdlength 10000', 'HORizontal?',
  'TRIGger:A:MODe AUTO', 'TRIGger:A:EDGE:SOUrce CH1', 'TRIGger:A:EDGE:SLOpe RISe', 'TRIGger:A:LEVel 0', 'TRIGger:A SETLevel', 'TRIGger FORCe', 'TRIGger:STATE?', 'TRIGger?',
  'MEASUrement:MEAS1:TYPe FREQuency', 'MEASUrement:MEAS1:SOUrce1 CH1', 'MEASUrement:MEAS1:STATE ON', 'MEASUrement:MEAS1:VALue?',
  'MEASUrement:IMMed:TYPe PK2pk', 'MEASUrement:IMMed:SOUrce1 CH1', 'MEASUrement:IMMed:VALue?',
  'CURSor:FUNCtion VBArs', 'CURSor:VBArs:POSITION1 0', 'CURSor:VBArs:DELTa?', 'CURSor:HBArs:DELTa?',
  'DISplay:GRAticule FULl', 'DISplay:PERSistence OFF', 'DISplay:INTENSITy:BACKLight HIGH', 'DISplay:STYle:DOTsonly OFF', 'DISplay:XY OFF', 'DISplay:CLOCk ON',
  'MESSage:SHOW "Hallo"', 'MESSage:STATE ON', 'MESSage:STATE OFF',
  'DATa:SOUrce CH1', 'DATa:ENCdg RIBinary', 'DATa:WIDth 1', 'DATa:STARt 1', 'DATa:STOP 10000', 'WFMPre?', 'CURVe?',
  'HARDCopy:FORMat BMPColor', 'HARDCopy:LAYout PORTRait', 'HARDCopy:INKSaver OFF', 'HARDCopy:PORT RS232', 'HARDCopy STARt',
  'SAVe:SETUp 1', 'RECAll:SETUp 1', 'RECAll:SETUp FACtory', 'SAVe:WAVEform CH1,REF1',
  'MATH:DEFINE "CH1-CH2"', 'DATE?', 'TIME?', 'RS232?', 'RS232:BAUd?', 'RS232:HARDFlagging?', 'RS232:TRANsmit:TERMinator?'
];

/** Short form of a Tek keyword ("PEAKdetect" -> "PEAK"). */
export function shortForm(keyword) {
  const m = String(keyword).match(/^[^a-z]*/);
  return m ? m[0] : String(keyword);
}

/** Long form in upper case ("PEAKdetect" -> "PEAKDETECT"). */
export function longForm(keyword) {
  return String(keyword).toUpperCase();
}

/**
 * Checks whether an input/response matches a Tek keyword.
 * Accepts the short form, the long form and every length in between.
 */
export function keywordMatches(input, keyword) {
  const s = String(input).trim().toUpperCase();
  const sf = shortForm(keyword).toUpperCase();
  const lf = longForm(keyword);
  return s.length >= sf.length && lf.startsWith(s);
}

/** Maps an instrument response to one of the given options (or returns the response unchanged). */
export function matchEnum(response, options) {
  if (response === undefined || response === null) return response;
  const raw = String(response).trim().replace(/^"|"$/g, '');
  for (const opt of options) {
    if (typeof opt === 'number') {
      if (Number(raw) === opt) return opt;
      continue;
    }
    if (keywordMatches(raw, opt)) return opt;
  }
  return raw;
}
