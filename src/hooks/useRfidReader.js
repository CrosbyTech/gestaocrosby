// Hook: leitor RFID de mesa. Dois modelos, mesma interface:
//
//  1) .bat R9816 — Web Serial. Chip CP2102N (USB→Serial), protocolo
//     Chafon/UHFReader18 a 57600 bps. Não transmite sozinho: o hook faz polling
//     do comando de inventário (0x01).
//
//  2) Chainway de mesa (série HR300…, VID 2047 / PID 0301) — WebHID. NÃO cria
//     porta COM: entra no Windows como HID (relatório 0, 64 bytes) e fala o
//     mesmo protocolo A5 5A dos portais UR4. Liga o inventário (0x82 00 00 →
//     0x83 00) e o leitor GUARDA as etiquetas; o hook pede o que ficou guardado
//     com 0xEB → 0xEC [n][(tam)(PC 2 + EPC + RSSI 2)]×n. Qualquer outro comando
//     no meio do inventário faz o leitor parar (0x8D 01). Validado no aparelho
//     real em 12/11/2026.
//
//  3) Acura HexaPad-10 USB (HID Global, módulo M7E) — Web Serial. Porta "AC01v2
//     UHF Reader" (USB 03EB:2000), 115200 bps, comandos em TEXTO terminados por
//     <CR> (guia do usuário, FCC ID 2A7XUHEXAPAD10, seção 8.4–8.6). De fábrica
//     vem em `readmode hid` (digita o EPC como teclado). O hook passa para
//     `readmode serial`: o leitor lê sozinho e manda uma linha por etiqueta,
//     `<epc em hexa>[ campos opcionais]<fim de linha>`. Potência: `readpower`
//     (0 a 15 dBm no modo autônomo). `readtag on|off` liga/desliga a leitura.
//     MODO TRANSPARENTE (como veio o da loja, conferido no aparelho em
//     30/11/2026): não aceita texto, só o protocolo ThingMagic/Mercury —
//     quadro `FF len opcode dados CRC`, resposta `FF len opcode status(2) dados
//     CRC` (CRC-16 CCITT por nibble). O hook confere protocolo (0x63) e antena
//     (0x61), lê a faixa de potência (0x62 01: até 27 dBm) e fica no ciclo
//     limpar (0x2A) → ler 250 ms (0x22; status 0400 = nenhuma etiqueta) → buscar
//     as etiquetas (0x29). Potência: 0x62 / 0x92, em centésimos de dBm. Só
//     conversa com DTR ligado. O `$off` do manual NÃO tirou o aparelho desse modo.
//
// Entrega os EPCs lidos via callback onRead e reconecta sozinho se o aparelho
// cair da USB (a permissão persiste no navegador / é dada pelo app PDV).
//
// POTÊNCIA DO LEITOR (Yago, 19/11/2026): de fábrica os leitores vêm na potência
// máxima e leem as peças em volta do balcão. O hook lê a potência ao ligar e
// deixa regular (`potencia`, `definirPotencia`), nos dois modelos:
//  • .bat: 0x21 (informações do leitor: o 7º byte dos dados é a potência) e
//    0x2F [dBm] (0 a 30) — manual do protocolo RRU98xx, seções 8.3.1 e 8.3.6.
//    O leitor ignora comando que chega no meio de um inventário, então a
//    consulta de etiquetas é suspensa enquanto o comando vai e volta.
//  • Chainway: 0x12 → 0x13 (ler) e 0x10 [02, antena, leitura×100, escrita×100]
//    → 0x11 [01] (gravar), os mesmos comandos do portal UR4; só aceita com o
//    inventário parado (0x8C), que é religado em seguida.
// A potência escolhida fica guardada neste computador (localStorage) e é
// reaplicada ao ligar o leitor, caso o aparelho volte com outro valor.
//
// LEITOR MUDO (24/11/2026): abrir a porta não prova que o leitor está lá — numa
// loja a tela mostrava LEITOR ATIVO sem ler nada. Agora o .bat só fica ATIVO
// depois de RESPONDER (0x21 ou inventário). Sem resposta, o hook tenta as outras
// velocidades do aparelho e as outras portas já liberadas neste computador, e
// avisa o que conferir (porta errada, cabo, chavinha DIP).
//
// LEITOR QUE TRAVA AO LER (26/11/2026): numa loja o .bat respondia, lia uma vez
// em 30 dBm e travava até religar o USB (a porta USB não aguenta o pico da
// potência máxima; em 15 dBm lê sem parar — conferido no aparelho). O leitor
// sempre responde ao inventário, mesmo sem etiqueta; se ficar calado no meio da
// consulta o hook encerra a sessão, avisa para religar o USB e, quando travou
// logo nas primeiras leituras em potência alta, guarda 15 dBm para ser gravado
// na volta, ANTES da primeira leitura.
import { useAbaAtiva } from '../components/AppTabs/TabContext';
import { useState, useRef, useCallback, useEffect, useMemo } from 'react';

const SERIAL_BAUD = 57600;
// velocidades que o leitor .bat aceita (a de fábrica primeiro)
const SERIAL_BAUDS = [57600, 115200, 38400, 19200, 9600];
const PREF_BAUD = 'rfid_leitor_baud';
// leitor calado no meio da consulta por mais que isto (ms) = travou
const BAT_SILENCIO_MS = 6000;
// potência segura quando o leitor trava ao ler em potência alta
const POTENCIA_SEGURA = 15;
// chip USB→serial do leitor .bat (Silicon Labs CP210x)
const USB_CP210X = 0x10c4;
function baudPreferido() {
  try {
    const n = Number(localStorage.getItem(PREF_BAUD));
    return SERIAL_BAUDS.includes(n) ? n : SERIAL_BAUD;
  } catch {
    return SERIAL_BAUD;
  }
}
function ehPortaDoLeitor(port) {
  try {
    return port.getInfo?.().usbVendorId === USB_CP210X;
  } catch {
    return false;
  }
}
function nomeDaPorta(port) {
  try {
    const i = port.getInfo?.() || {};
    if (!i.usbVendorId) return 'porta que não é USB (COM antiga ou Bluetooth)';
    const id = `${i.usbVendorId.toString(16).padStart(4, '0')}:${(i.usbProductId || 0).toString(16).padStart(4, '0')}`.toUpperCase();
    return i.usbVendorId === USB_CP210X ? `porta do leitor (USB ${id})` : `porta de outro aparelho (USB ${id})`;
  } catch {
    return 'porta escolhida';
  }
}
const POLL_INTERVAL_MS = 400;
// Mesma tag relida dentro desta janela é ignorada (tag parada no leitor)
const REREAD_COOLDOWN_MS = 2000;

// CRC16 do protocolo (poly 0x8408, preset 0xFFFF, LSB primeiro)
function crc16(bytes) {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) {
      crc = crc & 1 ? (crc >> 1) ^ 0x8408 : crc >> 1;
    }
  }
  return [crc & 0xff, (crc >> 8) & 0xff];
}

