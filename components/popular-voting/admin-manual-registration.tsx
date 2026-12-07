"use client";

import { useEffect, useState, type FormEvent } from "react";
<<<<<<< HEAD
import { UserPlus, LoaderCircle } from "lucide-react";
=======
import { UserPlus, LoaderCircle, ShieldCheck, Upload, Link2, FileVideo, ChevronDown, ChevronUp } from "lucide-react";
import Link from "next/link";
>>>>>>> 16f2ee041417c0bd04306458f5c1af6c8304fd4f
import { clientApi } from "@/lib/client-api";
import type { ContestCategory, Gender } from "@/lib/popular-voting-types";

type Division = { id: number; name: string };
type Category = Division & { eventId: number };
type Team = { id: string; name: string };
type Modality = { contestCategory: ContestCategory; label: string; allowed: boolean; reason: string | null };
type Options = { teams: Team[]; modalities: Modality[] };
type Result = { registrationId: string; registrationNumber: number; entryId: string };
<<<<<<< HEAD
=======
type UploadStatus = { mediaStatus: "PENDING" | "PROCESSING" | "READY" | "FAILED"; reviewStatus: "PENDING_REVIEW" | "APPROVED" | "REJECTED" };
type UploadStart = { registration: Result; status: UploadStatus; uploadUrl: string | null; attemptId: string | null; expiresAt: string | null };

function uploadVideo(uploadUrl: string, file: File, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.timeout = 15 * 60 * 1000;
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`O armazenamento recusou o envio (HTTP ${xhr.status}). Tente novamente.`));
    };
    xhr.onerror = () => reject(new Error("Falha de conexão ao enviar o vídeo. Tente novamente."));
    xhr.ontimeout = () => reject(new Error("O tempo de envio expirou. Tente novamente."));
    xhr.onabort = () => reject(new Error("Envio interrompido. Tente novamente."));
    xhr.send(file);
  });
}

>>>>>>> 16f2ee041417c0bd04306458f5c1af6c8304fd4f
const categoryKey = (c: Category) => `${c.eventId}|${c.id}`;
const message = (error: unknown) => error instanceof Error ? error.message : "Não foi possível concluir a solicitação.";

