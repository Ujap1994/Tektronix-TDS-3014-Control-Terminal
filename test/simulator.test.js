import test from 'node:test';
import assert from 'node:assert/strict';
import { TdsSimulator, SIM_IDN } from '../src/main/simulator/tds-simulator.js';
import { ask, askText, send } from './helpers.js';
import { parseBlockHeader } from '../src/main/scpi/parsers.js';

async function sim() {
  const s = new TdsSimulator();
  await send(s, 'HEADer OFF');
  return s;
}

test('identification and common commands', async () => {
  const s = await sim();
  assert.equal(await askText(s, '*IDN?'), SIM_IDN);
  assert.equal(await askText(s, '*OPC?'), '1');
  assert.equal(await askText(s, 'BUSY?'), '0');
  assert.match(await askText(s, 'ID?'), /TDS 3014/);
});

test('headers are on after power-up, as on the real instrument', async () => {
  const s = new TdsSimulator();
  assert.equal(await askText(s, 'CH1:SCAle?'), ':CH1:SCALE 1.0E0');
  await send(s, 'HEADER OFF');
  assert.equal(await askText(s, 'CH1:SCAle?'), '1.0E0');
});

test('short, long and mixed case keywords', async () => {
  const s = await sim();
  await send(s, 'ch2:sca 0.5');
  assert.equal(await askText(s, 'CH2:SCALE?'), '5.0E-1');
  await send(s, 'HORIZONTAL:MAIN:SCALE 1E-3');
  assert.equal(await askText(s, 'hor:mai:sca?'), '1.0E-3');
  await send(s, 'HORizontal:SCAle 2E-3');
  assert.equal(await askText(s, 'HORizontal:MAIn:SCAle?'), '2.0E-3');
});

test('compound commands with relative and absolute paths', async () => {
  const s = await sim();
  await send(s, 'CH3:SCAle 0.2;POSition 1.5;:SELect:CH4 ON');
  assert.equal(await askText(s, 'CH3:SCAle?;POSition?;:SELect:CH4?'), '2.0E-1;1.5E0;1');
});

test('verbose on/off controls the length of returned keywords', async () => {
  const s = await sim();
  await send(s, 'ACQuire:MODe PEAK');
  assert.equal(await askText(s, 'ACQuire:MODe?'), 'PEAKDETECT');
  await send(s, 'VERBose OFF');
  assert.equal(await askText(s, 'ACQuire:MODe?'), 'PEAK');
});

