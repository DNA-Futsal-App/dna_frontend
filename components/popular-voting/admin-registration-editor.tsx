"use client";

import { useEffect, useState, type FormEvent } from "react";
import { clientApi } from "@/lib/client-api";
import {
  votingStatusLabel,
  type VotingStatus,
} from "@/lib/popular-voting-types";
import { AdminRegistrationMediaEditor } from "./admin-registration-media-editor";

type Row = {
  id: string;
  registrationNumber: number;
  athleteName: string;
  athleteInstagram: string;
  teamId: string;
  teamName: string;
  divisionName: string;
  categoryName: string;
  version: number;
  modalities: { label: string; status: VotingStatus; votes: number }[];
  editable: boolean;
};
type Listing = { items: Row[]; totalPages: number };
type Team = { id: string; name: string };
type Result = { deletedVotes: number; pausedWindows: number; changed: boolean };
const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : "Não foi possível concluir a operação.";

export function AdminRegistrationEditor({
  editionId,
  revision,
  onEdited,
}: {
  editionId: string;
  revision: number;
  onEdited: () => void;
}) {
  const root = `/api/admin/awards/editions/${editionId}/popular-voting/administrative-registrations`;
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [pausedOnly, setPausedOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [listing, setListing] = useState<Listing | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState<Row | null>(null);
  const [name, setName] = useState("");
  const [instagram, setInstagram] = useState("");
  const [teamId, setTeamId] = useState("");
  const [teams, setTeams] = useState<Team[]>([]);
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!expanded) return;
    let active = true;
    const params = new URLSearchParams({
      q: search,
      page: String(page),
      pausedOnly: String(pausedOnly),
    });
    clientApi<Listing>(`${root}?${params}`, { cache: "no-store" })
      .then((value) => {
        if (active) setListing(value);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [root, expanded, search, page, refresh, revision, pausedOnly]);

  async function start(row: Row) {
    if (busy || !row.editable) return;
    setBusy(true);
    setError("");
    setNotice("");
    setEditing(null);
    setTeams([]);
    try {
      const options = await clientApi<Team[]>(`${root}/${row.id}/teams`);
      setTeams(options);
      setName(row.athleteName);
      setInstagram(row.athleteInstagram);
      setTeamId(row.teamId);
      setReason("");
      setConfirmed(false);
      setEditing(row);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || !confirmed || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await clientApi<Result>(`${root}/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          athleteName: name.trim(),
          athleteInstagram: instagram.trim(),
          teamId,
          reason: reason.trim(),
          expectedVersion: editing.version,
          confirmed,
        }),
      });
      setNotice(
        result.changed
          ? `Inscrição atualizada. ${result.deletedVotes} voto(s) excluído(s); ${result.pausedWindows} votação(ões) pausada(s).`
          : "Nenhuma alteração. Os votos foram preservados.",
      );
      setEditing(null);
      setRefresh((v) => v + 1);
      if (result.changed) onEdited();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface space-y-4 rounded-3xl p-5 sm:p-7">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black">
            Editar inscrições administrativas
          </h2>
          <p className="mt-2 text-sm text-muted">
            Corrija os dados do atleta antes ou durante a votação. As inscrições
            públicas não aparecem aqui.
          </p>
        </div>
        <button
          type="button"
          className="btn-ghost"
          disabled={busy}
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Recolher" : "Buscar inscrições"}
        </button>
      </header>
      {expanded && (
        <>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(0);
              setSearch(query.trim());
              setEditing(null);
              setListing(null);
              setError("");
              setRefresh((v) => v + 1);
            }}
          >
            <input
              className="field flex-1"
              aria-label="Buscar por atleta, Instagram ou equipe"
              placeholder="Nome, Instagram ou equipe"
              maxLength={150}
              value={query}
              disabled={busy}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="btn-ghost" type="submit" disabled={busy}>
              Buscar
            </button>
            <label className="flex w-full items-center gap-2 py-1 text-sm">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-[#22d3ee]"
                checked={pausedOnly}
                disabled={busy}
                onChange={(e) => {
                  setPausedOnly(e.target.checked);
                  setPage(0);
                  setSearch(query.trim());
                  setEditing(null);
                  setListing(null);
                  setError("");
                }}
              />
              Somente inscrições de votações pausadas
            </label>
          </form>
          {!listing && !error && (
            <p role="status" className="text-sm text-muted">Consultando inscrições…</p>
          )}
          {listing?.items.length === 0 && (
            <p className="text-sm text-muted">
              {pausedOnly
                ? "Nenhuma inscrição de votação pausada encontrada."
                : "Nenhuma inscrição encontrada."}
            </p>
          )}
          {listing?.items.map((row) => (
            <article
              key={row.id}
              className="space-y-2 rounded-2xl border border-white/10 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold">
                    {row.athleteName} • #{row.registrationNumber}
                  </p>
                  <p className="text-xs text-muted">
                    {row.teamName} · {row.divisionName} · {row.categoryName}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={busy || !row.editable}
                  onClick={() => void start(row)}
                >
                  Editar inscrição
                </button>
              </div>
              {row.modalities.map((m) => (
                <p key={m.label} className="text-xs text-muted">
                  {m.label}: {votingStatusLabel(m.status)} · {m.votes} voto(s)
                </p>
              ))}
              {!row.editable && (
                <p className="text-xs text-amber">
                  Edição bloqueada: modalidade encerrada ou ausência de
                  modalidade.
                </p>
              )}
              {editing?.id === row.id && (
                <form
                  onSubmit={save}
                  className="space-y-3 border-t border-white/10 pt-4"
                >
                  <label className="grid gap-1 text-sm">
                    Nome do atleta
                    <input
                      className="field"
                      required
                      maxLength={150}
                      value={name}
                      disabled={busy}
                      onChange={(e) => {
                        setName(e.target.value);
                        setConfirmed(false);
                      }}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Instagram
                    <input
                      className="field"
                      required
                      maxLength={64}
                      value={instagram}
                      disabled={busy}
                      onChange={(e) => {
                        setInstagram(e.target.value);
                        setConfirmed(false);
                      }}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Equipe
                    <select
                      className="field"
                      required
                      value={teamId}
                      disabled={busy}
                      onChange={(e) => {
                        setTeamId(e.target.value);
                        setConfirmed(false);
                      }}
                    >
                      {!teams.some((t) => t.id === teamId) && (
                        <option value={teamId} disabled>
                          {row.teamName} (selecione uma equipe válida)
                        </option>
                      )}
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    Motivo da correção
                    <textarea
                      className="field"
                      required
                      maxLength={500}
                      value={reason}
                      disabled={busy}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <p className="rounded-xl border border-amber/40 p-3 text-sm text-amber">
                    Os dados são compartilhados pelas modalidades acima. Ao
                    salvar uma alteração, todos os votos deste atleta nessas
                    modalidades serão excluídos e as votações abertas serão
                    pausadas. Os votos dos outros atletas serão preservados.
                  </p>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      required
                      checked={confirmed}
                      disabled={busy}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    Confirmo a alteração e a exclusão definitiva dos votos
                    existentes deste candidato.
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="btn-primary"
                      type="submit"
                      disabled={
                        busy ||
                        !confirmed ||
                        !reason.trim() ||
                        !teams.some((t) => t.id === teamId)
                      }
                    >
                      Salvar e zerar votos
                    </button>
                    <button
                      className="btn-ghost"
                      type="button"
                      disabled={busy}
                      onClick={() => setEditing(null)}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
              <AdminRegistrationMediaEditor
                editionId={editionId}
                registrationId={row.id}
                revision={revision}
                onChanged={() => {
                  setRefresh((v) => v + 1);
                  onEdited();
                }}
              />
            </article>
          ))}
          {listing && (
            <div className="flex items-center gap-3">
              <button
                className="btn-ghost"
                disabled={busy || page === 0}
                onClick={() => {
                  setPage((v) => v - 1);
                  setEditing(null);
                }}
              >
                Anterior
              </button>
              <span className="text-xs text-muted">
                Página {page + 1} de {Math.max(1, listing.totalPages)}
              </span>
              <button
                className="btn-ghost"
                disabled={busy || page + 1 >= listing.totalPages}
                onClick={() => {
                  setPage((v) => v + 1);
                  setEditing(null);
                }}
              >
                Próxima
              </button>
            </div>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-cyan">
          {notice}
        </p>
      )}
    </section>
  );
}
