"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, ChevronUp, FileVideo, Link2, LoaderCircle, Upload } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import { votingStatusLabel, type VotingStatus } from "@/lib/popular-voting-types";

type Media = {entryId:string;label:string;sourceType:"LINK"|"UPLOAD";externalUrl:string|null;mediaStatus:string;status:VotingStatus;version:number;votes:number;editable:boolean};
type Result = {status:"PENDING"|"PROCESSING"|"APPLIED"|"FAILED"|"UNCHANGED";deletedVotes:number;paused:boolean;message:string|null};
type Ticket = {attemptId:string;uploadUrl:string;expiresAt:string};
type Pending = {entryId:string;attemptId:string};
const message=(err:unknown)=>err instanceof Error?err.message:"Não foi possível concluir a operação.";

function putVideo(url:string,file:File,progress:(n:number)=>void) {
  return new Promise<void>((resolve,reject)=>{
    const xhr=new XMLHttpRequest(); xhr.open("PUT",url,true); xhr.timeout=15*60*1000;
    xhr.setRequestHeader("Content-Type",file.type||"application/octet-stream");
    xhr.upload.onprogress=e=>{if(e.lengthComputable)progress(Math.round(e.loaded/e.total*100));};
    xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(new Error(`Falha no upload (HTTP ${xhr.status}).`));
    xhr.onerror=()=>reject(new Error("Falha de conexão durante o envio."));
    xhr.ontimeout=()=>reject(new Error("Tempo de envio expirado.")); xhr.onabort=()=>reject(new Error("Envio interrompido.")); xhr.send(file);
  });
}

