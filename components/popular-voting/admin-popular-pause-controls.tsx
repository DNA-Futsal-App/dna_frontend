"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import { votingDate, type ContextWindow, type VotingReadiness, type VotingStatus } from "@/lib/popular-voting-types";

type Props = { editionId: string; context: VotingReadiness["context"]; status: VotingStatus;
  closesAt?: string | null; disabled?: boolean; onChanged: (value: ContextWindow) => void };

export function AdminPopularPauseControls({editionId, context, status, closesAt, disabled, onChanged}: Props) {
  const [busy,setBusy]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const [mode,setMode]=useState<"KEEP"|"EXTEND">("KEEP");
  const [end,setEnd]=useState("");
  const [error,setError]=useState("");
  async function submit(action: "pause"|"resume") {
    if(busy||disabled) return;
    const newEnd=mode==="EXTEND"?new Date(end):null;
    if(action==="resume"&&mode==="EXTEND"&&(!newEnd||!Number.isFinite(newEnd.getTime())||newEnd.getTime()<=Date.now()||(closesAt&&newEnd.getTime()<=Date.parse(closesAt)))) {
      setError("Informe uma data futura posterior ao encerramento atual."); return;
    }
    if(!window.confirm(action==="pause"?"Pausar esta disputa? Ela sairá do ar, mas os votos serão preservados.":"Confirmar retomada desta disputa?")) return;
    setBusy(true); setError("");
    try {
      const value=await clientApi<ContextWindow>(`/api/admin/awards/editions/${editionId}/popular-voting/${action}`,{
        method:"POST",body:JSON.stringify(action==="pause"?context:{context,mode,newClosesAt:mode==="EXTEND"?newEnd?.toISOString():null})});
      setExpanded(false); setEnd(""); setMode("KEEP"); onChanged(value);
    } catch(err) {setError(err instanceof Error?err.message:"Não foi possível alterar a votação.");}
    finally {setBusy(false);}
  }
  if(status!=="OPEN"&&status!=="PAUSED") return null;
  return <div className="space-y-3 rounded-xl border border-amber/30 p-3">
    {status==="OPEN"?<button type="button" className="btn-ghost w-full text-amber" disabled={busy||disabled} onClick={()=>void submit("pause")}><Pause className="size-4"/> {busy?"Pausando…":"Pausar votação"}</button>:
      <><p className="text-xs font-bold text-amber">Votação fora do ar</p>
      {!expanded?<button type="button" className="btn-primary w-full" disabled={busy||disabled} onClick={()=>setExpanded(true)}><Play className="size-4"/> Retomar votação</button>:
      <div className="space-y-3">
        {closesAt&&<p className="text-xs text-muted">Encerramento atual: {votingDate(closesAt)}</p>}
        <label className="flex items-center gap-2 text-sm"><input type="radio" checked={mode==="KEEP"} disabled={busy||disabled} onChange={()=>setMode("KEEP")}/> Manter encerramento original</label>
        <label className="flex items-center gap-2 text-sm"><input type="radio" checked={mode==="EXTEND"} disabled={busy||disabled} onChange={()=>setMode("EXTEND")}/> Estender período</label>
        {mode==="KEEP"&&<p className="text-xs text-amber">Se o prazo original já tiver passado, esta opção encerrará a disputa.</p>}
        {mode==="EXTEND"&&<label className="grid gap-1 text-sm">Novo encerramento (horário local)<input type="datetime-local" className="field" value={end} disabled={busy||disabled} onChange={e=>setEnd(e.target.value)}/></label>}
        <div className="flex flex-wrap gap-2"><button type="button" className="btn-primary" disabled={busy||disabled||(mode==="EXTEND"&&!end)} onClick={()=>void submit("resume")}>{busy?"Retomando…":"Confirmar retomada"}</button>
          <button type="button" className="btn-ghost" disabled={busy||disabled} onClick={()=>setExpanded(false)}>Cancelar</button></div>
      </div>}</>}
    {error&&<p role="alert" className="text-xs text-coral">{error}</p>}
  </div>;
}
