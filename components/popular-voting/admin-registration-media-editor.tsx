"use client";

import { useEffect, useState, type FormEvent } from "react";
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
    setBusy(true);setError("");setNotice("");setProgress(null);
    const base={expectedVersion:selected.version,reason:reason.trim(),confirmed};
    try {
      if(source==="LINK") {
        finish(await clientApi<Result>(`${root}/${selected.entryId}/link`,{method:"PATCH",body:JSON.stringify({...base,externalUrl:link.trim()})}));
      } else if(file) {
        const ticket=await clientApi<Ticket>(`${root}/${selected.entryId}/upload`,{method:"POST",body:JSON.stringify({...base,sizeBytes:file.size})});
        setProgress(0); await putVideo(ticket.uploadUrl,file,setProgress);
        const job={entryId:selected.entryId,attemptId:ticket.attemptId};setPending(job);
        const value=await clientApi<Result>(`${root}/${job.entryId}/upload/${job.attemptId}/complete`,{method:"POST"});
        if(value.status==="PROCESSING"||value.status==="PENDING")setNotice(value.message??"Vídeo em processamento.");else finish(value);
      }
    } catch(err){setError(message(err));}finally{setBusy(false);setProgress(null);}
  }
  return <div className="space-y-3 border-t border-white/10 pt-3">
    <button className="btn-ghost" type="button" disabled={busy||!!pending} onClick={()=>{if(!open)setLoading(true);setOpen(v=>!v);}}>{open?"Recolher vídeos":"Editar / substituir vídeo"}</button>
    {open&&<>
      {loading&&<p className="text-xs text-muted">Consultando vídeos…</p>}
      {rows.map(row=><div key={row.entryId} className="rounded-xl border border-white/10 p-3 space-y-2">
        <p className="text-sm font-bold">{row.label}</p><p className="text-xs text-muted">{votingStatusLabel(row.status)} · {row.votes} voto(s) · {row.sourceType==="LINK"?"Link externo":"Arquivo enviado"}</p>
        {row.externalUrl&&/^https:\/\//i.test(row.externalUrl)&&<a href={row.externalUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-cyan underline">Abrir vídeo atual</a>}
        <button type="button" className="btn-ghost" disabled={!row.editable||busy||!!pending} onClick={()=>{setSelected(row);setSource(row.sourceType);setLink(row.externalUrl??"");setFile(null);setReason("");setConfirmed(false);setError("");setNotice("");}}>Substituir vídeo desta modalidade</button>
        {!row.editable&&<p className="text-xs text-amber">Edição indisponível: votação encerrada ou envio anterior pendente.</p>}
        {selected?.entryId===row.entryId&&!pending&&<form onSubmit={save} className="space-y-3">
          <label className="grid gap-1 text-sm">Forma de envio<select className="field" value={source} disabled={busy} onChange={e=>{setSource(e.target.value as "LINK"|"UPLOAD");setConfirmed(false);setFile(null);}}><option value="UPLOAD">Enviar novo arquivo</option><option value="LINK">Alterar link externo</option></select></label>
          {source==="LINK"?<label className="grid gap-1 text-sm">Novo link HTTPS<input className="field" type="url" required maxLength={2000} value={link} disabled={busy} onChange={e=>{setLink(e.target.value);setConfirmed(false);}}/></label>:
          <label className="grid gap-1 text-sm">Novo vídeo<input className="field" type="file" required accept="video/*,.mp4,.mov,.webm,.m4v" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]??null);setConfirmed(false);}}/></label>}
          <label className="grid gap-1 text-sm">Motivo<textarea className="field" required maxLength={500} value={reason} disabled={busy} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label>
          <p className="text-xs text-amber">Somente os votos deste vídeo serão excluídos após a troca bem-sucedida. Se a votação estiver aberta, ela será pausada. Confirme que o novo vídeo atende às regras e possui autorização.</p>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo a revisão, autorização e exclusão dos votos deste vídeo.</label>
          {progress!==null&&<p role="status" className="text-sm text-cyan">Enviando: {progress}%</p>}
          <div className="flex flex-wrap gap-2"><button className="btn-primary" type="submit" disabled={busy||!confirmed||!reason.trim()||(source==="UPLOAD"&&!file)}>{busy?"Enviando…":"Substituir vídeo"}</button><button type="button" className="btn-ghost" disabled={busy} onClick={()=>setSelected(null)}>Cancelar</button></div>
        </form>}
      </div>)}
      {pending&&<div className="space-y-2"><p className="text-sm text-muted">O processamento é realizado pelo servidor. Consulte o resultado antes de retomar a votação.</p><button type="button" className="btn-ghost" disabled={busy} onClick={()=>void inspect()}>Consultar processamento</button><button type="button" className="btn-ghost" disabled={busy} onClick={async()=>{setBusy(true);setError("");try{const value=await clientApi<Result>(`${root}/${pending.entryId}/upload/${pending.attemptId}/complete`,{method:"POST"});if(value.status==="PROCESSING"||value.status==="PENDING")setNotice(value.message??"Em processamento.");else finish(value);}catch(err){setError(message(err));}finally{setBusy(false);}}}>Reenviar confirmação</button></div>}
      {error&&<p role="alert" className="text-sm text-coral">{error}</p>}{notice&&<p role="status" className="text-sm text-cyan">{notice}</p>}
    </>}
  </div>;
}