export function AdminRegistrationMediaEditor({editionId,registrationId,revision,onChanged}:{editionId:string;registrationId:string;revision:number;onChanged:()=>void}) {
  const root=`/api/admin/awards/editions/${editionId}/popular-voting/administrative-registrations/${registrationId}/media`;
  const [open,setOpen]=useState(false);
  const [rows,setRows]=useState<Media[]>([]);
  const [selected,setSelected]=useState<Media|null>(null);
  const [source,setSource]=useState<"LINK"|"UPLOAD">("UPLOAD");
  const [link,setLink]=useState(""); const [file,setFile]=useState<File|null>(null);
  const [fileRevision,setFileRevision]=useState(0);
  const [stage,setStage]=useState("");
  const [reason,setReason]=useState(""); const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false); const [loading,setLoading]=useState(false);
  const [progress,setProgress]=useState<number|null>(null); const [pending,setPending]=useState<Pending|null>(null);
  const [error,setError]=useState(""); const [notice,setNotice]=useState(""); const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    if(!open)return;
    let active=true;
    clientApi<Media[]>(root,{cache:"no-store"}).then(value=>{if(active)setRows(value);}).catch(err=>{if(active)setError(message(err));}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[root,open,refresh,revision]);
  useEffect(()=>{
    if(!pending||busy)return;
    let active=true;let checking=false;
    const interval=window.setInterval(async()=>{
      if(checking)return;checking=true;
      try {
        const value=await clientApi<Result>(`${root}/${pending.entryId}/upload/${pending.attemptId}`,{cache:"no-store"});
        if(!active)return;
        if(value.status!=="PENDING"&&value.status!=="PROCESSING") {
          active=false;window.clearInterval(interval);
          setNotice(value.message??"Operação concluída.");setPending(null);setSelected(null);setRefresh(v=>v+1);
          if(value.status==="APPLIED")onChanged();
        }
      }catch(err){if(active)setError(message(err));}finally{checking=false;}
    },3000);
    return()=>{active=false;window.clearInterval(interval);};
  },[root,pending,busy,onChanged]);
  function finish(value:Result) {
    setNotice(value.message??"Operação concluída."); setPending(null); setSelected(null); setBusy(false); setProgress(null); setRefresh(v=>v+1);
    if(value.status==="APPLIED") onChanged();
  }
  async function inspect() {
    if(!pending||busy)return;
    setBusy(true);setError("");
    try {
      const value=await clientApi<Result>(`${root}/${pending.entryId}/upload/${pending.attemptId}`,{cache:"no-store"});
      if(value.status==="PROCESSING"||value.status==="PENDING") setNotice(value.message??"Aguardando processamento. O vídeo e os votos antigos foram preservados.");
      else finish(value);
    } catch(err){setError(message(err));} finally{setBusy(false);}
  }
  async function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(!selected||busy||pending||!confirmed||!reason.trim())return;
    if(source==="UPLOAD"&&(!file||file.size<=0)){setError("Selecione um vídeo válido.");return;}
    setBusy(true);setError("");setNotice("");setProgress(null);setStage("");
    const base={expectedVersion:selected.version,reason:reason.trim(),confirmed};
    try {
      if(source==="LINK") {
        setStage("Substituindo link…");
        finish(await clientApi<Result>(`${root}/${selected.entryId}/link`,{method:"PATCH",body:JSON.stringify({...base,externalUrl:link.trim()})}));
      } else if(file) {
        setStage("Preparando envio…");
        const ticket=await clientApi<Ticket>(`${root}/${selected.entryId}/upload`,{method:"POST",body:JSON.stringify({...base,sizeBytes:file.size})});
        setStage("Enviando vídeo…");setProgress(0); await putVideo(ticket.uploadUrl,file,setProgress);
        setStage("Confirmando envio…");
        const job={entryId:selected.entryId,attemptId:ticket.attemptId};setPending(job);
        const value=await clientApi<Result>(`${root}/${job.entryId}/upload/${job.attemptId}/complete`,{method:"POST"});
        if(value.status==="PROCESSING"||value.status==="PENDING")setNotice(value.message??"Vídeo em processamento.");else finish(value);
      }
    } catch(err){setError(message(err));}finally{setBusy(false);setProgress(null);setStage("");}
  }
  // Same visual tokens and upload layout used by AdminManualRegistration.
  const fieldClass = "min-h-12 w-full rounded-lg border border-[#334155] bg-[#1c2636] px-3 py-3 text-sm text-[#f1f5f9] outline-none placeholder:text-[#94a3b8] focus:border-[#22d3ee] focus:ring-2 focus:ring-[#22d3ee]/20 disabled:opacity-50";
  const labelClass = "grid gap-2 text-xs font-medium text-[#94a3b8]";
  const sourceClass = (value: "LINK" | "UPLOAD") =>
    `flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22d3ee] ${source === value ? "border-[#22d3ee] bg-[#14303c] text-[#22d3ee]" : "border-[#334155] bg-[#1c2636] text-[#cbd5e1] hover:border-[#64748b]"}`;
  const secondaryClass = "inline-flex items-center justify-center gap-2 rounded-lg border border-[#334155] px-3 py-2 text-sm font-medium text-[#cbd5e1] hover:bg-[#1c2636] disabled:cursor-not-allowed disabled:opacity-50";

  function changeSource(value: "LINK" | "UPLOAD") {
    if (source === value) return;
    setSource(value); setFile(null); setFileRevision(r => r + 1); setConfirmed(false);
  }

  return <div className="space-y-3 border-t border-white/10 pt-3">
    <button className={secondaryClass} type="button" aria-expanded={open} disabled={busy||!!pending} onClick={()=>{if(!open)setLoading(true);setOpen(v=>!v);}}>
      {open ? <ChevronUp className="size-4"/> : <ChevronDown className="size-4"/>}{open ? "Recolher vídeos" : "Editar / substituir vídeo"}
    </button>
    {open&&<>
      {loading&&<p role="status" className="text-sm text-[#94a3b8]">Consultando vídeos…</p>}
      {!loading && !rows.length && !error && <p className="text-sm text-[#94a3b8]">Nenhum vídeo encontrado nesta inscrição.</p>}
      {rows.map(row=><div key={row.entryId} className="space-y-4 rounded-2xl border border-[#334155] bg-[#101723] p-4 text-[#f1f5f9] sm:p-5" style={{ colorScheme: "dark" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-base font-bold text-white">{row.label}</p>
            <p className="text-xs text-[#94a3b8]">{votingStatusLabel(row.status)} · {row.votes} voto(s) · {row.sourceType === "LINK" ? "Link externo" : "Arquivo enviado"}</p>
            {row.externalUrl&&/^https:\/\//i.test(row.externalUrl)&&<a href={row.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-[#22d3ee] underline">Abrir vídeo atual</a>}
          </div>
          <button type="button" className={secondaryClass} disabled={!row.editable||busy||!!pending} onClick={()=>{setSelected(row);setSource(row.sourceType);setLink(row.externalUrl??"");setFile(null);setFileRevision(r=>r+1);setReason("");setConfirmed(false);setError("");setNotice("");}}>
            <FileVideo className="size-4"/> Substituir vídeo desta modalidade
          </button>
        </div>
        {!row.editable&&<p className="text-xs text-amber-300">Edição indisponível: votação encerrada ou envio anterior pendente.</p>}
        {selected?.entryId===row.entryId&&!pending&&<form onSubmit={save} className="space-y-5 border-t border-[#334155] pt-5">
          <fieldset disabled={busy} className="space-y-5 disabled:opacity-75">
            <div className="space-y-4">
              <h3 className="text-base font-bold text-white">Envio do vídeo</h3>
              <div role="group" aria-label="Forma de envio do vídeo" className="grid grid-cols-2 gap-3">
                <button type="button" aria-pressed={source === "UPLOAD"} className={sourceClass("UPLOAD")} onClick={()=>changeSource("UPLOAD")}><Upload className="size-5" aria-hidden="true"/> Enviar arquivo</button>
                <button type="button" aria-pressed={source === "LINK"} className={sourceClass("LINK")} onClick={()=>changeSource("LINK")}><Link2 className="size-5" aria-hidden="true"/> Link externo</button>
              </div>
              {source === "LINK" ? <label className={labelClass}>Novo link HTTPS do vídeo
                <input className={fieldClass} type="url" required maxLength={2000} placeholder="https://..." value={link} onChange={e=>{setLink(e.target.value);setConfirmed(false);}}/>
              </label> : <div className="space-y-3">
                <label className="group flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-[#475569] px-4 py-8 text-center transition-colors hover:border-[#22d3ee] hover:bg-[#14303c]/40 focus-within:ring-2 focus-within:ring-[#22d3ee]">
                  <FileVideo className="size-10 text-[#22d3ee]" aria-hidden="true"/>
                  <span className="mt-1 text-sm font-semibold text-white">Selecione o arquivo de vídeo</span>
                  <span className="text-xs text-[#94a3b8]">MP4, MOV, WEBM e outros formatos compatíveis</span>
                  <span className="text-xs text-[#94a3b8]">Limites padrão: 250 MiB • 60 segundos</span>
                  <span className="mt-2 rounded-lg bg-[#253447] px-4 py-2 text-sm font-medium text-white">{file ? "Trocar arquivo" : "Escolher arquivo"}</span>
                  <input key={fileRevision} className="sr-only" type="file" accept="video/*,.mp4,.mov,.webm,.m4v" required aria-label="Escolher novo arquivo de vídeo" onChange={e=>{setFile(e.target.files?.[0]??null);setConfirmed(false);}}/>
                </label>
                {file && <div className="space-y-2 rounded-xl bg-[#1c2636] p-4">
                  <div className="flex items-center gap-3"><FileVideo className="size-5 shrink-0 text-[#22d3ee]" aria-hidden="true"/><div className="min-w-0 flex-1"><p className="break-all text-sm text-white">{file.name}</p><p className="text-xs text-[#94a3b8]">{(file.size / 1024 / 1024).toFixed(1)} MiB</p></div>{progress !== null && <span className="text-sm font-semibold tabular-nums text-[#22d3ee]">{progress}%</span>}</div>
                  {progress !== null && <><div role="progressbar" aria-label="Progresso do upload" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-[#334155]"><div className="h-full rounded-full bg-[#22d3ee] transition-[width]" style={{ width: `${progress}%` }}/></div><p className="text-xs text-[#94a3b8]">{stage}</p></>}
                </div>}
                <p className="text-xs text-[#94a3b8]">O vídeo atual e os votos são preservados até a conclusão bem-sucedida da substituição.</p>
              </div>}
            </div>
            <label className={labelClass}>Motivo da substituição
              <textarea className={fieldClass} required maxLength={500} rows={3} placeholder="Informe o motivo da correção" value={reason} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/>
            </label>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-300">
              Somente os votos deste vídeo serão excluídos após a troca bem-sucedida. Se a votação estiver aberta, ela será pausada. Confirme que o novo vídeo atende às regras e possui autorização.
            </div>
            <label className="flex items-start gap-3 text-sm text-[#cbd5e1]">
              <input className="mt-0.5 size-4 shrink-0 accent-[#22d3ee]" type="checkbox" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
              Confirmo a revisão, autorização e exclusão dos votos deste vídeo.
            </label>
          </fieldset>
          {busy && stage && <p role="status" className="text-sm text-[#94a3b8]">{stage}{progress !== null ? ` ${progress}%` : ""}</p>}
          <button type="submit" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#22d3ee] px-4 py-3 text-sm font-bold text-[#083344] transition-colors hover:bg-[#67e8f9] disabled:cursor-not-allowed disabled:opacity-50" disabled={busy||!confirmed||!reason.trim()||(source==="UPLOAD"&&!file)||(source==="LINK"&&!link.trim())}>
            {busy ? <LoaderCircle className="size-5 animate-spin"/> : source === "UPLOAD" ? <Upload className="size-5"/> : <Link2 className="size-5"/>} {source === "UPLOAD" ? "Substituir e enviar vídeo" : "Substituir link do vídeo"}
          </button>
          <button type="button" className={`${secondaryClass} w-full`} disabled={busy} onClick={()=>setSelected(null)}>Cancelar</button>
        </form>}
      </div>)}
      {pending&&<div className="space-y-3 rounded-xl border border-[#334155] bg-[#101723] p-4"><p className="text-sm text-[#94a3b8]">O processamento é realizado pelo servidor. Consulte o resultado antes de retomar a votação.</p><button type="button" className={secondaryClass} disabled={busy} onClick={()=>void inspect()}>Consultar processamento</button><button type="button" className={secondaryClass} disabled={busy} onClick={async()=>{setBusy(true);setError("");try{const value=await clientApi<Result>(`${root}/${pending.entryId}/upload/${pending.attemptId}/complete`,{method:"POST"});if(value.status==="PROCESSING"||value.status==="PENDING")setNotice(value.message??"Em processamento.");else finish(value);}catch(err){setError(message(err));}finally{setBusy(false);}}}>Reenviar confirmação</button></div>}
      {error&&<p role="alert" className="rounded-xl border border-coral/40 p-3 text-sm text-coral">{error}</p>}{notice&&<p role="status" className="rounded-xl border border-[#22d3ee]/30 p-3 text-sm text-[#22d3ee]">{notice}</p>}
    </>}
  </div>;
}
