"use client";

import { useEffect, useState, type FormEvent } from "react";
import { UserPlus, LoaderCircle } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import type { ContestCategory, Gender } from "@/lib/popular-voting-types";

type Division = { id: number; name: string };
type Category = Division & { eventId: number };
type Team = { id: string; name: string };
type Modality = { contestCategory: ContestCategory; label: string; allowed: boolean; reason: string | null };
type Options = { teams: Team[]; modalities: Modality[] };
type Result = { registrationId: string; registrationNumber: number; entryId: string };
const categoryKey = (c: Category) => `${c.eventId}|${c.id}`;
const message = (error: unknown) => error instanceof Error ? error.message : "Não foi possível concluir a solicitação.";

export function AdminManualRegistration({ editionId, onRegistered }: { editionId: string; onRegistered: () => void }) {
  const [expanded, setExpanded] = useState(false);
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
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [url, setUrl] = useState("");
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
  </section>;
}
