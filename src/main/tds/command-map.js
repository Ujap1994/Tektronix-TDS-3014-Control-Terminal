// Central list of all instrument settings the GUI can read and write.
// Every setting is described once (command header, value type, allowed options),
// so reading, writing and the simulator stay consistent.
// "{n}" in a header is replaced with the channel / slot number.
//
// If your firmware uses a different spelling for a command, this is the only
// place that needs to change.

import {
  COUPLINGS, BANDWIDTHS, IMPEDANCES, RECORD_LENGTHS, ACQ_MODES, AVG_COUNTS, ENV_COUNTS,
  STOP_AFTER, TRIG_MODES, TRIG_TYPES, TRIG_SOURCES, TRIG_SLOPES, TRIG_COUPLINGS,
  VIDEO_STANDARDS, VIDEO_FIELDS, PULSE_CLASSES, PULSE_WHEN, PULSE_POLARITY,
  MEAS_TYPES, WAVE_SOURCES, CHANNELS, CURSOR_FUNCTIONS, CURSOR_VBAR_UNITS, GRATICULES,
  BACKLIGHT_LEVELS, PERSISTENCE, XY_MODES, XY_YCHANNELS, HARDCOPY_FORMATS, HARDCOPY_LAYOUTS,
  BAUD_RATES
} from '../../shared/constants.js';

const MEAS_IDS = MEAS_TYPES.map((m) => m.id);
const HC_IDS = HARDCOPY_FORMATS.map((f) => f.id);

/**
 * Field types:
 *  number – NR3 number          bool – ON/OFF (reads 0/1)
 *  enum   – keyword from options string – quoted string
 *  readonly: true – query only
 */