export function AdminManualRegistration({ editionId, onRegistered }: { editionId: string; onRegistered: () => void }) {
<<<<<<< HEAD
  const [expanded, setExpanded] = useState(false);
=======
  const [expanded, setExpanded] = useState(true);
>>>>>>> 16f2ee041417c0bd04306458f5c1af6c8304fd4f
  const [gender, setGender] = useState<Gender>("MALE");
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [division, setDivision] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState("");
  const [options, setOptions] = useState<Options | null>(null);
  const [modality, setModality] = useState("");
  const [team, setTeam] = useState("");
  const [name, setName] = useState("");
  const [instagram, setInstagram] = useState("");
<<<<<<< HEAD
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [url, setUrl] = useState("");
=======
  const [url, setUrl] = useState("");
  const [source, setSource] = useState<"LINK" | "UPLOAD">("UPLOAD");
  const [file, setFile] = useState<File | null>(null);
  const [fileRevision, setFileRevision] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [stage, setStage] = useState("");
  const [lastUpload, setLastUpload] = useState<Result | null>(null);
  const [checkingUpload, setCheckingUpload] = useState(false);
>>>>>>> 16f2ee041417c0bd04306458f5c1af6c8304fd4f
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(false);
  const root = `/api/admin/awards/editions/${editionId}/popular-voting/manual-registration`;
  const selectedCategory = categories.find(c => categoryKey(c) === category);
  const eventId = selectedCategory?.eventId;
  const categoryId = selectedCategory?.id;
  const allowed = options?.modalities.some(m => m.contestCategory === modality && m.allowed) ?? false;

  useEffect(() => {
    if (!expanded) return;
    let active = true;
    clientApi<Division[]>(`${root}/divisions?gender=${gender}`)
      .then(value => { if (active) setDivisions(value); })
      .catch(err => { if (active) setError(message(err)); });
    return () => { active = false; };
  }, [root, gender, expanded]);

  useEffect(() => {
    if (!expanded || !division) return;
    let active = true;
    clientApi<Category[]>(`${root}/categories?gender=${gender}&divisionId=${division}`)
      .then(value => { if (active) setCategories(value); })
      .catch(err => { if (active) setError(message(err)); });
    return () => { active = false; };
  }, [root, gender, division, expanded]);

  useEffect(() => {
    if (!expanded || !division || !eventId || !categoryId) return;
    let active = true;
    clientApi<Options>(`${root}/options?gender=${gender}&divisionId=${division}&categoryId=${categoryId}&eventId=${eventId}`)
      .then(value => { if (active) setOptions(value); })
      .catch(err => { if (active) setError(message(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [root, gender, division, categoryId, eventId, expanded, revision]);

  function clearOptions() {
    setOptions(null); setModality(""); setTeam(""); setConfirmed(false); setLoading(false); setError(""); setNotice("");
  }

<<<<<<< HEAD
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !selectedCategory || !allowed || !confirmed || !team) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await clientApi<Result>(root, { method: "POST", body: JSON.stringify({
        context: { eventId: selectedCategory.eventId, divisionId: Number(division), categoryId: selectedCategory.id,
          gender, contestCategory: modality },
        representativeEmail: email.trim(), representativeCpf: cpf.trim() || null,
        athleteName: name.trim(), athleteInstagram: instagram.trim(), teamId: team, externalUrl: url.trim(), confirmed,
      }) });
      setName(""); setInstagram(""); setEmail(""); setCpf(""); setUrl(""); setConfirmed(false);
      setNotice(`Inscrição #${result.registrationNumber} cadastrada. O vídeo está aprovado e aguarda as notas do júri.`);
      onRegistered();
    } catch (err) {
      setError(message(err));
    } finally {
      // A modalidade pode ter sido homologada/programada enquanto o formulário estava aberto.
      setOptions(null); setLoading(true); setRevision(r => r + 1); setBusy(false);
    }
  }

  return <section className="surface space-y-4 rounded-3xl p-5 sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="eyebrow"><UserPlus className="size-4"/> Cadastro administrativo</p>
        <h2 className="mt-2 text-xl font-black">Cadastrar atleta</h2>
        <p className="mt-1 text-sm text-muted">Inclua vídeos em modalidades ainda não homologadas ou programadas, mesmo com inscrições públicas encerradas.</p>
      </div>
      <button className="btn-ghost" type="button" disabled={busy} onClick={() => setExpanded(v => !v)}>{expanded ? "Recolher" : "Novo cadastro"}</button>
    </div>
    {expanded && <form className="space-y-4" onSubmit={submit}>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-bold">Gênero
          <select className="field" value={gender} onChange={e => {
            setGender(e.target.value as Gender); setDivision(""); setCategory(""); setDivisions([]); setCategories([]); clearOptions();
          }}><option value="MALE">Masculino</option><option value="FEMALE">Feminino</option></select>
        </label>
        <label className="grid gap-2 text-sm font-bold">Divisão
          <select className="field" required value={division} onChange={e => {
            setDivision(e.target.value); setCategory(""); setCategories([]); clearOptions();
          }}><option value="">Selecione a divisão</option>{divisions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        </label>
        <label className="grid gap-2 text-sm font-bold">Categoria / campeonato
          <select className="field" required disabled={!division} value={category} onChange={e => {
            setCategory(e.target.value); clearOptions(); if (e.target.value) setLoading(true);
          }}><option value="">Selecione a categoria</option>{categories.map(c => <option key={categoryKey(c)} value={categoryKey(c)}>{c.name} · Evento #{c.eventId}</option>)}</select>
        </label>
        <label className="grid gap-2 text-sm font-bold">Modalidade do prêmio
          <select className="field" required disabled={!options} value={modality} onChange={e => { setModality(e.target.value); setConfirmed(false); }}>
            <option value="">Selecione a modalidade</option>
            {options?.modalities.map(m => <option key={m.contestCategory} value={m.contestCategory} disabled={!m.allowed}>
              {m.label}{!m.allowed ? " — bloqueada" : ""}
            </option>)}
          </select>
        </label>
        {loading && <p className="text-sm text-muted sm:col-span-2">Conferindo equipes e modalidades…</p>}
        {options?.modalities.some(m => !m.allowed) && <div className="text-xs text-amber sm:col-span-2">
          {options.modalities.filter(m => !m.allowed).map(m => <p key={m.contestCategory}>{m.label}: {m.reason}</p>)}
        </div>}
        <label className="grid gap-2 text-sm font-bold sm:col-span-2">Equipe
          <select className="field" required disabled={!options} value={team} onChange={e => setTeam(e.target.value)}>
            <option value="">Selecione a equipe</option>{options?.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-bold">Nome completo do atleta
          <input className="field" required maxLength={150} value={name} onChange={e => setName(e.target.value)}/>
        </label>
        <label className="grid gap-2 text-sm font-bold">Instagram do atleta
          <input className="field" required maxLength={31} placeholder="@usuario" value={instagram} onChange={e => setInstagram(e.target.value)}/>
        </label>
        <label className="grid gap-2 text-sm font-bold">E-mail da conta do responsável
          <input className="field" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)}/>
        </label>
        <label className="grid gap-2 text-sm font-bold">CPF do responsável (nova inscrição)
          <input className="field" inputMode="numeric" maxLength={14} autoComplete="off" value={cpf} onChange={e => setCpf(e.target.value)}/>
        </label>
        <p className="text-xs text-muted sm:col-span-2">O responsável precisa possuir uma conta ativa. Se já existir inscrição enviada com os mesmos dados, apenas uma nova modalidade será acrescentada; o CPF já armazenado não será modificado.</p>
        <label className="grid gap-2 text-sm font-bold sm:col-span-2">Link HTTPS do vídeo
          <input className="field" type="url" required maxLength={2000} value={url} onChange={e => { setUrl(e.target.value); setConfirmed(false); }}/>
        </label>
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>
          Confirmo a autorização do responsável e que revisei o vídeo conforme as regras do prêmio. O vídeo seguirá para avaliação do júri.
        </label>
      </fieldset>
      <button type="submit" className="btn-primary" disabled={busy || loading || !allowed || !team || !confirmed}>
        {busy ? <LoaderCircle className="size-4 animate-spin"/> : <UserPlus className="size-4"/>} Cadastrar atleta e aprovar vídeo
      </button>
    </form>}
    {error && <p role="alert" className="rounded-xl border border-coral/40 p-3 text-sm text-coral">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-cyan/30 p-3 text-sm text-cyan">{notice}</p>}
=======
  function resetMedia() {
    setUrl(""); setFile(null); setFileRevision(r => r + 1); setConfirmed(false);
  }

  function uploadNotice(status: UploadStatus, result: Result) {
    if (status.reviewStatus === "APPROVED") return `Inscrição #${result.registrationNumber}: vídeo aprovado.`;
    if (status.reviewStatus === "REJECTED") return `Inscrição #${result.registrationNumber}: vídeo rejeitado.`;
    if (status.mediaStatus === "READY") return `Inscrição #${result.registrationNumber}: vídeo pronto. Revise e aprove na aba Candidaturas.`;
    if (status.mediaStatus === "FAILED") return `Inscrição #${result.registrationNumber}: processamento falhou. Repita o cadastro com os mesmos dados e um arquivo válido.`;
    if (status.mediaStatus === "PENDING") return `Inscrição #${result.registrationNumber}: envio incompleto. Repita com os mesmos dados para retomar.`;
    return `Inscrição #${result.registrationNumber}: vídeo recebido e em processamento. A aprovação ficará disponível na aba Candidaturas.`;
  }

  async function checkUpload() {
    if (!lastUpload || checkingUpload || busy) return;
    setCheckingUpload(true); setError("");
    try {
      const status = await clientApi<UploadStatus>(`${root}/${lastUpload.registrationId}/entries/${lastUpload.entryId}/upload-status`, { cache: "no-store" });
      setNotice(uploadNotice(status, lastUpload));
      if (status.reviewStatus === "APPROVED") onRegistered();
    } catch (err) { setError(message(err)); }
    finally { setCheckingUpload(false); }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !selectedCategory || !allowed || !confirmed || !team) return;
    if (source === "UPLOAD" && (!file || file.size <= 0)) { setError("Selecione um arquivo de vídeo válido."); return; }
    setBusy(true); setError(""); setNotice(""); setProgress(null); setStage("");
    let registered = false;
    try {
      const registration = {
        context: { eventId: selectedCategory.eventId, divisionId: Number(division), categoryId: selectedCategory.id,
          gender, contestCategory: modality },
        athleteName: name.trim(), athleteInstagram: instagram.trim(), teamId: team,
        externalUrl: source === "LINK" ? url.trim() : null, confirmed,
      };
      if (source === "UPLOAD" && file) {
        setStage("Preparando envio…");
        const result = await clientApi<UploadStart>(`${root}/upload`, { method: "POST", body: JSON.stringify({
          registration, sizeBytes: file.size, contentType: file.type || "application/octet-stream",
        }) });
        registered = true;
        setLastUpload(result.registration);
        let status = result.status;
        if (result.uploadUrl && result.attemptId) {
          setStage("Enviando vídeo…"); setProgress(0);
          await uploadVideo(result.uploadUrl, file, setProgress);
          setStage("Confirmando envio…");
          status = await clientApi<UploadStatus>(`${root}/${result.registration.registrationId}/entries/${result.registration.entryId}/complete-upload`, {
            method: "POST", body: JSON.stringify({ attemptId: result.attemptId }),
          });
          setNotice(uploadNotice(status, result.registration));
        } else if (status.mediaStatus === "READY" || status.mediaStatus === "PROCESSING") {
          setNotice(`${uploadNotice(status, result.registration)} O arquivo selecionado agora não substituiu o vídeo existente.`);
        } else {
          throw new Error("Não foi possível obter a autorização de envio. Tente novamente.");
        }
      } else {
        const result = await clientApi<Result>(root, { method: "POST", body: JSON.stringify(registration) });
        registered = true;
        setNotice(`Inscrição #${result.registrationNumber} cadastrada. O vídeo está aprovado. Em disputas pausadas, a lista de finalistas permanece inalterada.`);
      }
      setName(""); setInstagram(""); resetMedia();
    } catch (err) {
      setError(message(err) + (registered && source === "UPLOAD" ? " O cadastro foi preservado; repita com os mesmos dados para retomar o envio." : ""));
    } finally {
      // A pending upload also affects readiness; refresh even when the browser transfer fails.
      if (registered) onRegistered();
      setOptions(null); setLoading(true); setRevision(r => r + 1); setBusy(false); setProgress(null); setStage("");
    }
  }

  const fieldClass = "min-h-12 w-full rounded-lg border border-[#334155] bg-[#1c2636] px-3 py-3 text-sm text-[#f1f5f9] outline-none placeholder:text-[#94a3b8] focus:border-[#22d3ee] focus:ring-2 focus:ring-[#22d3ee]/20 disabled:opacity-50";
  const labelClass = "grid gap-2 text-xs font-medium text-[#94a3b8]";
  const sourceClass = (value: "LINK" | "UPLOAD") =>
    `flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22d3ee] ${source === value ? "border-[#22d3ee] bg-[#14303c] text-[#22d3ee]" : "border-[#334155] bg-[#1c2636] text-[#cbd5e1] hover:border-[#64748b]"}`;

  return <section className="space-y-5 rounded-2xl border border-[#334155] bg-[#101723] p-5 text-[#f1f5f9] sm:p-7" style={{ colorScheme: "dark" }}>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#22d3ee]"><ShieldCheck className="size-5" aria-hidden="true"/> DNA FUTSAL • ADMINISTRAÇÃO</p>
        <h2 className="text-2xl font-bold text-white">Cadastrar atleta</h2>
        <p className="max-w-xl text-sm text-[#94a3b8]">Cadastre atletas nas modalidades ainda não homologadas ou programadas, ou com votação pausada, mesmo com as inscrições públicas encerradas. O cadastro não altera automaticamente os finalistas já homologados.</p>
      </div>
      <button className="inline-flex items-center gap-2 rounded-lg border border-[#334155] px-3 py-2 text-sm font-medium text-[#cbd5e1] hover:bg-[#1c2636]" type="button" aria-expanded={expanded} disabled={busy || checkingUpload} onClick={() => setExpanded(v => !v)}>
        {expanded ? <ChevronUp className="size-4"/> : <ChevronDown className="size-4"/>}{expanded ? "Recolher" : "Novo cadastro"}
      </button>
    </header>
    {expanded && <form className="space-y-5 border-t border-[#334155] pt-5" onSubmit={submit}>
      <fieldset disabled={busy || checkingUpload} className="space-y-5 disabled:opacity-75">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={`${labelClass} sm:order-4`}>Gênero
            <select className={fieldClass} value={gender} onChange={e => {
              setGender(e.target.value as Gender); setDivision(""); setCategory(""); setDivisions([]); setCategories([]); clearOptions();
            }}><option value="MALE">Masculino</option><option value="FEMALE">Feminino</option></select>
          </label>
          <label className={`${labelClass} sm:order-1`}>Divisão
            <select className={fieldClass} required value={division} onChange={e => {
              setDivision(e.target.value); setCategory(""); setCategories([]); clearOptions();
            }}><option value="">Selecione a divisão</option>{divisions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          </label>
          <label className={`${labelClass} sm:order-2`}>Categoria / campeonato
            <select className={fieldClass} required disabled={!division} value={category} onChange={e => {
              setCategory(e.target.value); clearOptions(); if (e.target.value) setLoading(true);
            }}><option value="">Selecione a categoria</option>{categories.map(c => <option key={categoryKey(c)} value={categoryKey(c)}>{c.name}{categories.filter(other => other.name === c.name).length > 1 ? ` · Evento #${c.eventId}` : ""}</option>)}</select>
          </label>
          <label className={`${labelClass} sm:order-3`}>Modalidade do prêmio
            <select className={fieldClass} required disabled={!options} value={modality} onChange={e => { setModality(e.target.value); setConfirmed(false); }}>
              <option value="">Selecione a modalidade</option>
              {options?.modalities.map(m => <option key={m.contestCategory} value={m.contestCategory} disabled={!m.allowed}>{m.label}{!m.allowed ? " — bloqueada" : ""}</option>)}
            </select>
          </label>
          <label className={`${labelClass} sm:order-5`}>Nome do atleta
            <input className={fieldClass} required maxLength={150} placeholder="Nome completo" value={name} onChange={e => { setName(e.target.value); setConfirmed(false); }}/>
          </label>
          <label className={`${labelClass} sm:order-6`}>Equipe
            <select className={fieldClass} required disabled={!options} value={team} onChange={e => { setTeam(e.target.value); setConfirmed(false); }}>
              <option value="">Selecione a equipe</option>{options?.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label className={`${labelClass} sm:order-7 sm:col-span-2`}>Instagram do atleta
            <input className={fieldClass} required maxLength={31} placeholder="@usuario" value={instagram} onChange={e => { setInstagram(e.target.value); setConfirmed(false); }}/>
          </label>
        </div>
        {loading && <p role="status" className="text-sm text-[#94a3b8]">Conferindo equipes e modalidades…</p>}
        {options?.modalities.some(m => !m.allowed) && <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-300">
          {options.modalities.filter(m => !m.allowed).map(m => <p key={m.contestCategory}>{m.label}: {m.reason}</p>)}
        </div>}
        <div className="space-y-4 border-t border-[#334155] pt-5">
          <h3 className="text-base font-bold text-white">Envio do vídeo</h3>
          <div role="group" aria-label="Forma de envio do vídeo" className="grid grid-cols-2 gap-3">
            <button type="button" aria-pressed={source === "UPLOAD"} className={sourceClass("UPLOAD")} onClick={() => { if (source !== "UPLOAD") { setSource("UPLOAD"); resetMedia(); } }}><Upload className="size-5" aria-hidden="true"/> Enviar arquivo</button>
            <button type="button" aria-pressed={source === "LINK"} className={sourceClass("LINK")} onClick={() => { if (source !== "LINK") { setSource("LINK"); resetMedia(); } }}><Link2 className="size-5" aria-hidden="true"/> Link externo</button>
          </div>
          {source === "LINK" ? <label className={labelClass}>Link HTTPS do vídeo
            <input className={fieldClass} type="url" required maxLength={2000} placeholder="https://..." value={url} onChange={e => { setUrl(e.target.value); setConfirmed(false); }}/>
          </label> : <div className="space-y-3">
            <label className="group flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-[#475569] px-4 py-8 text-center transition-colors hover:border-[#22d3ee] hover:bg-[#14303c]/40 focus-within:ring-2 focus-within:ring-[#22d3ee]">
              <FileVideo className="size-10 text-[#22d3ee]" aria-hidden="true"/>
              <span className="mt-1 text-sm font-semibold text-white">Selecione o arquivo de vídeo</span>
              <span className="text-xs text-[#94a3b8]">MP4, MOV, WEBM e outros formatos compatíveis</span>
              <span className="text-xs text-[#94a3b8]">Limites padrão: 250 MiB • 60 segundos</span>
              <span className="mt-2 rounded-lg bg-[#253447] px-4 py-2 text-sm font-medium text-white">{file ? "Trocar arquivo" : "Escolher arquivo"}</span>
              <input key={fileRevision} className="sr-only" type="file" accept="video/*,.mp4,.mov,.webm,.m4v" required aria-label="Escolher arquivo de vídeo"
                onChange={e => { setFile(e.target.files?.[0] ?? null); setConfirmed(false); }}/>
            </label>
            {file && <div className="space-y-2 rounded-xl bg-[#1c2636] p-4">
              <div className="flex items-center gap-3"><FileVideo className="size-5 shrink-0 text-[#22d3ee]" aria-hidden="true"/><div className="min-w-0 flex-1"><p className="break-all text-sm text-white">{file.name}</p><p className="text-xs text-[#94a3b8]">{(file.size / 1024 / 1024).toFixed(1)} MiB</p></div>{progress !== null && <span className="text-sm font-semibold tabular-nums text-[#22d3ee]">{progress}%</span>}</div>
              {progress !== null && <><div role="progressbar" aria-label="Progresso do upload" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-[#334155]"><div className="h-full rounded-full bg-[#22d3ee] transition-[width]" style={{ width: `${progress}%` }}/></div><p className="text-xs text-[#94a3b8]">{stage}</p></>}
            </div>}
            <p className="text-xs text-[#94a3b8]">Após o processamento, revise o vídeo na aba Candidaturas. Em caso de falha, repita o cadastro com os mesmos dados.</p>
          </div>}
        </div>
        <label className="flex items-start gap-3 text-sm text-[#cbd5e1]">
          <input className="mt-0.5 size-4 shrink-0 accent-[#22d3ee]" type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>
          {source === "LINK" ? "Confirmo a autorização do responsável e que revisei o vídeo conforme as regras do prêmio." : "Confirmo a autorização do responsável para o envio deste vídeo."}
        </label>
      </fieldset>
      {busy && stage && <p role="status" className="text-sm text-[#94a3b8]">{stage}{progress !== null ? ` ${progress}%` : ""}</p>}
      <button type="submit" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#22d3ee] px-4 py-3 text-sm font-bold text-[#083344] transition-colors hover:bg-[#67e8f9] disabled:cursor-not-allowed disabled:opacity-50" disabled={busy || checkingUpload || loading || !allowed || !team || !confirmed || (source === "UPLOAD" && !file)}>
        {busy ? <LoaderCircle className="size-5 animate-spin"/> : source === "UPLOAD" ? <Upload className="size-5"/> : <UserPlus className="size-5"/>} {source === "UPLOAD" ? "Cadastrar atleta e enviar vídeo" : "Cadastrar atleta e aprovar vídeo"}
      </button>
    </form>}
    {error && <p role="alert" className="rounded-xl border border-coral/40 p-3 text-sm text-coral">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-[#22d3ee]/30 p-3 text-sm text-[#22d3ee]">{notice}</p>}
    {lastUpload && <div className="flex flex-wrap items-center gap-3 text-sm">
      <span className="text-[#94a3b8]">Último upload: inscrição #{lastUpload.registrationNumber}</span>
      <button type="button" className="btn-ghost" disabled={busy || checkingUpload} onClick={() => void checkUpload()}>{checkingUpload ? "Consultando…" : "Consultar processamento"}</button>
      <Link href="/app/admin/premio-dna/candidaturas" className="btn-ghost">Revisar candidaturas</Link>
    </div>}
>>>>>>> 16f2ee041417c0bd04306458f5c1af6c8304fd4f
  </section>;
}
