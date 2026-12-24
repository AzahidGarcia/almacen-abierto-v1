// Cola en disco y bitácora de órdenes.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DeviceEvent } from '@almacen/device-contract';
import { CommandJournal, EventQueue, fileBase } from '../src/queue.js';
import { tempDir } from './helpers.js';

const scan = (data: string): DeviceEvent => ({ id: randomUUID(), deviceCode: 'ESC/01', at: new Date().toISOString(), type: 'scan', data });

describe('cola en disco', () => {
  it('sobrevive a un reinicio, en orden y sin duplicados', () => {
    const dir = tempDir();
    const q = new EventQueue(dir, 'ESC/01');
    const a = scan('A'); const b = scan('B'); const c = scan('C');
    q.push(a); q.push(b); expect(q.push(a)).toBe(false); q.push(c);
    q.remove([a.id]);
    const q2 = new EventQueue(dir, 'ESC/01');
    expect(q2.peek(10).map((e) => (e.type === 'scan' ? e.data : ''))).toEqual(['B', 'C']);
  });

  it('ignora una línea a medias (corte de luz)', async () => {
    const dir = tempDir();
    const q = new EventQueue(dir, 'X');
    q.push(scan('bien'));
    const { appendFileSync } = await import('node:fs');
    appendFileSync(`${fileBase(dir, 'X')}.jsonl`, '{"id":"a-medias');
    expect(new EventQueue(dir, 'X').size).toBe(1);
  });

  it('aparta eventos rechazados con su motivo', () => {
    const dir = tempDir();
    const q = new EventQueue(dir, 'X');
    const e = scan('raro');
    q.push(e);
    q.reject(e, 'no me gusta');
    expect(q.size).toBe(0);
    expect(readFileSync(`${fileBase(dir, 'X')}.rechazados.jsonl`, 'utf8')).toMatch(/no me gusta/);
  });

  it('códigos con caracteres raros no chocan', () => {
    expect(fileBase('/c', 'A/B')).not.toBe(fileBase('/c', 'A_B'));
  });
});

describe('bitácora de órdenes', () => {
  it('recuerda lo ejecutado y lo que estaba a medias', () => {
    const dir = tempDir();
    const j = new CommandJournal(dir, 'IMP');
    j.begin('o1');
    j.finish('o1', { ok: true });
    j.begin('o2'); // el gateway "se cae" aquí
    const j2 = new CommandJournal(dir, 'IMP');
    expect(j2.find('o1')).toMatchObject({ ok: true, acked: false });
    expect(j2.wasInterrupted('o2')).toBe(true);
    expect(j2.unacked().map((d) => d.id)).toEqual(['o1']);
    j2.markAcked('o1');
    expect(new CommandJournal(dir, 'IMP').unacked()).toEqual([]);
  });
});
