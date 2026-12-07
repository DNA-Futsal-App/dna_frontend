(async () => {
const [fs, path, os, childProcess, ts] = await Promise.all([
  import("node:fs"),
  import("node:path"),
  import("node:os"),
  import("node:child_process"),
  import("typescript"),
]);
const { spawnSync } = childProcess;
const p = "app/(authenticated)/app/admin/premio-dna/votacao-popular/page.tsx";
const out = "dna_frontend_simplificar_painel_local.patch";
const mediaPatch = "dna_frontend_interface_video.patch";
const auditPath = "components/popular-voting/admin-popular-audit-dashboard.tsx";
if (
  !fs.existsSync(auditPath) ||
  !/<AdminPopularPauseControls\b/.test(fs.readFileSync(auditPath, "utf8"))
)
  throw Error(
    "A apuração local não possui o controle de pausa esperado. Nenhuma fonte foi alterada.",
  );
const videoDiff = fs.readFileSync(mediaPatch);
if (
  !videoDiff
    .toString("utf8")
    .startsWith(
      "diff --git a/components/popular-voting/admin-registration-media-editor.tsx ",
    )
)
  throw Error("Patch de vídeo incorreto.");
const original = fs.readFileSync(p, "utf8");
const eol = original.includes("\r\n") ? "\r\n" : "\n";
const parse = (s) =>
  ts.createSourceFile(p, s, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const sf = parse(original);
if (sf.parseDiagnostics.length)
  throw Error(
    "O arquivo local possui erros de sintaxe; nenhuma alteração realizada.",
  );
const edits = [];
const names = new Set([
  "AdminPopularVotingManagement",
  "AdminPopularPauseControls",
  "changePause",
  "resumeEnd",
  "setResumeEnd",
]);
const contains = (n, pred) =>
  !!n &&
  (pred(n) ||
    !!ts.forEachChild(n, (c) => (contains(c, pred) ? true : undefined)));
const hasName = (n, name) =>
  contains(n, (c) => ts.isIdentifier(c) && c.text === name);
const cut = (n) => edits.push([n.getStart(sf), n.end, ""]);
const rootJsx = (n) => {
  while (n && ts.isParenthesizedExpression(n)) n = n.expression;
  while (
    n &&
    ts.isBinaryExpression(n) &&
    n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  )
    n = n.right;
  while (n && ts.isParenthesizedExpression(n)) n = n.expression;
  return n;
};
function visit(n) {
  if (
    ts.isImportDeclaration(n) &&
    n.importClause &&
    ["AdminPopularVotingManagement", "AdminPopularPauseControls"].some((x) =>
      hasName(n.importClause, x),
    )
  ) {
    const b = n.importClause.namedBindings;
    if (
      n.importClause.name ||
      !b ||
      !ts.isNamedImports(b) ||
      b.elements.some((x) => !names.has(x.name.text))
    )
      throw Error("Importação compartilhada: revisão manual necessária.");
    cut(n);
    return;
  }
  if (
    ts.isVariableStatement(n) &&
    hasName(n.declarationList, "resumeEnd") &&
    hasName(n.declarationList, "setResumeEnd")
  ) {
    const d = n.declarationList.declarations;
    if (
      d.length !== 1 ||
      !ts.isArrayBindingPattern(d[0].name) ||
      d[0].name.elements.length !== 2 ||
      !hasName(d[0].name, "resumeEnd") ||
      !hasName(d[0].name, "setResumeEnd")
    )
      throw Error("Estado de retomada diferente do esperado.");
    cut(n);
    return;
  }
  if (ts.isFunctionDeclaration(n) && n.name?.text === "changePause") {
    cut(n);
    return;
  }
  if (ts.isJsxExpression(n) && n.expression) {
    const j = rootJsx(n.expression);
    if (j && (ts.isJsxElement(j) || ts.isJsxSelfClosingElement(j))) {
      const tag = (
        ts.isJsxElement(j) ? j.openingElement.tagName : j.tagName
      ).getText(sf);
      if (
        ["AdminPopularVotingManagement", "AdminPopularPauseControls"].includes(
          tag,
        ) ||
        (["button", "div"].includes(tag) &&
          hasName(n.expression, "windowData") &&
          contains(
            j,
            (c) =>
              ts.isCallExpression(c) &&
              ts.isIdentifier(c.expression) &&
              c.expression.text === "changePause",
          ))
      ) {
        cut(n);
        return;
      }
    }
  }
  ts.forEachChild(n, visit);
}
visit(sf);
// A remoção não pode deixar referências soltas aos controles antigos.
let next = original;
for (const [a, b, s] of edits.sort((x, y) => y[0] - x[0])) {
  const start = next.lastIndexOf("\n", a - 1) + 1;
  const end = next.indexOf("\n", b);
  if (end >= 0 && !next.slice(start, a).trim() && !next.slice(b, end).trim())
    next = next.slice(0, start) + s + next.slice(end + 1);
  else next = next.slice(0, a) + s + next.slice(b);
}
let parsed = parse(next);
if (
  parsed.parseDiagnostics.length ||
  [...names].some((x) => hasName(parsed, x))
)
  throw Error(
    "A estrutura local ainda contém controles antigos ou referências não previstas. Nenhum arquivo foi alterado.",
  );
if (!next.includes("/app/admin/premio-dna/apuracao")) {
  let header;
  const find = (n) => {
    if (
      ts.isJsxElement(n) &&
      n.openingElement.tagName.getText(parsed) === "header" &&
      n.getText(parsed).includes("Votação popular por categoria")
    )
      header = n;
    else ts.forEachChild(n, find);
  };
  find(parsed);
  if (header) {
    const i = header.closingElement.getStart(parsed);
    next =
      next.slice(0, i) +
      '  <Link href="/app/admin/premio-dna/apuracao" className="btn-ghost mt-4 inline-flex">Pausar ou retomar na apuração (aba Votação popular)</Link>' +
      eol +
      "    " +
      next.slice(i);
  }
}
if (parse(next).parseDiagnostics.length)
  throw Error("Falha de validação sintática.");
if (next === original)
  console.log("A página já está sem controles duplicados.");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dna-patch-"));
try {
  for (const [prefix, content] of [
    ["a", original],
    ["b", next],
  ]) {
    const f = path.join(tmp, prefix, p);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, content, "utf8");
  }
  const d = spawnSync(
    "git",
    [
      "-c",
      "core.autocrlf=false",
      "diff",
      "--no-index",
      "--no-prefix",
      "--full-index",
      "--binary",
      "--",
      `a/${p}`,
      `b/${p}`,
    ],
    { cwd: tmp, encoding: null, maxBuffer: 4 * 1024 * 1024 },
  );
  if (
    d.status !== (next === original ? 0 : 1) ||
    (next !== original && !d.stdout?.length)
  )
    throw Error("Não foi possível gerar o diff local.");
  fs.writeFileSync(
    out,
    Buffer.concat([d.stdout || Buffer.alloc(0), videoDiff]),
    { flag: "wx" },
  );
  const check = spawnSync("git", ["apply", "--check", out], {
    stdio: "inherit",
  });
  if (check.status !== 0) {
    fs.unlinkSync(out);
    throw Error("O Git recusou o patch local. Nenhuma fonte foi alterada.");
  }
  console.log("Patch local validado: " + out);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