export const GROUPS = {
  channel: [
    { key: 'display', cmd: 'SELect:CH{n}', type: 'bool' },
    { key: 'scale', cmd: 'CH{n}:SCAle', type: 'number' },
    { key: 'position', cmd: 'CH{n}:POSition', type: 'number' },
    { key: 'offset', cmd: 'CH{n}:OFFSet', type: 'number' },
    { key: 'coupling', cmd: 'CH{n}:COUPling', type: 'enum', options: COUPLINGS },
    { key: 'bandwidth', cmd: 'CH{n}:BANdwidth', type: 'enum', options: BANDWIDTHS },
    { key: 'impedance', cmd: 'CH{n}:IMPedance', type: 'enum', options: IMPEDANCES },
    { key: 'invert', cmd: 'CH{n}:INVert', type: 'bool' },
    { key: 'probe', cmd: 'CH{n}:PRObe', type: 'number' }
  ],
  math: [
    { key: 'display', cmd: 'SELect:MATH', type: 'bool' },
    { key: 'define', cmd: 'MATH:DEFINE', type: 'string' }
  ],
  refs: [
    { key: 'ref1', cmd: 'SELect:REF1', type: 'bool' },
    { key: 'ref2', cmd: 'SELect:REF2', type: 'bool' },
    { key: 'ref3', cmd: 'SELect:REF3', type: 'bool' },
    { key: 'ref4', cmd: 'SELect:REF4', type: 'bool' }
  ],
  horizontal: [
    { key: 'scale', cmd: 'HORizontal:MAIn:SCAle', type: 'number' },
    { key: 'triggerPosition', cmd: 'HORizontal:TRIGger:POSition', type: 'number' },
    { key: 'recordLength', cmd: 'HORizontal:RECOrdlength', type: 'enum', options: RECORD_LENGTHS },
    { key: 'delayState', cmd: 'HORizontal:DELay:STATe', type: 'bool' },
    { key: 'delayTime', cmd: 'HORizontal:DELay:TIMe', type: 'number' }
  ],
  trigger: [
    { key: 'mode', cmd: 'TRIGger:A:MODe', type: 'enum', options: TRIG_MODES },
    { key: 'type', cmd: 'TRIGger:A:TYPe', type: 'enum', options: TRIG_TYPES },
    { key: 'level', cmd: 'TRIGger:A:LEVel', type: 'number' },
    { key: 'holdoff', cmd: 'TRIGger:A:HOLDoff:TIMe', type: 'number' },
    { key: 'edgeSource', cmd: 'TRIGger:A:EDGE:SOUrce', type: 'enum', options: TRIG_SOURCES },
    { key: 'edgeSlope', cmd: 'TRIGger:A:EDGE:SLOpe', type: 'enum', options: TRIG_SLOPES },
    { key: 'edgeCoupling', cmd: 'TRIGger:A:EDGE:COUPling', type: 'enum', options: TRIG_COUPLINGS }
  ],
  triggerVideo: [
    { key: 'videoSource', cmd: 'TRIGger:A:VIDeo:SOUrce', type: 'enum', options: CHANNELS },
    { key: 'videoStandard', cmd: 'TRIGger:A:VIDeo:STANdard', type: 'enum', options: VIDEO_STANDARDS },
    { key: 'videoField', cmd: 'TRIGger:A:VIDeo:FIELD', type: 'enum', options: VIDEO_FIELDS }
  ],
  triggerPulse: [
    { key: 'pulseSource', cmd: 'TRIGger:A:PULse:SOUrce', type: 'enum', options: CHANNELS },
    { key: 'pulseClass', cmd: 'TRIGger:A:PULse:CLAss', type: 'enum', options: PULSE_CLASSES },
    { key: 'pulsePolarity', cmd: 'TRIGger:A:PULse:WIDth:POLarity', type: 'enum', options: PULSE_POLARITY },
    { key: 'pulseWhen', cmd: 'TRIGger:A:PULse:WIDth:WHEN', type: 'enum', options: PULSE_WHEN },
    { key: 'pulseWidth', cmd: 'TRIGger:A:PULse:WIDth:WIDth', type: 'number' }
  ],
  acquire: [
    { key: 'running', cmd: 'ACQuire:STATE', type: 'bool', writeMap: { true: 'RUN', false: 'STOP' } },
    { key: 'mode', cmd: 'ACQuire:MODe', type: 'enum', options: ACQ_MODES },
    { key: 'numAvg', cmd: 'ACQuire:NUMAVg', type: 'enum', options: AVG_COUNTS },
    { key: 'numEnv', cmd: 'ACQuire:NUMEnv', type: 'enum', options: ENV_COUNTS },
    { key: 'stopAfter', cmd: 'ACQuire:STOPAfter', type: 'enum', options: STOP_AFTER },
    { key: 'numAcq', cmd: 'ACQuire:NUMACq', type: 'number', readonly: true }
  ],
  measurement: [
    { key: 'type', cmd: 'MEASUrement:MEAS{n}:TYPe', type: 'enum', options: MEAS_IDS },
    { key: 'source', cmd: 'MEASUrement:MEAS{n}:SOUrce1', type: 'enum', options: WAVE_SOURCES },
    { key: 'source2', cmd: 'MEASUrement:MEAS{n}:SOUrce2', type: 'enum', options: WAVE_SOURCES },
    { key: 'state', cmd: 'MEASUrement:MEAS{n}:STATE', type: 'bool' }
  ],
  measurementValue: [
    { key: 'value', cmd: 'MEASUrement:MEAS{n}:VALue', type: 'number', readonly: true },
    { key: 'units', cmd: 'MEASUrement:MEAS{n}:UNIts', type: 'string', readonly: true }
  ],
  cursor: [
    { key: 'function', cmd: 'CURSor:FUNCtion', type: 'enum', options: CURSOR_FUNCTIONS },
    { key: 'source', cmd: 'CURSor:SELect:SOUrce', type: 'enum', options: WAVE_SOURCES },
    { key: 'hbar1', cmd: 'CURSor:HBArs:POSITION1', type: 'number' },
    { key: 'hbar2', cmd: 'CURSor:HBArs:POSITION2', type: 'number' },
    { key: 'vbar1', cmd: 'CURSor:VBArs:POSITION1', type: 'number' },
    { key: 'vbar2', cmd: 'CURSor:VBArs:POSITION2', type: 'number' },
    { key: 'vbarUnits', cmd: 'CURSor:VBArs:UNIts', type: 'enum', options: CURSOR_VBAR_UNITS }
  ],
  cursorReadout: [
    { key: 'hDelta', cmd: 'CURSor:HBArs:DELTa', type: 'number', readonly: true },
    { key: 'vDelta', cmd: 'CURSor:VBArs:DELTa', type: 'number', readonly: true }
  ],
  display: [
    { key: 'graticule', cmd: 'DISplay:GRAticule', type: 'enum', options: GRATICULES },
    { key: 'dotsOnly', cmd: 'DISplay:STYle:DOTsonly', type: 'bool' },
    { key: 'persistence', cmd: 'DISplay:PERSistence', type: 'enum', options: PERSISTENCE },
    { key: 'backlight', cmd: 'DISplay:INTENSITy:BACKLight', type: 'enum', options: BACKLIGHT_LEVELS },
    { key: 'xyMode', cmd: 'DISplay:XY', type: 'enum', options: XY_MODES },
    { key: 'xyYChannel', cmd: 'DISplay:XY:YCHannel', type: 'enum', options: XY_YCHANNELS },
    { key: 'clock', cmd: 'DISplay:CLOCk', type: 'bool' }
  ],
  hardcopy: [
    { key: 'format', cmd: 'HARDCopy:FORMat', type: 'enum', options: HC_IDS },
    { key: 'layout', cmd: 'HARDCopy:LAYout', type: 'enum', options: HARDCOPY_LAYOUTS },
    { key: 'inksaver', cmd: 'HARDCopy:INKSaver', type: 'bool' },
    { key: 'port', cmd: 'HARDCopy:PORT', type: 'enum', options: ['RS232', 'GPIb', 'CENtronics', 'FILE', 'ETHERnet'] }
  ],
  rs232: [
    { key: 'baud', cmd: 'RS232:BAUd', type: 'enum', options: BAUD_RATES },
    { key: 'hardFlagging', cmd: 'RS232:HARDFlagging', type: 'bool' },
    { key: 'terminator', cmd: 'RS232:TRANsmit:TERMinator', type: 'enum', options: ['LF', 'CR', 'CRLf', 'LFCr'] }
  ],
  datetime: [
    { key: 'date', cmd: 'DATE', type: 'string' },
    { key: 'time', cmd: 'TIME', type: 'string' }
  ],
  lock: [{ key: 'lock', cmd: 'LOCk', type: 'enum', options: ['ALL', 'NONe'] }],
  status: [
    { key: 'triggerState', cmd: 'TRIGger:STATE', type: 'enum', options: ['ARMED', 'AUTO', 'READY', 'SAVE', 'TRIGGER'], readonly: true },
    { key: 'running', cmd: 'ACQuire:STATE', type: 'bool', readonly: true },
    { key: 'numAcq', cmd: 'ACQuire:NUMACq', type: 'number', readonly: true },
    { key: 'acqMode', cmd: 'ACQuire:MODe', type: 'enum', options: ACQ_MODES, readonly: true },
    { key: 'stopAfter', cmd: 'ACQuire:STOPAfter', type: 'enum', options: STOP_AFTER, readonly: true },
    { key: 'timeScale', cmd: 'HORizontal:MAIn:SCAle', type: 'number', readonly: true },
    { key: 'recordLength', cmd: 'HORizontal:RECOrdlength', type: 'number', readonly: true },
    { key: 'trigSource', cmd: 'TRIGger:A:EDGE:SOUrce', type: 'enum', options: TRIG_SOURCES, readonly: true },
    { key: 'trigSlope', cmd: 'TRIGger:A:EDGE:SLOpe', type: 'enum', options: TRIG_SLOPES, readonly: true },
    { key: 'trigLevel', cmd: 'TRIGger:A:LEVel', type: 'number', readonly: true },
    { key: 'trigMode', cmd: 'TRIGger:A:MODe', type: 'enum', options: TRIG_MODES, readonly: true },
    { key: 'ch1', cmd: 'SELect:CH1', type: 'bool', readonly: true },
    { key: 'ch2', cmd: 'SELect:CH2', type: 'bool', readonly: true },
    { key: 'ch3', cmd: 'SELect:CH3', type: 'bool', readonly: true },
    { key: 'ch4', cmd: 'SELect:CH4', type: 'bool', readonly: true },
    { key: 'ch1Scale', cmd: 'CH1:SCAle', type: 'number', readonly: true },
    { key: 'ch2Scale', cmd: 'CH2:SCAle', type: 'number', readonly: true },
    { key: 'ch3Scale', cmd: 'CH3:SCAle', type: 'number', readonly: true },
    { key: 'ch4Scale', cmd: 'CH4:SCAle', type: 'number', readonly: true },
    { key: 'ch1Coupling', cmd: 'CH1:COUPling', type: 'enum', options: COUPLINGS, readonly: true },
    { key: 'ch2Coupling', cmd: 'CH2:COUPling', type: 'enum', options: COUPLINGS, readonly: true },
    { key: 'ch3Coupling', cmd: 'CH3:COUPling', type: 'enum', options: COUPLINGS, readonly: true },
    { key: 'ch4Coupling', cmd: 'CH4:COUPling', type: 'enum', options: COUPLINGS, readonly: true }
  ]
};

/** Replaces "{n}" in a header. */
export function header(field, n) {
  return n === undefined ? field.cmd : field.cmd.replace('{n}', String(n));
}
