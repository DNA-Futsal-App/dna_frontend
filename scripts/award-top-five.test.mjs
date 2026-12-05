import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path) {
  const source = fs.readFileSync(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, modules: ts.ModuleKind.CommonJS,
  } });
  const modules = { exports: {} };
  vm.runInNewContext(outputText, { modules, exports: modules.exports, TextEncoder, Blob });
  return modules.exports;
}
const { buildAwardTopFive } = load('../lib/award-results-dashboard.ts');
const { awardPdfFromJpegs } = load('../lib/award-top-five-pdf.ts');
const candidate = (id, votes, name = id) => ({ candidateId: id, candidateName: name, teamId: 'team', teamName: 'Equipe', votes, rank: 1, percentage: 0 });
const category = (id, candidates, targetType = 'ATHLETE') => ({ voteCategoryId: id, code: id, label: id, targetType, candidates, totalVotes: candidates.reduce((sum, c) => sum + c.votes, 0) });
const context = (eventId, categories, divisionId = 3, categoryId = 7) => ({ eventId, divisionId, categoryId, ballotsSubmitted: 10, categories });
const ids = (report) => Array.from(report.players, p => p.candidateId);

test('sums all athlete positions including goalkeeper, excludes coach and zero votes, without mutating the snapshot', () => {
  const input = [context(1, [category('goleiro', [candidate('a', 5), candidate('zero', 0)]), category('fixo', [candidate('a', 3), candidate('b', 7)]), category('tecnico', [candidate('coach', 99)], 'COACH')])];
  const original = JSON.stringify(input);
  const [report] = buildAwardTopFive(input);
  assert.deepEqual(ids(report), ['a', 'b']);
  assert.deepEqual(Array.from(report.players, p => p.votes), [8, 7]);
  assert.equal(report.totalVotes, 15);
  assert.equal(JSON.stringify(input), original);
});

test('preserves distinct homonyms and competition, division and age contexts', () => {
  const reports = buildAwardTopFive([context(1, [category('ala', [candidate('a', 5, 'Mesmo nome'), candidate('b', 2, 'Mesmo nome')])]), context(2, [category('ala', [candidate('a', 8)])]), context(1, [category('ala', [candidate('a', 3)])], 4), context(1, [category('ala', [candidate('a', 1)])], 3, 8)]);
  assert.deepEqual(ids(reports[0]), ['a', 'b']);
  assert.deepEqual(Array.from(reports, r => r.totalVotes), [7, 8, 3, 1]);
});

test('keeps all ties at fifth place, excludes sixth or lower, supports empty contexts', () => {
  const reports = buildAwardTopFive([context(1, [category('ala', [candidate('a', 9), candidate('b', 8), candidate('c', 7), candidate('d', 6), candidate('e', 5), candidate('f', 5), candidate('g', 4)])]), context(2, [])]);
  assert.deepEqual(ids(reports[0]), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual(Array.from(reports[0].players, p => p.rank), [1, 2, 3, 4, 5, 5]);
  assert.equal(reports[1].players.length, 0);
});

test('PDF contains correct byte offsets, image stream and page count', async () => {
  const blob = awardPdfFromJpegs([Uint8Array.of(255, 216, 255, 217), Uint8Array.of(255, 216, 255, 217)]);
  assert.equal(blob.type, 'application/pdf');
  const bytes = Buffer.from(await blob.arrayBuffer());
  const pdf = bytes.toString('latin1');
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /\/Count 2/);
  const xref = Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.equal(pdf.slice(xref, xref + 4), 'xref');
  const offsets = pdf.slice(xref).split('\n').slice(3, 11);
  offsets.forEach((line, index) => {
    const offset = Number(line.slice(0, 10));
    assert.ok(pdf.slice(offset).startsWith(`${index + 1} 0 obj`));
  });
  assert.throws(() => awardPdfFromJpegs([]), /Nenhuma página/);
});