// Comando de inventário: Len Adr Cmd QValue Session + CRC
const INVENTORY_CMD = (() => {
  const body = [0x06, 0xff, 0x01, 0x04, 0x00];
  return new Uint8Array([...body, ...crc16(body)]);
})();

// Frame de comando do leitor .bat: Len (bytes depois dele) + Adr (FF = qualquer) + Cmd + dados + CRC
export function frameBat(cmd, data = []) {
  const corpo = [4 + data.length, 0xff, cmd, ...data];
  return new Uint8Array([...corpo, ...crc16(corpo)]);
}

// Potência do leitor: faixa de cada modelo (dBm) e onde a preferência fica guardada
export const POTENCIA_LEITOR = { bat: { min: 0, max: 30 }, chainway: { min: 1, max: 30 }, acura: { min: 0, max: 15 }, acuraTm: { min: 0, max: 27 } };
const PREF_POTENCIA = 'rfid_leitor_potencia';
const lerPreferencia = () => {
  try {
    const v = window.localStorage.getItem(PREF_POTENCIA);
    return v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);
  } catch {
    return null;
  }
};
const guardarPreferencia = (v) => {
  try {
    window.localStorage.setItem(PREF_POTENCIA, String(v));
  } catch {
    /* sem localStorage: vale só até fechar */
  }
};
// resposta do 0x21 do leitor .bat: Version(2) Type Tr_Type dmaxfre dminfre Power …
export function potenciaDoInfoBat(data) {
  return data && data.length >= 7 ? data[6] : null;
}
// resposta do 0x13 do Chainway: 1 byte + registros [antena, leitura u16, escrita u16] (dBm × 100)
export function potenciaDoChainway(data) {
  return data && data.length >= 4 ? ((data[2] << 8) | data[3]) / 100 : null;
}
export function framePotenciaChainway(dbm) {
  const v = Math.round(dbm * 100);
  return frameChainway(0x10, [0x02, 0x01, (v >> 8) & 0xff, v & 0xff, (v >> 8) & 0xff, v & 0xff]);
}

const toHex = (bytes) =>
  Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

// ─── Chainway de mesa (WebHID) ───────────────────────────────────────────────
export const CHAINWAY_HID = { vendorId: 0x2047, productId: 0x0301 };
const HID_POLL_MS = 150;
const HID_SILENCIO_MS = 2500; // sem resposta nesse tempo → religa o inventário

// Frame A5 5A: tamanho (frame inteiro) + comando + dados + XOR + 0D 0A
export function frameChainway(cmd, data = []) {
  const len = 8 + data.length;
  const corpo = [(len >> 8) & 0xff, len & 0xff, cmd, ...data];
  return new Uint8Array([0xa5, 0x5a, ...corpo, corpo.reduce((a, b) => a ^ b, 0), 0x0d, 0x0a]);
}

// Remonta os frames dos relatórios HID. Um frame pode ocupar mais de um
// relatório de 64 bytes; o que sobra depois do fim do frame é lixo do buffer.
// `estado.pendente` guarda o frame incompleto entre um relatório e o próximo.
export function framesChainway(u8, estado) {
  const out = [];
  const fechar = (bytes) => {
    const len = bytes.length;
    if (bytes[len - 2] !== 0x0d || bytes[len - 1] !== 0x0a) return;
    let x = 0;
    for (let k = 2; k < len - 3; k++) x ^= bytes[k];
    if (x !== bytes[len - 3]) return;
    out.push({ cmd: bytes[4], data: Uint8Array.from(bytes.slice(5, len - 3)) });
  };
  let i = 0;
  if (estado.pendente) {
    const pega = Math.min(estado.pendente.falta, u8.length);
    for (let k = 0; k < pega; k++) estado.pendente.bytes.push(u8[k]);
    estado.pendente.falta -= pega;
    if (estado.pendente.falta > 0) return out;
    fechar(estado.pendente.bytes);
    estado.pendente = null;
    i = pega;
  }
  while (i + 4 <= u8.length && u8[i] === 0xa5 && u8[i + 1] === 0x5a) {
    const len = (u8[i + 2] << 8) | u8[i + 3];
    if (len < 8 || len > 2048) break;
    if (i + len > u8.length) {
      estado.pendente = { bytes: Array.from(u8.slice(i)), falta: i + len - u8.length };
      break;
    }
    fechar(Array.from(u8.slice(i, i + len)));
    i += len;
  }
  return out;
}

// Registro de etiqueta: PC (2 bytes) + EPC (tamanho vem do PC) + RSSI…
function epcDoRegistro(rec) {
  if (rec.length < 4) return null;
  const tam = (rec[0] >> 3) * 2;
  if (tam < 2 || 2 + tam > rec.length) return null;
  return toHex(rec.slice(2, 2 + tam));
}