test('errors are queued and reported via *ESR? and ALLEv?', async () => {
  const s = await sim();
  s.receive(Buffer.from('FOO:BAR 1\n'));
  await send(s, 'CH1:COUPling BANANA');
  assert.equal(await askText(s, '*ESR?'), String(0x20 | 0x10));
  const ev = await askText(s, 'ALLEv?');
  assert.match(ev, /^113,"Undefined header/);
  assert.match(ev, /220,"Parameter error/);
  assert.equal(await askText(s, 'ALLEv?'), '0,"No events to report - queue empty"');
  assert.equal(await askText(s, '*ESR?'), '0');
});

test('values are clamped to the instrument limits and time/div snaps to 1-2-4', async () => {
  const s = await sim();
  await send(s, 'CH1:POSition 9');
  assert.equal(await askText(s, 'CH1:POSition?'), '5.0E0');
  await send(s, 'HORizontal:MAIn:SCAle 3E-4');
  assert.equal(await askText(s, 'HORizontal:MAIn:SCAle?'), '4.0E-4');
  await send(s, 'CH1:IMPedance FIFty;:CH1:SCAle 5');
  assert.equal(await askText(s, 'CH1:SCAle?'), '1.0E0', '50 Ω limits the scale to 1 V/div');
  assert.match(await askText(s, 'ALLEv?'), /222/);
});

test('branch queries return all settings of a subsystem', async () => {
  const s = await sim();
  const r = await askText(s, 'CH1?');
  assert.match(r, /:CH1:SCALE /);
  assert.match(r, /:CH1:COUPLING DC/);
});

test('SET? returns a setup string that restores the settings', async () => {
  const s = await sim();
  await send(s, 'CH2:SCAle 0.05;:TRIGger:A:LEVel 1.2');
  const setup = await askText(s, 'SET?');
  assert.match(setup, /^:HEADER 1;/);
  await send(s, '*RST');
  await send(s, 'HEADer OFF');
  assert.equal(await askText(s, 'CH2:SCAle?'), '1.0E-1', 'factory value after *RST');
  await send(s, setup);
  await send(s, 'HEADer OFF');
  assert.equal(await askText(s, 'CH2:SCAle?'), '5.0E-2');
  assert.equal(await askText(s, 'TRIGger:A:LEVel?'), '1.2E0');
});

test('setup memories and factory recall', async () => {
  const s = await sim();
  await send(s, 'CH1:SCAle 0.02');
  await send(s, 'SAVe:SETUp 3');
  await send(s, 'CH1:SCAle 5');
  await send(s, 'RECAll:SETUp 3');
  assert.equal(await askText(s, 'CH1:SCAle?'), '2.0E-2');
  await send(s, 'RECAll:SETUp FACtory');
  await send(s, 'HEADer OFF');
  assert.equal(await askText(s, 'CH1:SCAle?'), '1.0E-1');
  assert.equal(await askText(s, 'SELect:CH2?'), '0');
  await send(s, 'RECAll:SETUp 7');
  assert.match(await askText(s, 'ALLEv?'), /221/);
});

test('waveform preamble and binary CURVe? are consistent', async () => {
  const s = await sim();
  await send(s, 'DATa:SOUrce CH1;:DATa:ENCdg RIBinary;:DATa:WIDth 1;:DATa:STARt 1;:DATa:STOP 10000');
  const yMult = parseFloat(await askText(s, 'WFMPre:YMUlt?'));
  const yOff = parseFloat(await askText(s, 'WFMPre:YOFf?'));
  const xIncr = parseFloat(await askText(s, 'WFMPre:XINcr?'));
  assert.equal(yMult, 1 / 25);
  assert.equal(yOff, 1.6 * 25);
  assert.equal(xIncr, 4e-7);
  assert.equal(await askText(s, 'WFMPre:NR_Pt?'), '10000');
  const buf = await ask(s, 'CURVe?');
  const hdr = parseBlockHeader(buf);
  assert.equal(hdr.length, 10000);
  const data = buf.subarray(hdr.dataStart, hdr.dataStart + hdr.length);
  const volts = [...data].map((b) => ((b > 127 ? b - 256 : b) - yOff) * yMult);
  const max = Math.max(...volts);
  const min = Math.min(...volts);
  assert.ok(Math.abs(max - 1.5) < 0.1 && Math.abs(min + 1.5) < 0.1, `${min} … ${max}`);
});

test('ASCII and 16-bit waveform encodings', async () => {
  const s = await sim();
  await send(s, 'DATa:SOUrce CH2;:DATa:ENCdg ASCIi;:DATa:STARt 1;:DATa:STOP 20');
  const values = (await askText(s, 'CURVe?')).split(',');
  assert.equal(values.length, 20);
  await send(s, 'DATa:ENCdg RIBinary;:DATa:WIDth 2');
  assert.equal(parseFloat(await askText(s, 'WFMPre:YMUlt?')), 2 / 6400);
  const buf = await ask(s, 'CURVe?');
  assert.equal(parseBlockHeader(buf).length, 40);
});

test('inactive sources cannot be transferred', async () => {
  const s = await sim();
  await send(s, 'DATa:SOUrce CH4');
  s.receive(Buffer.from('CURVe?\n'));
  await send(s, '*WAI');
  assert.match(await askText(s, 'ALLEv?'), /221/);
});

test('measurements on the simulated signals', async () => {
  const s = await sim();
  assert.ok(Math.abs(parseFloat(await askText(s, 'MEASUrement:MEAS1:VALue?')) - 1000) < 2);
  assert.ok(Math.abs(parseFloat(await askText(s, 'MEASUrement:MEAS2:VALue?')) - 3) < 0.1);
  assert.ok(Math.abs(parseFloat(await askText(s, 'MEASUrement:MEAS3:VALue?')) - 40) < 0.5);
  assert.equal(await askText(s, 'MEASUrement:MEAS3:UNIts?'), '"%"');
  await send(s, 'MEASUrement:IMMed:TYPe PERIod;:MEASUrement:IMMed:SOUrce1 CH3');
  assert.ok(Math.abs(parseFloat(await askText(s, 'MEASUrement:IMMed:VALue?')) - 0.5e-3) < 1e-5);
  await send(s, 'MEASUrement:IMMed:SOUrce1 CH4');
  assert.equal(await askText(s, 'MEASUrement:IMMed:VALue?'), '9.9E37');
});

test('trigger state, run/stop and single sequence', async () => {
  const s = await sim();
  assert.equal(await askText(s, 'TRIGger:STATE?'), 'TRIGGER');
  await send(s, 'TRIGger:A:LEVel 50');
  assert.equal(await askText(s, 'TRIGger:STATE?'), 'AUTO');
  await send(s, 'TRIGger:A SETLevel');
  assert.equal(await askText(s, 'TRIGger:STATE?'), 'TRIGGER');
  await send(s, 'ACQuire:STATE STOP');
  assert.equal(await askText(s, 'TRIGger:STATE?'), 'SAVE');
  await send(s, 'ACQuire:STOPAfter SEQuence;:ACQuire:STATE RUN');
  await askText(s, 'CURVe?').catch(() => {});
  assert.equal(await askText(s, 'ACQuire:STATE?'), '0', 'stops after one acquisition');
});

test('autoset brings a clipped signal back on screen', async () => {
  const s = await sim();
  await send(s, 'FACtory');
  await send(s, 'HEADer OFF');
  await send(s, 'AUTOSet EXECute');
  assert.equal(await askText(s, 'CH1:SCAle?'), '1.0E0');
  assert.equal(await askText(s, 'TRIGger:STATE?'), 'TRIGGER');
});

test('hard copies in BMP, mono BMP, PNG and TIFF', async () => {
  const s = await sim();
  const check = async (fmt, magic, size) => {
    await send(s, `HARDCopy:FORMat ${fmt}`);
    const img = await ask(s, 'HARDCopy STARt', 5000);
    assert.equal(img.subarray(0, magic.length).toString('latin1'), magic, fmt);
    if (size) assert.equal(img.length, size, fmt);
    return img;
  };
  const bmp = await check('BMPColor', 'BM', 308278);
  assert.equal(bmp.readInt32LE(18), 640);
  await check('BMP', 'BM', 38462);
  await check('PNG', '\x89PNG');
  await check('TIFf', 'II');
  await send(s, 'HARDCopy:FORMat BMPColor;:HARDCopy:LAYout LANdscape');
  const rotated = await ask(s, 'HARDCopy STARt', 5000);
  assert.equal(rotated.readInt32LE(18), 480, 'landscape is rotated');
});

test('date and time can be set', async () => {
  const s = await sim();
  await send(s, 'DATE "2030-01-15";:TIME "08:30:00"');
  assert.equal(await askText(s, 'DATE?'), '"2030-01-15"');
  assert.match(await askText(s, 'TIME?'), /^"08:30:0\d"$/);
});

test('device clear drops queued input', async () => {
  const s = await sim();
  s.inBuf = 'CH1:SCA';
  s.deviceClear();
  assert.equal(s.inBuf, '');
  assert.equal(await askText(s, '*IDN?'), SIM_IDN);
});

test('RS-232 terminator setting changes the answer terminator', async () => {
  const s = await sim();
  await send(s, 'RS232:TRANsmit:TERMinator CRLf');
  const raw = (await ask(s, '*OPC?')).toString('latin1');
  assert.equal(raw, '1\r\n');
});

test('reference waveforms and math', async () => {
  const s = await sim();
  await send(s, 'SAVe:WAVEform CH1,REF2;:SELect:REF2 ON');
  await send(s, 'DATa:SOUrce REF2;:DATa:ENCdg ASCIi;:DATa:STOP 5');
  assert.equal((await askText(s, 'CURVe?')).split(',').length, 5);
  await send(s, 'MATH:DEFINE "CH1+CH2";:SELect:MATH ON;:DATa:SOUrce MATH');
  assert.equal((await askText(s, 'CURVe?')).split(',').length, 5);
});
