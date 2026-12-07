"use client";

import { useEffect, useState } from "react";
import { clientApi } from "@/lib/client-api";
import {
  championshipKey,
  championshipLabel,
  startAwardPolling,
  useAwardLiveCatalog,
} from "@/lib/award-live-catalog";
import {
  votingContextKey,
  votingDate,
  votingStatusLabel,
  type ContextWindow,
  type VotingContext,
} from "@/lib/popular-voting-types";
import { AdminPopularPauseControls } from "./admin-popular-pause-controls";

export function AdminPopularVotingManagement({
  editionId,
  season,
  revision,
  onChanged,
}: {
  editionId: string;
  season: number;
  revision: number;
  onChanged: (value: ContextWindow) => void;
}) {
  const [rows, setRows] = useState<VotingContext[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"ALL" | "OPEN" | "PAUSED">("ALL");
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const catalog = useAwardLiveCatalog(season, rows);
  useEffect(() => {
    let active = true;
    let pending = false;
    const controller = new AbortController();
    async function load() {
      if (pending) return;
      pending = true;
      try {
        const value = await clientApi<VotingContext[]>(
          `/api/admin/awards/editions/${editionId}/popular-voting/contexts`,
          { cache: "no-store", signal: controller.signal },
        );
        if (active) {
          setRows(value);
          setError("");
        }
      } catch (err) {
        if (active)
          setError(
            err instanceof Error
              ? err.message
              : "Não foi possível consultar as votações.",
          );
      } finally {
        pending = false;
        if (active) setLoading(false);
      }
    }
    const stop = startAwardPolling(load, 15_000);
    return () => {
      active = false;
      controller.abort();
      stop();
    };
  }, [editionId, revision, refresh]);
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  const filtered = rows.filter(
    (row) =>
      (row.status === "OPEN" || row.status === "PAUSED") &&
      (status === "ALL" || row.status === status) &&
      `${row.divisionName} ${row.categoryName} ${row.contestCategoryLabel} ${row.gender === "FEMALE" ? "feminino" : "masculino"} ${championshipLabel(championshipKey(row, catalog))}`
        .toLocaleLowerCase("pt-BR")
        .includes(normalized),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  const currentPage = Math.min(page, pages - 1);
  return (
    <section className="surface space-y-4 rounded-3xl p-5 sm:p-7">
      <header>
        <h2 className="text-xl font-black">Gerenciar votações em andamento</h2>
        <p className="mt-2 text-sm text-muted">
          Pause ou retome cada disputa diretamente aqui, independentemente da
          programação.
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        <input
          className="field flex-1"
          aria-label="Buscar disputa"
          placeholder="Campeonato, divisão, categoria ou modalidade"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
        />
        <select
          className="field"
          aria-label="Filtrar situação"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as typeof status);
            setPage(0);
          }}
        >
          <option value="ALL">Abertas e pausadas</option>
          <option value="OPEN">Abertas</option>
          <option value="PAUSED">Pausadas</option>
        </select>
      </div>
      {loading && <p className="text-sm text-muted">Consultando votações…</p>}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      {!loading && !filtered.length && (
        <p className="text-sm text-muted">
          Nenhuma votação aberta ou pausada corresponde ao filtro.
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {filtered.slice(currentPage * 10, currentPage * 10 + 10).map((row) => (
          <article
            key={votingContextKey(row)}
            className="rounded-2xl border border-white/10 p-4 space-y-3"
          >
            <div>
              <p className="text-xs text-muted">
                {championshipLabel(championshipKey(row, catalog))} ·{" "}
                {row.gender === "FEMALE" ? "Feminino" : "Masculino"}
              </p>
              <h3 className="mt-1 font-black">
                {row.divisionName} · {row.categoryName}
              </h3>
              <p className="text-sm">{row.contestCategoryLabel}</p>
              <p className="text-xs text-amber">
                {votingStatusLabel(row.status)} · até {votingDate(row.closesAt)}
              </p>
            </div>
            <AdminPopularPauseControls
              editionId={editionId}
              context={{
                eventId: row.eventId,
                divisionId: row.divisionId,
                categoryId: row.categoryId,
                gender: row.gender,
                contestCategory: row.contestCategory,
              }}
              status={row.status}
              closesAt={row.closesAt}
              onChanged={(value) => {
                setRows((prev) =>
                  prev.map((item) =>
                    votingContextKey(item) === votingContextKey(row)
                      ? {
                          ...item,
                          status: value.status,
                          closesAt: value.closesAt,
                          opensAt: value.opensAt,
                        }
                      : item,
                  ),
                );
                setRefresh((v) => v + 1);
                setStatus("ALL");
                onChanged(value);
              }}
            />
          </article>
        ))}
      </div>
      {pages > 1 && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn-ghost"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
          >
            Anterior
          </button>
          <span className="text-xs text-muted">
            Página {currentPage + 1} de {pages}
          </span>
          <button
            type="button"
            className="btn-ghost"
            disabled={currentPage + 1 >= pages}
            onClick={() => setPage(currentPage + 1)}
          >
            Próxima
          </button>
        </div>
      )}
    </section>
  );
}