// EPCs de um frame do leitor: 0xEC (lote guardado), 0x81 (leitura única) ou
// 0x83 (etiqueta direta, formato do portal)
export function epcsDoFrameChainway(f) {
  const d = f.data;
  const epcs = [];
  if (f.cmd === 0xec) {
    const n = d[0] || 0;
    let p = 1;
    for (let k = 0; k < n && p < d.length; k++) {
      const tam = d[p];
      if (p + 1 + tam > d.length) break;
      const epc = epcDoRegistro(d.slice(p + 1, p + 1 + tam));
      if (epc) epcs.push(epc);
      p += 1 + tam;
    }
  } else if ((f.cmd === 0x81 || f.cmd === 0x83) && d.length >= 8) {
    const epc = epcDoRegistro(d);
    if (epc) epcs.push(epc);
  }
  return epcs;
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Acura HexaPad (Web Serial: texto no modo autônomo, ThingMagic no transparente) ──
const PREF_MODO_ACURA = 'rfid_acura_modo';
const modoAcuraPreferido = () => {
  try {
    return localStorage.getItem(PREF_MODO_ACURA) === 'tm' ? 'tm' : 'texto';
  } catch {
    return 'texto';
  }
};
const guardarModoAcura = (m) => {
  try {
    localStorage.setItem(PREF_MODO_ACURA, m);
  } catch {
    /* sem localStorage: tudo bem */
  }
};
// CRC-16 do protocolo ThingMagic (CCITT por nibble, começa em 0xFFFF) sobre len + opcode + dados
const TM_CRC = [0x0000, 0x1021, 0x2042, 0x3063, 0x4084, 0x50a5, 0x60c6, 0x70e7, 0x8108, 0x9129, 0xa14a, 0xb16b, 0xc18c, 0xd1ad, 0xe1ce, 0xf1ef];
function crcTm(bytes) {
  let c = 0xffff;
  for (const x of bytes) {
    c = (((c << 4) | (x >> 4)) ^ TM_CRC[c >> 12]) & 0xffff;
    c = (((c << 4) | (x & 15)) ^ TM_CRC[c >> 12]) & 0xffff;
  }
  return c;
}
export function frameTm(op, data = []) {
  const corpo = [data.length, op, ...data];
  const c = crcTm(corpo);
  return new Uint8Array([0xff, ...corpo, c >> 8, c & 0xff]);
}
// Quadros de resposta no buffer: FF len opcode status(2) dados(len) CRC(2)
export function framesTm(buf) {
  const frames = [];
  let i = 0;
  while (i < buf.length) {
    if (buf[i] !== 0xff) {
      i += 1;
      continue;
    }
    if (i + 2 > buf.length) break;
    const total = buf[i + 1] + 7;
    if (i + total > buf.length) break;
    const c = crcTm(buf.slice(i + 1, i + total - 2));
    if (((c >> 8) & 0xff) !== buf[i + total - 2] || (c & 0xff) !== buf[i + total - 1]) {
      i += 1;
      continue;
    }
    frames.push({ op: buf[i + 2], status: (buf[i + 3] << 8) | buf[i + 4], data: buf.slice(i + 5, i + total - 2) });
    i += total;
  }
  return { frames, rest: buf.slice(i) };
}
// Etiquetas da resposta do 0x29 pedido sem metadados: flags(2) opção(1) quantidade(1) e,
// por etiqueta, tamanho em bits(2) + PC(2) [+ XPC(2)] + EPC + CRC(2)
export function epcsDoLoteTm(d) {
  const epcs = [];
  const n = d[3] || 0;
  let p = 4;
  for (let k = 0; k < n && p + 2 <= d.length; k += 1) {
    const tam = ((d[p] << 8) | d[p + 1]) >> 3;
    p += 2;
    if (tam < 6 || p + tam > d.length) break;
    const xpc = d[p] & 0x02 ? 2 : 0;
    const epc = d.slice(p + 2 + xpc, p + tam - 2);
    if (epc.length >= 2) epcs.push(toHex(epc));
    p += tam;
  }
  return epcs;
}
export const ACURA_USB = { vendorId: 0x03eb, productId: 0x2000 };
const ACURA_BAUD = 115200;
function ehPortaAcura(port) {
  try {
    const i = port.getInfo?.() || {};
    return i.usbVendorId === ACURA_USB.vendorId && i.usbProductId === ACURA_USB.productId;
  } catch {
    return false;
  }
}
// Tira o cursor ">" e os espaços do começo da linha que o leitor manda
export const limparLinhaAcura = (linha) => String(linha || '').replace(/^[>\s]+/, '').trim();
// Linha de leitura do modo autônomo: <epc em hexa>[<separador>campos…]. O EPC vem
// em palavras de 16 bits (múltiplo de 4 dígitos); respostas de comando ("15",
// "on", "ok - …") não passam por aqui.
export function epcDaLinhaAcura(linha) {
  const m = /^([0-9a-fA-F]{16,124})(?:[^0-9a-zA-Z]|$)/.exec(limparLinhaAcura(linha));
  if (!m || m[1].length % 4 !== 0) return null;
  return m[1].toUpperCase();
}

// Extrai EPCs dos frames de resposta acumulados no buffer.
// Frame: Len Adr reCmd Status [Ant Num (EPClen EPC... RSSI)*] CRC16
export function parseFrames(buf) {
  const epcs = [];
  const outros = []; // respostas de comando: { reCmd, status, data }
  let validos = 0; // frames com CRC certo (prova de que o leitor está respondendo)
  let i = 0;
  while (i < buf.length) {
    const len = buf[i];
    if (len < 4) {
      i += 1;
      continue;
    }
    const total = len + 1;
    if (i + total > buf.length) break;
    const frame = buf.slice(i, i + total);
    const [lsb, msb] = crc16(frame.slice(0, total - 2));
    if (frame[total - 2] !== lsb || frame[total - 1] !== msb) {
      i += 1;
      continue;
    }
    validos += 1;
    const reCmd = frame[2];
    const status = frame[3];
    if (reCmd === 0x01 && status >= 0x01 && status <= 0x04 && len > 6) {
      const num = frame[5];
      let p = 6;
      for (let t = 0; t < num && p < total - 2; t++) {
        const epcLen = frame[p];
        if (p + 1 + epcLen > total - 2) break;
        epcs.push(toHex(frame.slice(p + 1, p + 1 + epcLen)));
        p += 1 + epcLen + 1; // +1 do RSSI após o EPC
      }
    } else if (reCmd !== 0x01) {
      outros.push({ reCmd, status, data: frame.slice(4, total - 2) });
    }
    i += total;
  }
  return { epcs, outros, rest: buf.slice(i), validos };
}

/**
 * @param {(epc: string) => void} onRead — chamado a cada EPC novo lido
 * @returns {{ status, error, supported, connect, disconnect, potencia, lerPotencia, definirPotencia }}
 * status: 'desconectado' | 'conectado' | 'reconectando'
 * potencia: null (leitor desligado ou ainda não lida) ou
 *           { valor (dBm), min, max, modelo: 'bat' | 'chainway' }
 */
export default function useRfidReader(onRead) {
  const supported = useMemo(() => 'serial' in navigator || 'hid' in navigator, []);
  const [status, setStatus] = useState('desconectado');
  const [error, setError] = useState('');

  const portRef = useRef(null);
  const readerRef = useRef(null);
  const writerRef = useRef(null);
  const pollTimerRef = useRef(null);
  const keepReadingRef = useRef(false);
  const lastSeenRef = useRef(new Map()); // epc -> última vez visto
  const hidRef = useRef(null);
  const hidEncerrarRef = useRef(null);
  const hidPrimeiroRef = useRef(false); // navegador: próximo clique abre o seletor de HID antes do de porta
  const onReadRef = useRef(onRead);
  onReadRef.current = onRead;
  // potência: o que a sessão em curso sabe fazer ({ modelo, min, max, ler, definir })
  const [potencia, setPotencia] = useState(null);
  const leitorRef = useRef(null);

  // ao ligar: lê a potência do aparelho e, se este computador tem uma preferência
  // diferente guardada, regrava (o aparelho pode ter voltado ao valor de fábrica)
  const iniciarPotencia = useCallback(async () => {
    const l = leitorRef.current;
    if (!l) return;
    try {
      let valor = await l.ler();
      const pref = lerPreferencia();
      if (leitorRef.current !== l) return;
      if (pref != null && valor != null && pref !== valor && pref >= l.min && pref <= l.max) valor = await l.definir(pref);
      if (leitorRef.current === l && valor != null) setPotencia({ valor, min: l.min, max: l.max, modelo: l.modelo });
    } catch {
      /* leitor que não responde ao comando de potência: a tela só não mostra o regulador */
    }
  }, []);

  const lerPotencia = useCallback(async () => {
    const l = leitorRef.current;
    if (!l) throw new Error('Ligue o leitor para ver a potência');
    const valor = await l.ler();
    if (valor == null) throw new Error('O leitor não informou a potência');
    if (leitorRef.current === l) setPotencia({ valor, min: l.min, max: l.max, modelo: l.modelo });
    return valor;
  }, []);

  const definirPotencia = useCallback(async (dbm) => {
    const l = leitorRef.current;
    if (!l) throw new Error('Ligue o leitor para ajustar a potência');
    const n = Math.round(Number(dbm));
    if (!Number.isFinite(n) || n < l.min || n > l.max) throw new Error(`Potência fora da faixa deste leitor (${l.min} a ${l.max} dBm)`);
    const valor = await l.definir(n);
    guardarPreferencia(n);
    if (leitorRef.current === l && valor != null) setPotencia({ valor, min: l.min, max: l.max, modelo: l.modelo });
    return valor;
  }, []);

  const disconnect = useCallback(async () => {
    keepReadingRef.current = false;
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    // leitor HID: encerra a sessão (ela mesma manda o parar e fecha o aparelho)
    try {
      hidEncerrarRef.current?.();
    } catch {
      /* sessão já encerrada */
    }
    // leitor que lê sozinho (Acura): manda parar de ler antes de soltar a porta
    try {
      await leitorRef.current?.aoDesligar?.();
    } catch {
      /* porta já caiu */
    }
    try {
      writerRef.current?.releaseLock();
    } catch {
      /* writer já liberado */
    }
    try {
      await readerRef.current?.cancel();
    } catch {
      /* reader já fechado */
    }
    try {
      await portRef.current?.close();
    } catch {
      /* porta já fechada */
    }
    portRef.current = null;
    readerRef.current = null;
    writerRef.current = null;
    setStatus('desconectado');
  }, []);

  // Etiqueta parada em cima do leitor é relida várias vezes por segundo: só
  // avisa de novo depois de ela ficar REREAD_COOLDOWN_MS sem aparecer.
  const emitEpc = useCallback((epc) => {
    const agora = Date.now();
    const vistos = lastSeenRef.current;
    const ts = vistos.get(epc);
    vistos.set(epc, agora);
    if (ts != null && agora - ts < REREAD_COOLDOWN_MS) return;
    if (vistos.size > 500) {
      for (const [k, t] of vistos) if (agora - t > REREAD_COOLDOWN_MS) vistos.delete(k);
    }
    onReadRef.current?.(epc);
  }, []);

  // ─── Sessão do leitor Chainway (WebHID) ────────────────────────────────────
  const runHidSession = useCallback(
    async (device) => {
      if (!device.opened) await device.open();
      hidRef.current = device;
      setStatus('conectado');
      setError('');

      // id e tamanho do relatório de saída (no aparelho real: 0 / 64 bytes)
      let reportId = 0;
      let tamanho = 64;
      for (const c of device.collections || []) {
        const r = (c.outputReports || [])[0];
        if (!r) continue;
        reportId = r.reportId || 0;
        const bits = (r.items || []).reduce((soma, i) => soma + (i.reportSize || 0) * (i.reportCount || 0), 0);
        if (bits >= 64) tamanho = Math.ceil(bits / 8);
        break;
      }
      const enviar = (bytes) => {
        const buf = new Uint8Array(Math.max(tamanho, bytes.length));
        buf.set(bytes);
        return device.sendReport(reportId, buf);
      };
      const PARAR = frameChainway(0x8c);
      const LIGAR = frameChainway(0x82, [0x00, 0x00]);
      const PEDIR = frameChainway(0xeb);

      const estado = { pendente: null };
      let ultimaResposta = Date.now();
      let ligadoEm = 0;
      let religando = false;
      let emComando = false; // conversa de potência em curso: o inventário está parado de propósito
      const esperas = []; // { cmd, resolve } — respostas de comando aguardadas
      let encerrar = null;
      const fim = new Promise((resolve) => {
        encerrar = resolve;
      });
      hidEncerrarRef.current = () => encerrar(null);

      const ligar = async () => {
        if (religando) return;
        religando = true;
        try {
          await enviar(PARAR);
          await dormir(200);
          await enviar(LIGAR);
          ligadoEm = Date.now();
          ultimaResposta = Date.now();
        } finally {
          religando = false;
        }
      };

      const onReport = (e) => {
        const u8 = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
        for (const f of framesChainway(u8, estado)) {
          if (f.cmd === 0xec) ultimaResposta = Date.now();
          const k = esperas.findIndex((e) => e.cmd === f.cmd);
          if (k >= 0) {
            esperas.splice(k, 1)[0].resolve(f.data);
            continue;
          }
          // 0x8D fora de hora = o inventário parou sozinho → liga de novo
          if (f.cmd === 0x8d) {
            if (!emComando && ligadoEm && Date.now() - ligadoEm > 600 && !religando) ligar().catch((err) => encerrar(err));
            continue;
          }
          epcsDoFrameChainway(f).forEach(emitEpc);
        }
      };
      const onDisconnect = (e) => {
        if (e.device === device) encerrar(new Error('leitor desconectado da USB'));
      };
      device.addEventListener('inputreport', onReport);
      navigator.hid.addEventListener('disconnect', onDisconnect);

      // Potência: o leitor só aceita com o inventário parado. Uma conversa por vez:
      // para (0x8C), manda os comandos, religa o inventário.
      const pedir = (cmd, data, respCmd) =>
        new Promise((resolve, reject) => {
          const e = { cmd: respCmd, resolve };
          esperas.push(e);
          setTimeout(() => {
            const k = esperas.indexOf(e);
            if (k >= 0) {
              esperas.splice(k, 1);
              reject(new Error('o leitor não respondeu ao comando de potência'));
            }
          }, 1500);
          enviar(frameChainway(cmd, data)).catch(reject);
        });
      let fila = Promise.resolve();
      const conversar = (fn) => {
        const vez = fila.then(async () => {
          emComando = true;
          try {
            await enviar(PARAR);
            await dormir(250);
            return await fn();
          } finally {
            emComando = false;
            await ligar().catch(() => {});
          }
        });
        fila = vez.catch(() => {});
        return vez;
      };
      const lerHid = async () => potenciaDoChainway(await pedir(0x12, [], 0x13));
      leitorRef.current = {
        modelo: 'chainway',
        ...POTENCIA_LEITOR.chainway,
        ler: () => conversar(lerHid),
        definir: (dbm) =>
          conversar(async () => {
            const v = Math.round(dbm * 100);
            const resp = await pedir(0x10, [0x02, 0x01, (v >> 8) & 0xff, v & 0xff, (v >> 8) & 0xff, v & 0xff], 0x11);
            if (resp[0] !== 0x01) throw new Error(`o leitor recusou a potência (código ${resp[0]})`);
            return lerHid();
          }),
      };

      try {
        await ligar();
        iniciarPotencia();
        pollTimerRef.current = setInterval(() => {
          if (religando || emComando) return;
          if (Date.now() - ultimaResposta > HID_SILENCIO_MS) {
            ligar().catch((err) => encerrar(err));
            return;
          }
          enviar(PEDIR).catch((err) => encerrar(err));
        }, HID_POLL_MS);
        const motivo = await fim;
        if (motivo) throw motivo;
      } finally {
        if (pollTimerRef.current) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        device.removeEventListener('inputreport', onReport);
        navigator.hid.removeEventListener('disconnect', onDisconnect);
        hidEncerrarRef.current = null;
        leitorRef.current = null;
        setPotencia(null);
        try {
          await enviar(PARAR);
          await dormir(120);
        } catch {
          /* aparelho já saiu da USB */
        }
        try {
          await device.close();
        } catch {
          /* já fechado */
        }
        hidRef.current = null;
      }
    },
    [emitEpc, iniciarPotencia],
  );

  // Procura o leitor Chainway: primeiro entre os já autorizados; se `pedir`,
  // abre o seletor (no app PDV quem escolhe é o processo principal, sem janela).
  const acharHid = useCallback(async (pedir) => {
    if (!('hid' in navigator)) return null;
    const ehChainway = (d) => d.vendorId === CHAINWAY_HID.vendorId && d.productId === CHAINWAY_HID.productId;
    try {
      const ja = (await navigator.hid.getDevices()).find(ehChainway);
      if (ja) return ja;
    } catch {
      /* segue para o seletor */
    }
    if (!pedir) return null;
    try {
      const [escolhido] = await navigator.hid.requestDevice({ filters: [CHAINWAY_HID] });
      return escolhido || null;
    } catch {
      return null; // sem leitor HID ou seletor fechado
    }
  }, []);

  // ─── Sessão do Acura HexaPad (Web Serial) ──────────────────────────────────
  // Dois modos do aparelho, mesma porta: TRANSPARENTE (protocolo ThingMagic, o
  // hook manda ler e busca as etiquetas) e AUTÔNOMO (comandos em texto; o leitor
  // lê sozinho e manda uma linha por etiqueta). A sonda descobre em qual está.
  const runAcuraSession = useCallback(
    async (port) => {
      await port.open({ baudRate: ACURA_BAUD });
      portRef.current = port;
      let respondeu = null; // null = sondando, true = leitor falando, false = mudo
      let congelou = null; // aviso quando o leitor parou ou recusou a configuração
      let vivo = true;
      let modoAtual = null; // 'tm' | 'texto' depois da sonda (antes disso, os dois leitores de resposta valem)
      // últimas trocas com o leitor, para diagnóstico: window.__rfidDiag no Console
      const diag = [];
      const anotar = (t) => {
        diag.push(`${new Date().toISOString().slice(11, 23)} ${t}`);
        if (diag.length > 80) diag.shift();
      };
      if (typeof window !== 'undefined') window.__rfidDiag = diag;

      try {
        try {
          // a placa USB do leitor só conversa com a porta "aberta" (DTR)
          await port.setSignals({ dataTerminalReady: true, requestToSend: true });
        } catch {
          /* porta sem esses sinais: segue */
        }
        const writer = port.writable.getWriter();
        writerRef.current = writer;
        const enc = new TextEncoder();
        const dec = new TextDecoder();
        const encerrar = (aviso) => {
          if (aviso) congelou = aviso;
          readerRef.current?.cancel().catch(() => {});
        };

        // ── modo autônomo: comandos em texto ──
        let esperaTexto = null; // { eco, resolve }
        let filaTexto = Promise.resolve();
        const comando = (texto, ms = 900) => {
          const vez = filaTexto.then(
            () =>
              new Promise((resolve) => {
                const e = { eco: texto.toLowerCase(), resolve };
                esperaTexto = e;
                setTimeout(() => {
                  if (esperaTexto === e) {
                    esperaTexto = null;
                    resolve(null);
                  }
                }, ms);
                anotar(`> ${texto}`);
                writer.write(enc.encode(`${texto}\r`)).catch(() => resolve(null));
              }),
          );
          filaTexto = vez.catch(() => {});
          return vez;
        };
        const aoReceberLinha = (bruta) => {
          const linha = limparLinhaAcura(bruta);
          if (!linha) return;
          const epc = epcDaLinhaAcura(linha);
          if (epc) {
            emitEpc(epc);
            return;
          }
          anotar(`< ${linha.slice(0, 80)}`);
          if (esperaTexto && linha.toLowerCase() !== esperaTexto.eco) {
            const e = esperaTexto;
            esperaTexto = null;
            e.resolve(linha);
          }
        };

        // ── modo transparente: quadros ThingMagic ──
        let esperaTm = null; // { op, resolve }
        let filaTm = Promise.resolve();
        const tm = (op, data = [], ms = 800) => {
          const vez = filaTm.then(
            () =>
              new Promise((resolve) => {
                const e = { op, resolve };
                esperaTm = e;
                setTimeout(() => {
                  if (esperaTm === e) {
                    esperaTm = null;
                    resolve(null);
                  }
                }, ms);
                const quadro = frameTm(op, data);
                if (op !== 0x22 && op !== 0x29 && op !== 0x2a) anotar(`> ${toHex(quadro)}`);
                writer.write(quadro).catch(() => resolve(null));
              }),
          );
          filaTm = vez.catch(() => {});
          return vez;
        };
        const aoReceberQuadro = (f) => {
          if (f.op !== 0x22 && f.op !== 0x29 && f.op !== 0x2a) anotar(`< op ${f.op.toString(16)} status ${f.status.toString(16)} ${toHex(f.data)}`);
          if (esperaTm && esperaTm.op === f.op) {
            const e = esperaTm;
            esperaTm = null;
            e.resolve(f);
          }
        };

        // Autônomo: tira do modo teclado (digitaria o EPC onde estiver o cursor),
        // liga a leitura e deixa a régua de potência (0 a 15 dBm nesse modo).
        const seguirEmTexto = async (modo) => {
          if (!/^serial$/i.test(modo)) {
            const r = await comando('readmode serial', 2000);
            if (!r || !/^ok/i.test(r)) {
              encerrar(`O HexaPad não aceitou passar para o modo de leitura pela porta serial (resposta: ${r || 'nenhuma'}). Tire o cabo USB do leitor e recoloque.`);
              return;
            }
          }
          const lendo = await comando('readtag');
          if (!lendo || !/^on$/i.test(lendo)) await comando('readtag on', 1500);
          if (!vivo || !keepReadingRef.current) return;
          const ler = async () => {
            const r = await comando('readpower');
            const n = parseFloat(String(r || '').replace(',', '.'));
            if (!Number.isFinite(n)) throw new Error('o leitor não informou a potência');
            return Math.round(n);
          };
          setStatus('conectado');
          setError('');
          leitorRef.current = {
            modelo: 'acura',
            ...POTENCIA_LEITOR.acura,
            ler,
            definir: async (dbm) => {
              const r = await comando(`readpower ${dbm}`, 1500);
              if (!r) throw new Error('o leitor não respondeu ao comando de potência');
              if (/out of range/i.test(r)) throw new Error(`este leitor não aceita ${dbm} dBm (vai de 0 a ${POTENCIA_LEITOR.acura.max})`);
              if (!/^ok/i.test(r)) throw new Error(`o leitor recusou a potência (${r})`);
              return ler();
            },
            aoDesligar: () => writer.write(enc.encode('readtag off\r')),
          };
          iniciarPotencia();
        };

        // Transparente: confere protocolo e antena, descobre a faixa de potência e
        // fica no ciclo limpar → ler 250 ms → buscar as etiquetas.
        const seguirEmTm = async () => {
          const proto = await tm(0x63);
          if (proto && proto.status === 0 && !(proto.data[0] === 0x00 && proto.data[1] === 0x05)) await tm(0x93, [0x00, 0x05]);
          const ant = await tm(0x61, [0x00]);
          if (ant && ant.status === 0 && !(ant.data[0] === 0x01 && ant.data[1] === 0x01)) await tm(0x91, [0x01, 0x01]);
          // potência em centésimos de dBm; com a opção 01 vêm também o máximo e o mínimo do aparelho
          let max = POTENCIA_LEITOR.acuraTm.max;
          const lim = await tm(0x62, [0x01]);
          if (lim && lim.status === 0 && lim.data.length >= 5) max = Math.max(1, Math.min(30, Math.floor(((lim.data[3] << 8) | lim.data[4]) / 100)));
          if (!vivo || !keepReadingRef.current) return;
          const ler = async () => {
            const r = await tm(0x62, [0x00]);
            if (!r || r.status !== 0 || r.data.length < 3) throw new Error('o leitor não informou a potência');
            return Math.round(((r.data[1] << 8) | r.data[2]) / 100);
          };
          setStatus('conectado');
          setError('');
          leitorRef.current = {
            modelo: 'acura',
            min: POTENCIA_LEITOR.acuraTm.min,
            max,
            ler,
            definir: async (dbm) => {
              const c = Math.round(dbm * 100);
              const r = await tm(0x92, [(c >> 8) & 0xff, c & 0xff], 1200);
              if (!r) throw new Error('o leitor não respondeu ao comando de potência');
              if (r.status !== 0) throw new Error(`o leitor recusou a potência (código ${r.status.toString(16)})`);
              return ler();
            },
          };
          iniciarPotencia();
          let semResposta = 0;
          while (vivo && keepReadingRef.current && portRef.current === port) {
            await tm(0x2a, [], 600);
            const lido = await tm(0x22, [0x00, 0x00, 0x00, 0x00, 0xfa], 1500);
            if (!vivo) break;
            if (!lido) {
              semResposta += 1;
              if (semResposta >= 4) {
                encerrar('O HexaPad parou de responder. Tire o cabo USB do leitor e recoloque — ele volta sozinho.');
                return;
              }
              continue;
            }
            semResposta = 0;
            // status 0400 = nenhuma etiqueta nesta leitura
            if (lido.status === 0) {
              const total = lido.data.length >= 7 ? (lido.data[5] << 8) | lido.data[6] : lido.data[lido.data.length - 1] || 0;
              let vistos = 0;
              for (let volta = 0; volta < 8 && vistos < total; volta += 1) {
                const lote = await tm(0x29, [0x00, 0x00, 0x00], 800);
                if (!lote || lote.status !== 0) break;
                const epcs = epcsDoLoteTm(lote.data);
                if (!epcs.length) break;
                vistos += epcs.length;
                epcs.forEach(emitEpc);
              }
            } else if (lido.status !== 0x0400) {
              anotar(`leitura recusada: status ${lido.status.toString(16)}`);
            }
            await dormir(120);
          }
        };

        // Sonda: primeiro o modo em que este computador viu o leitor por último.
        (async () => {
          try {
            await dormir(200);
            const modos = /^(hid|hidserial|serial|transparent)$/i;
            const tentarTexto = async () => {
              await writer.write(enc.encode('\r')); // esvazia o que tiver ficado na linha
              await dormir(150);
              const m = await comando('readmode', 900);
              return m && modos.test(m) ? m : null;
            };
            const tentarTm = async () => {
              const v = await tm(0x03, [], 600);
              return !!v && v.status === 0;
            };
            let modo = null;
            let emTm = false;
            if (modoAcuraPreferido() === 'tm') {
              emTm = await tentarTm();
              if (!emTm) modo = await tentarTexto();
            } else {
              modo = await tentarTexto();
              if (!modo) emTm = await tentarTm();
            }
            if (!modo && !emTm) {
              emTm = await tentarTm();
              if (!emTm) modo = await tentarTexto();
            }
            if (!vivo || !keepReadingRef.current || portRef.current !== port) return;
            if (!modo && !emTm) {
              respondeu = false;
              encerrar(null);
              return;
            }
            respondeu = true;
            modoAtual = emTm ? 'tm' : 'texto';
            guardarModoAcura(modoAtual);
            anotar(emTm ? 'modo transparente' : `modo autônomo (${modo})`);
            if (emTm) await seguirEmTm();
            else await seguirEmTexto(modo);
          } catch (e) {
            anotar(`erro na sessão: ${e?.message || e}`);
          }
        })();

        let pendente = '';
        let bytes = new Uint8Array(0);
        while (keepReadingRef.current && port.readable) {
          const reader = port.readable.getReader();
          readerRef.current = reader;
          try {
            for (;;) {
              const { value, done } = await reader.read();
              if (done) break;
              // quadros do modo transparente
              if (modoAtual !== 'texto') {
                const junto = new Uint8Array(bytes.length + value.length);
                junto.set(bytes);
                junto.set(value, bytes.length);
                const { frames, rest } = framesTm(junto);
                bytes = rest.length > 1024 ? new Uint8Array(0) : rest;
                frames.forEach(aoReceberQuadro);
              }
              // linhas do modo autônomo
              if (modoAtual !== 'tm') {
                pendente += dec.decode(value, { stream: true });
                const linhas = pendente.split(/[\r\n]+/);
                pendente = linhas.pop();
                if (pendente.length > 600) pendente = '';
                linhas.forEach(aoReceberLinha);
              }
            }
            break; // stream fechado sem erro (cancel do disconnect)
          } finally {
            reader.releaseLock();
          }
        }
      } finally {
        vivo = false;
        try {
          writerRef.current?.releaseLock();
        } catch {
          /* writer já liberado */
        }
        writerRef.current = null;
        readerRef.current = null;
        leitorRef.current = null;
        setPotencia(null);
        try {
          await port.close();
        } catch {
          /* porta já fechada */
        }
        portRef.current = null;
      }
      return { respondeu, congelou };
    },
    [emitEpc, iniciarPotencia],
  );

  const runSession = useCallback(
    async (port, baud = SERIAL_BAUD) => {
      await port.open({ baudRate: baud });
      portRef.current = port;
      // respondeu: null = ainda sondando, true = leitor falando, false = mudo nesta porta/velocidade
      let respondeu = null;
      let congelou = null; // aviso quando o leitor travou no meio da consulta
      let ultimaResposta = Date.now();
      let respostasDaConsulta = 0; // frames válidos desde que a consulta começou
      let potenciaAtual = null; // do último 0x21
      let varredura = 10; // ×100 ms, do último 0x21

      try {
        const writer = port.writable.getWriter();
        writerRef.current = writer;
        let pausado = false; // comando de potência em curso: suspende a consulta de etiquetas
        const esperas = []; // { reCmd, resolve }
        let aoResponder = null;
        const esperarResposta = (ms) =>
          new Promise((resolve) => {
            if (respondeu) return resolve(true);
            const t = setTimeout(() => {
              aoResponder = null;
              resolve(false);
            }, ms);
            aoResponder = () => {
              clearTimeout(t);
              resolve(true);
            };
          });

        // Comando de configuração: o leitor ignora o que chega durante um inventário,
        // então espera o que estava no ar terminar e tenta de novo se não vier resposta.
        let fila = Promise.resolve();
        const comando = (cmd, data = []) => {
          const vez = fila.then(async () => {
            pausado = true;
            try {
              await dormir(POLL_INTERVAL_MS + 150);
              const frame = frameBat(cmd, data);
              for (let t = 0; t < 4; t += 1) {
                const resp = await new Promise((resolve) => {
                  const e = { reCmd: cmd, resolve };
                  esperas.push(e);
                  setTimeout(() => {
                    const k = esperas.indexOf(e);
                    if (k >= 0) {
                      esperas.splice(k, 1);
                      resolve(null);
                    }
                  }, 900);
                  writer.write(frame).catch(() => resolve(null));
                });
                if (resp) return resp;
              }
              throw new Error('o leitor não respondeu ao comando de potência');
            } finally {
              pausado = false;
              ultimaResposta = Date.now();
            }
          });
          fila = vez.catch(() => {});
          return vez;
        };
        const lerBat = async () => {
          const r = await comando(0x21);
          if (r.status !== 0x00) throw new Error(`o leitor não informou a potência (código ${r.status.toString(16)})`);
          return potenciaDoInfoBat(r.data);
        };
        const leitorBat = {
          modelo: 'bat',
          ...POTENCIA_LEITOR.bat,
          ler: lerBat,
          definir: async (dbm) => {
            const r = await comando(0x2f, [dbm & 0xff]);
            if (r.status === 0x14) throw new Error('o leitor não deixa ajustar a potência agora — desligue e ligue o leitor e tente de novo');
            if (r.status === 0xff) throw new Error(`este leitor não aceita ${dbm} dBm — tente um valor menor`);
            if (r.status !== 0x00) throw new Error(`o leitor recusou a potência (código ${r.status.toString(16)})`);
            return lerBat();
          },
        };

        // Sonda: pede as informações do leitor (responde na hora) e, se não vier
        // nada, um inventário (sem etiqueta ele demora o tempo de varredura).
        // Só depois de uma resposta o leitor fica ATIVO e a consulta começa.
        (async () => {
          try {
            await writer.write(frameBat(0x21));
            let vivo = await esperarResposta(700);
            if (!vivo) {
              await writer.write(INVENTORY_CMD);
              vivo = await esperarResposta(2600);
            }
            if (!keepReadingRef.current || portRef.current !== port) return;
            if (!vivo) {
              respondeu = false;
              readerRef.current?.cancel().catch(() => {});
              return;
            }
            try {
              localStorage.setItem(PREF_BAUD, String(baud));
            } catch {
              /* sem localStorage: tudo bem */
            }
            setStatus('conectado');
            setError('');
            ultimaResposta = Date.now();
            pollTimerRef.current = setInterval(() => {
              if (pausado) return;
              // o leitor responde a todo inventário (mesmo sem etiqueta): calado = travou
              if (Date.now() - ultimaResposta > Math.max(BAT_SILENCIO_MS, varredura * 200 + 3000)) {
                clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
                const alta = potenciaAtual != null && potenciaAtual > 20;
                if (respostasDaConsulta < 3 && alta) {
                  guardarPreferencia(POTENCIA_SEGURA);
                  congelou = `O leitor travou ao começar a ler em ${potenciaAtual} dBm: nesta porta USB ele não aguenta a potência alta. Tire o cabo USB do leitor e recoloque — ele volta em ${POTENCIA_SEGURA} dBm (dá para subir aos poucos na régua, ou trocar de porta USB/cabo).`;
                } else {
                  congelou = 'O leitor parou de responder. Tire o cabo USB do leitor e recoloque — ele volta sozinho.';
                }
                readerRef.current?.cancel().catch(() => {});
                return;
              }
              writer.write(INVENTORY_CMD).catch(() => {
                /* porta caiu — o loop de leitura encerra a sessão */
              });
            }, POLL_INTERVAL_MS);
            leitorRef.current = leitorBat;
            iniciarPotencia();
          } catch {
            /* porta caiu no meio da sonda — o loop de leitura encerra a sessão */
          }
        })();

        let pendente = new Uint8Array(0);
        while (keepReadingRef.current && port.readable) {
          const reader = port.readable.getReader();
          readerRef.current = reader;
          try {
            for (;;) {
              const { value, done } = await reader.read();
              if (done) break;
              const junto = new Uint8Array(pendente.length + value.length);
              junto.set(pendente);
              junto.set(value, pendente.length);
              const { epcs, outros, rest, validos } = parseFrames(junto);
              pendente = rest;
              if (validos > 0) {
                ultimaResposta = Date.now();
                if (pollTimerRef.current) respostasDaConsulta += validos;
                if (!respondeu) {
                  respondeu = true;
                  aoResponder?.();
                }
              }
              epcs.forEach(emitEpc);
              for (const f of outros) {
                if (f.reCmd === 0x21 && f.status === 0x00 && f.data.length >= 8) {
                  [potenciaAtual, varredura] = [f.data[6], f.data[7] || 10];
                }
                const k = esperas.findIndex((e) => e.reCmd === f.reCmd);
                if (k >= 0) esperas.splice(k, 1)[0].resolve(f);
              }
            }
            break; // stream fechado sem erro (cancel do disconnect)
          } finally {
            reader.releaseLock();
          }
        }
      } finally {
        if (pollTimerRef.current) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        try {
          writerRef.current?.releaseLock();
        } catch {
          /* writer já liberado */
        }
        writerRef.current = null;
        readerRef.current = null;
        leitorRef.current = null;
        setPotencia(null);
        try {
          await port.close();
        } catch {
          /* porta já fechada */
        }
        portRef.current = null;
      }
      return { respondeu, congelou };
    },
    [emitEpc, iniciarPotencia],
  );

  const connect = useCallback(async () => {
    setError('');

    // 1) Leitor Chainway (USB HID). No app PDV a escolha é automática (sem
    //    janela), então pergunta sempre; no navegador só abre o seletor de HID
    //    quando não existe Web Serial ou o seletor de porta foi fechado.
    const noApp = typeof window !== 'undefined' && !!window.pdv;
    let hid = await acharHid(noApp || !('serial' in navigator) || hidPrimeiroRef.current);
    hidPrimeiroRef.current = false;

    let port = null;
    if (!hid) {
      if ('serial' in navigator) {
        try {
          port = await navigator.serial.requestPort();
        } catch {
          port = null; // seletor fechado / nenhuma porta
        }
      }
      if (!port) hid = await acharHid(true);
      if (!port && !hid) {
        // No navegador o segundo seletor pode não abrir (o clique já "venceu"):
        // o próximo clique vai direto ao seletor do leitor Chainway.
        if (!noApp && 'hid' in navigator) {
          hidPrimeiroRef.current = true;
          setError('Leitor Chainway (sem porta COM)? Clique em conectar de novo e escolha o aparelho "Chainway".');
        }
        return; // nada escolhido
      }
    }

    keepReadingRef.current = true;

    if (hid) {
      while (keepReadingRef.current) {
        try {
          await runHidSession(hid);
        } catch (err) {
          if (keepReadingRef.current)
            setError(`Conexão perdida (${err.message}) — reconectando automaticamente…`);
        }
        if (!keepReadingRef.current) break;
        setStatus('reconectando');
        await dormir(1500);
        const deNovo = await acharHid(false);
        if (deNovo) hid = deNovo;
      }
      setStatus('desconectado');
      return;
    }

    // Acura HexaPad: porta própria (USB 03EB:2000), comandos em texto
    if (ehPortaAcura(port)) {
      setStatus('reconectando'); // só vira ATIVO quando o leitor responder
      while (keepReadingRef.current) {
        let fim = null;
        try {
          fim = await runAcuraSession(port);
        } catch (err) {
          if (keepReadingRef.current) setError(`Conexão perdida (${err.message}) — reconectando automaticamente…`);
        }
        if (!keepReadingRef.current) break;
        setStatus('reconectando');
        if (fim?.congelou) setError(fim.congelou);
        else if (fim && fim.respondeu === false) {
          setError('O HexaPad não respondeu aos comandos. Tire o cabo USB do leitor e recoloque; se continuar, feche outros programas que estejam usando o leitor — sigo tentando.');
        }
        await dormir(1500);
        try {
          const ports = await navigator.serial.getPorts();
          const outra = ports.find(ehPortaAcura);
          if (outra && !ports.includes(port)) port = outra;
        } catch {
          /* tenta de novo com a mesma referência */
        }
      }
      setStatus('desconectado');
      return;
    }

    // velocidades a tentar: a que funcionou por último neste computador primeiro
    const bauds = [...new Set([baudPreferido(), ...SERIAL_BAUDS])];
    let iBaud = 0;
    let mudas = 0; // tentativas seguidas sem resposta nesta porta
    const portasMudas = new Set();
    let travou = null; // aviso do travamento: fica na tela até o leitor voltar
    setStatus('reconectando'); // só vira ATIVO quando o leitor responder
    while (keepReadingRef.current) {
      let fim = null;
      try {
        fim = await runSession(port, bauds[iBaud]);
      } catch (err) {
        if (keepReadingRef.current)
          setError(
            `Conexão perdida (${err.message}) — reconectando automaticamente…`,
          );
      }
      if (!keepReadingRef.current) break;

      setStatus('reconectando');
      if (fim?.congelou) {
        travou = fim.congelou;
        setError(travou);
      } else if (fim?.respondeu) {
        travou = null;
      }
      // Porta abriu mas o leitor não respondeu: repete uma vez (pode estar ligando),
      // tenta as outras velocidades e depois as outras portas já liberadas.
      if (fim && fim.respondeu === false) {
        mudas += 1;
        // a porta escolhida não é a de um leitor .bat e há outra liberada que é: vai direto nela
        if (mudas === 1 && !ehPortaDoLeitor(port)) {
          let melhor = null;
          try {
            melhor = (await navigator.serial.getPorts()).find((x) => x !== port && ehPortaDoLeitor(x) && !portasMudas.has(x)) || null;
          } catch {
            melhor = null;
          }
          if (melhor) {
            portasMudas.add(port);
            port = melhor;
            mudas = 0;
            iBaud = 0;
            await dormir(400);
            continue;
          }
        }
        if (mudas >= 2) iBaud = (iBaud + 1) % bauds.length;
        if (mudas > bauds.length) {
          portasMudas.add(port);
          mudas = 0;
          iBaud = 0;
          let outras = [];
          try {
            outras = (await navigator.serial.getPorts()).filter((x) => !portasMudas.has(x));
          } catch {
            outras = [];
          }
          if (outras.length) {
            [port] = outras;
          } else {
            portasMudas.clear();
            setError(
              travou ||
                `O leitor não responde: ${nomeDaPorta(port)}. Confira se a porta escolhida é a do leitor (Silicon Labs CP210x), o cabo USB e a chavinha (DIP) embaixo do aparelho, que deve estar igual à dos leitores que funcionam. Clique no botão para desligar e escolher a porta de novo — sigo tentando.`,
            );
          }
        }
        await dormir(400);
        continue;
      }
      mudas = 0;
      portasMudas.clear();
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const ports = await navigator.serial.getPorts();
        // mantém a porta que estava funcionando; só troca se ela sumiu (aparelho religado na USB)
        if (ports.length > 0 && !ports.includes(port)) [port] = ports;
      } catch {
        /* tenta de novo com a mesma referência */
      }
    }
    setStatus('desconectado');
  }, [runSession, runAcuraSession, runHidSession, acharHid]);

  // Desconecta ao desmontar a página
  useEffect(() => () => disconnect(), [disconnect]);

  // Página aberta em ABA: quando outra aba vem para a frente, o leitor é solto —
  // senão a etiqueta lida cairia na venda/conferência escondida e a outra tela
  // não conseguiria abrir a porta. Ao voltar, o app PDV religa sozinho (lá a
  // escolha do aparelho é automática); no navegador é só clicar em conectar.
  const abaAtiva = useAbaAtiva();
  const ligadoAoEsconder = useRef(false);
  const abaAntes = useRef(abaAtiva);
  useEffect(() => {
    if (abaAntes.current === abaAtiva) return;
    abaAntes.current = abaAtiva;
    if (!abaAtiva) {
      ligadoAoEsconder.current = keepReadingRef.current;
      if (keepReadingRef.current) disconnect();
    } else if (ligadoAoEsconder.current) {
      ligadoAoEsconder.current = false;
      if (typeof window !== 'undefined' && window.pdv) connect();
    }
  }, [abaAtiva, connect, disconnect]);

  return { status, error, supported, connect, disconnect, potencia, lerPotencia, definirPotencia };
}
